"use client";

import React, { useEffect, useState } from "react";
import { apiFetch, formatBDT } from "@/lib/api";

interface CustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

export default function AdminCustomersPage() {
  const [items, setItems] = useState<CustomerRow[]>([]);

  useEffect(() => {
    apiFetch<{ items: CustomerRow[] }>("/admin/customers")
      .then((r) => setItems(r.items || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Customers ({items.length})</h1>
      <div className="bg-surface border border-border overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border bg-canvas text-muted uppercase">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Orders</th>
              <th className="p-3">Total Spent</th>
              <th className="p-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-muted">No registered customers yet.</td></tr>
            ) : (
              items.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-medium">{c.fullName}</td>
                  <td className="p-3">{c.email}</td>
                  <td className="p-3">{c.phone || "—"}</td>
                  <td className="p-3">{c.orderCount}</td>
                  <td className="p-3 font-medium">{formatBDT(c.totalSpent)}</td>
                  <td className="p-3 text-muted">{new Date(c.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
