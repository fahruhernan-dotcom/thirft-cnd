"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Boxes,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  ClipboardCheck,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  ScanBarcode,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { GradeBadge, StockStatusBadge } from "@/components/ui/Badge";

interface DashboardData {
  metrics: {
    totalStock: number;
    totalValuation: number;
    totalItemsCount: number;
    lowStockCount: number;
    todayRevenue: number;
    todayOrdersCount: number;
    allSalesCount: number;
    lastStockCheck: {
      id: number;
      checkedAt: string;
      checkedBy: string | null;
      discrepancyCount: number;
      totalItemsAudited: number;
    } | null;
  };
  lowStockItems: {
    id: number;
    name: string | null;
    sku: string | null;
    price: number;
    stock: number;
    type: { typeName: string };
    grade: { gradeName: string };
  }[];
  recentSales: {
    id: number;
    receiptNo: string | null;
    soldAt: string;
    total: number;
    paymentMethod: string;
    salesDetails: {
      id: number;
      qty: number;
      priceAtSale: number;
      item?: {
        name?: string | null;
        type: { typeName: string };
        grade: { gradeName: string };
      };
    }[];
  }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (res.ok) {
        setData(json);
      }
    } catch (err) {
      console.error("Dashboard error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (active && ok) setData(json);
      })
      .catch((err) => console.error("Dashboard error:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Ringkasan Operasional Toko
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
            Pemantauan stok pakaian, penjualan kasir harian, dan status audit fisik.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void fetchDashboard()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
          <Link
            href="/pos"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white shadow-2xs hover:bg-zinc-800"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Buka Kasir POS
          </Link>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">
              Total Fisik Pakaian
            </span>
            <div className="rounded-lg bg-zinc-100 p-2 text-zinc-600">
              <Boxes className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-zinc-900">
              {loading ? "..." : data?.metrics.totalStock ?? 0}
            </span>
            <span className="text-xs text-zinc-500">pcs</span>
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            Dari {data?.metrics.totalItemsCount ?? 0} item katalog aktif
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">
              Estimasi Nilai Jual Stok
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-zinc-900">
              {loading
                ? "..."
                : formatCurrency(data?.metrics.totalValuation ?? 0)}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            Potensi omzet seluruh barang tersedia
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">
              Penjualan Hari Ini
            </span>
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <ShoppingCart className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-zinc-900">
              {loading ? "..." : formatCurrency(data?.metrics.todayRevenue ?? 0)}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-zinc-400">
            {data?.metrics.todayOrdersCount ?? 0} transaksi berhasil hari ini
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">
              Stok Kritis &amp; Audit
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <ClipboardCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="tabular-nums text-2xl font-semibold tracking-tight text-amber-600">
              {loading ? "..." : data?.metrics.lowStockCount ?? 0}
            </span>
            <span className="text-xs text-zinc-500">item menipis</span>
          </div>
          <div className="mt-1.5 truncate text-xs text-zinc-400">
            {data?.metrics.lastStockCheck
              ? `Audit terakhir: ${formatDate(data.metrics.lastStockCheck.checkedAt)}`
              : "Belum ada riwayat audit fisik"}
          </div>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Aksi Cepat Operasional
          </h2>
          <p className="text-xs text-zinc-500">
            Akses alur kerja utama toko dari satu tempat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pos"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Transaksi Kasir
          </Link>
          <Link
            href="/inventory"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <PlusCircle className="h-3.5 w-3.5 text-zinc-500" />
            Buka Bal / Stok
          </Link>
          <Link
            href="/barcodes"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <ScanBarcode className="h-3.5 w-3.5 text-zinc-500" />
            Barcode Massal
          </Link>
          <Link
            href="/finance"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Wallet className="h-3.5 w-3.5 text-zinc-500" />
            Keuangan &amp; Profit
          </Link>
        </div>
      </div>

      {/* Two Column Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Low Stock Table */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5">
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-zinc-900">
                Peringatan Stok Menipis (&le; 5 pcs)
              </h3>
            </div>
            <Link
              href="/inventory"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Lihat Semua &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-100 text-zinc-400">
                <tr>
                  <th className="py-2 pr-3 font-medium">Produk</th>
                  <th className="px-2 py-2 font-medium">Grade</th>
                  <th className="px-2 py-2 text-right font-medium">Harga Jual</th>
                  <th className="py-2 pl-2 text-right font-medium">Sisa Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data?.lowStockItems && data.lowStockItems.length > 0 ? (
                  data.lowStockItems.slice(0, 6).map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/70">
                      <td className="py-2.5 pr-3 font-medium text-zinc-800">
                        {item.name || item.type.typeName}
                      </td>
                      <td className="px-2 py-2.5">
                        <GradeBadge gradeName={item.grade.gradeName} />
                      </td>
                      <td className="tabular-nums px-2 py-2.5 text-right text-zinc-600">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span className="tabular-nums font-medium text-zinc-800">
                            {item.stock} pcs
                          </span>
                          <StockStatusBadge stock={item.stock} />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-zinc-400">
                      Semua stok dalam batas aman (&gt; 5 pcs)
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Sales */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5">
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-zinc-900">
                Transaksi Kasir Terkini
              </h3>
            </div>
            <Link
              href="/pos"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Kasir Baru &rarr;
            </Link>
          </div>

          <div className="space-y-2.5">
            {data?.recentSales && data.recentSales.length > 0 ? (
              data.recentSales.map((sale) => (
                <div
                  key={sale.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50/50 px-3.5 py-2.5 hover:bg-zinc-50"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900">
                        {sale.receiptNo || `#${sale.id}`}
                      </span>
                      <span className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-500">
                        {sale.paymentMethod}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {formatDate(sale.soldAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {sale.salesDetails
                        .map(
                          (d) =>
                            `${d.qty}x ${d.item?.name || d.item?.type.typeName || "Produk"} (${d.item?.grade.gradeName || "-"})`
                        )
                        .join(", ")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabular-nums text-sm font-semibold text-zinc-900">
                      {formatCurrency(sale.total)}
                    </div>
                    <span className="text-[10px] font-medium text-emerald-600">
                      Lunas
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-zinc-400">
                Belum ada transaksi penjualan yang tercatat.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
