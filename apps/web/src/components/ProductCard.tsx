"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Heart, ShoppingBag, X } from "lucide-react";
import { formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import { ImageMagnifier } from "@/components/ImageMagnifier";
import type { Product } from "@/types";

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, showToast } = useStore();
  const [hovered, setHovered] = useState(false);
  const [adding, setAdding] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [qvImgIdx, setQvImgIdx] = useState(0);

  useEffect(() => {
    if (!quickViewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQuickViewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickViewOpen]);

  const primaryImg = product.images?.[0]?.url;
  const secondaryImg = product.images?.[1]?.url || primaryImg;
  const inWishlist = wishlistIds.includes(product.id);
  const currentPrice = product.salePrice ?? product.regularPrice;
  const hasDiscount =
    product.salePrice !== null &&
    product.salePrice !== undefined &&
    product.salePrice < product.regularPrice;
  const discountPct = hasDiscount
    ? Math.round(((product.regularPrice - currentPrice) / product.regularPrice) * 100)
    : 0;

  const availableVariants = (product.variants || []).filter((v) => v.isActive && v.stockQuantity > 0);
  const colors = Array.from(
    new Map((product.variants || []).filter((v) => v.isActive).map((v) => [v.color, v.colorHex || "#0A0A0A"])).entries()
  );
  const [selectedColor, setSelectedColor] = useState(availableVariants[0]?.color || colors[0]?.[0] || "");
  const sizes = Array.from(new Set(availableVariants.map((v) => v.size)));
  const [selectedSize, setSelectedSize] = useState(sizes[0] || "");

  const chosenVariant =
    availableVariants.find((v) => v.color === selectedColor && v.size === selectedSize) ||
    availableVariants.find((v) => v.color === selectedColor) ||
    availableVariants.find((v) => v.size === selectedSize) ||
    availableVariants[0];

  // Match color-tagged image when customer selects a color
  const colorMatchedImg = product.images?.find(
    (img) => img.color && selectedColor && img.color.toLowerCase() === selectedColor.toLowerCase()
  )?.url;
  const displayedImg = hovered ? secondaryImg : colorMatchedImg || primaryImg;

  const handleAdd = async (goCheckout = false, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!chosenVariant) {
      showToast("This product is currently out of stock");
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, chosenVariant.id, 1);
      if (goCheckout) router.push("/checkout");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add to bag");
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <article
        className="product-tile group flex min-w-0 flex-col bg-bg"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* 4:5 Image Surface */}
        <div className="relative aspect-[4/5] bg-surface overflow-hidden">
          <Link href={`/products/${product.slug}`} className="block w-full h-full">
            {displayedImg ? <img
              src={displayedImg}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-[1.04]"
              loading="lazy"
            /> : <div className="grid h-full place-items-center px-4 text-center text-xs uppercase tracking-widest text-muted">Photography coming soon</div>}
          </Link>

          {/* Badges */}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
            {hasDiscount && (
              <span className="bg-sale text-white text-[10px] font-heading font-semibold tracking-[0.1em] uppercase px-2.5 py-0.5">
                -{discountPct}%
              </span>
            )}
            {!hasDiscount && product.isNewArrival && (
              <span className="bg-brand text-white text-[10px] font-heading font-semibold tracking-[0.1em] uppercase px-2.5 py-0.5">
                New
              </span>
            )}
          </div>

          {/* Wishlist & Quick View */}
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex flex-col gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
              aria-pressed={inWishlist}
              className="w-9 h-9 sm:w-10 sm:h-10 bg-bg/95 hover:bg-bg border border-border flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Heart
                className={`w-4 h-4 ${inWishlist ? "fill-sale text-sale" : "text-ink"}`}
                strokeWidth={1.7}
              />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setQuickViewOpen(true);
              }}
              aria-label={`Quick view ${product.name}`}
              className="w-9 h-9 sm:w-10 sm:h-10 bg-bg/95 hover:bg-bg border border-border flex items-center justify-center transition-all opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Eye className="w-4 h-4 text-ink" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        {/* Info */}
        <div className="flex flex-1 flex-col gap-2 px-2 py-3 sm:px-3 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-heading uppercase tracking-[0.1em] text-brand-ink font-semibold truncate">
              {product.categoryName || "Menswear"}
            </p>
            {availableVariants.length === 0 && (
              <span className="text-[10px] text-sale font-medium">{product.sku.startsWith("CONCEPT-") ? "Coming soon" : "Sold out"}</span>
            )}
          </div>

          <Link
            href={`/products/${product.slug}`}
            className="text-sm font-semibold leading-snug text-ink hover:underline line-clamp-2 min-h-[2.5em]"
          >
            {product.name}
          </Link>

          <div className="flex items-center gap-2">
            <span className={`text-sm font-heading font-bold ${hasDiscount ? "text-sale" : "text-ink"}`}>
              {formatBDT(currentPrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted line-through">
                {formatBDT(product.regularPrice)}
              </span>
            )}
          </div>

          {/* Color Swatches */}
          {colors.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5" aria-label="Available colors">
              {colors.slice(0, 6).map(([cName, cHex]) => (
                <button
                  key={cName}
                  type="button"
                  title={cName}
                  aria-label={`Color ${cName}`}
                  aria-pressed={selectedColor === cName}
                  onClick={() => setSelectedColor(cName)}
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    selectedColor === cName
                      ? "ring-1 ring-offset-1 ring-ink border-ink scale-110"
                      : "border-black/25 hover:scale-110"
                  }`}
                  style={{ backgroundColor: cHex }}
                />
              ))}
            </div>
          )}

          {/* Inline Size Selector */}
          {sizes.length > 0 && sizes[0] !== "One Size" && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {sizes.slice(0, 5).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[28px] min-h-[28px] sm:min-w-[26px] sm:min-h-[26px] px-1.5 py-0.5 text-[10px] border transition-colors inline-flex items-center justify-center ${
                    (selectedSize || sizes[0]) === sz
                      ? "bg-ink text-white border-ink"
                      : "bg-surface text-ink border-border hover:border-brand"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-1.5 mt-auto pt-2">
            <button
              type="button"
              disabled={adding || !chosenVariant}
              onClick={(e) => handleAdd(false, e)}
              className="min-h-[42px] sm:min-h-[38px] bg-ink hover:bg-brand-ink text-white px-2 py-2 text-[10px] sm:text-[11px] xl:text-[10px] font-heading font-semibold uppercase tracking-[0.08em] sm:tracking-[0.1em] transition-colors disabled:bg-border-neutral flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              {adding ? "..." : "Add to Bag"}
            </button>
            <button
              type="button"
              disabled={adding || !chosenVariant}
              onClick={(e) => handleAdd(true, e)}
              className="min-h-[42px] sm:min-h-[38px] border border-accent text-accent-ink hover:bg-accent hover:text-white px-2 py-2 text-[10px] sm:text-[11px] xl:text-[10px] font-heading font-semibold uppercase tracking-[0.08em] sm:tracking-[0.1em] transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              Buy Now
            </button>
          </div>
        </div>
      </article>

      {/* Quick View Modal */}
      {quickViewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view: ${product.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink/60 overflow-y-auto"
          onClick={() => setQuickViewOpen(false)}
        >
          <div
            className="bg-bg border border-border-strong max-w-2xl w-full max-h-[92svh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 animate-ig-page"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col bg-surface min-w-0">
              <div className="aspect-[4/5] bg-surface overflow-hidden">
                {primaryImg ? <ImageMagnifier
                  src={product.images?.[qvImgIdx]?.url || colorMatchedImg || primaryImg}
                  alt={product.images?.[qvImgIdx]?.altText || product.name}
                  zoom={2.0}
                /> : <div className="grid h-full place-items-center px-4 text-center text-xs uppercase tracking-widest text-muted">Photography coming soon</div>}
              </div>
              {product.images && product.images.length > 1 && (
                <div className="flex gap-1.5 p-2 overflow-x-auto border-t border-border bg-bg">
                  {product.images.slice(0, 6).map((im, idx) => (
                    <button
                      key={im.id || idx}
                      type="button"
                      onClick={() => setQvImgIdx(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className={`w-12 h-14 shrink-0 border overflow-hidden ${
                        qvImgIdx === idx ? "border-ink ring-1 ring-ink" : "border-border opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={im.url} alt={im.altText || product.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4 sm:p-6 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-heading uppercase tracking-[0.12em] text-brand-ink font-semibold">
                    {product.categoryName}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuickViewOpen(false)}
                    aria-label="Close quick view"
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center -mr-2 -mt-2 shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <h3 className="text-xl font-heading font-semibold mt-1">{product.name}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-lg font-bold ${hasDiscount ? "text-sale" : "text-ink"}`}>
                    {formatBDT(currentPrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-sm text-muted line-through">
                      {formatBDT(product.regularPrice)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted mt-3 leading-relaxed">
                  {product.shortDescription || product.description}
                </p>
                {colors.length > 0 && (
                  <div className="mt-4">
                    <p className="text-[11px] uppercase tracking-wider font-semibold mb-2">
                      Color: <span className="font-normal text-muted">{selectedColor}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {colors.slice(0, 6).map(([cName, cHex]) => (
                        <button
                          key={cName}
                          type="button"
                          onClick={() => {
                            setSelectedColor(cName);
                            const matchIdx = product.images?.findIndex(
                              (im) => im.color && im.color.toLowerCase() === cName.toLowerCase()
                            );
                            if (matchIdx !== undefined && matchIdx >= 0) setQvImgIdx(matchIdx);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] border ${
                            selectedColor === cName
                              ? "border-ink bg-ink text-white"
                              : "border-border bg-surface text-ink hover:border-brand"
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: cHex }} />
                          {cName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {sizes.length > 0 && (
                  <div className="mt-4">
                    <p className="text-[11px] uppercase tracking-wider font-semibold mb-2">Select Size</p>
                    <div className="flex flex-wrap gap-1.5">
                      {sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSize(sz)}
                          className={`px-3 py-1.5 text-xs border ${
                            (selectedSize || sizes[0]) === sz
                              ? "bg-ink text-white border-ink"
                              : "bg-surface text-ink border-border hover:border-brand"
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 mt-6">
                <button
                  type="button"
                  disabled={adding || !chosenVariant}
                  onClick={() => handleAdd(false)}
                  className="w-full min-h-[44px] bg-brand hover:bg-brand-hover text-white py-3 text-xs font-heading font-semibold uppercase tracking-[0.12em] transition-colors"
                >
                  Add to Bag
                </button>
                <Link
                  href={`/products/${product.slug}`}
                  onClick={() => setQuickViewOpen(false)}
                  className="min-h-[44px] inline-flex w-full items-center justify-center text-center border border-border-strong py-2.5 text-xs uppercase tracking-[0.1em] hover:border-ink transition-colors"
                >
                  View Full Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

