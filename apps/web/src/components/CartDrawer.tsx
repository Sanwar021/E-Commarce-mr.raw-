"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, Trash2, X, ShoppingBag } from "lucide-react";
import { formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeCartItem, applyCoupon } = useStore();
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError("");
    setBusy(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput("");
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : "Invalid coupon");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="fixed inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
      <aside className="relative w-full max-w-md bg-surface h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 sm:px-6 h-16 border-b border-border shrink-0">
          <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">
            Shopping Bag ({cart?.itemCount || 0})
          </h2>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {!cart || cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-muted mb-3" strokeWidth={1.3} />
              <p className="text-sm font-medium mb-1">Your bag is empty</p>
              <p className="text-xs text-muted mb-6">Explore our latest menswear arrivals.</p>
              <Link
                href="/shop"
                onClick={() => setCartOpen(false)}
                className="bg-ink text-white text-xs uppercase tracking-[0.14em] px-6 py-3"
              >
                Shop Collection
              </Link>
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.id} className="flex gap-4 pb-5 border-b border-border">
                <Link
                  href={`/products/${item.productSlug}`}
                  onClick={() => setCartOpen(false)}
                  className="w-20 h-24 bg-stone shrink-0 overflow-hidden"
                >
                  <img
                    src={item.imageUrl || "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=200&q=70"}
                    alt={item.productName}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={() => setCartOpen(false)}
                        className="text-sm font-medium truncate hover:underline"
                      >
                        {item.productName}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.id)}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center -mr-2 -mt-2 text-muted hover:text-sale transition-colors shrink-0"
                        aria-label={`Remove ${item.productName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {item.size} / {item.color}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                    <div className="flex items-center border border-border">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center hover:bg-stone"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, Math.min(item.stock, item.quantity + 1))}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center hover:bg-stone"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-medium shrink-0">{formatBDT(item.lineTotal)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <div className="border-t border-border p-4 sm:p-6 space-y-4 bg-canvas pb-safe shrink-0">
            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                aria-label="Coupon code"
                placeholder="Coupon code (e.g. RAW10)"
                className="flex-1 min-w-0 min-h-[42px] bg-surface border border-border px-3 py-2 text-xs outline-none focus:border-ink"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] px-4 border border-ink text-xs uppercase tracking-wider hover:bg-ink hover:text-white transition-colors shrink-0"
              >
                Apply
              </button>
            </form>
            {couponError && <p className="text-xs text-sale">{couponError}</p>}
            {cart.couponCode && (
              <div className="flex items-center justify-between text-xs text-emerald-700">
                <span>Coupon {cart.couponCode} applied</span>
                <button
                  onClick={() => applyCoupon("")}
                  className="underline text-muted hover:text-ink"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatBDT(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatBDT(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
                <span>Estimated Total</span>
                <span>{formatBDT(cart.total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="min-h-[44px] inline-flex items-center justify-center text-center border border-ink py-3 text-xs uppercase tracking-[0.12em] font-medium hover:bg-stone transition-colors"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="min-h-[44px] inline-flex items-center justify-center text-center bg-accent text-white py-3 text-xs font-heading uppercase tracking-[0.12em] font-semibold hover:bg-accent-hover transition-colors"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
