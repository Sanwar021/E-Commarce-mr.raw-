"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Megaphone,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
} from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import type { AuditLogEntry, Order } from "@/types";

interface DashboardData {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockCount: number;
  activeCampaigns?: number;
  totalAuditLogs?: number;
  recentOrders: Order[];
  lowStockItems: {
    variantId: string;
    productName: string;
    sku: string;
    size: string;
    color: string;
    stockQuantity: number;
  }[];
  topProducts: {
    productId: string;
    productName: string;
    unitsSold: number;
    revenue: number;
  }[];
  salesByDay: { date: string; orders: number; revenue: number }[];
  recentActivity?: AuditLogEntry[];
}

function actionBadgeClass(action: string): string {
  if (action.includes("delete") || action.includes("archive") || action.includes("failed")) {
    return "bg-sale/10 text-sale border-sale/25";
  }
  if (action.includes("login") || action.includes("logout")) {
    return "bg-brand/10 text-brand-ink border-brand/25";
  }
  if (action.includes("create") || action.includes("upload")) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-accent/10 text-accent-ink border-accent/25";
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<DashboardData>("/admin/dashboard")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-bg border border-border" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 bg-bg border border-border" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-bg border border-border-strong p-8 text-center text-sm text-muted">
        Could not load dashboard metrics. Ensure the Go API is reachable and your admin session is active.
      </div>
    );
  }

  const maxRev = Math.max(1, ...data.salesByDay.map((d) => d.revenue));

  const kpis = [
    { label: "Total Revenue", value: formatBDT(data.totalRevenue), icon: DollarSign, accent: "border-t-brand" },
    { label: "Total Orders", value: data.totalOrders, icon: ShoppingCart, accent: "border-t-ink" },
    { label: "Pending Orders", value: data.pendingOrders, icon: Clock, accent: "border-t-accent" },
    { label: "Delivered", value: data.deliveredOrders, icon: CheckCircle2, accent: "border-t-emerald-600" },
    { label: "Customers", value: data.totalCustomers, icon: Users, accent: "border-t-brand" },
    { label: "Active Products", value: data.totalProducts, icon: Package, accent: "border-t-ink" },
    { label: "Low Stock Alerts", value: data.lowStockCount, icon: AlertTriangle, accent: "border-t-sale" },
    { label: "Active Campaigns", value: data.activeCampaigns ?? 0, icon: Megaphone, accent: "border-t-accent" },
  ];

  const recentActivity = data.recentActivity || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
            Store Overview
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Dashboard &amp; Activity
          </h1>
          <p className="text-xs text-muted mt-1">
            Live PostgreSQL store metrics, order pipeline, inventory status, and admin audit events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 bg-bg border border-border-strong text-[11px] font-heading font-semibold uppercase tracking-[0.1em] hover:border-brand hover:text-brand-ink transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/admin/activity"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 bg-brand hover:bg-brand-hover text-white text-[11px] font-heading font-semibold uppercase tracking-[0.1em] transition-colors"
          >
            <Activity className="w-3.5 h-3.5" />
            Full Activity Log
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <div
            key={label}
            className={`min-w-0 bg-bg border border-border-strong border-t-2 ${accent} p-4 sm:p-5`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.12em] text-muted truncate">
                {label}
              </p>
              <Icon className="w-4 h-4 text-muted shrink-0" />
            </div>
            <p className="font-heading text-xl sm:text-2xl font-bold mt-2 tracking-tight">
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Sales Trend + Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 min-w-0 bg-bg border border-border-strong p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-heading font-semibold uppercase tracking-[0.14em]">
              Sales Trend (Last 14 Days)
            </h2>
            <span className="text-[11px] text-muted">Revenue (BDT)</span>
          </div>
          <div className="h-48 flex items-end gap-1.5 sm:gap-2 pt-2 border-b border-border">
            {data.salesByDay.map((d) => {
              const pct = Math.max(4, Math.round((d.revenue / maxRev) * 100));
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end group"
                >
                  <div
                    title={`${d.date}: ${formatBDT(d.revenue)} (${d.orders} orders)`}
                    style={{ height: `${pct}%` }}
                    className="w-full bg-brand/85 group-hover:bg-accent transition-colors"
                  />
                  <span className="text-[9px] text-muted hidden sm:block pb-1">
                    {d.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-4 min-w-0 bg-bg border border-border-strong p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-heading font-semibold uppercase tracking-[0.14em]">
              Top Selling Products
            </h2>
            <Link href="/admin/products" className="text-[11px] text-brand-ink hover:underline">
              Catalogue
            </Link>
          </div>
          {data.topProducts.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">
              Top products appear automatically once customer orders are placed.
            </p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {data.topProducts.map((tp, idx) => (
                <div key={tp.productId || tp.productName} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[10px] font-heading font-bold text-accent w-4 shrink-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{tp.productName}</p>
                      <p className="text-[11px] text-muted">{tp.unitsSold} units sold</p>
                    </div>
                  </div>
                  <span className="font-heading font-semibold shrink-0">
                    {formatBDT(tp.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="min-w-0 bg-bg border border-border-strong p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xs font-heading font-semibold uppercase tracking-[0.14em]">
              Recent Orders
            </h2>
            <Link href="/admin/orders" className="text-[11px] text-brand-ink hover:underline">
              Manage All
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-xs text-muted py-4">No orders yet.</p>
          ) : (
            <div className="table-scroll">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-border text-muted uppercase text-[10px]">
                  <tr>
                    <th className="py-2 pr-3">Order</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{o.orderNumber}</td>
                      <td className="py-2.5 pr-3 truncate max-w-[140px]">{o.customerName}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{formatBDT(o.totalAmount)}</td>
                      <td className="py-2.5">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-heading font-semibold uppercase tracking-wider bg-surface border border-border">
                          {o.orderStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="min-w-0 bg-bg border border-border-strong p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xs font-heading font-semibold uppercase tracking-[0.14em]">
              Low Stock Alerts
            </h2>
            <Link href="/admin/inventory" className="text-[11px] text-brand-ink hover:underline">
              Adjust Stock
            </Link>
          </div>
          {data.lowStockItems.length === 0 ? (
            <p className="text-xs text-muted py-4">All variants are above threshold.</p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {data.lowStockItems.map((it) => (
                <div key={it.variantId} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{it.productName}</p>
                    <p className="text-[11px] text-muted truncate">
                      {it.sku} · {it.size} / {it.color}
                    </p>
                  </div>
                  <span className="font-heading font-bold text-sale shrink-0">
                    {it.stockQuantity} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Admin Activity Feed */}
      <div className="min-w-0 bg-bg border border-border-strong p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-accent" />
            <h2 className="text-xs font-heading font-semibold uppercase tracking-[0.14em]">
              Recent Admin Activity
            </h2>
            {typeof data.totalAuditLogs === "number" && (
              <span className="text-[10px] bg-surface border border-border px-2 py-0.5 text-muted">
                {data.totalAuditLogs} total events
              </span>
            )}
          </div>
          <Link
            href="/admin/activity"
            className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold uppercase tracking-[0.1em] text-brand-ink hover:text-accent-ink"
          >
            View All Activity <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentActivity.length === 0 ? (
          <p className="text-xs text-muted py-4">
            No administrator audit events recorded yet. Sign-ins, product edits, order updates,
            stock adjustments, campaign changes, and settings updates will appear here automatically.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-border text-muted uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Admin</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Resource</th>
                  <th className="py-2">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentActivity.map((ev) => (
                  <tr key={ev.id} className="hover:bg-surface/60 transition-colors">
                    <td className="py-2.5 pr-3 text-muted whitespace-nowrap">
                      {formatTime(ev.createdAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">
                      {ev.actorEmail}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[10px] font-heading font-semibold uppercase tracking-wider ${actionBadgeClass(
                          ev.action
                        )}`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-muted whitespace-nowrap">
                      {ev.resourceType}
                      {ev.resourceId ? ` · ${ev.resourceId.slice(0, 8)}` : ""}
                    </td>
                    <td className="py-2.5 text-muted whitespace-nowrap font-mono text-[11px]">
                      {ev.ipAddress || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
