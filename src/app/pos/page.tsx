"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Printer,
  RotateCcw,
  Search,
  ScanBarcode,
  Banknote,
  QrCode,
  ArrowRightLeft,
  CreditCard,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { GradeBadge } from "@/components/ui/Badge";

interface Item {
  id: number;
  sku: string | null;
  barcode: string | null;
  name: string | null;
  imageUrl: string | null;
  typeId: number;
  gradeId: number;
  price: number;
  stock: number;
  type: { id: number; typeName: string };
  grade: { id: number; gradeName: string };
}

interface CartItem {
  item: Item;
  qty: number;
}

interface CompletedSale {
  id: number;
  receiptNo: string | null;
  soldAt: string;
  total: number;
  paymentMethod: "cash" | "qris" | "transfer" | "debit";
  paidAmount: number;
  changeAmount: number;
  salesDetails: {
    id: number;
    qty: number;
    priceAtSale: number;
    subtotal: number;
    item: {
      name?: string | null;
      sku?: string | null;
      type: { typeName: string };
      grade: { gradeName: string };
    };
  }[];
}

const PAYMENT_METHODS: {
  id: "cash" | "qris" | "transfer" | "debit";
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "cash", label: "Tunai", icon: Banknote },
  { id: "qris", label: "QRIS", icon: QrCode },
  { id: "transfer", label: "Transfer", icon: ArrowRightLeft },
  { id: "debit", label: "Debit", icon: CreditCard },
];

function paymentMethodLabel(method: string): string {
  switch (method) {
    case "qris":
      return "QRIS";
    case "transfer":
      return "Transfer Bank";
    case "debit":
      return "Kartu Debit";
    default:
      return "Tunai";
  }
}

