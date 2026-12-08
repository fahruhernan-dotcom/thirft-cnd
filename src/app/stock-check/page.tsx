"use client";

import { useEffect, useState, useMemo } from "react";
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  History,
  User,
  FileText,
  Search,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { GradeBadge } from "@/components/ui/Badge";

interface Item {
  id: number;
  sku: string | null;
  name: string | null;
  typeId: number;
  gradeId: number;
  price: number;
  stock: number;
  type: { id: number; typeName: string };
  grade: { id: number; gradeName: string };
}

interface PastStockCheck {
  id: number;
  checkedAt: string;
  checkedBy: string | null;
  note: string | null;
  stockCheckDetails: {
    id: number;
    itemId: number;
    systemQty: number;
    actualQty: number;
    difference: number;
    item: {
      name?: string | null;
      sku?: string | null;
      type: { typeName: string };
      grade: { gradeName: string };
    };
  }[];
}

export default function StockCheckPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [pastChecks, setPastChecks] = useState<PastStockCheck[]>([]);
  const [loading, setLoading] = useState(true);

  const [checkedBy, setCheckedBy] = useState("Staff Toko");
  const [auditNote, setAuditNote] = useState("");
  const [actualCounts, setActualCounts] = useState<Record<number, number>>({});
  const [reconcileStock, setReconcileStock] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [search, setSearch] = useState("");

  const fetchData = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const [itemsRes, checksRes] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/stock-check"),
      ]);

      const itemsJson = await itemsRes.json();
      const checksJson = await checksRes.json();

      if (itemsRes.ok && itemsJson.items) {
        setItems(itemsJson.items);
        const initial: Record<number, number> = {};
        itemsJson.items.forEach((item: Item) => {
          initial[item.id] = item.stock;
        });
        setActualCounts(initial);
      }

      if (checksRes.ok && checksJson.checks) {
        setPastChecks(checksJson.checks);
      }
    } catch (err) {
      console.error("Failed to load audit data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/items").then((res) =>
        res.json().then((json) => ({ ok: res.ok, json }))
      ),
      fetch("/api/stock-check").then((res) =>
        res.json().then((json) => ({ ok: res.ok, json }))
      ),
    ])
      .then(([itemsRes, checksRes]) => {
        if (!active) return;
        if (itemsRes.ok && itemsRes.json.items) {
          setItems(itemsRes.json.items);
          const initial: Record<number, number> = {};
          itemsRes.json.items.forEach((item: Item) => {
            initial[item.id] = item.stock;
          });
          setActualCounts(initial);
        }
        if (checksRes.ok && checksRes.json.checks) {
          setPastChecks(checksRes.json.checks);
        }
      })
      .catch((err) => console.error("Failed to load audit data:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleActualCountChange = (itemId: number, valueStr: string) => {
    const val = valueStr === "" ? 0 : Math.max(0, parseInt(valueStr, 10) || 0);
    setActualCounts((prev) => ({
      ...prev,
      [itemId]: val,
    }));
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (item) =>
        !q ||
        item.type.typeName.toLowerCase().includes(q) ||
        item.grade.gradeName.toLowerCase().includes(q) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.sku && item.sku.toLowerCase().includes(q))
    );
  }, [items, search]);

  const auditSummary = useMemo(() => {
    let matches = 0;
    let shortages = 0;
    let surpluses = 0;

    items.forEach((item) => {
      const actual = actualCounts[item.id] ?? item.stock;
      const diff = actual - item.stock;
      if (diff === 0) matches++;
      else if (diff < 0) shortages += Math.abs(diff);
      else surpluses += diff;
    });

    return { matches, shortages, surpluses };
  }, [items, actualCounts]);

  const handleSubmitAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const details = items.map((item) => ({
      itemId: item.id,
      actualQty: actualCounts[item.id] ?? item.stock,
    }));

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/stock-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkedBy,
          note: auditNote,
          reconcileStock,
          details,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan hasil stock opname.");
      }

      setStatusMsg({
        type: "success",
        text: `Stock Opname #${json.stockCheck.id} berhasil disimpan. ${
          reconcileStock
            ? "Stok sistem telah disinkronkan sesuai hitungan fisik."
            : "Disimpan sebagai arsip audit tanpa mengubah stok sistem."
        }`,
      });

      fetchData();
      setAuditNote("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setStatusMsg({ type: "error", text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-zinc-100 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Stock Opname (Audit Fisik)
        </h1>
        <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
          Bandingkan stok tercatat di sistem dengan hasil hitung fisik di rak dan gudang.
        </p>
      </div>

      {/* Status Message */}
      {statusMsg && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
            statusMsg.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {statusMsg.type === "error" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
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

      {/* Audit Workspace Form */}
      <form onSubmit={handleSubmitAudit} className="space-y-5">
        <div className="rounded-xl border border-zinc-200/80 bg-white p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                <User className="h-3.5 w-3.5 text-zinc-400" />
                Nama Pemeriksa
              </label>
              <input
                type="text"
                required
                value={checkedBy}
                onChange={(e) => setCheckedBy(e.target.value)}
                placeholder="Contoh: Aditya, Staff Gudang..."
                className="mt-1.5 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                <FileText className="h-3.5 w-3.5 text-zinc-400" />
                Catatan Sesi Audit
              </label>
              <input
                type="text"
                value={auditNote}
                onChange={(e) => setAuditNote(e.target.value)}
                placeholder="Contoh: Audit mingguan setelah buka bal baru..."
                className="mt-1.5 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3.5">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={reconcileStock}
                onChange={(e) => setReconcileStock(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div>
                <span className="text-xs font-semibold text-indigo-950">
                  Sinkronkan Stok Sistem dengan Hitungan Fisik
                </span>
                <p className="mt-0.5 text-[11px] text-indigo-800/80">
                  {reconcileStock
                    ? "Aktif: Saat disimpan, stok di katalog akan langsung diperbarui mengikuti jumlah fisik."
                    : "Non-aktif: Hanya mencatat laporan selisih tanpa mengubah jumlah stok di katalog."}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200/80 bg-white p-3.5">
            <span className="text-[11px] font-medium text-zinc-500">
              Total Item Diperiksa
            </span>
            <div className="tabular-nums mt-1 text-lg font-semibold text-zinc-900">
              {items.length} item
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
            <span className="text-[11px] font-medium text-emerald-700">
              Sesuai (Selisih 0)
            </span>
            <div className="tabular-nums mt-1 text-lg font-semibold text-emerald-700">
              {auditSummary.matches} item
            </div>
          </div>
          <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3.5">
            <span className="text-[11px] font-medium text-rose-700">
              Selisih Kurang
            </span>
            <div className="tabular-nums mt-1 text-lg font-semibold text-rose-700">
              -{auditSummary.shortages} pcs
            </div>
          </div>
          <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-3.5">
            <span className="text-[11px] font-medium text-blue-700">
              Selisih Lebih
            </span>
            <div className="tabular-nums mt-1 text-lg font-semibold text-blue-700">
              +{auditSummary.surpluses} pcs
            </div>
          </div>
        </div>

        {/* Counting Table */}
        <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white">
          <div className="flex flex-col gap-2.5 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-xs font-semibold text-zinc-800">
              Daftar Hitungan Fisik
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                placeholder="Saring produk, SKU, jenis, grade..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-zinc-500">
                <tr>
                  <th className="py-2.5 pr-3 pl-4 font-medium">Produk</th>
                  <th className="px-3 py-2.5 font-medium">Grade</th>
                  <th className="px-3 py-2.5 text-right font-medium">Stok Sistem</th>
                  <th className="px-3 py-2.5 text-right font-medium">Hitungan Fisik</th>
                  <th className="py-2.5 pr-4 pl-3 text-right font-medium">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-zinc-400">
                      Memuat daftar item audit...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-zinc-400">
                      Tidak ada produk ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const actual = actualCounts[item.id] ?? item.stock;
                    const diff = actual - item.stock;

                    return (
                      <tr key={item.id} className="hover:bg-zinc-50/70">
                        <td className="py-2.5 pr-3 pl-4 font-medium text-zinc-900">
                          <div>{item.name || item.type.typeName}</div>
                          {item.sku && (
                            <div className="font-mono text-[11px] font-normal text-zinc-400">
                              {item.sku}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <GradeBadge gradeName={item.grade.gradeName} />
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-medium text-zinc-600">
                          {item.stock} pcs
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            value={actualCounts[item.id] ?? item.stock}
                            onChange={(e) =>
                              handleActualCountChange(item.id, e.target.value)
                            }
                            className="tabular-nums h-8 w-24 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-xs font-semibold text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 pr-4 pl-3 text-right">
                          <span
                            className={`tabular-nums inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              diff === 0
                                ? "bg-emerald-50 text-emerald-700"
                                : diff < 0
                                ? "bg-rose-50 text-rose-700"
                                : "bg-blue-50 text-blue-700"
                            }`}
                          >
                            {diff === 0
                              ? "Pas (0)"
                              : diff < 0
                              ? `${diff} pcs`
                              : `+${diff} pcs`}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-100 bg-zinc-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-zinc-500">
              {reconcileStock
                ? "Menyimpan akan langsung menyamakan stok sistem dengan hitungan fisik."
                : "Hanya menyimpan log selisih tanpa mengubah stok sistem."}
            </span>
            <button
              type="submit"
              disabled={isSubmitting || items.length === 0}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {isSubmitting
                ? "Menyimpan Audit..."
                : reconcileStock
                ? "Simpan & Sinkronkan Stok"
                : "Simpan Laporan Audit"}
            </button>
          </div>
        </div>
      </form>

      {/* Past Checks */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-zinc-500" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Riwayat Sesi Stock Opname
          </h2>
        </div>

        {pastChecks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 py-10 text-center text-xs text-zinc-400">
            Belum ada sesi stock opname yang tercatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pastChecks.map((check) => {
              const discrepancyCount = check.stockCheckDetails.filter(
                (d) => d.difference !== 0
              ).length;

              return (
                <div
                  key={check.id}
                  className="rounded-xl border border-zinc-200/80 bg-white p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900">
                          Audit #{check.id}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {formatDate(check.checkedAt)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-zinc-500">
                        Pemeriksa:{" "}
                        <span className="font-medium text-zinc-700">
                          {check.checkedBy || "Anonim"}
                        </span>
                      </div>
                      {check.note && (
                        <div className="mt-1 text-xs text-zinc-500 italic">
                          &ldquo;{check.note}&rdquo;
                        </div>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        discrepancyCount === 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {discrepancyCount === 0
                        ? "100% Cocok"
                        : `${discrepancyCount} Selisih`}
                    </span>
                  </div>

                  <div className="mt-3 border-t border-zinc-100 pt-2.5 text-xs">
                    <div className="text-[11px] font-medium text-zinc-400">
                      Detail Selisih
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {check.stockCheckDetails
                        .filter((d) => d.difference !== 0)
                        .slice(0, 4)
                        .map((d) => (
                          <div
                            key={d.id}
                            className="flex justify-between text-zinc-600"
                          >
                            <span>
                              {d.item.name || d.item.type.typeName} ({d.item.grade.gradeName})
                            </span>
                            <span
                              className={`tabular-nums font-medium ${
                                d.difference < 0 ? "text-rose-600" : "text-blue-600"
                              }`}
                            >
                              {d.systemQty} &rarr; {d.actualQty} (
                              {d.difference > 0 ? `+${d.difference}` : d.difference})
                            </span>
                          </div>
                        ))}
                      {discrepancyCount === 0 && (
                        <div className="text-[11px] text-zinc-400">
                          Semua item sesuai dengan stok sistem.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
