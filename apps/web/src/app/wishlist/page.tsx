"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

interface WishItem {
  productId: string;
  name: string;
  slug: string;
  sku: string;
  regularPrice: number;
  salePrice?: number | null;
  categoryName: string;
  imageUrl: string;
  totalStock: number;
}

export default function WishlistPage() {
  const { user, toggleWishlist } = useStore();
  const [items, setItems] = useState<WishItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<{ items: WishItem[] }>("/wishlist")
      .then((r) => setItems(r.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <Heart className="w-10 h-10 text-muted mx-auto mb-3" strokeWidth={1.3} />
        <h1 className="store-title">Your Wishlist</h1>
        <p className="text-sm text-muted mt-2">Sign in to save and view your favorite items.</p>
        <Link href="/login" className="inline-block mt-6 bg-ink text-white px-7 py-3 text-xs uppercase tracking-[0.14em]">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-10 py-10 md:py-14">
      <h1 className="store-title mb-8">Wishlist ({items.length})</h1>
      {loading ? (
        <p className="text-sm text-muted">Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div className="bg-surface border border-border py-20 text-center">
          <p className="text-sm text-muted">No saved items yet.</p>
          <Link href="/shop" className="inline-block mt-5 bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-[0.14em]">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
          {items.map((it) => (
            <div key={it.productId} className="bg-surface border border-border flex flex-col min-w-0">
              <Link href={`/products/${it.slug}`} className="aspect-[4/5] bg-stone overflow-hidden">
                <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
              </Link>
              <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase text-muted truncate">{it.categoryName}</p>
                  <Link href={`/products/${it.slug}`} className="text-xs sm:text-sm font-medium hover:underline line-clamp-2">
                    {it.name}
                  </Link>
                  <p className="text-sm font-semibold mt-1">{formatBDT(it.salePrice ?? it.regularPrice)}</p>
                </div>
                <div className="flex gap-1.5 sm:gap-2">
                  <Link
                    href={`/products/${it.slug}`}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center text-center bg-ink text-white px-2 py-2 text-[10px] sm:text-[11px] uppercase tracking-wider whitespace-nowrap"
                  >
                    Select Size
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleWishlist(it.productId);
                      load();
                    }}
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center border border-border hover:border-sale hover:text-sale shrink-0"
                    aria-label={`Remove ${it.name} from wishlist`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
