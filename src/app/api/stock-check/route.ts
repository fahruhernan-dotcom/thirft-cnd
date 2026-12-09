import { NextResponse } from "next/server";
import { supabase, mapStockCheckRow } from "@/lib/supabase";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("stock_check")
      .select("*, stock_check_detail(*, items(*, types(*), grades(*)))")
      .order("checked_at", { ascending: false })
      .limit(30);

    if (error) throw error;

    return NextResponse.json({
      checks: (data ?? []).map(mapStockCheckRow),
    });
  } catch (error: unknown) {
    console.error("Failed to fetch stock checks:", error);
    return NextResponse.json(
      { error: "Gagal mengambil riwayat stock opname." },
      { status: 500 }
    );
  }
}

interface StockAuditDetailInput {
  itemId: number;
  actualQty: number;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      checkedBy,
      note,
      reconcileStock,
      details,
    }: {
      checkedBy?: string;
      note?: string;
      reconcileStock?: boolean;
      details: StockAuditDetailInput[];
    } = body;

    if (!details || !Array.isArray(details) || details.length === 0) {
      return NextResponse.json(
        { error: "Detail audit stok tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc("process_stock_check", {
      p_checked_by: checkedBy?.trim() || "Auditor",
      p_note: note?.trim() || null,
      p_reconcile: Boolean(reconcileStock),
      p_details: details,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      stockCheck: data,
      reconciled: Boolean(reconcileStock),
    });
  } catch (error: unknown) {
    console.error("Stock check failed:", error);
    const msg =
      error instanceof Error ? error.message : "Gagal menyimpan stock opname.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
