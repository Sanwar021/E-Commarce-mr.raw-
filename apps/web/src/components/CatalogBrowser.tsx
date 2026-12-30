"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { ProductCard } from "@/components/ProductCard";
import type { Category, Paginated, Product } from "@/types";

interface Props {
  title: string;
  description?: string;
  fixedCategory?: string;
  fixedNewArrival?: boolean;
  fixedBestSeller?: boolean;
  fixedSale?: boolean;
}

const SIZES = ["S", "M", "L", "XL", "XXL", "30", "32", "34", "36", "38", "40", "42", "44"];

export function CatalogBrowser({
  title,
  description,
  fixedCategory,
  fixedNewArrival,
  fixedBestSeller,
  fixedSale,
}: Props) {
  const router = useRouter();
  const sp = useSearchParams();
  const [data, setData] = useState<Paginated<Product>>({
    items: [],
    page: 1,
    pageSize: 12,
    totalItems: 0,
    totalPages: 1,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const category = fixedCategory || sp.get("category") || "";
  const group = sp.get("group") || "";
  const q = sp.get("q") || "";
  const size = sp.get("size") || "";
  const sort = sp.get("sort") || "newest";
  const inStock = sp.get("inStock") === "true";
  const maxPrice = sp.get("maxPrice") || "";
  const page = Number(sp.get("page") || "1");

  useEffect(() => {
    apiFetch<{ items: Category[] }>("/categories")
      .then((r) => setCategories(r.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (group) params.set("group", group);
    if (q) params.set("q", q);
    if (size) params.set("size", size);
    if (sort) params.set("sort", sort);
    if (inStock) params.set("inStock", "true");
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (fixedNewArrival) params.set("newArrival", "true");
    if (fixedBestSeller) params.set("bestSeller", "true");
    if (fixedSale) params.set("sale", "true");
    params.set("page", String(page));
    params.set("pageSize", "12");

    setLoading(true);
    apiFetch<Paginated<Product>>(`/products?${params.toString()}`)
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [category, group, q, size, sort, inStock, maxPrice, page, fixedNewArrival, fixedBestSeller, fixedSale]);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(sp.toString());
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== "page") next.set("page", "1");
    router.push(`?${next.toString()}`);
  };

  const clearFilters = () => {
    router.push("?");
  };

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileFilterOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileFilterOpen]);

  const pageNumbers: (number | "ellipsis")[] = [];
  if (data.totalPages <= 7) {
    for (let i = 1; i <= data.totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (page > 3) pageNumbers.push("ellipsis");
    const start = Math.max(2, page - 1);
    const end = Math.min(data.totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) pageNumbers.push(i);
    if (page < data.totalPages - 2) pageNumbers.push("ellipsis");
    pageNumbers.push(data.totalPages);
  }

  const FilterPanel = (
    <div className="space-y-6 text-sm">
      {!fixedCategory && (
        <div>
          <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-3">
            Category
          </h3>
          <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => updateParam("category", "")}
              className={`block w-full text-left text-xs py-2 lg:py-1 ${!category ? "font-semibold text-ink" : "text-muted hover:text-ink"}`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => updateParam("category", c.slug)}
                className={`block w-full text-left text-xs py-2 lg:py-1 ${category === c.slug ? "font-semibold text-ink" : "text-muted hover:text-ink"}`}
              >
                {c.name} ({c.productCount || 0})
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-3">Size</h3>
        <div className="flex flex-wrap gap-1.5">
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => updateParam("size", size === s ? "" : s)}
              className={`min-w-[40px] min-h-[38px] lg:min-w-[36px] lg:min-h-[32px] px-2.5 py-1 text-xs border transition-colors ${
                size === s
                  ? "bg-ink text-white border-ink"
                  : "bg-surface text-ink border-border hover:border-ink"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-3">
          Max Price (BDT)
        </h3>
        <select
          value={maxPrice}
          onChange={(e) => updateParam("maxPrice", e.target.value)}
          className="w-full bg-surface border border-border px-3 py-2 text-xs outline-none focus:border-ink"
        >
          <option value="">Any price</option>
          <option value="1500">Up to ৳1,500</option>
          <option value="2500">Up to ৳2,500</option>
          <option value="4000">Up to ৳4,000</option>
          <option value="7000">Up to ৳7,000</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-xs cursor-pointer">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => updateParam("inStock", e.target.checked ? "true" : "")}
          className="accent-ink"
        />
        In stock only
      </label>

      <button
        type="button"
        onClick={clearFilters}
        className="w-full border border-border py-2 text-xs uppercase tracking-wider hover:border-ink transition-colors"
      >
        Reset Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-10">
      <div className="border-b border-border pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">
            MR RAW420 Catalogue
          </p>
          <h1 className="store-title mt-1">{group || title}</h1>
          {description && <p className="text-sm text-muted mt-1.5 max-w-xl">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span className="text-xs text-muted whitespace-nowrap">{data.totalItems} products</span>
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden min-h-[44px] inline-flex items-center gap-1.5 border border-border px-3.5 py-2 text-xs bg-surface"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
          </button>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => updateParam("sort", e.target.value)}
            className="min-h-[44px] lg:min-h-[38px] bg-surface border border-border px-3 py-2 text-xs outline-none focus:border-ink"
          >
            <option value="newest">Newest</option>
            <option value="best_selling">Best Selling</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A–Z</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <aside className="hidden lg:block lg:col-span-1">{FilterPanel}</aside>

        <div className="lg:col-span-4">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-3 animate-pulse">
                  <div className="aspect-[4/5] bg-stone" />
                  <div className="h-3 w-1/3 bg-stone" />
                  <div className="h-4 w-3/4 bg-stone" />
                </div>
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <div className="border border-border bg-surface py-20 text-center">
              <p className="text-base font-medium">No products matched your filters</p>
              <p className="text-xs text-muted mt-1">Try resetting filters or searching another term.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-[0.14em]"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
                {data.items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {data.totalPages > 1 && (
                <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mt-10 sm:mt-12">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam("page", String(Math.max(1, page - 1)))}
                    className="min-h-[40px] px-3 text-xs border border-border bg-surface hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Prev
                  </button>
                  {pageNumbers.map((item, idx) =>
                    item === "ellipsis" ? (
                      <span key={`el-${idx}`} className="px-1.5 text-xs text-muted" aria-hidden="true">
                        &hellip;
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        aria-current={page === item ? "page" : undefined}
                        onClick={() => updateParam("page", String(item))}
                        className={`min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] px-2 text-xs border tabular-nums ${
                          page === item
                            ? "bg-ink text-white border-ink"
                            : "bg-surface text-ink border-border hover:border-ink"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => updateParam("page", String(Math.min(data.totalPages, page + 1)))}
                    className="min-h-[40px] px-3 text-xs border border-border bg-surface hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Product filters">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileFilterOpen(false)} />
          <aside className="relative w-80 max-w-[85vw] bg-surface h-full p-5 overflow-y-auto pb-safe">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-border">
              <span className="text-xs uppercase tracking-[0.14em] font-semibold">Filters</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filters"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center -mr-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
          </aside>
        </div>
      )}
    </div>
  );
}
