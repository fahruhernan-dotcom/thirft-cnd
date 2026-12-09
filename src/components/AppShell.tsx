"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  ScanBarcode,
  ClipboardCheck,
  Wallet,
  Menu,
  X,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Operasional",
    items: [
      {
        label: "Kasir (POS)",
        href: "/pos",
        icon: ShoppingCart,
      },
      {
        label: "Katalog & Stok",
        href: "/inventory",
        icon: Boxes,
      },
      {
        label: "Barcode Massal",
        href: "/barcodes",
        icon: ScanBarcode,
      },
      {
        label: "Stock Opname",
        href: "/stock-check",
        icon: ClipboardCheck,
      },
    ],
  },
  {
    title: "Keuangan",
    items: [
      {
        label: "Keuangan & Profit",
        href: "/finance",
        icon: Wallet,
      },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-3 pt-1 pb-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold tracking-tight text-zinc-900">
              Thrift CND
            </div>
            <div className="truncate text-[11px] text-zinc-500">
              Inventory &amp; POS
            </div>
          </div>
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="px-3 pb-1.5 text-[11px] font-medium text-zinc-400">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors",
                        isActive
                          ? "bg-zinc-200/75 font-medium text-zinc-900"
                          : "font-normal text-zinc-600 hover:bg-zinc-200/45 hover:text-zinc-900"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-indigo-600" : "text-zinc-400"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="mt-6 border-t border-zinc-200/80 px-3 pt-4">
        <div className="flex items-center gap-2 text-[11px] text-zinc-500">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>Supabase Connected</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f6f7] text-zinc-900">
      {/* Mobile Top Bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/80 bg-[#f6f6f7]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold text-zinc-900">Thrift CND</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu navigasi"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-900/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r border-zinc-200 bg-[#f6f6f7] p-4 shadow-xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Desktop Layout */}
      <div className="flex min-h-screen">
        {/* Fixed Left Sidebar */}
        <aside className="no-print hidden w-60 shrink-0 px-3 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:block">
          {renderSidebarContent()}
        </aside>

        {/* Main White Surface Panel */}
        <div className="flex-1 p-2 sm:p-3 lg:pl-60">
          <main className="print-surface min-h-[calc(100vh-1.5rem)] rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