export default function PosPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const barcodeRef = useRef<HTMLInputElement | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "qris" | "transfer" | "debit"
  >("cash");
  const [paidAmountInput, setPaidAmountInput] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alertMessage, setAlertMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [receiptSale, setReceiptSale] = useState<CompletedSale | null>(null);

  const fetchItems = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const res = await fetch("/api/items");
      const json = await res.json();
      if (res.ok && json.items) {
        setItems(json.items);
      }
    } catch (err) {
      console.error("Failed to load items:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/items")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (active && ok && json.items) setItems(json.items);
      })
      .catch((err) => console.error("Failed to load items:", err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const uniqueTypes = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.type.typeName));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesType =
        selectedType === "all" || item.type.typeName === selectedType;
      const matchesSearch =
        !q ||
        item.type.typeName.toLowerCase().includes(q) ||
        item.grade.gradeName.toLowerCase().includes(q) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.sku && item.sku.toLowerCase().includes(q)) ||
        (item.barcode && item.barcode.toLowerCase().includes(q));
      return matchesType && matchesSearch;
    });
  }, [items, selectedType, searchQuery]);

  const addToCart = (item: Item) => {
    setAlertMessage(null);

    if (item.stock <= 0) {
      setAlertMessage({
        type: "error",
        text: `Stok untuk "${item.name || item.type.typeName} (${item.grade.gradeName})" habis (0 pcs).`,
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((ci) => ci.item.id === item.id);
      if (existing) {
        if (existing.qty + 1 > item.stock) {
          setAlertMessage({
            type: "error",
            text: `Stok "${item.name || item.type.typeName}" tidak mencukupi (tersedia ${item.stock} pcs).`,
          });
          return prev;
        }
        return prev.map((ci) =>
          ci.item.id === item.id ? { ...ci, qty: ci.qty + 1 } : ci
        );
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const handleBarcodeScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;

    const matched = items.find(
      (i) =>
        (i.barcode && i.barcode.toLowerCase() === code) ||
        (i.sku && i.sku.toLowerCase() === code)
    );

    if (!matched) {
      setAlertMessage({
        type: "error",
        text: `Barcode atau SKU "${barcodeInput.trim()}" tidak ditemukan di katalog.`,
      });
      setBarcodeInput("");
      return;
    }

    if (matched.stock <= 0) {
      setAlertMessage({
        type: "error",
        text: `Produk "${matched.name || matched.type.typeName}" (${matched.sku || matched.barcode}) stoknya habis.`,
      });
      setBarcodeInput("");
      return;
    }

    addToCart(matched);
    setAlertMessage({
      type: "success",
      text: `Scan berhasil: ${matched.name || matched.type.typeName} (${matched.sku || matched.barcode}) ditambahkan ke keranjang.`,
    });
    setBarcodeInput("");
  };

  const updateCartQty = (itemId: number, newQty: number) => {
    setAlertMessage(null);
    const item = items.find((i) => i.id === itemId);
    if (!item) return;

    if (newQty <= 0) {
      setCart((prev) => prev.filter((ci) => ci.item.id !== itemId));
      return;
    }

    if (newQty > item.stock) {
      setAlertMessage({
        type: "error",
        text: `Maksimum stok tersedia untuk ${item.name || item.type.typeName} adalah ${item.stock} pcs.`,
      });
      return;
    }

    setCart((prev) =>
      prev.map((ci) => (ci.item.id === itemId ? { ...ci, qty: newQty } : ci))
    );
  };

  const removeFromCart = (itemId: number) => {
    setCart((prev) => prev.filter((ci) => ci.item.id !== itemId));
  };

  const clearCart = () => {
    setCart([]);
    setPaidAmountInput("");
    setAlertMessage(null);
  };

  const cartTotal = useMemo(
    () => cart.reduce((sum, ci) => sum + ci.item.price * ci.qty, 0),
    [cart]
  );

  const totalCartUnits = useMemo(
    () => cart.reduce((sum, ci) => sum + ci.qty, 0),
    [cart]
  );

  // Payment & change calculation
  const effectivePaidAmount = useMemo(() => {
    if (paymentMethod !== "cash") return cartTotal;
    const parsed = parseFloat(paidAmountInput);
    return isNaN(parsed) ? 0 : Math.max(0, parsed);
  }, [paymentMethod, paidAmountInput, cartTotal]);

  const changeAmount = effectivePaidAmount - cartTotal;
  const isCashInsufficient =
    paymentMethod === "cash" &&
    cart.length > 0 &&
    (paidAmountInput.trim() === "" || effectivePaidAmount < cartTotal);

  const handleCheckout = async () => {
    if (cart.length === 0 || isCashInsufficient) return;
    setAlertMessage(null);

    try {
      setIsSubmitting(true);
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((ci) => ({
            itemId: ci.item.id,
            qty: ci.qty,
          })),
          paymentMethod,
          paidAmount: effectivePaidAmount,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses transaksi kasir.");
      }

      setReceiptSale(json.sale);
      setCart([]);
      setPaidAmountInput("");
      fetchItems();
      setAlertMessage({
        type: "success",
        text: `Transaksi ${json.sale.receiptNo || `#${json.sale.id}`} berhasil dicatat.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setAlertMessage({ type: "error", text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col gap-3 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Kasir Penjualan (POS)
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm">
            Scan barcode atau pilih pakaian, lalu catat pembayaran dan kembalian.
          </p>
        </div>

        {/* Barcode Scanner Input */}
        <form
          onSubmit={handleBarcodeScanSubmit}
          className="flex w-full items-center gap-2 sm:w-80"
        >
          <div className="relative flex-1">
            <ScanBarcode className="absolute top-2.5 left-3 h-4 w-4 text-indigo-500" />
            <input
              ref={barcodeRef}
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Scan barcode / ketik SKU + Enter..."
              className="h-9 w-full rounded-lg border border-indigo-200 bg-indigo-50/40 pr-3 pl-9 font-mono text-xs text-zinc-900 placeholder-zinc-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
          >
            Scan
          </button>
        </form>
      </div>

      {alertMessage && (
        <div
          className={`no-print flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
            alertMessage.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {alertMessage.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <div className="flex-1">{alertMessage.text}</div>
          <button
            onClick={() => setAlertMessage(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Catalog */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari jenis pakaian, nama, SKU..."
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-xs text-zinc-900 placeholder-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setSelectedType("all")}
                className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  selectedType === "all"
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                Semua
              </button>
              {uniqueTypes.map((type) => (
                <button
                  key={type}
                  onClick={() => setSelectedType(type)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    selectedType === type
                      ? "bg-zinc-900 text-white"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs text-zinc-400">
              Memuat katalog pakaian...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 py-14 text-center text-xs text-zinc-400">
              Tidak ada produk ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredItems.map((item) => {
                const isOutOfStock = item.stock <= 0;
                const inCartItem = cart.find((ci) => ci.item.id === item.id);
                const remainingAvailable = item.stock - (inCartItem?.qty ?? 0);

                return (
                  <button
                    key={item.id}
                    onClick={() => addToCart(item)}
                    disabled={isOutOfStock || remainingAvailable <= 0}
                    className={`relative flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                      isOutOfStock || remainingAvailable <= 0
                        ? "cursor-not-allowed border-zinc-200/70 bg-zinc-50 opacity-55"
                        : "cursor-pointer border-zinc-200/80 bg-white hover:border-indigo-300 hover:shadow-xs"
                    }`}
                  >
                    <div>
                      {item.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name || item.type.typeName}
                          className="mb-2 h-24 w-full rounded-lg border border-zinc-100 object-cover"
                        />
                      )}
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-zinc-900">
                          {item.name || item.type.typeName}
                        </span>
                        <GradeBadge gradeName={item.grade.gradeName} />
                      </div>
                      {item.sku && (
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                          {item.sku}
                        </div>
                      )}
                      <div className="tabular-nums mt-2 text-sm font-semibold text-indigo-600">
                        {formatCurrency(item.price)}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px]">
                      <span className="text-zinc-400">Stok</span>
                      <span
                        className={`tabular-nums font-medium ${
                          isOutOfStock
                            ? "text-rose-600"
                            : item.stock <= 5
                            ? "text-amber-600"
                            : "text-zinc-700"
                        }`}
                      >
                        {isOutOfStock ? "Habis" : `${item.stock} pcs`}
                      </span>
                    </div>

                    {inCartItem && (
                      <span className="tabular-nums absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-semibold text-white">
                        {inCartItem.qty}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Cart & Payment */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 rounded-xl border border-zinc-200/80 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-zinc-900">
                  Keranjang Kasir
                </h2>
                <span className="tabular-nums rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                  {totalCartUnits} pcs
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  Kosongkan
                </button>
              )}
            </div>

            <div className="my-3 max-h-60 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Keranjang masih kosong. Scan barcode atau klik produk di sebelah kiri.
                </div>
              ) : (
                cart.map((ci) => {
                  const itemSubtotal = ci.item.price * ci.qty;
                  const isMaxStockReached = ci.qty >= ci.item.stock;

                  return (
                    <div
                      key={ci.item.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50/70 p-2.5"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-medium text-zinc-900">
                            {ci.item.name || ci.item.type.typeName}
                          </span>
                          <GradeBadge gradeName={ci.item.grade.gradeName} />
                        </div>
                        <div className="tabular-nums mt-0.5 text-[11px] text-zinc-500">
                          {formatCurrency(ci.item.price)} &times; {ci.qty}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateCartQty(ci.item.id, ci.qty - 1)}
                          className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-6 text-center text-xs font-semibold text-zinc-900">
                          {ci.qty}
                        </span>
                        <button
                          onClick={() => updateCartQty(ci.item.id, ci.qty + 1)}
                          disabled={isMaxStockReached}
                          className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => removeFromCart(ci.item.id)}
                          className="ml-1 text-zinc-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="tabular-nums w-20 text-right text-xs font-semibold text-zinc-900">
                        {formatCurrency(itemSubtotal)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Payment & Change Calculation */}
            <div className="space-y-3 border-t border-zinc-100 pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-zinc-500">
                  Total Pembayaran
                </span>
                <span className="tabular-nums text-xl font-semibold text-zinc-900">
                  {formatCurrency(cartTotal)}
                </span>
              </div>

              {/* Payment Method */}
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-zinc-500">
                  Metode Pembayaran
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const Icon = pm.icon;
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(pm.id);
                          if (pm.id !== "cash") {
                            setPaidAmountInput(String(cartTotal));
                          }
                        }}
                        className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-[11px] font-medium transition-colors ${
                          active
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash Input & Quick Amounts */}
              {paymentMethod === "cash" && (
                <div className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-700">
                      Uang Dibayar Customer (Rp)
                    </label>
                    <button
                      type="button"
                      disabled={cartTotal <= 0}
                      onClick={() => setPaidAmountInput(String(cartTotal))}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-40"
                    >
                      Uang Pas
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={paidAmountInput}
                    onChange={(e) => setPaidAmountInput(e.target.value)}
                    placeholder="Masukkan nominal bayar..."
                    className="tabular-nums h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Uang Pas", val: cartTotal },
                      { label: "Rp 50rb", val: 50000 },
                      { label: "Rp 100rb", val: 100000 },
                      { label: "Rp 200rb", val: 200000 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={cartTotal <= 0}
                        onClick={() => setPaidAmountInput(String(preset.val))}
                        className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Change / Insufficient Banner */}
              {cart.length > 0 && (
                <div
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium ${
                    isCashInsufficient
                      ? "bg-rose-50 text-rose-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <span>
                    {isCashInsufficient ? "Pembayaran Kurang" : "Kembalian"}
                  </span>
                  <span className="tabular-nums font-semibold">
                    {isCashInsufficient
                      ? `Kurang ${formatCurrency(Math.abs(changeAmount))}`
                      : changeAmount === 0
                      ? "Uang Pas (Rp 0)"
                      : formatCurrency(changeAmount)}
                  </span>
                </div>
              )}

              <button
                onClick={handleCheckout}
                disabled={cart.length === 0 || isSubmitting || isCashInsufficient}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isSubmitting
                  ? "Memproses Transaksi..."
                  : `Selesaikan Transaksi (${formatCurrency(cartTotal)})`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="no-print text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="mt-2.5 text-base font-semibold text-zinc-900">
                Transaksi Berhasil
              </h3>
              <p className="text-xs text-zinc-500">
                {receiptSale.receiptNo || `#${receiptSale.id}`} &bull;{" "}
                {formatDate(receiptSale.soldAt)}
              </p>
            </div>

            <div className="my-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 p-4 font-mono text-xs text-zinc-700">
              <div className="text-center font-bold tracking-wider text-zinc-900 uppercase">
                THRIFT CND STORE
              </div>
              <div className="mt-1 border-b border-dashed border-zinc-200 pb-2 text-center text-[10px] text-zinc-500">
                {receiptSale.receiptNo || `#${receiptSale.id}`} &bull;{" "}
                {formatDate(receiptSale.soldAt)}
              </div>

              <div className="my-3 space-y-2">
                {receiptSale.salesDetails.map((detail) => (
                  <div key={detail.id} className="flex justify-between">
                    <div>
                      <div>
                        {detail.item.name || detail.item.type.typeName} ({detail.item.grade.gradeName})
                      </div>
                      <div className="tabular-nums text-[10px] text-zinc-500">
                        {detail.qty} x {formatCurrency(detail.priceAtSale)}
                      </div>
                    </div>
                    <div className="tabular-nums font-semibold">
                      {formatCurrency(detail.subtotal)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-t border-dashed border-zinc-200 pt-2">
                <div className="flex justify-between text-xs">
                  <span>Metode Bayar</span>
                  <span className="font-semibold">
                    {paymentMethodLabel(receiptSale.paymentMethod)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-zinc-900">
                  <span>TOTAL</span>
                  <span className="tabular-nums">
                    {formatCurrency(receiptSale.total)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span>Uang Dibayar</span>
                  <span className="tabular-nums">
                    {formatCurrency(receiptSale.paidAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-zinc-900">
                  <span>Kembalian</span>
                  <span className="tabular-nums">
                    {formatCurrency(receiptSale.changeAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="no-print flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Struk
              </button>
              <button
                onClick={() => setReceiptSale(null)}
                className="h-9 flex-1 rounded-lg bg-zinc-900 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
