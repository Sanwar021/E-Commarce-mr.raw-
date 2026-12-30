"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Check, Heart, Minus, Plus, Ruler, Star, X } from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import { ProductCard } from "@/components/ProductCard";
import { ImageMagnifier } from "@/components/ImageMagnifier";
import type { Product, Review } from "@/types";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, user, showToast } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");

  useEffect(() => {
    if (!sizeGuideOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSizeGuideOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sizeGuideOpen]);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ product: Product; related: Product[]; reviews: Review[] }>(
      `/products/${params.slug}`
    )
      .then((res) => {
        setProduct(res.product);
        setRelated(res.related || []);
        setReviews(res.reviews || []);
        setActiveImg(0);
        const first = res.product.variants?.find((v) => v.isActive && v.stockQuantity > 0) || res.product.variants?.[0];
        if (first) {
          setSelectedColor(first.color);
          setSelectedSize(first.size);
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [params.slug]);

  const colors = useMemo(() => {
    const map = new Map<string, string>();
    product?.variants?.forEach((v) => {
      if (v.isActive) map.set(v.color, v.colorHex || "#0A0A0A");
    });
    return Array.from(map.entries());
  }, [product]);

  const sizes = useMemo(() => {
    const set = new Set<string>();
    product?.variants?.forEach((v) => {
      if (v.isActive) set.add(v.size);
    });
    return Array.from(set);
  }, [product]);

  const activeVariant = useMemo(() => {
    return product?.variants?.find(
      (v) => v.isActive && v.color === selectedColor && v.size === selectedSize
    );
  }, [product, selectedColor, selectedSize]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
        <div className="aspect-[4/5] bg-stone" />
        <div className="space-y-4">
          <div className="h-4 w-32 bg-stone" />
          <div className="h-8 w-3/4 bg-stone" />
          <div className="h-6 w-28 bg-stone" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <h1 className="text-2xl font-semibold">Product not found</h1>
        <Link href="/shop" className="inline-block mt-6 bg-ink text-white px-6 py-3 text-xs uppercase tracking-[0.14em]">
          Back to Shop
        </Link>
      </div>
    );
  }

  const images = product.images ?? [];

  const unitPrice = activeVariant?.priceOverride ?? product.salePrice ?? product.regularPrice;
  const hasDiscount = unitPrice < product.regularPrice;
  const inWishlist = wishlistIds.includes(product.id);
  const stock = activeVariant?.stockQuantity ?? 0;
  const comingSoon = product.sku.startsWith("CONCEPT-") && !product.variants?.some((variant) => variant.isActive && variant.stockQuantity > 0);

  const handleAdd = async (goCheckout = false) => {
    if (!activeVariant || stock < 1) {
      showToast("Please select an in-stock size and color");
      return;
    }
    setBusy(true);
    try {
      await addToCart(product.id, activeVariant.id, qty);
      if (goCheckout) router.push("/checkout");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add item");
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rv = await apiFetch<Review>(`/products/${product.id}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, title: revTitle, comment: revComment }),
      });
      setReviews((prev) => [rv, ...prev.filter((r) => r.userId !== rv.userId)]);
      setRevTitle("");
      setRevComment("");
      showToast("Review submitted");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not submit review");
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-8 md:py-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-muted mb-6 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/categories/${product.categorySlug}`} className="hover:text-ink">
          {product.categoryName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink break-words min-w-0">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
          {images.length > 1 && (
            <div className="flex md:flex-col gap-3 overflow-x-auto md:w-20 shrink-0">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`View image ${i + 1}: ${img.altText || product.name}`}
                  aria-current={i === activeImg ? "true" : undefined}
                  onClick={() => setActiveImg(i)}
                  className={`w-16 md:w-full aspect-[4/5] border shrink-0 overflow-hidden bg-stone transition-all ${
                    i === activeImg
                      ? "border-ink ring-1 ring-ink"
                      : "border-border opacity-70 hover:opacity-100 hover:border-ink/50"
                  }`}
                >
                  <img src={img.url} alt={img.altText || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="aspect-[4/5] bg-stone border border-border overflow-hidden">
              {images.length > 0 ? <ImageMagnifier
                src={images[activeImg]?.url}
                alt={images[activeImg]?.altText || product.name}
                zoom={2.35}
              /> : <div className="grid h-full place-items-center px-4 text-center text-xs uppercase tracking-widest text-muted">Photography coming soon</div>}
            </div>
            <div className="flex items-center justify-between gap-3 mt-2.5 text-[11px] text-muted">
              <span className="truncate">
                {images[activeImg]?.altText || product.name}
                {images[activeImg]?.color ? ` · ${images[activeImg].color}` : ""}
              </span>
              <span className="shrink-0 font-heading tracking-[0.12em]">
                {images.length > 0 && `${activeImg + 1} / ${images.length}`}
              </span>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="lg:col-span-5 flex flex-col">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">
            {product.categoryName} · {product.sku}
          </p>
          <h1 className="store-title mt-2 break-words">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-4">
            <span className={`text-2xl font-semibold ${hasDiscount ? "text-sale" : "text-ink"}`}>
              {formatBDT(unitPrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-base text-muted line-through">
                  {formatBDT(product.regularPrice)}
                </span>
                <span className="text-[11px] bg-sale text-white px-2 py-0.5 uppercase tracking-wider">
                  Save {formatBDT(product.regularPrice - unitPrice)}
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-muted leading-relaxed mt-5">
            {product.shortDescription || product.description}
          </p>

          {/* Color Selector */}
          {colors.length > 0 && (
            <div className="mt-7">
              <p className="text-xs uppercase tracking-[0.12em] font-medium mb-2.5">
                Color: <span className="text-muted font-normal">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {colors.map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setSelectedColor(name);
                      const matchIdx = product?.images?.findIndex(
                        (im) => im.color && im.color.toLowerCase() === name.toLowerCase()
                      );
                      if (matchIdx !== undefined && matchIdx >= 0) {
                        setActiveImg(matchIdx);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 border text-xs transition-colors ${
                      selectedColor === name
                        ? "border-ink bg-ink text-white"
                        : "border-border bg-surface text-ink hover:border-ink"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/20"
                      style={{ backgroundColor: hex }}
                    />
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {sizes.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs uppercase tracking-[0.12em] font-medium">
                  Size: <span className="text-muted font-normal">{selectedSize}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs underline text-muted hover:text-ink"
                >
                  <Ruler className="w-3.5 h-3.5" /> Size Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizes.map((sz) => {
                  const v = product.variants?.find(
                    (vr) => vr.isActive && vr.color === selectedColor && vr.size === sz
                  );
                  const available = Boolean(v && v.stockQuantity > 0);
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!available}
                      onClick={() => setSelectedSize(sz)}
                      className={`min-w-[48px] px-3 py-2 text-xs border transition-colors ${
                        selectedSize === sz
                          ? "bg-ink text-white border-ink"
                          : available
                          ? "bg-surface text-ink border-border hover:border-ink"
                          : "bg-stone text-muted/60 border-border line-through cursor-not-allowed"
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stock Status */}
          <div className="mt-5 text-xs flex items-center gap-2">
            {stock > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <Check className="w-3.5 h-3.5" />
                {stock <= 5 ? `Only ${stock} left in stock` : `In stock (${stock} available)`}
              </span>
            ) : (
              <span className="text-sale font-medium">{comingSoon ? "Coming soon · Design concept" : "Out of stock"}</span>
            )}
          </div>

          {/* Qty & Buttons */}
          <div className="mt-7 flex items-center gap-2 sm:gap-3">
            <div className="flex items-center border border-border bg-surface h-12 shrink-0">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="min-w-[36px] sm:min-w-[40px] px-2 sm:px-2.5 h-full hover:bg-stone inline-flex items-center justify-center"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 sm:px-4 text-sm font-medium tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                className="min-w-[36px] sm:min-w-[40px] px-2 sm:px-2.5 h-full hover:bg-stone inline-flex items-center justify-center"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              disabled={busy || stock < 1}
              onClick={() => handleAdd(false)}
              className="flex-1 min-w-0 h-12 px-2 sm:px-4 bg-ink text-white text-[11px] sm:text-xs uppercase tracking-[0.1em] sm:tracking-[0.14em] font-semibold hover:opacity-90 disabled:bg-muted transition-opacity whitespace-nowrap"
            >
              {stock < 1 ? (comingSoon ? "Coming soon" : "Out of Stock") : busy ? "Adding..." : "Add to Bag"}
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className="h-12 w-12 shrink-0 border border-border bg-surface flex items-center justify-center hover:border-ink"
              aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={inWishlist}
            >
              <Heart className={`w-4 h-4 ${inWishlist ? "fill-ink text-ink" : ""}`} />
            </button>
          </div>
          <button
            type="button"
            disabled={busy || stock < 1}
            onClick={() => handleAdd(true)}
            className="mt-3 h-12 w-full border border-ink text-xs uppercase tracking-[0.14em] font-semibold hover:bg-ink hover:text-white transition-colors disabled:opacity-40"
          >
            Buy Now
          </button>

          {/* Details Accordion-style Info */}
          <div className="mt-9 pt-6 border-t border-border space-y-5 text-sm">
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-1.5">
                Description
              </h3>
              <p className="text-muted leading-relaxed">{product.description}</p>
            </div>
            {product.material && (
              <div>
                <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-1.5">
                  Fabric &amp; Material
                </h3>
                <p className="text-muted">{product.material}</p>
              </div>
            )}
            {product.careInstructions && (
              <div>
                <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-1.5">
                  Care Instructions
                </h3>
                <p className="text-muted">{product.careInstructions}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-20 pt-12 border-t border-border">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="text-xl font-semibold">Customer Reviews ({reviews.length})</h2>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="mt-6 space-y-3 bg-surface border border-border p-5">
                <p className="text-xs uppercase tracking-[0.12em] font-semibold">Write a Review</p>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} out of 5 stars`}
                      aria-pressed={n === rating}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center"
                    >
                      <Star className={`w-4 h-4 ${n <= rating ? "fill-ink text-ink" : "text-border"}`} />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Headline (optional)"
                  className="w-full border border-border px-3 py-2 text-sm outline-none focus:border-ink"
                />
                <textarea
                  required
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share your honest experience with fit and fabric..."
                  className="w-full border border-border px-3 py-2 text-sm outline-none focus:border-ink"
                />
                <button
                  type="submit"
                  className="bg-ink text-white px-5 py-2.5 text-xs uppercase tracking-[0.14em]"
                >
                  Submit Review
                </button>
              </form>
            ) : (
              <p className="text-sm text-muted mt-3">
                <Link href="/login" className="underline text-ink">Sign in</Link> to leave a review.
              </p>
            )}
          </div>
          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">No reviews yet for this item.</p>
            ) : (
              reviews.map((rv) => (
                <div key={rv.id} className="bg-surface border border-border p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-sm font-medium">{rv.userName || "Customer"}</span>
                      {rv.isVerifiedPurchase && (
                        <span className="text-[10px] bg-stone px-2 py-0.5 uppercase tracking-wider text-emerald-700">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-3.5 h-3.5 ${i < rv.rating ? "fill-ink text-ink" : "text-border"}`} />
                      ))}
                    </div>
                  </div>
                  {rv.title && <p className="text-sm font-semibold mt-2">{rv.title}</p>}
                  <p className="text-sm text-muted mt-1">{rv.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 sm:mt-20 pt-10 sm:pt-12 border-t border-border">
          <h2 className="text-2xl font-semibold mb-6 sm:mb-8">You May Also Like</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Size guide"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            className="bg-surface max-w-lg w-full max-h-[90svh] overflow-y-auto p-5 sm:p-6 border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="text-sm uppercase tracking-[0.14em] font-semibold">Size Guide (Inches)</h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Close size guide"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center -mr-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="table-scroll">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted uppercase">
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">Chest</th>
                    <th className="py-2 pr-3">Length</th>
                    <th className="py-2">Shoulder</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr><td className="py-2 pr-3 font-medium">S</td><td className="pr-3">38</td><td className="pr-3">27</td><td>17</td></tr>
                  <tr><td className="py-2 pr-3 font-medium">M</td><td className="pr-3">40</td><td className="pr-3">28</td><td>18</td></tr>
                  <tr><td className="py-2 pr-3 font-medium">L</td><td className="pr-3">42</td><td className="pr-3">29</td><td>19</td></tr>
                  <tr><td className="py-2 pr-3 font-medium">XL</td><td className="pr-3">44</td><td className="pr-3">30</td><td>20</td></tr>
                  <tr><td className="py-2 pr-3 font-medium">XXL</td><td className="pr-3">46</td><td className="pr-3">31</td><td>21</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-muted mt-4">
              Demo size chart. Measurements may vary slightly by silhouette.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
