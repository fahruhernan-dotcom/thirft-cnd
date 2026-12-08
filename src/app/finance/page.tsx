"use client";

import React, { useEffect, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatCurrency } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import type { ExpenseDTO } from "@/lib/supabase";

interface MonthlyTrendPoint {
  month: string;
  label: string;
  revenue: number;
  cogs: number;
  expenses: number;
  netProfit: number;
}

interface FinanceMonthlyResponse {
  month: string;
  year: string;
  summary: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    marginPercent: number;
    salesCount: number;
  };
  expenseByCategory: { category: string; amount: number }[];
  trend: MonthlyTrendPoint[];
}

const EXPENSE_CATEGORIES = [
  { value: "kulakan_bal", label: "Kulakan Bal" },
  { value: "sewa", label: "Sewa Tempat" },
  { value: "listrik", label: "Listrik & Air" },
  { value: "kemasan", label: "Kemasan & Label" },
  { value: "gaji", label: "Gaji Karyawan" },
  { value: "lainnya", label: "Lainnya" },
];

const MONTH_OPTIONS = [
  { value: "01", label: "Januari" },
  { value: "02", label: "Februari" },
  { value: "03", label: "Maret" },
  { value: "04", label: "April" },
  { value: "05", label: "Mei" },
  { value: "06", label: "Juni" },
  { value: "07", label: "Juli" },
  { value: "08", label: "Agustus" },
  { value: "09", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
];

function categoryLabel(cat: string): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === cat)?.label || cat;
}

