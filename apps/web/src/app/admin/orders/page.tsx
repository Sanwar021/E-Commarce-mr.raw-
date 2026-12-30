"use client";

import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Order } from "@/types";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];

export default function AdminOrdersPage() {
  const { showToast } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<Order | null>(null);

  const load = () => {
    apiFetch<{ items: Order[] }>(`/admin/orders?status=${filter}`)
      .then((r) => setOrders(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [filter]);

  const openOrder = async (id: string) => {
    const o = await apiFetch<Order>(`/admin/orders/${id}`);
    setSelected(o);
  };

  const updateOrder = async (id: string, patch: { orderStatus?: string; paymentStatus?: string; trackingNumber?: string }) => {
    const updated = await apiFetch<Order>(`/admin/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    setSelected(updated);
    load();
    showToast("Order updated");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="bg-surface border border-border px-3 py-2 text-xs">
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 min-w-0 bg-surface border border-border table-scroll">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-border bg-canvas text-muted uppercase">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Total</th>
                <th className="p-3">Payment</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => openOrder(o.id)}
                  className={`cursor-pointer hover:bg-stone ${selected?.id === o.id ? "bg-stone" : ""}`}
                >
                  <td className="p-3 font-medium">{o.orderNumber}</td>
                  <td className="p-3">
                    {o.customerName}
                    <span className="block text-[10px] text-muted">{o.customerPhone}</span>
                  </td>
                  <td className="p-3 font-medium">{formatBDT(o.totalAmount)}</td>
                  <td className="p-3 uppercase text-[10px]">
                    {o.paymentMethod} ({o.paymentStatus.replace("_", " ")})
                  </td>
                  <td className="p-3 uppercase text-[10px] font-semibold">{o.orderStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5 min-w-0">
          {!selected ? (
            <div className="bg-surface border border-border p-8 sm:p-10 text-center text-xs text-muted">
              Select an order to manage status, verify payment, or print invoice.
            </div>
          ) : (
            <div className="bg-surface border border-border p-4 sm:p-6 space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold break-words">{selected.orderNumber}</h2>
                  <p className="text-muted break-words">{selected.customerName} · {selected.customerPhone}</p>
                  <p className="text-muted mt-0.5 break-words">{selected.deliveryAddress}, {selected.area}, {selected.district}</p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] inline-flex items-center gap-1 border border-border px-3 py-1.5 hover:border-ink print:hidden shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 print:hidden">
                <div>
                  <label className="block text-muted mb-1">Order Status</label>
                  <select
                    value={selected.orderStatus}
                    onChange={(e) => updateOrder(selected.id, { orderStatus: e.target.value })}
                    className="w-full border border-border px-2.5 py-2 bg-surface uppercase"
                  >
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-muted mb-1">Payment Status</label>
                  <select
                    value={selected.paymentStatus}
                    onChange={(e) => updateOrder(selected.id, { paymentStatus: e.target.value })}
                    className="w-full border border-border px-2.5 py-2 bg-surface uppercase"
                  >
                    <option value="pending">pending</option>
                    <option value="awaiting_verification">awaiting verification</option>
                    <option value="paid">paid</option>
                    <option value="failed">failed</option>
                    <option value="refunded">refunded</option>
                  </select>
                </div>
              </div>

              {selected.transactionReference && (
                <p className="bg-stone p-2.5 border border-border">
                  TrxID ({selected.paymentMethod.toUpperCase()}): <strong>{selected.transactionReference}</strong>
                </p>
              )}

              <div className="space-y-2 border-t border-border pt-3">
                {selected.items?.map((it) => (
                  <div key={it.id} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">{it.productName} ({it.size}/{it.color}) × {it.quantity}</span>
                    <span className="font-medium shrink-0">{formatBDT(it.lineTotal)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-muted pt-2 border-t border-border">
                  <span>Delivery</span>
                  <span>{formatBDT(selected.deliveryCharge)}</span>
                </div>
                {selected.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatBDT(selected.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-sm pt-2 border-t border-border">
                  <span>Total</span>
                  <span>{formatBDT(selected.totalAmount)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
