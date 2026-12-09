import { NextResponse } from "next/server";
import { supabase, mapItemRow } from "@/lib/supabase";

interface BulkBarcodeItemInput {
  imageUrl?: string | null;
  name?: string | null;
  typeId: number;
  gradeId: number;
  costPrice?: number;
  price: number;
  stock?: number;
  sku?: string | null;
  barcode?: string | null;
}

function generateAutoSku(seq: number): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `THF-${ym}-${String(seq).padStart(4, "0")}-${rand}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { items }: { items: BulkBarcodeItemInput[] } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Daftar produk untuk generate barcode tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { count, error: countErr } = await supabase
      .from("items")
      .select("id", { count: "exact", head: true });

    if (countErr) throw countErr;
    const baseSeq = (count ?? 0) + 1;

    const rowsToInsert = items.map((entry, idx) => {
      if (!entry.typeId || !entry.gradeId) {
        throw new Error(`Baris ke-${idx + 1}: Jenis dan Grade wajib dipilih.`);
      }
      const price = Math.max(0, Number(entry.price ?? 0));
      const costPrice = Math.max(0, Number(entry.costPrice ?? 0));
      const stock = Math.max(0, Math.floor(Number(entry.stock ?? 1)));

      const generatedSku = entry.sku?.trim() || generateAutoSku(baseSeq + idx);
      const generatedBarcode = entry.barcode?.trim() || generatedSku;

      return {
        sku: generatedSku,
        barcode: generatedBarcode,
        type_id: Number(entry.typeId),
        grade_id: Number(entry.gradeId),
        name: entry.name?.trim() || null,
        image_url: entry.imageUrl || null,
        cost_price: costPrice,
        price,
        stock,
      };
    });

    const { data, error } = await supabase
      .from("items")
      .insert(rowsToInsert)
      .select("*, types(*), grades(*)");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      items: (data ?? []).map(mapItemRow),
    });
  } catch (error: unknown) {
    console.error("Bulk barcode creation failed:", error);
    const msg =
      error instanceof Error ? error.message : "Gagal menyimpan produk barcode.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
