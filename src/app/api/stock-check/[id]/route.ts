import { NextResponse } from "next/server";
import { supabase, mapStockCheckRow } from "@/lib/supabase";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const stockCheckId = Number(id);

    if (isNaN(stockCheckId)) {
      return NextResponse.json({ error: "ID audit tidak valid" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("stock_check")
      .select("*, stock_check_detail(*, items(*, types(*), grades(*)))")
      .eq("id", stockCheckId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: "Audit tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({ check: mapStockCheckRow(data) });
  } catch (error: unknown) {
    console.error("Failed to fetch stock check detail:", error);
    return NextResponse.json(
      { error: "Gagal mengambil detail stock opname." },
      { status: 500 }
    );
  }
}
