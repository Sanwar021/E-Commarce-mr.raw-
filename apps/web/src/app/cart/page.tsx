"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

export default function CartPage() {
  const { cart, updateCartQty, removeCartItem, applyCoupon } = useStore();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await applyCoupon(code.trim());
      setCode("");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Invalid coupon");
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <ShoppingBag className="w-12 h-12 text-muted mx-auto mb-4" strokeWidth={1.3} />
        <h1 className="store-title">Your shopping bag is empty</h1>
        <p className="text-sm text-muted mt-2">Discover modern essentials and traditional wear.</p>
        <Link
          href="/shop"
          className="inline-block mt-6 bg-ink text-white px-7 py-3 text-xs uppercase tracking-[0.14em]"
        >
          Shop Collection
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-10 py-10 md:py-14">
      <h1 className="store-title mb-8">
        Shopping Bag ({cart.itemCount})
      </h1>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 divide-y divide-border border-t border-b border-border bg-surface">
          {cart.items.map((item) => (
            <div key={item.id} className="flex gap-5 p-5">
              <Link href={`/products/${item.productSlug}`} className="w-24 h-28 bg-stone shrink-0 overflow-hidden">
                <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" />
              </Link>
              <div className="flex-1 flex flex-col justify-between">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={`/products/${item.productSlug}`} className="font-medium hover:underline">
                      {item.productName}
                    </Link>
                    <p className="text-xs text-muted mt-1">
                      Size: {item.size} · Color: {item.color} · SKU: {item.sku}
                    </p>
                  </div>
                  <button
                    onClick={() => removeCartItem(item.id)}
                    className="text-muted hover:text-sale"
                    aria-label="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center border border-border">
                    <button onClick={() => updateCartQty(item.id, item.quantity - 1)} className="px-3 py-1.5 hover:bg-stone">
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-4 text-xs font-medium">{item.quantity}</span>
                    <button onClick={() => updateCartQty(item.id, Math.min(item.stock, item.quantity + 1))} className="px-3 py-1.5 hover:bg-stone">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-sm">{formatBDT(item.lineTotal)}</p>
                    <p className="text-[11px] text-muted">{formatBDT(item.unitPrice)} each</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4">
          <div className="order-panel p-4 sm:p-6 space-y-5 sticky top-24">
            <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Order Summary</h2>
            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Coupon code (RAW10)"
                className="flex-1 border border-border px-3 py-2 text-xs outline-none focus:border-ink"
              />
              <button type="submit" className="px-4 border border-ink text-xs uppercase tracking-wider hover:bg-ink hover:text-white transition-colors">
                Apply
              </button>
            </form>
            {err && <p className="text-xs text-sale">{err}</p>}
            <div className="space-y-2 text-sm border-t border-border pt-4">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatBDT(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({cart.couponCode})</span>
                  <span>-{formatBDT(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted text-xs">
                <span>Delivery charge</span>
                <span>Calculated at checkout</span>
              </div>
              <div className="flex justify-between font-semibold text-base border-t border-border pt-3">
                <span>Total</span>
                <span>{formatBDT(cart.total)}</span>
              </div>
            </div>
            <Link
              href="/checkout"
              className="block w-full text-center bg-ink text-white py-3.5 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
