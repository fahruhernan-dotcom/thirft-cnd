import { NextResponse } from "next/server";
import { supabase, mapItemRow } from "@/lib/supabase";

// Add-only stock intake (set/overwrite mode removed per Revisi 1)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { itemId, qty, price, note } = body;

    if (!itemId || qty === undefined) {
      return NextResponse.json(
        { error: "Produk dan jumlah tambah stok wajib diisi." },
        { status: 400 }
      );
    }

    const intakeQty = Number(qty);
    if (isNaN(intakeQty) || intakeQty <= 0) {
      return NextResponse.json(
        { error: "Jumlah tambah stok harus lebih dari 0." },
        { status: 400 }
      );
    }

    const { data: currentItem, error: fetchErr } = await supabase
      .from("items")
      .select("*, types(*), grades(*)")
      .eq("id", Number(itemId))
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!currentItem) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    const newStock = Number(currentItem.stock) + intakeQty;
    const updatePayload: Record<string, unknown> = {
      stock: newStock,
      updated_at: new Date().toISOString(),
    };

    if (price !== undefined && price !== null && !isNaN(Number(price))) {
      updatePayload.price = Math.max(0, Number(price));
    }

    const { data: updated, error: updErr } = await supabase
      .from("items")
      .update(updatePayload)
      .eq("id", currentItem.id)
      .select("*, types(*), grades(*)")
      .single();

    if (updErr) throw updErr;

    return NextResponse.json({
      success: true,
      item: mapItemRow(updated),
      previousStock: Number(currentItem.stock),
      newStock: Number(updated.stock),
      note: note || null,
    });
  } catch (error: unknown) {
    console.error("Stock intake failed:", error);
    return NextResponse.json(
      { error: "Gagal memproses input stok masuk." },
      { status: 500 }
    );
  }
}