export default function FinancePage() {
  const [selectedYear, setSelectedYear] = useState("2026");
  const [selectedMonthNum, setSelectedMonthNum] = useState("12");
  const selectedMonth = `${selectedYear}-${selectedMonthNum}`;

  const [report, setReport] = useState<FinanceMonthlyResponse | null>(null);
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Expense Form
  const [expDate, setExpDate] = useState("2026-12-09");
  const [expCategory, setExpCategory] = useState("kemasan");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [submittingExp, setSubmittingExp] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [yearOptions, setYearOptions] = useState([
    { value: "2025", label: "2025" },
    { value: "2026", label: "2026" },
    { value: "2027", label: "2027" },
  ]);

  useEffect(() => {
    Promise.resolve().then(() => {
      const curr = new Date();
      const y = curr.getFullYear();
      const m = String(curr.getMonth() + 1).padStart(2, "0");
      setSelectedYear(String(y));
      setSelectedMonthNum(m);
      setExpDate(curr.toISOString().slice(0, 10));
      setYearOptions(
        [y - 1, y, y + 1].map((yr) => ({
          value: String(yr),
          label: String(yr),
        }))
      );
    });
  }, []);

  const fetchFinance = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const [monthlyRes, expensesRes] = await Promise.all([
        fetch(`/api/finance/monthly?month=${selectedMonth}&year=${selectedYear}`),
        fetch(`/api/expenses?month=${selectedMonth}`),
      ]);
      const monthlyJson = await monthlyRes.json();
      const expensesJson = await expensesRes.json();

      if (monthlyRes.ok) {
        setReport(monthlyJson);
      }
      if (expensesRes.ok) {
        setExpenses(expensesJson.expenses || []);
      }
    } catch (err) {
      console.error("Failed to load finance:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/finance/monthly?month=${selectedMonth}&year=${selectedYear}`).then(
        (res) => res.json().then((json) => ({ ok: res.ok, json }))
      ),
      fetch(`/api/expenses?month=${selectedMonth}`).then((res) =>
        res.json().then((json) => ({ ok: res.ok, json }))
      ),
    ])
      .then(([monthly, exp]) => {
        if (!active) return;
        if (monthly.ok) setReport(monthly.json);
        if (exp.ok) setExpenses(exp.json.expenses || []);
      })
      .catch((err) => console.error("Failed to load finance:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMonth, selectedYear]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const amt = parseFloat(expAmount);
    if (!expDesc.trim() || isNaN(amt) || amt <= 0) {
      setStatusMsg({
        type: "error",
        text: "Isi deskripsi dan nominal pengeluaran lebih dari 0.",
      });
      return;
    }

    try {
      setSubmittingExp(true);
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseDate: expDate,
          category: expCategory,
          description: expDesc.trim(),
          amount: amt,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan pengeluaran.");

      setExpDesc("");
      setExpAmount("");
      setStatusMsg({
        type: "success",
        text: "Pengeluaran operasional berhasil dicatat.",
      });
      fetchFinance();
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Terjadi kesalahan.",
      });
    } finally {
      setSubmittingExp(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    try {
      const res = await fetch(`/api/expenses?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus pengeluaran.");
      setStatusMsg({
        type: "success",
        text: "Pengeluaran berhasil dihapus.",
      });
      fetchFinance();
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus.",
      });
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    const rows = [
      ["Bulan", "Omzet (Rp)", "HPP (Rp)", "Pengeluaran (Rp)", "Net Profit (Rp)"],
      ...report.trend.map((t) => [
        t.month,
        String(t.revenue),
        String(t.cogs),
        String(t.expenses),
        String(t.netProfit),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-keuangan-${selectedYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const summary = report?.summary;

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Keuangan &amp; Profit Bulanan
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
            Pantau omzet penjualan, HPP modal terjual, pengeluaran operasional, dan laba bersih per bulan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedMonthNum}
            onValueChange={setSelectedMonthNum}
            options={MONTH_OPTIONS}
            className="w-32"
          />
          <Select
            value={selectedYear}
            onValueChange={setSelectedYear}
            options={yearOptions}
            className="w-24"
          />
          <button
            type="button"
            onClick={() => void fetchFinance()}
            disabled={loading}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
            statusMsg.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {statusMsg.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <div className="flex-1">{statusMsg.text}</div>
          <button
            onClick={() => setStatusMsg(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total Omzet</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="tabular-nums mt-2 text-lg font-semibold text-zinc-900">
            {loading ? "..." : formatCurrency(summary?.revenue ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            {summary?.salesCount ?? 0} transaksi bulan ini
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total HPP</span>
            <Receipt className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="tabular-nums mt-2 text-lg font-semibold text-zinc-900">
            {loading ? "..." : formatCurrency(summary?.cogs ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Modal barang terjual
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Laba Kotor</span>
            <Wallet className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="tabular-nums mt-2 text-lg font-semibold text-zinc-900">
            {loading ? "..." : formatCurrency(summary?.grossProfit ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Omzet dikurangi HPP
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total Pengeluaran</span>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <div className="tabular-nums mt-2 text-lg font-semibold text-rose-700">
            {loading ? "..." : formatCurrency(summary?.operatingExpenses ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Operasional &amp; kulakan bal
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            (summary?.netProfit ?? 0) >= 0
              ? "border-emerald-200 bg-emerald-50/40"
              : "border-rose-200 bg-rose-50/40"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-zinc-600">
            <span>Net Profit</span>
            <span
              className={`tabular-nums rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                (summary?.netProfit ?? 0) >= 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              Margin {(summary?.marginPercent ?? 0).toFixed(1)}%
            </span>
          </div>
          <div
            className={`tabular-nums mt-2 text-lg font-bold ${
              (summary?.netProfit ?? 0) >= 0
                ? "text-emerald-700"
                : "text-rose-700"
            }`}
          >
            {loading ? "..." : formatCurrency(summary?.netProfit ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Laba Kotor - Pengeluaran
          </div>
        </div>
      </div>

      {/* 12-Month Trend Chart */}
      <div className="rounded-xl border border-zinc-200/80 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Tren Keuangan Bulanan ({selectedYear})
            </h2>
            <p className="text-xs text-zinc-500">
              Perbandingan Omzet, Pengeluaran, dan Net Profit sepanjang 12 bulan.
            </p>
          </div>
        </div>

        <div className="h-72 w-full">
          {report?.trend ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#71717a" }}
                  axisLine={{ stroke: "#e4e4e7" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#71717a" }}
                  axisLine={{ stroke: "#e4e4e7" }}
                  tickFormatter={(val: number) =>
                    val >= 1000000
                      ? `${(val / 1000000).toFixed(1)}jt`
                      : `${Math.round(val / 1000)}rb`
                  }
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#e4e4e7",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="revenue"
                  name="Omzet"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Pengeluaran"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="netProfit"
                  name="Net Profit"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-400">
              Memuat grafik tren...
            </div>
          )}
        </div>
      </div>

      {/* Expenses Form & Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Add Expense Form */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-zinc-900">
            Catat Pengeluaran Operasional
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Tambahkan biaya sewa, listrik, kemasan, gaji, atau kulakan bal.
          </p>

          <form onSubmit={handleAddExpense} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Kategori
              </label>
              <Select
                value={expCategory}
                onValueChange={setExpCategory}
                options={EXPENSE_CATEGORIES}
                className="w-full"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Deskripsi Pengeluaran
              </label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Misal: Beli plastik packing & stiker"
                className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Contoh: 150000"
                className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingExp}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {submittingExp ? "Menyimpan..." : "Simpan Pengeluaran"}
            </button>
          </form>

          {report?.expenseByCategory && report.expenseByCategory.length > 0 && (
            <div className="mt-5 border-t border-zinc-100 pt-4">
              <div className="mb-2 text-xs font-semibold text-zinc-700">
                Ringkasan per Kategori ({selectedMonth})
              </div>
              <div className="space-y-1.5">
                {report.expenseByCategory.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-zinc-600">
                      {categoryLabel(item.category)}
                    </span>
                    <span className="tabular-nums font-medium text-zinc-900">
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Expenses Table */}
        <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-zinc-900">
              Daftar Pengeluaran Bulan {selectedMonth} ({expenses.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-zinc-500">
                <tr>
                  <th className="py-2.5 pr-3 pl-5 font-medium">Tanggal</th>
                  <th className="px-3 py-2.5 font-medium">Kategori</th>
                  <th className="px-3 py-2.5 font-medium">Keterangan</th>
                  <th className="px-3 py-2.5 text-right font-medium">Nominal</th>
                  <th className="py-2.5 pr-5 pl-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-zinc-400">
                      Belum ada pengeluaran tercatat pada bulan {selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-zinc-50/70">
                      <td className="tabular-nums py-2.5 pr-3 pl-5 text-zinc-600">
                        {exp.expenseDate}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                          {categoryLabel(exp.category)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-800">
                        {exp.description}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-zinc-900">
                        {formatCurrency(exp.amount)}
                      </td>
                      <td className="py-2.5 pr-5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          title="Hapus pengeluaran"
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
