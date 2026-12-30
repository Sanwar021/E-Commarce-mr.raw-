"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { apiFetch, isAdminRole } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

interface NavGroup {
  label: string;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/activity", label: "Activity Log", icon: Activity },
    ],
  },
  {
    label: "Commerce",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
      { href: "/admin/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Storefront",
    items: [
      { href: "/admin/campaigns", label: "Campaigns", icon: Megaphone },
      { href: "/admin/banners", label: "Banners", icon: ImageIcon },
      { href: "/admin/coupons", label: "Coupons", icon: Tag },
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquare },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

const FLAT_LABELS = new Map<string, string>(
  NAV_GROUPS.flatMap((g) => g.items.map((it) => [it.href, it.label]))
);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, refreshUser, showToast } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  useEffect(() => {
    if (isLoginRoute) return;
    if (!authLoading && (!user || !isAdminRole(user.roles))) {
      router.replace("/admin/login");
    }
  }, [isLoginRoute, user, authLoading, router]);

  useEffect(() => {
    if (isLoginRoute) return;
    apiFetch<{ items: unknown[] }>("/categories")
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, [isLoginRoute, pathname]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (authLoading || !user || !isAdminRole(user.roles)) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
          <span className="wordmark text-sm">MR RAW420</span>
        </div>
        <p className="text-xs text-muted uppercase tracking-[0.14em]">
          Verifying administrator session...
        </p>
      </div>
    );
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await apiFetch("/auth/logout", { method: "POST" });
      await refreshUser();
      showToast("Signed out of Admin Console");
      router.replace("/admin/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const initials = (user.fullName || user.email || "AD")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const primaryRole = (user.roles || []).find((r) => r !== "customer") || "admin";
  const pageTitle = FLAT_LABELS.get(pathname) || "Console";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-ink text-white">
      <div className="h-16 px-5 border-b border-white/15 flex items-center justify-between shrink-0">
        <Link
          href="/admin"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
          <div>
            <p className="wordmark text-xs tracking-[0.2em]">MR RAW420</p>
            <p className="text-[9px] uppercase tracking-[0.18em] text-white/50">
              Admin Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center -mr-2 text-white/70 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[10px] font-heading font-semibold uppercase tracking-[0.16em] text-white/40">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setSidebarOpen(false)}
                    className={`min-h-[40px] flex items-center gap-2.5 px-3 py-2 text-xs font-heading tracking-[0.06em] transition-colors border-l-2 ${
                      active
                        ? "bg-white text-ink font-semibold border-accent"
                        : "text-white/75 border-transparent hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/15 space-y-3 shrink-0 bg-ink">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-brand text-white text-[11px] font-heading font-bold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium truncate">{user.fullName || "Admin"}</p>
            <p className="text-[10px] text-white/55 truncate">{user.email}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/"
            className="min-h-[36px] inline-flex items-center justify-center gap-1.5 text-[10px] font-heading uppercase tracking-[0.1em] border border-white/20 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Store className="w-3.5 h-3.5" /> Store
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="min-h-[36px] inline-flex items-center justify-center gap-1.5 text-[10px] font-heading uppercase tracking-[0.1em] border border-accent/60 text-white hover:bg-accent transition-colors disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" /> Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full min-w-0 bg-surface flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Admin navigation menu">
          <div
            className="fixed inset-0 bg-ink/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Admin Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-bg/95 backdrop-blur-md border-b border-border-strong px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-border hover:border-ink shrink-0"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-heading uppercase tracking-[0.14em] text-muted truncate">
                Admin Console / <span className="text-brand-ink font-semibold">{pageTitle}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {apiOnline !== null && (
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 text-[10px] font-heading font-semibold uppercase tracking-[0.1em] px-2.5 py-1 border ${
                  apiOnline
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-sale/30 bg-sale/5 text-sale"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    apiOnline ? "bg-emerald-600" : "bg-sale"
                  }`}
                />
                {apiOnline ? "API Live" : "API Offline"}
              </span>
            )}
            <Link
              href="/admin/activity"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 border border-border-strong bg-bg text-[11px] font-heading font-semibold uppercase tracking-[0.08em] hover:border-brand hover:text-brand-ink transition-colors"
            >
              <Activity className="w-3.5 h-3.5" /> Activity
            </Link>
            <span className="hidden md:inline-block text-[10px] font-heading font-semibold uppercase tracking-[0.12em] bg-surface border border-border-strong text-ink px-2.5 py-1">
              {primaryRole.replace(/_/g, " ")}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign out of Admin Console"
              className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1.5 border border-border-strong hover:border-accent hover:text-accent-ink text-xs transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px] font-heading font-semibold uppercase tracking-[0.08em]">
                Logout
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
