import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("bale_batches")
      .select(
        "*, types(id, type_name), bale_sort_items(id, grade_id, qty, selling_price, avg_unit_cost, grades(id, grade_name))"
      )
      .order("opened_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const batches = (data ?? []).map((b: any) => {
      const baleCount = Number(b.bale_count ?? 1);
      const totalPcs = Number(b.total_pcs ?? 0);
      const totalCost = Number(b.total_cost ?? 0);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sortItems = (b.bale_sort_items ?? []).map((si: any) => ({
        id: Number(si.id),
        gradeId: Number(si.grade_id),
        gradeName: si.grades?.grade_name ?? "",
        qty: Number(si.qty ?? 0),
        sellingPrice: Number(si.selling_price ?? 0),
        avgUnitCost: Number(si.avg_unit_cost ?? 0),
      }));

      const estimatedRevenue = sortItems.reduce(
        (acc: number, si: { qty: number; sellingPrice: number }) =>
          acc + si.qty * si.sellingPrice,
        0
      );
      const estimatedProfit = estimatedRevenue - totalCost;
      const avgPcsPerBale = baleCount > 0 ? totalPcs / baleCount : 0;

      return {
        id: Number(b.id),
        batchCode: b.batch_code,
        typeId: Number(b.type_id),
        typeName: b.types?.type_name ?? "",
        baleCount,
        costPerBale: Number(b.cost_per_bale ?? 0),
        totalCost,
        totalPcs,
        avgUnitCost: Number(b.avg_unit_cost ?? 0),
        avgPcsPerBale,
        estimatedRevenue,
        estimatedProfit,
        openedAt: b.opened_at,
        note: b.note ?? null,
        sortItems,
      };
    });

    return NextResponse.json({ batches });
  } catch (error: unknown) {
    console.error("Failed to fetch bale batches:", error);
    return NextResponse.json(
      { error: "Gagal mengambil riwayat buka bal." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      batchCode,
      typeId,
      baleCount,
      costPerBale,
      totalCost,
      openedAt,
      note,
      recordExpense = true,
      lines,
    } = body;

    if (!batchCode || !typeId || !baleCount || !Array.isArray(lines)) {
      return NextResponse.json(
        { error: "Kode batch, jenis pakaian, jumlah bal, dan rincian sortir wajib diisi." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc("process_bale_intake", {
      p_batch_code: String(batchCode).trim(),
      p_type_id: Number(typeId),
      p_bale_count: Number(baleCount),
      p_cost_per_bale: Number(costPerBale ?? 0),
      p_total_cost: Number(totalCost ?? 0),
      p_opened_at: openedAt ? new Date(openedAt).toISOString() : new Date().toISOString(),
      p_note: note ? String(note).trim() : null,
      p_record_expense: Boolean(recordExpense),
      p_lines: lines,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      batch: data,
    });
  } catch (error: unknown) {
    console.error("Bale intake failed:", error);
    const msg =
      error instanceof Error ? error.message : "Gagal menyimpan batch buka bal.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
