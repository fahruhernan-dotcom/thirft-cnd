import { NextResponse } from "next/server";
import { supabase, mapTypeRow } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawName = String(body.typeName ?? "").trim();

    if (!rawName) {
      return NextResponse.json(
        { error: "Nama jenis pakaian tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { data: existing, error: findErr } = await supabase
      .from("types")
      .select("*")
      .ilike("type_name", rawName)
      .limit(1)
      .maybeSingle();

    if (findErr) throw findErr;
    if (existing) {
      return NextResponse.json({ type: mapTypeRow(existing) });
    }

    const { data: created, error: insErr } = await supabase
      .from("types")
      .insert({ type_name: rawName })
      .select("*")
      .single();

    if (insErr) throw insErr;

    return NextResponse.json({ type: mapTypeRow(created) });
  } catch (error: unknown) {
    console.error("Failed to create type:", error);
    return NextResponse.json(
      { error: "Gagal menambah jenis pakaian baru." },
      { status: 500 }
    );
  }
}
