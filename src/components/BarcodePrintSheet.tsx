"use client";

import React, { useState } from "react";
import { Printer, X } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { BarcodeSvg } from "@/components/BarcodeSvg";

export interface PrintableBarcodeItem {
  id: number;
  sku: string | null;
  barcode: string | null;
  name: string | null;
  price: number;
  type: { typeName: string };
  grade: { gradeName: string };
}

interface BarcodePrintSheetProps {
  open: boolean;
  onClose: () => void;
  items: PrintableBarcodeItem[];
}

export function BarcodePrintSheet({
  open,
  onClose,
  items,
}: BarcodePrintSheetProps) {
  const [layout, setLayout] = useState<"a4" | "thermal">("a4");

  if (!open || items.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-900/50 p-4 print:static print:inset-auto print:block print:bg-white print:p-0">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-zinc-200 bg-white shadow-2xl print:max-w-none print:rounded-none print:border-none print:shadow-none">
        {/* Controls (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-6 py-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              Preview &amp; Cetak Label Barcode ({items.length} produk)
            </h3>
            <p className="text-xs text-zinc-500">
              Pilih ukuran kertas stiker lalu klik Cetak Label.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLayout("a4")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  layout === "a4"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-500"
                }`}
              >
                Kertas A4 (3 Kolom)
              </button>
              <button
                type="button"
                onClick={() => setLayout("thermal")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  layout === "thermal"
                    ? "bg-white text-zinc-900 shadow-2xs"
                    : "text-zinc-500"
                }`}
              >
                Stiker Thermal
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Label
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Label Grid */}
        <div className="max-h-[75vh] overflow-y-auto p-6 print:max-h-none print:overflow-visible print:p-2">
          <div
            className={
              layout === "a4"
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 print:grid-cols-3"
                : "mx-auto flex max-w-xs flex-col gap-3 print:max-w-none"
            }
          >
            {items.map((item) => {
              const code = item.barcode || item.sku || `ITEM-${item.id}`;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center justify-between rounded-lg border border-dashed border-zinc-300 bg-white p-3 text-center break-inside-avoid print:border-zinc-400"
                >
                  <div className="w-full">
                    <div className="truncate text-xs font-semibold text-zinc-900">
                      {item.name || item.type.typeName}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {item.type.typeName} &bull; {item.grade.gradeName}
                    </div>
                  </div>

                  <div className="my-1.5 flex justify-center overflow-hidden">
                    <BarcodeSvg
                      value={code}
                      height={layout === "thermal" ? 34 : 40}
                      width={layout === "thermal" ? 1.3 : 1.5}
                      fontSize={10}
                    />
                  </div>

                  <div className="tabular-nums text-sm font-bold text-zinc-900">
                    {formatCurrency(item.price)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
