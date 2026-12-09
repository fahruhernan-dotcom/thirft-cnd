"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function GradeBadge({ gradeName }: { gradeName: string }) {
  const normalized = gradeName.toLowerCase();
  const isSpecial =
    normalized.includes("s") ||
    normalized.includes("super") ||
    normalized.includes("head");
  const isReject = normalized.includes("reject");

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        isSpecial
          ? "border-indigo-200 bg-indigo-50/70 text-indigo-700"
          : isReject
          ? "border-zinc-200 bg-zinc-100 text-zinc-500"
          : "border-zinc-200 bg-zinc-50 text-zinc-700"
      )}
    >
      {gradeName}
    </span>
  );
}

export function StockStatusBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Habis
      </span>
    );
  }

  if (stock <= 5) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Menipis
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Tersedia
    </span>
  );
}
