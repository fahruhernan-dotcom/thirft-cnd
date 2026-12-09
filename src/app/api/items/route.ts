import { NextResponse } from "next/server";
import {
  supabase,
  mapItemRow,
  mapTypeRow,
  mapGradeRow,
} from "@/lib/supabase";

export async function GET() {
  try {
    const [itemsRes, typesRes, gradesRes] = await Promise.all([
      supabase
        .from("items")
        .select("*, types(*), grades(*)")
        .order("id", { ascending: false }),
      supabase.from("types").select("*").order("type_name", { ascending: true }),
      supabase
        .from("grades")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("grade_name", { ascending: true }),
    ]);

    if (itemsRes.error) throw itemsRes.error;
    if (typesRes.error) throw typesRes.error;
    if (gradesRes.error) throw gradesRes.error;

    const items = (itemsRes.data ?? [])
      .map(mapItemRow)
      .sort((a, b) => {
        const typeCmp = a.type.typeName.localeCompare(b.type.typeName);
        if (typeCmp !== 0) return typeCmp;
        const orderCmp = a.grade.sortOrder - b.grade.sortOrder;
        if (orderCmp !== 0) return orderCmp;
        return a.grade.gradeName.localeCompare(b.grade.gradeName);
      });

    const types = (typesRes.data ?? []).map(mapTypeRow);
    const grades = (gradesRes.data ?? []).map(mapGradeRow);

    return NextResponse.json({ items, types, grades });
  } catch (error: unknown) {
    console.error("Failed to fetch items:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar produk dari database." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { typeId, gradeId, price, stock, costPrice, name, sku, barcode, imageUrl } = body;

    if (!typeId || !gradeId || price === undefined) {
      return NextResponse.json(
        { error: "Jenis pakaian, grade, dan harga jual wajib diisi." },
        { status: 400 }
      );
    }

    // If no SKU/barcode provided, reuse existing aggregate row (sku IS NULL) for same type+grade
    if (!sku && !barcode) {
      const { data: existing, error: findErr } = await supabase
        .from("items")
        .select("id, stock, cost_price")
        .eq("type_id", Number(typeId))
        .eq("grade_id", Number(gradeId))
        .is("sku", null)
        .limit(1)
        .maybeSingle();

      if (findErr) throw findErr;

      if (existing) {
        const updatePayload: Record<string, unknown> = {
          price: Number(price),
          updated_at: new Date().toISOString(),
        };
        if (stock !== undefined) {
          updatePayload.stock = Math.max(0, Number(stock));
        }
        if (costPrice !== undefined) {
          updatePayload.cost_price = Math.max(0, Number(costPrice));
        }
        if (name !== undefined) {
          updatePayload.name = name || null;
        }

        const { data: updated, error: updErr } = await supabase
          .from("items")
          .update(updatePayload)
          .eq("id", existing.id)
          .select("*, types(*), grades(*)")
          .single();

        if (updErr) throw updErr;
        return NextResponse.json(mapItemRow(updated));
      }
    }

    const { data: created, error: insErr } = await supabase
      .from("items")
      .insert({
        type_id: Number(typeId),
        grade_id: Number(gradeId),
        name: name || null,
        sku: sku || null,
        barcode: barcode || null,
        image_url: imageUrl || null,
        cost_price: Math.max(0, Number(costPrice ?? 0)),
        price: Math.max(0, Number(price)),
        stock: Math.max(0, Number(stock ?? 0)),
      })
      .select("*, types(*), grades(*)")
      .single();

    if (insErr) throw insErr;
    return NextResponse.json(mapItemRow(created));
  } catch (error: unknown) {
    console.error("Failed to create/update item:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan produk." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, price, costPrice, name } = body;
    if (!id) {
      return NextResponse.json({ error: "ID produk wajib diisi." }, { status: 400 });
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (price !== undefined) updatePayload.price = Math.max(0, Number(price));
    if (costPrice !== undefined)
      updatePayload.cost_price = Math.max(0, Number(costPrice));
    if (name !== undefined) updatePayload.name = name || null;

    const { data, error } = await supabase
      .from("items")
      .update(updatePayload)
      .eq("id", Number(id))
      .select("*, types(*), grades(*)")
      .single();

    if (error) throw error;
    return NextResponse.json({ item: mapItemRow(data) });
  } catch (error: unknown) {
    console.error("Failed to update item:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data produk." },
      { status: 500 }
    );
  }
}
