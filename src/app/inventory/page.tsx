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
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import { GradeBadge, StockStatusBadge } from "@/components/ui/Badge";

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

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [types, setTypes] = useState<TypeEntity[]>([]);
  const [grades, setGrades] = useState<GradeEntity[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedGrade, setSelectedGrade] = useState<string>("all");

  // Add-only Stock Intake Modal State (overwrite/set mode removed per Revisi 1)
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

  const fetchCatalog = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/items");
      const json = await res.json();
      if (res.ok) {
        setItems(json.items || []);
        setTypes(json.types || []);
        setGrades(json.grades || []);
      }
    } catch (err) {
      console.error("Failed to load catalog:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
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
      fetchCatalog();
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
      fetchCatalog();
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
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Katalog &amp; Manajemen Stok
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
            Kelola produk per jenis, grade, HPP rata-rata, harga jual, dan stok masuk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              if (items.length > 0) openIntakeForm(items[0]);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white shadow-2xs hover:bg-zinc-800"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Input Stok Masuk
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
            onClick={fetchCatalog}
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
                      <button
                        onClick={() => openIntakeForm(item)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <PlusCircle className="h-3 w-3 text-emerald-600" />
                        Tambah Stok
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD-ONLY STOCK INTAKE MODAL */}
      {isIntakeOpen && selectedItemForIntake && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Tambah Stok Masuk
                </h3>
                <p className="text-xs text-zinc-500">
                  Menambahkan stok masuk (+) secara aman tanpa menimpa stok.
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
                  Stok saat ini: <span className="tabular-nums font-medium">{selectedItemForIntake.stock}</span> &rarr;{" "}
                  Estimasi setelah simpan:{" "}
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
  );
}
