import { NextResponse } from "next/server";
import { supabase, mapSaleRow } from "@/lib/supabase";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("sales")
      .select("*, sales_detail(*, items(*, types(*), grades(*)))")
      .order("sold_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    return NextResponse.json({
      sales: (data ?? []).map(mapSaleRow),
    });
  } catch (error: unknown) {
    console.error("Failed to fetch sales:", error);
    return NextResponse.json(
      { error: "Gagal mengambil riwayat transaksi." },
      { status: 500 }
    );
  }
}

interface CartItemInput {
  itemId: number;
  qty: number;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      items,
      paymentMethod = "cash",
      paidAmount = 0,
      note = null,
    }: {
      items: CartItemInput[];
      paymentMethod?: string;
      paidAmount?: number;
      note?: string | null;
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Keranjang belanja tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc("process_sale", {
      p_items: items,
      p_payment_method: paymentMethod,
      p_paid_amount: Number(paidAmount ?? 0),
      p_note: note,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      sale: data,
    });
  } catch (error: unknown) {
    console.error("Sale checkout transaction failed:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Gagal memproses transaksi.";
    return NextResponse.json({ error: errorMessage }, { status: 400 });
  }
}
