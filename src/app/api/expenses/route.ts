import { NextResponse } from "next/server";
import { supabase, ExpenseDTO } from "@/lib/supabase";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapExpense(row: any): ExpenseDTO {
  return {
    id: Number(row.id),
    expenseDate: row.expense_date,
    category: row.category,
    description: row.description,
    amount: Number(row.amount ?? 0),
    baleBatchId: row.bale_batch_id != null ? Number(row.bale_batch_id) : null,
    createdAt: row.created_at,
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month"); // YYYY-MM
  const category = searchParams.get("category");

  try {

    let query = supabase
      .from("expenses")
      .select("*")
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      const start = `${month}-01`;
      const lastDay = new Date(y, m, 0).getDate();
      const end = `${month}-${String(lastDay).padStart(2, "0")}`;
      query = query.gte("expense_date", start).lte("expense_date", end);
    }

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({
      expenses: (data ?? []).map(mapExpense),
    });
  } catch (error: unknown) {
    console.error("Failed to fetch expenses:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data pengeluaran." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { expenseDate, category, description, amount } = body;

    if (!category || !description || amount === undefined) {
      return NextResponse.json(
        { error: "Kategori, deskripsi, dan nominal pengeluaran wajib diisi." },
        { status: 400 }
      );
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount < 0) {
      return NextResponse.json(
        { error: "Nominal pengeluaran tidak valid." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("expenses")
      .insert({
        expense_date:
          expenseDate || new Date().toISOString().slice(0, 10),
        category: String(category).trim(),
        description: String(description).trim(),
        amount: numericAmount,
      })
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      expense: mapExpense(data),
    });
  } catch (error: unknown) {
    console.error("Failed to create expense:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pengeluaran." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));

    if (!id || isNaN(id)) {
      return NextResponse.json(
        { error: "ID pengeluaran tidak valid." },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Failed to delete expense:", error);
    return NextResponse.json(
      { error: "Gagal menghapus pengeluaran." },
      { status: 500 }
    );
  }
}
