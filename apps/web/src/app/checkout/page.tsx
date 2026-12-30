"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock } from "lucide-react";
import { apiFetch, BD_DISTRICTS, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Order } from "@/types";

export default function CheckoutPage() {
  const { user, cart, settings, refreshCart } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [district, setDistrict] = useState("Dhaka");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [instructions, setInstructions] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bkash" | "nagad">("cod");
  const [txnRef, setTxnRef] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      setName((v) => v || user.fullName);
      setPhone((v) => v || user.phone || "");
      setEmail((v) => v || user.email);
    }
  }, [user]);

  useEffect(() => {
    if (cart?.couponCode) setCouponCode(cart.couponCode);
  }, [cart?.couponCode]);

  const insideCharge = settings.delivery?.insideDhakaCharge ?? 70;
  const outsideCharge = settings.delivery?.outsideDhakaCharge ?? 130;
  const deliveryCharge = district === "Dhaka" ? insideCharge : outsideCharge;
  const subtotal = cart?.subtotal || 0;
  const discount = cart?.discountAmount || 0;
  const estimatedTotal = Math.max(0, subtotal - discount + deliveryCharge);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const idempKey = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const order = await apiFetch<Order>("/checkout", {
        method: "POST",
        headers: { "Idempotency-Key": idempKey },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          customerEmail: email,
          district,
          area,
          deliveryAddress: address,
          deliveryInstructions: instructions,
          paymentMethod,
          transactionReference: paymentMethod === "cod" ? "" : txnRef,
          couponCode,
        }),
      });
      setConfirmedOrder(order);
      await refreshCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-8 sm:py-20">
        <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto mb-4" />
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Order Confirmed</p>
        <h1 className="store-title mt-2">Thank You, {confirmedOrder.customerName}</h1>
        <p className="text-sm text-muted mt-3">
          Your order <span className="font-semibold text-ink">{confirmedOrder.orderNumber}</span> has been placed successfully.
        </p>

        <div className="order-panel mt-8 space-y-3 p-4 text-left text-sm sm:p-7">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-muted">Order Status</span>
            <span className="uppercase font-medium text-xs bg-stone px-2 py-0.5">{confirmedOrder.orderStatus}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-muted">Payment Method</span>
            <span className="uppercase font-medium">{confirmedOrder.paymentMethod}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-muted">Payment Status</span>
            <span className="uppercase text-xs">{confirmedOrder.paymentStatus.replace("_", " ")}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span>{formatBDT(confirmedOrder.deliveryCharge)}</span>
          </div>
          <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
            <span>Total Amount</span>
            <span>{formatBDT(confirmedOrder.totalAmount)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <Link
            href={`/track-order?orderNumber=${encodeURIComponent(confirmedOrder.orderNumber)}`}
            className="bg-ink text-white px-6 py-3 text-xs uppercase tracking-[0.14em]"
          >
            Track Order
          </Link>
          <Link
            href="/shop"
            className="border border-ink px-6 py-3 text-xs uppercase tracking-[0.14em]"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <h1 className="store-title">No items to check out</h1>
        <Link href="/shop" className="inline-block mt-6 bg-ink text-white px-7 py-3 text-xs uppercase tracking-[0.14em]">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-10 py-10 md:py-14">
      <h1 className="store-title mb-8">Checkout</h1>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-8">
          <div className="order-panel space-y-4 p-4 sm:p-6">
            <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">
              1. Customer &amp; Delivery Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-muted mb-1">Full Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Phone Number (BD) *</label>
                <input required placeholder="017XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Email (optional)</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-muted mb-1">District *</label>
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm bg-surface outline-none focus:border-ink">
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Area / Upazila</label>
                <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Dhanmondi, Banani" className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Full Delivery Address *</label>
              <textarea required rows={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House, road, flat number, landmark..." className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Delivery Instructions (optional)</label>
              <input value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
            </div>
          </div>

          <div className="order-panel space-y-4 p-4 sm:p-6">
            <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">
              2. Payment Method
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "cod", label: "Cash on Delivery", sub: "Pay when you receive" },
                { id: "bkash", label: "bKash (Manual)", sub: "Verify by Transaction ID" },
                { id: "nagad", label: "Nagad (Manual)", sub: "Verify by Transaction ID" },
              ].map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id as "cod" | "bkash" | "nagad")}
                  className={`p-4 border text-left transition-colors ${
                    paymentMethod === pm.id
                      ? "border-ink bg-ink text-white"
                      : "border-border bg-surface text-ink hover:border-ink"
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider">{pm.label}</p>
                  <p className={`text-[11px] mt-1 ${paymentMethod === pm.id ? "text-white/75" : "text-muted"}`}>
                    {pm.sub}
                  </p>
                </button>
              ))}
            </div>

            {paymentMethod !== "cod" && (
              <div className="bg-stone p-4 border border-border space-y-2 text-xs">
                <p>
                  Send payment to{" "}
                  <strong>
                    {paymentMethod === "bkash"
                      ? settings.payments?.bkashNumber || "Configure bKash number in Admin"
                      : settings.payments?.nagadNumber || "Configure Nagad number in Admin"}
                  </strong>{" "}
                  and enter your Transaction ID below. Your order stays <em>awaiting verification</em> until an admin confirms it.
                </p>
                <input
                  required
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  placeholder={`${paymentMethod.toUpperCase()} Transaction ID (TrxID)`}
                  className="w-full bg-surface border border-border px-3 py-2 text-sm outline-none focus:border-ink"
                />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="order-panel space-y-5 p-4 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Order Summary</h2>
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {cart.items.map((it) => (
                <div key={it.id} className="flex items-center gap-3 py-3 text-sm">
                  <img src={it.imageUrl} alt={it.productName} className="w-12 h-14 object-cover bg-stone shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{it.productName}</p>
                    <p className="text-xs text-muted">{it.size} / {it.color} × {it.quantity}</p>
                  </div>
                  <span className="font-medium shrink-0">{formatBDT(it.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm border-t border-border pt-4">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatBDT(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({cart.couponCode})</span>
                  <span>-{formatBDT(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>Delivery ({district === "Dhaka" ? "Inside Dhaka" : "Outside Dhaka"})</span>
                <span>{formatBDT(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base border-t border-border pt-3">
                <span>Estimated Total</span>
                <span>{formatBDT(estimatedTotal)}</span>
              </div>
            </div>

            {error && (
              <p className="text-xs text-sale bg-red-50 border border-red-200 px-3 py-2">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-ink text-white py-3.5 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90 disabled:bg-muted flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              {submitting ? "Placing Order..." : "Place Order"}
            </button>
            <p className="text-[11px] text-muted text-center">
              All totals, discounts, and stock checks are verified server-side.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
