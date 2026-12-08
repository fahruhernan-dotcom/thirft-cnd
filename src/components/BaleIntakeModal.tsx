"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  PackageOpen,
  Tag,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";

interface ItemRef {
  id: number;
  sku: string | null;
  typeId: number;
  gradeId: number;
  price: number;
  stock: number;
}

interface TypeRef {
  id: number;
  typeName: string;
}

interface GradeRef {
  id: number;
  gradeName: string;
  sortOrder?: number;
  isDefault?: boolean;
}

interface SortLine {
  key: string;
  gradeId: number | null;
  gradeName: string;
  isDefault: boolean;
  existingStock: number;
  qty: string;
  sellingPrice: string;
}

interface BaleIntakeModalProps {
  open: boolean;
  onClose: () => void;
  types: TypeRef[];
  grades: GradeRef[];
  items: ItemRef[];
  existingBatchCount: number;
  onSuccess: (message: string) => void;
  onTypeAdded: (newType: TypeRef) => void;
}

function generateBatchCode(existingCount: number): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const seq = String(existingCount + 1).padStart(3, "0");
  return `BAL-${ym}-${seq}`;
}

export function BaleIntakeModal({
  open,
  onClose,
  types,
  grades,
  items,
  existingBatchCount,
  onSuccess,
  onTypeAdded,
}: BaleIntakeModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Batch info
  const [batchCode, setBatchCode] = useState("");
  const [baleCount, setBaleCount] = useState("1");
  const [costPerBale, setCostPerBale] = useState("4000000");
  const [totalCost, setTotalCost] = useState("4000000");
  const [openedAt, setOpenedAt] = useState("");
  const [note, setNote] = useState("");
  const [recordExpense, setRecordExpense] = useState(true);

  // Step 2: 1 Type
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const [newTypeName, setNewTypeName] = useState("");
  const [addingType, setAddingType] = useState(false);

  // Step 3: Sortir Grade lines
  const [lines, setLines] = useState<SortLine[]>([]);
  const [gradePopoverOpen, setGradePopoverOpen] = useState(false);
  const [customGradeInput, setCustomGradeInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep(1);
      setBatchCode(generateBatchCode(existingBatchCount));
      setBaleCount("1");
      setCostPerBale("4000000");
      setTotalCost("4000000");
      setOpenedAt(new Date().toISOString().slice(0, 10));
      setNote("");
      setRecordExpense(true);
      setSelectedTypeId(null);
      setLines([]);
      setErrorMsg(null);
    }
  }, [open, existingBatchCount]);

  // Two-way sync handlers
  const handleBaleCountChange = (val: string) => {
    setBaleCount(val);
    const count = Math.max(0, parseInt(val, 10) || 0);
    const perBale = parseFloat(costPerBale) || 0;
    if (count > 0 && perBale >= 0) {
      setTotalCost(String(Math.round(count * perBale)));
    }
  };

  const handleCostPerBaleChange = (val: string) => {
    setCostPerBale(val);
    const count = Math.max(1, parseInt(baleCount, 10) || 1);
    const perBale = parseFloat(val) || 0;
    setTotalCost(String(Math.round(count * perBale)));
  };

  const handleTotalCostChange = (val: string) => {
    setTotalCost(val);
    const count = Math.max(1, parseInt(baleCount, 10) || 1);
    const total = parseFloat(val) || 0;
    setCostPerBale(String(Math.round(total / count)));
  };

  const buildDefaultLinesForType = (typeId: number) => {
    const defaultGrades = grades
      .filter((g) => g.isDefault)
      .sort((a, b) => (a.sortOrder ?? 10) - (b.sortOrder ?? 10));

    const fallbackGrades =
      defaultGrades.length > 0 ? defaultGrades : grades.slice(0, 3);

    const initialLines: SortLine[] = fallbackGrades.map((g) => {
      const existing = items.find(
        (i) => i.typeId === typeId && i.gradeId === g.id && !i.sku
      );
      return {
        key: `grade-${g.id}`,
        gradeId: g.id,
        gradeName: g.gradeName,
        isDefault: Boolean(g.isDefault),
        existingStock: existing?.stock ?? 0,
        qty: "0",
        sellingPrice: existing ? String(existing.price) : "50000",
      };
    });

    setLines(initialLines);
  };

  const handleSelectType = (typeId: number) => {
    setSelectedTypeId(typeId);
    setErrorMsg(null);
    buildDefaultLinesForType(typeId);
    setStep(3);
  };

  const handleAddNewType = async () => {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    try {
      setAddingType(true);
      setErrorMsg(null);
      const res = await fetch("/api/types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typeName: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah jenis.");
      onTypeAdded(json.type);
      setNewTypeName("");
      handleSelectType(json.type.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menambah jenis");
    } finally {
      setAddingType(false);
    }
  };

  const availableExtraGrades = useMemo(() => {
    const usedNames = new Set(lines.map((l) => l.gradeName.toLowerCase()));
    return grades.filter((g) => !usedNames.has(g.gradeName.toLowerCase()));
  }, [grades, lines]);

  const addExistingGradeLine = (g: GradeRef) => {
    if (!selectedTypeId) return;
    if (
      lines.some(
        (l) => l.gradeName.toLowerCase() === g.gradeName.toLowerCase()
      )
    ) {
      return;
    }
    const existing = items.find(
      (i) => i.typeId === selectedTypeId && i.gradeId === g.id && !i.sku
    );
    setLines((prev) => [
      ...prev,
      {
        key: `grade-${g.id}`,
        gradeId: g.id,
        gradeName: g.gradeName,
        isDefault: false,
        existingStock: existing?.stock ?? 0,
        qty: "0",
        sellingPrice: existing ? String(existing.price) : "100000",
      },
    ]);
    setGradePopoverOpen(false);
  };

  const addCustomGradeLine = () => {
    const trimmed = customGradeInput.trim();
    if (!trimmed) return;
    if (lines.some((l) => l.gradeName.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`Grade "${trimmed}" sudah ada di daftar batch ini.`);
      return;
    }

    const matchedMaster = grades.find(
      (g) => g.gradeName.toLowerCase() === trimmed.toLowerCase()
    );
    if (matchedMaster) {
      addExistingGradeLine(matchedMaster);
      setCustomGradeInput("");
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        gradeId: null,
        gradeName: trimmed,
        isDefault: false,
        existingStock: 0,
        qty: "0",
        sellingPrice: "75000",
      },
    ]);
    setCustomGradeInput("");
    setGradePopoverOpen(false);
    setErrorMsg(null);
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const updateLine = (
    key: string,
    field: "qty" | "sellingPrice",
    value: string
  ) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, [field]: value } : l))
    );
  };

  // Live Summary Calculations
  const summary = useMemo(() => {
    const baleNum = Math.max(1, parseInt(baleCount, 10) || 1);
    const totalModal = Math.max(0, parseFloat(totalCost) || 0);

    const parsedLines = lines.map((l) => {
      const qty = Math.max(0, parseInt(l.qty, 10) || 0);
      const price = Math.max(0, parseFloat(l.sellingPrice) || 0);
      return { ...l, qtyNum: qty, priceNum: price };
    });

    const totalPcs = parsedLines.reduce((acc, l) => acc + l.qtyNum, 0);
    const avgPcsPerBale = baleNum > 0 ? totalPcs / baleNum : 0;
    const avgUnitCost = totalPcs > 0 ? totalModal / totalPcs : 0;
    const estimatedRevenue = parsedLines.reduce(
      (acc, l) => acc + l.qtyNum * l.priceNum,
      0
    );
    const estimatedProfit = estimatedRevenue - totalModal;
    const roiPercent =
      totalModal > 0 ? (estimatedProfit / totalModal) * 100 : 0;

    const composition = parsedLines
      .filter((l) => l.qtyNum > 0)
      .map((l) => ({
        name: l.gradeName,
        qty: l.qtyNum,
        pct: totalPcs > 0 ? Math.round((l.qtyNum / totalPcs) * 100) : 0,
      }));

    return {
      baleNum,
      totalModal,
      totalPcs,
      avgPcsPerBale,
      avgUnitCost,
      estimatedRevenue,
      estimatedProfit,
      roiPercent,
      composition,
    };
  }, [baleCount, totalCost, lines]);

  const selectedType = useMemo(
    () => types.find((t) => t.id === selectedTypeId) || null,
    [types, selectedTypeId]
  );

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!batchCode.trim()) {
      setErrorMsg("Kode batch bal wajib diisi.");
      return;
    }
    if (!selectedTypeId) {
      setErrorMsg("Pilih 1 jenis pakaian terlebih dahulu.");
      return;
    }
    if (summary.totalPcs <= 0) {
      setErrorMsg("Minimal 1 grade harus memiliki jumlah hasil sortir > 0 pcs.");
      return;
    }

    const payloadLines = lines
      .map((l) => ({
        gradeId: l.gradeId,
        newGradeName: l.gradeId ? null : l.gradeName,
        qty: Math.max(0, parseInt(l.qty, 10) || 0),
        sellingPrice: Math.max(0, parseFloat(l.sellingPrice) || 0),
      }))
      .filter((l) => l.qty > 0);

    try {
      setSubmitting(true);
      const res = await fetch("/api/bale-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchCode: batchCode.trim(),
          typeId: selectedTypeId,
          baleCount: summary.baleNum,
          costPerBale: Math.max(0, parseFloat(costPerBale) || 0),
          totalCost: summary.totalModal,
          openedAt: openedAt ? new Date(`${openedAt}T10:00:00`).toISOString() : new Date().toISOString(),
          note: note.trim(),
          recordExpense,
          lines: payloadLines,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan batch buka bal.");
      }

      onSuccess(
        `Batch ${batchCode} (${summary.baleNum} bal ${selectedType?.typeName}, ${summary.totalPcs} pcs) berhasil disimpan!`
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan batch buka bal."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-900/45 p-4 backdrop-blur-[1px]">
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <PackageOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Buka Multi-Bal &amp; Sortir Grade
              </h2>
              <p className="text-xs text-zinc-500">
                Catat modal bal, pilih 1 jenis pakaian, lalu sortir hasil per grade.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 border-b border-zinc-100 bg-zinc-50/70 px-6 py-2.5 text-xs">
          {[
            { num: 1, label: "1. Info & Modal Bal" },
            { num: 2, label: "2. Pilih Jenis Pakaian" },
            { num: 3, label: "3. Sortir Grade & Ringkasan" },
          ].map((s, idx) => (
            <React.Fragment key={s.num}>
              <button
                type="button"
                disabled={s.num > step && !(s.num === 3 && selectedTypeId)}
                onClick={() => {
                  if (s.num < step || (s.num === 3 && selectedTypeId)) {
                    setStep(s.num as 1 | 2 | 3);
                  }
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  step === s.num
                    ? "bg-zinc-900 text-white"
                    : step > s.num
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-zinc-400"
                }`}
              >
                {s.label}
              </button>
              {idx < 2 && <span className="text-zinc-300">/</span>}
            </React.Fragment>
          ))}
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6">
          {errorMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Kode Batch Bal
                  </label>
                  <input
                    type="text"
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 px-3 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Tanggal Buka Bal
                  </label>
                  <input
                    type="date"
                    value={openedAt}
                    onChange={(e) => setOpenedAt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Jumlah Bal Dibuka (1..N)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={baleCount}
                    onChange={(e) => handleBaleCountChange(e.target.value)}
                    className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 px-3 text-sm font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Modal per Bal (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    value={costPerBale}
                    onChange={(e) => handleCostPerBaleChange(e.target.value)}
                    className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 px-3 text-sm font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Total Modal Bal (Rp) — otomatis sinkron 2 arah
                </label>
                <input
                  type="number"
                  min="0"
                  step="50000"
                  value={totalCost}
                  onChange={(e) => handleTotalCostChange(e.target.value)}
                  className="tabular-nums h-10 w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-3 text-sm font-bold text-indigo-950 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Catatan / Supplier (Opsional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Misal: Bal Hoodie USA Grade Campur dari Supplier X"
                  className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs text-zinc-700">
                <input
                  type="checkbox"
                  checked={recordExpense}
                  onChange={(e) => setRecordExpense(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
                />
                <span>
                  Catat otomatis total modal bal sebagai pengeluaran{" "}
                  <strong>Kulakan Bal</strong> di modul Keuangan
                </span>
              </label>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600">
                Batch <span className="font-mono font-semibold text-zinc-900">{batchCode}</span> &bull;{" "}
                <strong className="text-zinc-900">{summary.baleNum} bal</strong> &bull; Total Modal{" "}
                <strong className="tabular-nums text-zinc-900">{formatCurrency(summary.totalModal)}</strong>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-zinc-700">
                  Pilih 1 Jenis Pakaian untuk {summary.baleNum} bal ini:
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {types.map((t) => {
                    const isSelected = selectedTypeId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectType(t.id)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-semibold transition-all ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                            : "border-zinc-200 bg-white text-zinc-800 hover:border-indigo-300 hover:bg-zinc-50"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Tag className="h-3.5 w-3.5 text-zinc-400" />
                          {t.typeName}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4">
                <label className="mb-1.5 block text-xs font-medium text-zinc-600">
                  Atau tambah jenis pakaian baru:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    placeholder="Contoh: Crewneck, Celana Cargo..."
                    className="h-9 flex-1 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={addingType || !newTypeName.trim()}
                    onClick={handleAddNewType}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {addingType ? "Menambah..." : "Tambah & Pilih"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs">
                <div className="text-zinc-700">
                  Batch <span className="font-mono font-semibold text-zinc-900">{batchCode}</span> &bull;{" "}
                  <strong>
                    {summary.baleNum} Bal {selectedType?.typeName}
                  </strong>{" "}
                  &bull; Modal{" "}
                  <strong className="tabular-nums text-zinc-900">
                    {formatCurrency(summary.totalModal)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Ganti Jenis
                </button>
              </div>

              {/* Sort Table */}
              <div className="overflow-hidden rounded-xl border border-zinc-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                    <tr>
                      <th className="py-2.5 pr-3 pl-4 font-medium">Grade</th>
                      <th className="px-3 py-2.5 text-right font-medium">Stok Lama</th>
                      <th className="px-3 py-2.5 text-right font-medium">Qty Hasil Sortir (pcs)</th>
                      <th className="px-3 py-2.5 text-right font-medium">Harga Jual / pcs (Rp)</th>
                      <th className="py-2.5 pr-4 pl-2 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {lines.map((line) => (
                      <tr key={line.key} className="hover:bg-zinc-50/50">
                        <td className="py-2.5 pr-3 pl-4 font-medium text-zinc-900">
                          {line.gradeName}
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right text-zinc-500">
                          {line.existingStock} pcs
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            value={line.qty}
                            onChange={(e) =>
                              updateLine(line.key, "qty", e.target.value)
                            }
                            className="tabular-nums h-8 w-24 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-xs font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            value={line.sellingPrice}
                            onChange={(e) =>
                              updateLine(line.key, "sellingPrice", e.target.value)
                            }
                            className="tabular-nums h-8 w-32 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-xs font-medium text-zinc-900 focus:border-indigo-500 focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 pr-4 pl-2 text-right">
                          {!line.isDefault ? (
                            <button
                              type="button"
                              onClick={() => removeLine(line.key)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="text-zinc-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="border-t border-zinc-100 bg-zinc-50/60 px-4 py-2.5">
                  <Popover open={gradePopoverOpen} onOpenChange={setGradePopoverOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <Plus className="h-3.5 w-3.5 text-indigo-600" />
                        Tambah Grade Lain (Grade S, Reject, Custom)
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72">
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold text-zinc-800">
                          Pilih Grade Tambahan
                        </div>
                        {availableExtraGrades.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {availableExtraGrades.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => addExistingGradeLine(g)}
                                className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                + {g.gradeName}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="border-t border-zinc-100 pt-2">
                          <div className="mb-1 text-[11px] text-zinc-500">
                            Atau buat grade baru:
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={customGradeInput}
                              onChange={(e) => setCustomGradeInput(e.target.value)}
                              placeholder="Misal: Head / Vintage"
                              className="h-8 flex-1 rounded-lg border border-zinc-200 px-2.5 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={addCustomGradeLine}
                              className="h-8 rounded-lg bg-zinc-900 px-2.5 text-xs font-medium text-white hover:bg-zinc-800"
                            >
                              Tambah
                            </button>
                          </div>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Live Summary Card */}
              <div
                className={`rounded-xl border p-4 ${
                  summary.totalPcs > 0 && summary.estimatedRevenue < summary.totalModal
                    ? "border-amber-300 bg-amber-50/50"
                    : "border-zinc-200 bg-zinc-50/60"
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900">
                    Ringkasan Kalkulasi Batch ({summary.baleNum} Bal)
                  </span>
                  {summary.totalPcs > 0 &&
                    summary.estimatedRevenue < summary.totalModal && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        Estimasi omzet masih di bawah modal
                      </span>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-zinc-500">Total Hasil Sortir</div>
                    <div className="tabular-nums mt-0.5 text-sm font-semibold text-zinc-900">
                      {summary.totalPcs} pcs
                    </div>
                    <div className="tabular-nums text-[11px] text-zinc-400">
                      {summary.avgPcsPerBale.toFixed(1)} pcs / bal
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">HPP Rata-rata / pcs</div>
                    <div className="tabular-nums mt-0.5 text-sm font-semibold text-zinc-900">
                      {formatCurrency(Math.round(summary.avgUnitCost))}
                    </div>
                    <div className="tabular-nums text-[11px] text-zinc-400">
                      Modal {formatCurrency(summary.totalModal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Estimasi Omzet</div>
                    <div className="tabular-nums mt-0.5 text-sm font-semibold text-indigo-700">
                      {formatCurrency(summary.estimatedRevenue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Estimasi Profit &amp; ROI</div>
                    <div
                      className={`tabular-nums mt-0.5 text-sm font-semibold ${
                        summary.estimatedProfit >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {formatCurrency(summary.estimatedProfit)}
                    </div>
                    <div className="tabular-nums text-[11px] text-zinc-500">
                      ROI {summary.roiPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {summary.composition.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-200/70 pt-2.5">
                    {summary.composition.map((c) => (
                      <span
                        key={c.name}
                        className="tabular-nums rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700"
                      >
                        {c.name}: {c.pct}% ({c.qty})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-zinc-100 px-6 py-3.5">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              Batal
            </button>

            {step === 1 && (
              <button
                type="button"
                onClick={() => {
                  if (!batchCode.trim()) {
                    setErrorMsg("Kode batch bal wajib diisi.");
                    return;
                  }
                  if ((parseInt(baleCount, 10) || 0) < 1) {
                    setErrorMsg("Jumlah bal minimal 1.");
                    return;
                  }
                  setErrorMsg(null);
                  setStep(2);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Pilih Jenis Pakaian
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {step === 2 && selectedTypeId && (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Lanjut ke Sortir Grade
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={submitting || summary.totalPcs <= 0}
                onClick={handleSubmit}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {submitting ? "Menyimpan..." : "Simpan Batch Bal"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
