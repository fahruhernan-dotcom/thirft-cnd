"use client";

import React, { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  displayValue?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 38,
  width = 1.4,
  fontSize = 11,
  displayValue = true,
  className = "",
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        width,
        height,
        displayValue,
        fontSize,
        margin: 2,
        background: "#ffffff",
        lineColor: "#18181b",
      });
    } catch (err) {
      console.error("JsBarcode render error:", err);
    }
  }, [value, height, width, fontSize, displayValue]);

  if (!value) {
    return (
      <span className="text-[11px] text-zinc-400">Tidak ada kode barcode</span>
    );
  }

  return <svg ref={svgRef} className={className} />;
}
