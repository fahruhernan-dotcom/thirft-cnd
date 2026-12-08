"use client";

import { useEffect, useState, useMemo } from "react";
import {
  PlusCircle,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Image as ImageIcon,
  ScanBarcode,
  PackageOpen,
  History,
  Boxes,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import { GradeBadge, StockStatusBadge } from "@/components/ui/Badge";
import { BaleIntakeModal } from "@/components/BaleIntakeModal";
import {
  BarcodePrintSheet,
  PrintableBarcodeItem,
} from "@/components/BarcodePrintSheet";
import { Printer } from "lucide-react";

interface Item {
  id: number;
  sku: string | null;
  barcode: string | null;
  typeId: number;
  gradeId: number;
  name: string | null;
  imageUrl: string | null;
  costPrice: number;
  price: number;
  stock: number;
  type: { id: number; typeName: string };
  grade: { id: number; gradeName: string };
}

interface TypeEntity {
  id: number;
  typeName: string;
}

interface GradeEntity {
  id: number;
  gradeName: string;
  sortOrder?: number;
  isDefault?: boolean;
}

interface BaleBatchHistory {
  id: number;
  batchCode: string;
  typeId: number;
  typeName: string;
  baleCount: number;
  costPerBale: number;
  totalCost: number;
  totalPcs: number;
  avgUnitCost: number;
  avgPcsPerBale: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  openedAt: string;
  note: string | null;
  sortItems: {
    id: number;
    gradeName: string;
    qty: number;
    sellingPrice: number;
  }[];
}

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState<"catalog" | "bales">("catalog");
  const [items, setItems] = useState<Item[]>([]);
  const [types, setTypes] = useState<TypeEntity[]>([]);
  const [grades, setGrades] = useState<GradeEntity[]>([]);
  const [batches, setBatches] = useState<BaleBatchHistory[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedGrade, setSelectedGrade] = useState<string>("all");

  // Multi-Bale Stepper Modal
  const [isBaleModalOpen, setIsBaleModalOpen] = useState(false);

  // Quick Single Barcode Print Modal
  const [printItems, setPrintItems] = useState<PrintableBarcodeItem[]>([]);

  // Quick Add-only Stock Intake Modal State (for individual row quick +)
  const [isIntakeOpen, setIsIntakeOpen] = useState(false);
  const [selectedItemForIntake, setSelectedItemForIntake] = useState<Item | null>(null);
  const [intakeQty, setIntakeQty] = useState<string>("10");
  const [intakePrice, setIntakePrice] = useState<string>("");
  const [intakeNote, setIntakeNote] = useState<string>("");
  const [intakeLoading, setIntakeLoading] = useState(false);

  // New Combination Modal State
  const [isNewItemOpen, setIsNewItemOpen] = useState(false);
  const [newTypeId, setNewTypeId] = useState<string>("");
  const [newGradeId, setNewGradeId] = useState<string>("");
  const [newPrice, setNewPrice] = useState<string>("50000");
  const [newInitialStock, setNewInitialStock] = useState<string>("10");
  const [newItemLoading, setNewItemLoading] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchAll = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const [itemsRes, balesRes] = await Promise.all([
        fetch("/api/items"),
        fetch("/api/bale-intake"),
      ]);
      const itemsJson = await itemsRes.json();
      const balesJson = await balesRes.json();

      if (itemsRes.ok) {
        setItems(itemsJson.items || []);
        setTypes(itemsJson.types || []);
        setGrades(itemsJson.grades || []);
      }
      if (balesRes.ok) {
        setBatches(balesJson.batches || []);
      }
    } catch (err) {
      console.error("Failed to load inventory:", err);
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
      fetch("/api/bale-intake").then((res) =>
        res.json().then((json) => ({ ok: res.ok, json }))
      ),
    ])
      .then(([itemsRes, balesRes]) => {
        if (!active) return;
        if (itemsRes.ok) {
          setItems(itemsRes.json.items || []);
          setTypes(itemsRes.json.types || []);
          setGrades(itemsRes.json.grades || []);
        }
        if (balesRes.ok) {
          setBatches(balesRes.json.batches || []);
        }
      })
      .catch((err) => console.error("Failed to load inventory:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchType =
        selectedType === "all" || item.type.typeName === selectedType;
      const matchGrade =
        selectedGrade === "all" || item.grade.gradeName === selectedGrade;
      const matchSearch =
        !q ||
        item.type.typeName.toLowerCase().includes(q) ||
        item.grade.gradeName.toLowerCase().includes(q) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.sku && item.sku.toLowerCase().includes(q)) ||
        (item.barcode && item.barcode.toLowerCase().includes(q));
      return matchType && matchGrade && matchSearch;
    });
  }, [items, selectedType, selectedGrade, search]);

  const openIntakeForm = (item: Item) => {
    setSelectedItemForIntake(item);
    setIntakeQty("10");
    setIntakePrice(item.price.toString());
    setIntakeNote("");
    setIsIntakeOpen(true);
  };

  const handleStockIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForIntake) return;

    const qtyNum = parseInt(intakeQty, 10);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setStatusMsg({
        type: "error",
        text: "Jumlah tambah stok harus lebih dari 0 pcs.",
      });
      return;
    }

    try {
      setIntakeLoading(true);
      const res = await fetch("/api/stock-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: selectedItemForIntake.id,
          qty: qtyNum,
          price: intakePrice ? parseFloat(intakePrice) : undefined,
          note: intakeNote,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memperbarui stok.");
      }

      setStatusMsg({
        type: "success",
        text: `Stok ${selectedItemForIntake.name || selectedItemForIntake.type.typeName} (${selectedItemForIntake.grade.gradeName}) bertambah: ${json.previousStock} → ${json.newStock} pcs.`,
      });
      setIsIntakeOpen(false);
      fetchAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setStatusMsg({ type: "error", text: msg });
    } finally {
      setIntakeLoading(false);
    }
  };

  const handleCreateNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeId || !newGradeId || !newPrice) {
      setStatusMsg({
        type: "error",
        text: "Pilih jenis, grade, dan isi harga jual.",
      });
      return;
    }

    try {
      setNewItemLoading(true);
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          typeId: parseInt(newTypeId, 10),
          gradeId: parseInt(newGradeId, 10),
          price: parseFloat(newPrice),
          stock: parseInt(newInitialStock || "0", 10),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan kombinasi.");
      }

      setStatusMsg({
        type: "success",
        text: "Kombinasi produk berhasil ditambahkan ke katalog.",
      });
      setIsNewItemOpen(false);
      fetchAll();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setStatusMsg({ type: "error", text: msg });
    } finally {
      setNewItemLoading(false);
    }
  };

  const typeFilterOptions = useMemo(
    () => [
      { value: "all", label: "Semua Jenis" },
      ...types.map((t) => ({ value: t.typeName, label: t.typeName })),
    ],
    [types]
  );

  const gradeFilterOptions = useMemo(
    () => [
      { value: "all", label: "Semua Grade" },
      ...grades.map((g) => ({ value: g.gradeName, label: g.gradeName })),
    ],
    [grades]
  );

  const itemSelectOptions = useMemo(
    () =>
      items.map((i) => ({
        value: i.id.toString(),
        label: `${i.name || i.type.typeName} • ${i.grade.gradeName} (Stok: ${i.stock} pcs)`,
      })),
    [items]
  );

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Katalog &amp; Manajemen Stok
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
            Buka multi-bal pakaian, kelola sortir grade, HPP rata-rata, dan pantau stok.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsBaleModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
          >
            <PackageOpen className="h-3.5 w-3.5" />
            Buka Bal / Input Stok
          </button>
          <button
            onClick={() => {
              setNewTypeId(types[0]?.id.toString() || "");
              setNewGradeId(grades[0]?.id.toString() || "");
              setIsNewItemOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-50"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-600" />
            Tambah Kombinasi
          </button>
        </div>
      </div>

      {/* Status Banner */}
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

      {/* Tabs */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-zinc-200/80 bg-zinc-100/70 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
              activeTab === "catalog"
                ? "bg-white text-zinc-900 shadow-2xs"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            Katalog Stok ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bales")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
              activeTab === "bales"
                ? "bg-white text-zinc-900 shadow-2xs"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Riwayat Buka Bal ({batches.length})
          </button>
        </div>
      </div>

      {activeTab === "catalog" ? (
        <>
          {/* Filter Toolbar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={selectedType}
                onValueChange={setSelectedType}
                options={typeFilterOptions}
                placeholder="Semua Jenis"
                className="w-36"
              />
              <Select
                value={selectedGrade}
                onValueChange={setSelectedGrade}
                options={gradeFilterOptions}
                placeholder="Semua Grade"
                className="w-36"
              />
              <button
                onClick={() => void fetchAll()}
                disabled={loading}
                title="Muat ulang"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, SKU, barcode, jenis..."
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-800 placeholder-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>
          </div>

          {/* Catalog Table */}
          <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-zinc-500">
                  <tr>
                    <th className="py-2.5 pr-3 pl-4 font-medium">Produk</th>
                    <th className="px-3 py-2.5 font-medium">Jenis &amp; Grade</th>
                    <th className="px-3 py-2.5 text-right font-medium">HPP (Modal)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Harga Jual</th>
                    <th className="px-3 py-2.5 text-right font-medium">Stok</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="py-2.5 pr-4 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-zinc-400">
                        Memuat data katalog...
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-zinc-400">
                        Tidak ada produk yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-zinc-50/70"
                      >
                        <td className="py-2.5 pr-3 pl-4">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt={item.name || item.type.typeName}
                                className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-400">
                                <ImageIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-medium text-zinc-900">
                                {item.name || `${item.type.typeName} (${item.grade.gradeName})`}
                              </div>
                              {item.sku || item.barcode ? (
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                                  <ScanBarcode className="h-3 w-3" />
                                  <span className="font-mono">
                                    {item.sku || item.barcode}
                                  </span>
                                </div>
                              ) : (
                                <div className="mt-0.5 text-[11px] text-zinc-400">
                                  Stok kategori umum
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-zinc-800">
                              {item.type.typeName}
                            </span>
                            <GradeBadge gradeName={item.grade.gradeName} />
                          </div>
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right text-zinc-500">
                          {formatCurrency(item.costPrice)}
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-medium text-zinc-900">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-zinc-900">
                          {item.stock} pcs
                        </td>
                        <td className="px-3 py-2.5">
                          <StockStatusBadge stock={item.stock} />
                        </td>
                    <td className="py-2.5 pr-4 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(item.barcode || item.sku) && (
                          <button
                            type="button"
                            onClick={() => setPrintItems([item])}
                            title="Cetak Label Barcode"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            <Printer className="h-3 w-3 text-indigo-600" />
                            Barcode
                          </button>
                        )}
                        <button
                          onClick={() => openIntakeForm(item)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          <PlusCircle className="h-3 w-3 text-emerald-600" />
                          Tambah Stok
                        </button>
                      </div>
                    </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* RIWAYAT BUKA BAL TAB */
        <div className="space-y-3">
          {batches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 py-14 text-center text-xs text-zinc-400">
              Belum ada riwayat buka bal. Klik &ldquo;Buka Bal / Input Stok&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {batches.map((batch) => (
                <div
                  key={batch.id}
                  className="rounded-xl border border-zinc-200/80 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-900">
                          {batch.batchCode}
                        </span>
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {batch.baleCount} Bal {batch.typeName}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-400">
                        Dibuka {formatDate(batch.openedAt)}
                      </div>
                      {batch.note && (
                        <div className="mt-1 text-xs text-zinc-600">
                          {batch.note}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums text-xs font-semibold text-zinc-900">
                        {batch.totalPcs} pcs
                      </div>
                      <div className="tabular-nums text-[11px] text-zinc-400">
                        {batch.avgPcsPerBale.toFixed(1)} pcs/bal
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 p-2.5 text-xs">
                    <div>
                      <div className="text-[11px] text-zinc-400">Modal Bal</div>
                      <div className="tabular-nums font-semibold text-zinc-800">
                        {formatCurrency(batch.totalCost)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-zinc-400">HPP / pcs</div>
                      <div className="tabular-nums font-semibold text-zinc-800">
                        {formatCurrency(batch.avgUnitCost)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-zinc-400">Est. Profit</div>
                      <div
                        className={`tabular-nums font-semibold ${
                          batch.estimatedProfit >= 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {formatCurrency(batch.estimatedProfit)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {batch.sortItems.map((si) => (
                      <span
                        key={si.id}
                        className="tabular-nums rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-700"
                      >
                        {si.gradeName}: <strong>{si.qty}</strong> pcs &bull;{" "}
                        {formatCurrency(si.sellingPrice)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MULTI-BALE ONBOARDING MODAL */}
      {isBaleModalOpen && (
        <BaleIntakeModal
          open={isBaleModalOpen}
          onClose={() => setIsBaleModalOpen(false)}
          types={types}
          grades={grades}
          items={items}
          existingBatchCount={batches.length}
          onSuccess={(msg) => {
            setStatusMsg({ type: "success", text: msg });
            fetchAll();
          }}
          onTypeAdded={(newType) => {
            setTypes((prev) =>
              prev.some((t) => t.id === newType.id) ? prev : [...prev, newType]
            );
          }}
        />
      )}

      {/* QUICK ADD-ONLY STOCK INTAKE MODAL */}
      {isIntakeOpen && selectedItemForIntake && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Tambah Stok Satuan
                </h3>
                <p className="text-xs text-zinc-500">
                  Menambahkan stok masuk (+) ke produk terpilih.
                </p>
              </div>
              <button
                onClick={() => setIsIntakeOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleStockIntakeSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Produk Target
                </label>
                <Select
                  value={selectedItemForIntake.id.toString()}
                  onValueChange={(val) => {
                    const found = items.find((i) => i.id === parseInt(val, 10));
                    if (found) {
                      setSelectedItemForIntake(found);
                      setIntakePrice(found.price.toString());
                    }
                  }}
                  options={itemSelectOptions}
                  className="w-full"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Jumlah Ditambahkan (pcs)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={intakeQty}
                  onChange={(e) => setIntakeQty(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
                <div className="mt-1.5 text-[11px] text-zinc-500">
                  Stok saat ini:{" "}
                  <span className="tabular-nums font-medium">
                    {selectedItemForIntake.stock}
                  </span>{" "}
                  &rarr; Estimasi setelah simpan:{" "}
                  <span className="tabular-nums font-semibold text-emerald-700">
                    {selectedItemForIntake.stock + (parseInt(intakeQty, 10) || 0)} pcs
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Penyesuaian Harga Jual Satuan (Rp)
                </label>
                <input
                  type="number"
                  step="1000"
                  min="0"
                  value={intakePrice}
                  onChange={(e) => setIntakePrice(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Catatan Sumber Stok
                </label>
                <input
                  type="text"
                  placeholder="Misal: Tambahan sortir bal baru"
                  value={intakeNote}
                  onChange={(e) => setIntakeNote(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsIntakeOpen(false)}
                  className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={intakeLoading}
                  className="h-9 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {intakeLoading ? "Menyimpan..." : "Simpan Stok Masuk"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW COMBINATION MODAL */}
      {isNewItemOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-semibold text-zinc-900">
              Tambah Kombinasi Pakaian Baru
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500">
              Buat kombinasi baru antara jenis pakaian dan grade.
            </p>

            <form onSubmit={handleCreateNewItem} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Jenis Pakaian
                </label>
                <Select
                  value={newTypeId}
                  onValueChange={setNewTypeId}
                  options={types.map((t) => ({
                    value: t.id.toString(),
                    label: t.typeName,
                  }))}
                  placeholder="Pilih jenis..."
                  className="w-full"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Grade
                </label>
                <Select
                  value={newGradeId}
                  onValueChange={setNewGradeId}
                  options={grades.map((g) => ({
                    value: g.id.toString(),
                    label: g.gradeName,
                  }))}
                  placeholder="Pilih grade..."
                  className="w-full"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Harga Jual Satuan (Rp)
                </label>
                <input
                  type="number"
                  step="1000"
                  min="0"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Stok Awal (pcs)
                </label>
                <input
                  type="number"
                  min="0"
                  value={newInitialStock}
                  onChange={(e) => setNewInitialStock(e.target.value)}
                  className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsNewItemOpen(false)}
                  className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={newItemLoading}
                  className="h-9 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {newItemLoading ? "Menyimpan..." : "Simpan Kombinasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>

      <BarcodePrintSheet
        open={printItems.length > 0}
        onClose={() => setPrintItems([])}
        items={printItems}
      />
    </div>
  );
}
