import { NextResponse } from "next/server";
import {
  supabase,
  mapItemRow,
  mapSaleRow,
  mapStockCheckRow,
} from "@/lib/supabase";

export async function GET() {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      itemsRes,
      todaySalesRes,
      allSalesCountRes,
      lastCheckRes,
      recentSalesRes,
    ] = await Promise.all([
      supabase.from("items").select("*, types(*), grades(*)"),
      supabase
        .from("sales")
        .select("id, total")
        .gte("sold_at", todayStart.toISOString()),
      supabase.from("sales").select("id", { count: "exact", head: true }),
      supabase
        .from("stock_check")
        .select("*, stock_check_detail(*)")
        .order("checked_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("sales")
        .select("*, sales_detail(*, items(*, types(*), grades(*)))")
        .order("sold_at", { ascending: false })
        .limit(6),
    ]);

    if (itemsRes.error) throw itemsRes.error;
    if (todaySalesRes.error) throw todaySalesRes.error;
    if (allSalesCountRes.error) throw allSalesCountRes.error;
    if (lastCheckRes.error) throw lastCheckRes.error;
    if (recentSalesRes.error) throw recentSalesRes.error;

    const items = (itemsRes.data ?? []).map(mapItemRow);
    const totalStock = items.reduce((acc, curr) => acc + curr.stock, 0);
    const totalValuation = items.reduce(
      (acc, curr) => acc + curr.stock * curr.price,
      0
    );
    const lowStockItems = items.filter((i) => i.stock <= 5);

    const todaySales = todaySalesRes.data ?? [];
    const todayRevenue = todaySales.reduce(
      (acc, s) => acc + Number(s.total ?? 0),
      0
    );
    const todayOrdersCount = todaySales.length;
    const allSalesCount = allSalesCountRes.count ?? 0;

    const lastCheck = lastCheckRes.data
      ? mapStockCheckRow(lastCheckRes.data)
      : null;
    const lastCheckDiscrepancies = lastCheck
      ? lastCheck.stockCheckDetails.filter((d) => d.difference !== 0).length
      : 0;

    const recentSales = (recentSalesRes.data ?? []).map(mapSaleRow);

    return NextResponse.json({
      metrics: {
        totalStock,
        totalValuation,
        totalItemsCount: items.length,
        lowStockCount: lowStockItems.length,
        todayRevenue,
        todayOrdersCount,
        allSalesCount,
        lastStockCheck: lastCheck
          ? {
              id: lastCheck.id,
              checkedAt: lastCheck.checkedAt,
              checkedBy: lastCheck.checkedBy,
              discrepancyCount: lastCheckDiscrepancies,
              totalItemsAudited: lastCheck.stockCheckDetails.length,
            }
          : null,
      },
      lowStockItems,
      recentSales,
    });
  } catch (error: unknown) {
    console.error("Dashboard error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data ringkasan dashboard." },
      { status: 500 }
    );
  }
}
