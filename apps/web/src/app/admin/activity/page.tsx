"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AuditLogEntry } from "@/types";

interface AuditResponse {
  items: AuditLogEntry[];
  total: number;
  last24h: number;
  uniqueActors: number;
  byResource: Record<string, number>;
}

const RESOURCE_FILTERS = [
  { key: "all", label: "All Events" },
  { key: "auth", label: "Auth" },
  { key: "product", label: "Products" },
  { key: "order", label: "Orders" },
  { key: "variant", label: "Inventory" },
  { key: "category", label: "Categories" },
  { key: "campaign", label: "Campaigns" },
  { key: "banner", label: "Banners" },
  { key: "coupon", label: "Coupons" },
  { key: "review", label: "Reviews" },
  { key: "setting", label: "Settings" },
  { key: "media", label: "Uploads" },
];

function badgeStyle(action: string): string {
  if (action.includes("delete") || action.includes("archive") || action.includes("failed")) {
    return "bg-sale/10 text-sale border-sale/30";
  }
  if (action.includes("login") || action.includes("logout")) {
    return "bg-brand/10 text-brand-ink border-brand/30";
  }
  if (action.includes("create") || action.includes("upload")) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-accent/10 text-accent-ink border-accent/30";
}

function escapeCSV(val: unknown): string {
  const s = String(val ?? "");
  // Prevent CSV formula injection (ISO/IEC 27002 §8.28)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminActivityPage() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [resourceFilter, setResourceFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ limit: "150" });
    if (resourceFilter !== "all") qs.set("resourceType", resourceFilter);
    if (search.trim()) qs.set("q", search.trim());
    apiFetch<AuditResponse>(`/admin/audit-logs?${qs.toString()}`)
      .then((res) => setData(res))
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Access denied or audit logs unavailable."
        );
      })
      .finally(() => setLoading(false));
  }, [resourceFilter, search]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const handleExportCSV = () => {
    if (!data?.items?.length) return;
    const header = ["Timestamp", "Admin Email", "Action", "Resource Type", "Resource ID", "IP Address", "Details"];
    const rows = data.items.map((ev) => [
      escapeCSV(ev.createdAt),
      escapeCSV(ev.actorEmail),
      escapeCSV(ev.action),
      escapeCSV(ev.resourceType),
      escapeCSV(ev.resourceId),
      escapeCSV(ev.ipAddress),
      escapeCSV(ev.details ? JSON.stringify(ev.details) : ""),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mr-raw420-admin-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const items = data?.items || [];
  const lastActivity = items[0]?.createdAt
    ? new Date(items[0].createdAt).toLocaleString("en-GB", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
            Audit Trail · ISO/IEC 27002 §8.15
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Admin Activity Log
          </h1>
          <p className="text-xs text-muted mt-1">
            Complete record of admin sign-ins, sign-outs, product edits, order updates, inventory adjustments, uploads, campaigns, and settings changes.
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
          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleExportCSV}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 bg-ink hover:bg-brand-ink text-white text-[11px] font-heading font-semibold uppercase tracking-[0.1em] transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-bg border border-border-strong border-t-2 border-t-brand p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.12em] text-muted">
              Total Logged Events
            </p>
            <Activity className="w-4 h-4 text-muted" />
          </div>
          <p className="font-heading text-2xl font-bold mt-2">{data?.total ?? 0}</p>
        </div>
        <div className="bg-bg border border-border-strong border-t-2 border-t-accent p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.12em] text-muted">
              Events (Last 24h)
            </p>
            <Clock className="w-4 h-4 text-muted" />
          </div>
          <p className="font-heading text-2xl font-bold mt-2">{data?.last24h ?? 0}</p>
        </div>
        <div className="bg-bg border border-border-strong border-t-2 border-t-ink p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.12em] text-muted">
              Active Admins
            </p>
            <Users className="w-4 h-4 text-muted" />
          </div>
          <p className="font-heading text-2xl font-bold mt-2">{data?.uniqueActors ?? 0}</p>
        </div>
        <div className="bg-bg border border-border-strong border-t-2 border-t-emerald-600 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.12em] text-muted">
              Latest Event
            </p>
            <Shield className="w-4 h-4 text-muted" />
          </div>
          <p className="font-heading text-base font-bold mt-2.5 truncate">{lastActivity}</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-bg border border-border-strong p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by admin email, action, resource ID, or payload..."
              className="w-full min-h-[42px] pl-9 pr-3 border border-border-strong text-sm outline-none focus:border-brand"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {RESOURCE_FILTERS.map((f) => {
            const count =
              f.key === "all"
                ? data?.total
                : data?.byResource?.[f.key] ?? 0;
            const active = resourceFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setResourceFilter(f.key)}
                className={`min-h-[34px] px-3 text-[11px] font-heading font-semibold uppercase tracking-[0.08em] border transition-colors ${
                  active
                    ? "bg-ink text-white border-ink"
                    : "bg-surface text-ink border-border hover:border-brand"
                }`}
              >
                {f.label}
                {typeof count === "number" && count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="bg-sale/5 border border-sale/30 text-sale text-xs p-4">
          {error}
        </div>
      )}

      {/* Log Table */}
      <div className="bg-bg border border-border-strong table-scroll">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border-strong bg-surface text-muted uppercase text-[10px]">
            <tr>
              <th className="p-3">Timestamp</th>
              <th className="p-3">Admin</th>
              <th className="p-3">Action</th>
              <th className="p-3">Resource</th>
              <th className="p-3">IP Address</th>
              <th className="p-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted">
                  {loading ? "Loading audit trail..." : "No matching activity events found."}
                </td>
              </tr>
            ) : (
              items.map((ev) => {
                const isOpen = expandedId === ev.id;
                const hasDetails = Boolean(ev.details && Object.keys(ev.details).length > 0);
                return (
                  <React.Fragment key={ev.id}>
                    <tr className="hover:bg-surface/60 transition-colors">
                      <td className="p-3 text-muted whitespace-nowrap">
                        {new Date(ev.createdAt).toLocaleString("en-GB", {
                          year: "numeric",
                          month: "short",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </td>
                      <td className="p-3 font-medium whitespace-nowrap">
                        {ev.actorEmail}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`inline-block border px-2 py-0.5 text-[10px] font-heading font-semibold uppercase tracking-wider ${badgeStyle(
                            ev.action
                          )}`}
                        >
                          {ev.action}
                        </span>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className="capitalize font-medium">{ev.resourceType}</span>
                        {ev.resourceId && (
                          <span className="text-muted font-mono text-[10px] ml-1.5">
                            {ev.resourceId.slice(0, 12)}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-muted whitespace-nowrap">
                        {ev.ipAddress || "—"}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap">
                        {hasDetails ? (
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : ev.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold uppercase tracking-[0.08em] text-brand-ink hover:text-accent-ink"
                          >
                            {isOpen ? "Hide" : "Inspect"}
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                    {isOpen && hasDetails && (
                      <tr className="bg-surface/80">
                        <td colSpan={6} className="p-4">
                          <pre className="text-[11px] font-mono bg-bg border border-border p-3 overflow-x-auto max-w-full">
                            {JSON.stringify(ev.details, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
