"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch, formatBDT } from "@/lib/api";
import type { Order } from "@/types";

function TrackOrderInner() {
  const sp = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(sp.get("orderNumber") || "");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setOrder(null);
    setBusy(true);
    try {
      const res = await apiFetch<Order>(
        `/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&phone=${encodeURIComponent(phone.trim())}`
      );
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order not found");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14 md:py-20">
      <div className="text-center mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Order Status</p>
        <h1 className="store-title mt-1">Track Your Order</h1>
      </div>

      <form onSubmit={handleTrack} className="order-panel space-y-4 p-4 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            aria-label="Order number"
            placeholder="Order Number (e.g. MR420-...)"
            className="border border-border px-3 py-2.5 text-sm outline-none focus:border-ink"
          />
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-label="Phone number"
            autoComplete="tel"
            inputMode="tel"
            placeholder="Phone Number (017XXXXXXXX)"
            className="border border-border px-3 py-2.5 text-sm outline-none focus:border-ink"
          />
        </div>
        {error && <p className="text-xs text-sale">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-ink text-white py-3 text-xs uppercase tracking-[0.14em] font-semibold"
        >
          {busy ? "Searching..." : "Track Order"}
        </button>
      </form>

      {order && (
        <div className="order-panel mt-8 space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
            <div>
              <p className="text-xs text-muted">Order Number</p>
              <p className="font-semibold text-lg">{order.orderNumber}</p>
            </div>
            <span className="uppercase text-xs font-semibold bg-ink text-white px-3 py-1">
              {order.orderStatus}
            </span>
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div className="min-w-0">
              <p className="text-muted">Payment</p>
              <p className="font-medium uppercase mt-0.5 break-words">{order.paymentMethod} ({order.paymentStatus.replace("_", " ")})</p>
            </div>
            <div className="min-w-0">
              <p className="text-muted">Total</p>
              <p className="font-semibold mt-0.5">{formatBDT(order.totalAmount)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-muted">Tracking #</p>
              <p className="font-medium mt-0.5 break-words">{order.trackingNumber || "Pending dispatch"}</p>
            </div>
          </div>

          {order.statusHistory && order.statusHistory.length > 0 && (
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-3">Status History</h3>
              <ul className="order-timeline space-y-5 border-l border-border-strong pl-5 text-sm">
                {order.statusHistory.map((h) => (
                  <li key={h.id}>
                    <span className="uppercase font-semibold">{h.status}</span> — {h.note}
                    <span className="block text-muted text-[10px]">
                      {new Date(h.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {order.items && order.items.length > 0 && (
            <div className="border-t border-border pt-4 space-y-2">
              {order.items.map((it) => (
                <div key={it.id} className="flex justify-between gap-3 text-sm">
                  <span>
                    {it.productName} ({it.size}/{it.color}) × {it.quantity}
                  </span>
                  <span className="shrink-0 font-medium">{formatBDT(it.lineTotal)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
