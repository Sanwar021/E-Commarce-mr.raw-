"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { CartSummary, Category, PublicSettings, User } from "@/types";

interface StoreContextValue {
  user: User | null;
  authLoading: boolean;
  cart: CartSummary | null;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  categories: Category[];
  settings: PublicSettings;
  wishlistIds: string[];
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addToCart: (productId: string, variantId: string, quantity?: number) => Promise<void>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean>;
  toast: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<PublicSettings>({});
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: User | null }>("/auth/me");
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await apiFetch<CartSummary>("/cart");
      setCart(res);
    } catch {
      // ignore if API unreachable briefly
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: { productId: string }[] }>("/wishlist");
      setWishlistIds(res.items.map((i) => i.productId));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshCart();
    apiFetch<{ items: Category[] }>("/categories")
      .then((r) => setCategories(r.items || []))
      .catch(() => {});
    apiFetch<PublicSettings>("/settings")
      .then((s) => setSettings(s || {}))
      .catch(() => {});
  }, [refreshUser, refreshCart]);

  useEffect(() => {
    if (user) {
      refreshWishlist();
    } else {
      setWishlistIds([]);
    }
  }, [user, refreshWishlist]);

  const addToCart = useCallback(
    async (productId: string, variantId: string, quantity = 1) => {
      const res = await apiFetch<CartSummary>("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, variantId, quantity }),
      });
      setCart(res);
      setCartOpen(true);
      showToast("Added to shopping bag");
    },
    [showToast]
  );

  const updateCartQty = useCallback(async (itemId: string, quantity: number) => {
    const res = await apiFetch<CartSummary>(`/cart/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
    setCart(res);
  }, []);

  const removeCartItem = useCallback(async (itemId: string) => {
    const res = await apiFetch<CartSummary>(`/cart/items/${itemId}`, {
      method: "DELETE",
    });
    setCart(res);
  }, []);

  const applyCoupon = useCallback(async (code: string) => {
    const res = await apiFetch<CartSummary>("/cart/coupon", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    setCart(res);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!user) {
        showToast("Please sign in to save items to your wishlist");
        return false;
      }
      const res = await apiFetch<{ inWishlist: boolean }>("/wishlist/toggle", {
        method: "POST",
        body: JSON.stringify({ productId }),
      });
      setWishlistIds((prev) =>
        res.inWishlist
          ? Array.from(new Set([...prev, productId]))
          : prev.filter((id) => id !== productId)
      );
      showToast(res.inWishlist ? "Saved to wishlist" : "Removed from wishlist");
      return res.inWishlist;
    },
    [user, showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        cart,
        cartOpen,
        setCartOpen,
        categories,
        settings,
        wishlistIds,
        refreshUser,
        refreshCart,
        refreshWishlist,
        addToCart,
        updateCartQty,
        removeCartItem,
        applyCoupon,
        toggleWishlist,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 max-w-sm sm:max-w-md z-50 bg-ink text-white text-xs tracking-wide px-5 py-3 shadow-lg border border-white/10"
        >
          {toast}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
