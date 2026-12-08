import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function getJakartaYearMonth(isoDate: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(isoDate));
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month");
  const yearParam = searchParams.get("year");

  try {
    const nowMonth = getJakartaYearMonth(new Date().toISOString());

    const selectedMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : yearParam && /^\d{4}$/.test(yearParam)
        ? `${yearParam}-${nowMonth.slice(5, 7)}`
        : nowMonth;

    const selectedYear =
      yearParam && /^\d{4}$/.test(yearParam)
        ? yearParam
        : selectedMonth.slice(0, 4);

    // Fetch whole year with a 1-day buffer for timezone boundaries
    const yearStartIso = `${Number(selectedYear) - 1}-12-31T00:00:00.000Z`;
    const yearEndIso = `${Number(selectedYear) + 1}-01-02T00:00:00.000Z`;

    const [salesRes, expensesRes] = await Promise.all([
      supabase
        .from("sales")
        .select("id, sold_at, total, sales_detail(qty, cost_at_sale)")
        .gte("sold_at", yearStartIso)
        .lte("sold_at", yearEndIso),
      supabase
        .from("expenses")
        .select("id, expense_date, category, amount")
        .gte("expense_date", `${selectedYear}-01-01`)
        .lte("expense_date", `${selectedYear}-12-31`),
    ]);

    if (salesRes.error) throw salesRes.error;
    if (expensesRes.error) throw expensesRes.error;

    const buckets: Record<
      string,
      {
        revenue: number;
        cogs: number;
        expenses: number;
        salesCount: number;
      }
    > = {};

    for (let m = 1; m <= 12; m++) {
      const key = `${selectedYear}-${String(m).padStart(2, "0")}`;
      buckets[key] = { revenue: 0, cogs: 0, expenses: 0, salesCount: 0 };
    }

    const expenseByCategory: Record<string, number> = {};

    for (const sale of salesRes.data ?? []) {
      const ym = getJakartaYearMonth(sale.sold_at);
      if (!buckets[ym]) continue;
      buckets[ym].revenue += Number(sale.total ?? 0);
      buckets[ym].salesCount += 1;

      const details = Array.isArray(sale.sales_detail) ? sale.sales_detail : [];
      for (const d of details) {
        buckets[ym].cogs += Number(d.qty ?? 0) * Number(d.cost_at_sale ?? 0);
      }
    }

    for (const exp of expensesRes.data ?? []) {
      const ym = String(exp.expense_date).slice(0, 7);
      const amt = Number(exp.amount ?? 0);
      if (buckets[ym]) {
        buckets[ym].expenses += amt;
      }
      if (ym === selectedMonth) {
        const cat = exp.category || "lainnya";
        expenseByCategory[cat] = (expenseByCategory[cat] ?? 0) + amt;
      }
    }

    const current = buckets[selectedMonth] ?? {
      revenue: 0,
      cogs: 0,
      expenses: 0,
      salesCount: 0,
    };

    const grossProfit = current.revenue - current.cogs;
    const netProfit = grossProfit - current.expenses;
    const marginPercent =
      current.revenue > 0 ? (netProfit / current.revenue) * 100 : 0;

    const trend = Array.from({ length: 12 }, (_, idx) => {
      const key = `${selectedYear}-${String(idx + 1).padStart(2, "0")}`;
      const b = buckets[key];
      const gp = b.revenue - b.cogs;
      return {
        month: key,
        label: MONTH_LABELS[idx],
        revenue: b.revenue,
        cogs: b.cogs,
        expenses: b.expenses,
        netProfit: gp - b.expenses,
      };
    });

    return NextResponse.json({
      month: selectedMonth,
      year: selectedYear,
      summary: {
        revenue: current.revenue,
        cogs: current.cogs,
        grossProfit,
        operatingExpenses: current.expenses,
        netProfit,
        marginPercent,
        salesCount: current.salesCount,
      },
      expenseByCategory: Object.entries(expenseByCategory).map(
        ([category, amount]) => ({ category, amount })
      ),
      trend,
    });
  } catch (error: unknown) {
    console.error("Failed to compute monthly finance:", error);
    return NextResponse.json(
      { error: "Gagal menghitung laporan keuangan bulanan." },
      { status: 500 }
    );
  }
}
