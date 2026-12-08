"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  UploadCloud,
  ScanBarcode,
  Printer,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Plus,
  Image as ImageIcon,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatCurrency } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import { GradeBadge } from "@/components/ui/Badge";
import { BarcodeSvg } from "@/components/BarcodeSvg";
import {
  BarcodePrintSheet,
  PrintableBarcodeItem,
} from "@/components/BarcodePrintSheet";

interface TypeEntity {
  id: number;
  typeName: string;
}

interface GradeEntity {
  id: number;
  gradeName: string;
}

interface CatalogItem {
  id: number;
  sku: string | null;
  barcode: string | null;
  name: string | null;
  imageUrl: string | null;
  costPrice: number;
  price: number;
  stock: number;
  typeId: number;
  gradeId: number;
  type: TypeEntity;
  grade: GradeEntity;
}

interface DraftRow {
  tempId: string;
  imageUrl: string | null;
  name: string;
  typeId: string;
  gradeId: string;
  sku: string;
  barcode: string;
  costPrice: string;
  price: string;
  stock: string;
}

function makeDraftCode(index: number): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `THF-${ym}-${String(index + 1).padStart(3, "0")}${rand}`;
}

export default function BarcodesPage() {
  const [types, setTypes] = useState<TypeEntity[]>([]);
  const [grades, setGrades] = useState<GradeEntity[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Batch Defaults
  const [defaultTypeId, setDefaultTypeId] = useState<string>("");
  const [defaultGradeId, setDefaultGradeId] = useState<string>("");
  const [defaultCostPrice, setDefaultCostPrice] = useState<string>("50000");
  const [defaultPrice, setDefaultPrice] = useState<string>("125000");

  // Upload & Drafts
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [savingDrafts, setSavingDrafts] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Selection for Printing
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchData = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const res = await fetch("/api/items");
      const json = await res.json();
      if (res.ok) {
        const fetchedTypes: TypeEntity[] = json.types || [];
        const fetchedGrades: GradeEntity[] = json.grades || [];
        const fetchedItems: CatalogItem[] = json.items || [];
        setTypes(fetchedTypes);
        setGrades(fetchedGrades);
        setCatalogItems(fetchedItems);

        if (!defaultTypeId && fetchedTypes.length > 0) {
          setDefaultTypeId(fetchedTypes[0].id.toString());
        }
        if (!defaultGradeId && fetchedGrades.length > 0) {
          const gradeA = fetchedGrades.find((g) =>
            g.gradeName.toLowerCase().includes("a")
          );
          setDefaultGradeId((gradeA || fetchedGrades[0]).id.toString());
        }
      }
    } catch (err) {
      console.error("Failed to fetch barcode catalog:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/items")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active || !ok) return;
        const fetchedTypes: TypeEntity[] = json.types || [];
        const fetchedGrades: GradeEntity[] = json.grades || [];
        const fetchedItems: CatalogItem[] = json.items || [];
        setTypes(fetchedTypes);
        setGrades(fetchedGrades);
        setCatalogItems(fetchedItems);
        if (fetchedTypes.length > 0) {
          setDefaultTypeId((prev) => prev || fetchedTypes[0].id.toString());
        }
        if (fetchedGrades.length > 0) {
          const gradeA = fetchedGrades.find((g) =>
            g.gradeName.toLowerCase().includes("a")
          );
          setDefaultGradeId(
            (prev) => prev || (gradeA || fetchedGrades[0]).id.toString()
          );
        }
      })
      .catch((err) => console.error("Failed to fetch barcode catalog:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const barcodeItems = useMemo(
    () => catalogItems.filter((item) => Boolean(item.barcode || item.sku)),
    [catalogItems]
  );

  const uploadFilesToSupabase = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (imageFiles.length === 0) {
      setStatusMsg({
        type: "error",
        text: "Pilih minimal 1 file gambar (JPG, PNG, WEBP).",
      });
      return;
    }

    setStatusMsg(null);
    setUploading(true);
    setUploadProgress({ done: 0, total: imageFiles.length });

    const newDrafts: DraftRow[] = [];
    const fallbackTypeId = defaultTypeId || types[0]?.id.toString() || "";
    const fallbackGradeId = defaultGradeId || grades[0]?.id.toString() || "";
    const fallbackTypeName =
      types.find((t) => t.id.toString() === fallbackTypeId)?.typeName || "Produk";

    try {
      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `products/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from("product-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadErr) {
          throw new Error(
            `Gagal upload "${file.name}": ${uploadErr.message}`
          );
        }

        const { data: urlData } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        const cleanFileName = file.name
          .replace(/\.[^/.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim();
        const code = makeDraftCode(drafts.length + i);

        newDrafts.push({
          tempId: `${Date.now()}-${i}-${Math.random()}`,
          imageUrl: urlData.publicUrl,
          name: cleanFileName || `${fallbackTypeName} #${drafts.length + i + 1}`,
          typeId: fallbackTypeId,
          gradeId: fallbackGradeId,
          sku: code,
          barcode: code,
          costPrice: defaultCostPrice || "0",
          price: defaultPrice || "100000",
          stock: "1",
        });

        setUploadProgress({ done: i + 1, total: imageFiles.length });
      }

      setDrafts((prev) => [...prev, ...newDrafts]);
      setStatusMsg({
        type: "success",
        text: `${newDrafts.length} foto berhasil diunggah dan dibuatkan SKU & Barcode otomatis.`,
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mengunggah foto.",
      });
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const addEmptyDraftRow = () => {
    const fallbackTypeId = defaultTypeId || types[0]?.id.toString() || "";
    const fallbackGradeId = defaultGradeId || grades[0]?.id.toString() || "";
    const fallbackTypeName =
      types.find((t) => t.id.toString() === fallbackTypeId)?.typeName || "Produk";
    const code = makeDraftCode(drafts.length);

    setDrafts((prev) => [
      ...prev,
      {
        tempId: `${Date.now()}-${Math.random()}`,
        imageUrl: null,
        name: `${fallbackTypeName} #${prev.length + 1}`,
        typeId: fallbackTypeId,
        gradeId: fallbackGradeId,
        sku: code,
        barcode: code,
        costPrice: defaultCostPrice || "0",
        price: defaultPrice || "100000",
        stock: "1",
      },
    ]);
  };

  const applyDefaultsToAllDrafts = () => {
    setDrafts((prev) =>
      prev.map((row) => ({
        ...row,
        typeId: defaultTypeId || row.typeId,
        gradeId: defaultGradeId || row.gradeId,
        costPrice: defaultCostPrice,
        price: defaultPrice,
      }))
    );
  };

  const updateDraft = (tempId: string, field: keyof DraftRow, value: string) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, [field]: value } : d))
    );
  };

  const removeDraft = (tempId: string) => {
    setDrafts((prev) => prev.filter((d) => d.tempId !== tempId));
  };

  const handleSaveDrafts = async () => {
    if (drafts.length === 0) return;
    setStatusMsg(null);

    try {
      setSavingDrafts(true);
      const res = await fetch("/api/products/bulk-barcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: drafts.map((d) => ({
            imageUrl: d.imageUrl,
            name: d.name.trim() || null,
            typeId: Number(d.typeId),
            gradeId: Number(d.gradeId),
            costPrice: Math.max(0, Number(d.costPrice) || 0),
            price: Math.max(0, Number(d.price) || 0),
            stock: Math.max(1, Number(d.stock) || 1),
            sku: d.sku.trim(),
            barcode: d.barcode.trim(),
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan produk barcode.");
      }

      const createdIds: number[] = (json.items || []).map(
        (it: CatalogItem) => it.id
      );

      setDrafts([]);
      await fetchData();
      setSelectedIds(createdIds);
      setStatusMsg({
        type: "success",
        text: `${createdIds.length} produk ber-barcode berhasil disimpan ke katalog dan siap dicetak!`,
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan produk.",
      });
    } finally {
      setSavingDrafts(false);
    }
  };

  const toggleSelectId = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === barcodeItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(barcodeItems.map((i) => i.id));
    }
  };

  const selectedPrintableItems: PrintableBarcodeItem[] = useMemo(
    () => barcodeItems.filter((i) => selectedIds.includes(i.id)),
    [barcodeItems, selectedIds]
  );

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
              Upload Foto &amp; Barcode Massal
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
              Unggah banyak foto sekaligus untuk membuat kode produk (SKU), barcode Code128, dan cetak stiker label.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addEmptyDraftRow}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Baris Manual
            </button>
            <button
              type="button"
              disabled={selectedPrintableItems.length === 0}
              onClick={() => setIsPrintOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Label ({selectedPrintableItems.length})
            </button>
          </div>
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

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              uploadFilesToSupabase(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/50"
              : "border-zinc-200 bg-zinc-50/50 hover:border-indigo-300 hover:bg-zinc-50"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                uploadFilesToSupabase(e.target.files);
                e.target.value = "";
              }
            }}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div className="mt-3 text-sm font-semibold text-zinc-900">
            {uploading && uploadProgress
              ? `Mengunggah ke Supabase Storage (${uploadProgress.done}/${uploadProgress.total})...`
              : "Tarik & lepas banyak foto produk di sini, atau klik untuk memilih"}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Mendukung multi-upload JPG, PNG, WEBP. Setiap foto otomatis mendapat SKU &amp; Barcode unik.
          </p>
        </div>

        {/* Batch Defaults Bar */}
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Pengaturan Default Massal (Untuk Foto Baru / Terapkan ke Semua Draft)
            </div>
            {drafts.length > 0 && (
              <button
                type="button"
                onClick={applyDefaultsToAllDrafts}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
              >
                Terapkan ke Semua Draft ({drafts.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                Jenis Pakaian
              </label>
              <Select
                value={defaultTypeId}
                onValueChange={setDefaultTypeId}
                options={types.map((t) => ({
                  value: t.id.toString(),
                  label: t.typeName,
                }))}
                placeholder="Pilih jenis..."
                className="w-full"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                Grade
              </label>
              <Select
                value={defaultGradeId}
                onValueChange={setDefaultGradeId}
                options={grades.map((g) => ({
                  value: g.id.toString(),
                  label: g.gradeName,
                }))}
                placeholder="Pilih grade..."
                className="w-full"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                HPP / Modal (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={defaultCostPrice}
                onChange={(e) => setDefaultCostPrice(e.target.value)}
                className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                Harga Jual (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={defaultPrice}
                onChange={(e) => setDefaultPrice(e.target.value)}
                className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Draft Queue Table */}
        {drafts.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-indigo-200/80 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-100 bg-indigo-50/40 px-4 py-3">
              <div className="text-xs font-semibold text-zinc-900">
                Draft Produk Siap Simpan ({drafts.length} item)
              </div>
              <button
                type="button"
                disabled={savingDrafts}
                onClick={handleSaveDrafts}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {savingDrafts ? "Menyimpan..." : "Simpan ke Katalog"}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200/80 bg-zinc-50 text-zinc-500">
                  <tr>
                    <th className="py-2.5 pr-3 pl-4 font-medium">Foto &amp; Nama Produk</th>
                    <th className="px-2 py-2.5 font-medium">Jenis</th>
                    <th className="px-2 py-2.5 font-medium">Grade</th>
                    <th className="px-2 py-2.5 font-medium">Preview Barcode</th>
                    <th className="px-2 py-2.5 text-right font-medium">HPP</th>
                    <th className="px-2 py-2.5 text-right font-medium">Harga Jual</th>
                    <th className="px-2 py-2.5 text-right font-medium">Stok</th>
                    <th className="py-2.5 pr-4 pl-2 text-right font-medium">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {drafts.map((row) => (
                    <tr key={row.tempId}>
                      <td className="py-2.5 pr-3 pl-4">
                        <div className="flex items-center gap-2.5">
                          {row.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.imageUrl}
                              alt={row.name}
                              className="h-10 w-10 shrink-0 rounded-lg border border-zinc-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-400">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) =>
                              updateDraft(row.tempId, "name", e.target.value)
                            }
                            className="h-8 w-40 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-900 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <Select
                          value={row.typeId}
                          onValueChange={(v) =>
                            updateDraft(row.tempId, "typeId", v)
                          }
                          options={types.map((t) => ({
                            value: t.id.toString(),
                            label: t.typeName,
                          }))}
                          className="w-28"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <Select
                          value={row.gradeId}
                          onValueChange={(v) =>
                            updateDraft(row.tempId, "gradeId", v)
                          }
                          options={grades.map((g) => ({
                            value: g.id.toString(),
                            label: g.gradeName,
                          }))}
                          className="w-28"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <BarcodeSvg
                          value={row.barcode}
                          height={28}
                          width={1.1}
                          fontSize={9}
                        />
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={row.costPrice}
                          onChange={(e) =>
                            updateDraft(row.tempId, "costPrice", e.target.value)
                          }
                          className="tabular-nums h-8 w-24 rounded-lg border border-zinc-200 px-2 text-right text-xs"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={row.price}
                          onChange={(e) =>
                            updateDraft(row.tempId, "price", e.target.value)
                          }
                          className="tabular-nums h-8 w-24 rounded-lg border border-zinc-200 px-2 text-right text-xs font-semibold"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <input
                          type="number"
                          min="1"
                          value={row.stock}
                          onChange={(e) =>
                            updateDraft(row.tempId, "stock", e.target.value)
                          }
                          className="tabular-nums h-8 w-16 rounded-lg border border-zinc-200 px-2 text-right text-xs"
                        />
                      </td>
                      <td className="py-2.5 pr-4 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeDraft(row.tempId)}
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Saved Barcode Items Catalog */}
        <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <ScanBarcode className="h-4 w-4 text-indigo-600" />
              <h2 className="text-xs font-semibold text-zinc-900">
                Daftar Produk Ber-Barcode ({barcodeItems.length})
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchData()}
                disabled={loading}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                Segarkan
              </button>
              <button
                type="button"
                disabled={selectedPrintableItems.length === 0}
                onClick={() => setIsPrintOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Label Massal ({selectedPrintableItems.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-zinc-500">
                <tr>
                  <th className="w-10 py-2.5 pl-4">
                    <input
                      type="checkbox"
                      checked={
                        barcodeItems.length > 0 &&
                        selectedIds.length === barcodeItems.length
                      }
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
                    />
                  </th>
                  <th className="py-2.5 pr-3 font-medium">Produk</th>
                  <th className="px-3 py-2.5 font-medium">Jenis &amp; Grade</th>
                  <th className="px-3 py-2.5 font-medium">Barcode Code128</th>
                  <th className="px-3 py-2.5 text-right font-medium">Harga Jual</th>
                  <th className="py-2.5 pr-4 pl-3 text-right font-medium">Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {barcodeItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-400">
                      Belum ada produk ber-barcode. Unggah foto di atas untuk membuat SKU &amp; Barcode massal.
                    </td>
                  </tr>
                ) : (
                  barcodeItems.map((item) => {
                    const checked = selectedIds.includes(item.id);
                    const code = item.barcode || item.sku || "";
                    return (
                      <tr key={item.id} className="hover:bg-zinc-50/70">
                        <td className="py-2.5 pl-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectId(item.id)}
                            className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
                          />
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt={item.name || item.type.typeName}
                                className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-400">
                                <ImageIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <div className="font-medium text-zinc-900">
                                {item.name || item.type.typeName}
                              </div>
                              <div className="font-mono text-[11px] text-zinc-400">
                                {item.sku}
                              </div>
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
                        <td className="px-3 py-2.5">
                          <BarcodeSvg
                            value={code}
                            height={28}
                            width={1.1}
                            fontSize={9}
                          />
                        </td>
                        <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-zinc-900">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="tabular-nums py-2.5 pr-4 pl-3 text-right font-medium text-zinc-700">
                          {item.stock} pcs
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Print Sheet Modal */}
      <BarcodePrintSheet
        open={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        items={selectedPrintableItems}
      />
    </div>
  );
}
