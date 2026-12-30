"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { ProductCard } from "@/components/ProductCard";
import type { Campaign, Category, Paginated, Product } from "@/types";

const WINTER_CATEGORY_SLUGS = [
  "jackets",
  "coats",
  "hoodies",
  "sweatshirts",
  "shackets",
  "baggy-pants",
  "shirts",
  "pants",
];

const FALLBACK_CAMPAIGN: Campaign = {
  id: "winter-default",
  slug: "winter-collection",
  title: "MR RAW420 — WINTER COLLECTION",
  headline: "Elevate Your Winter Wardrobe.",
  subtitle:
    "Discover refined layers, contemporary essentials and premium winter styles — jackets, coats, hoodies, sweatshirts, shackets, baggy pants, winter shirts, and casual layers.",
  badgeLabel: "Winter Edit",
  imageUrl: "/images/winter-sale-campaign.jpg",
  ctaLabel: "Explore Winter Styles",
  ctaHref: "#winter-catalogue",
  discountPercent: null,
  eligibleCategories: WINTER_CATEGORY_SLUGS,
  isActive: true,
  sortOrder: 1,
};

export default function WinterCollectionPage() {
  const [campaign, setCampaign] = useState<Campaign>(FALLBACK_CAMPAIGN);
  const [otherCampaigns, setOtherCampaigns] = useState<Campaign[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCat, setActiveCat] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<Campaign>("/campaigns/winter-collection").catch(() => null),
      apiFetch<{ items: Campaign[] }>("/campaigns").catch(() => ({ items: [] })),
      apiFetch<{ items: Category[] }>("/categories").catch(() => ({ items: [] })),
    ]).then(([wc, allC, cats]) => {
      if (wc) setCampaign(wc);
      setOtherCampaigns(
        (allC.items || []).filter((c) => c.slug !== "winter-collection")
      );
      setCategories(cats.items || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({
      campaign: "winter-collection",
      pageSize: "24",
    });
    if (activeCat) qs.set("category", activeCat);
    apiFetch<Paginated<Product>>(`/products?${qs.toString()}`)
      .then((res) => setProducts(res.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [activeCat]);

  const eligibleSlugs =
    campaign.eligibleCategories?.length > 0
      ? campaign.eligibleCategories
      : WINTER_CATEGORY_SLUGS;

  const winterCats = categories.filter((c) => eligibleSlugs.includes(c.slug));

  return (
    <div className="w-full min-w-0 overflow-x-clip">
      {/* Campaign Hero */}
      <section className="relative flex min-h-[clamp(400px,52svh,560px)] flex-col justify-end bg-ink overflow-hidden py-10 sm:py-14">
        <img
          src={campaign.imageUrl || "/images/winter-sale-campaign.jpg"}
          alt={campaign.title}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20" />
        <div className="relative z-10 container-fluid flex flex-col justify-end text-white">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center bg-brand/95 text-white text-[10px] sm:text-[11px] font-heading font-semibold uppercase tracking-[0.15em] px-3 py-1">
                {campaign.badgeLabel || "Seasonal Campaign"}
              </span>
              {campaign.discountPercent && campaign.discountPercent > 0 && (
                <span className="inline-flex items-center bg-sale text-white text-[10px] sm:text-[11px] font-heading font-semibold uppercase tracking-[0.14em] px-3 py-1">
                  Up to {campaign.discountPercent}% Off
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs font-heading uppercase tracking-[0.2em] text-white/80">
              {campaign.title}
            </p>
            <h1 className="font-heading text-hero font-bold tracking-tight mt-1">
              {campaign.headline || "Elevate Your Winter Wardrobe."}
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-xl mt-3 leading-relaxed">
              {campaign.subtitle}
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <a
                href="#winter-catalogue"
                className="min-h-[44px] inline-flex items-center justify-center bg-accent hover:bg-accent-hover text-white px-6 sm:px-7 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
              >
                Shop Collection
              </a>
              <Link
                href="/sale"
                className="min-h-[44px] inline-flex items-center justify-center border border-white/85 text-white hover:bg-white hover:text-ink px-6 sm:px-7 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
              >
                View Sale Offers
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Breadcrumb + Winter Categories */}
      <section className="bg-surface border-b border-border">
        <div className="container-fluid py-6">
          <nav className="text-xs text-muted mb-5 flex items-center gap-2">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span>/</span>
            <span className="text-ink font-medium">Winter Collection</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveCat("")}
              className={`min-h-[44px] sm:min-h-[40px] px-4 py-2 text-[11px] font-heading font-semibold uppercase tracking-[0.12em] border transition-colors ${
                activeCat === ""
                  ? "bg-ink text-white border-ink"
                  : "bg-bg text-ink border-border hover:border-brand"
              }`}
            >
              All Winter Pieces
            </button>
            {(winterCats.length > 0
              ? winterCats.map((c) => ({ slug: c.slug, name: c.name }))
              : eligibleSlugs.map((slug) => ({
                  slug,
                  name: slug.replace(/-/g, " "),
                }))
            ).map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() =>
                  setActiveCat((cur) => (cur === cat.slug ? "" : cat.slug))
                }
                className={`min-h-[44px] sm:min-h-[40px] px-4 py-2 text-[11px] font-heading font-semibold uppercase tracking-[0.12em] border transition-colors ${
                  activeCat === cat.slug
                    ? "bg-ink text-white border-ink"
                    : "bg-bg text-ink border-border hover:border-brand"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Campaign Product Grid */}
      <section id="winter-catalogue" className="container-fluid py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
              Database-Driven Campaign
            </p>
            <h2 className="font-heading text-section font-bold tracking-tight mt-1">
              {activeCat
                ? activeCat.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
                : "Winter Essentials & Layers"}
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold uppercase tracking-[0.14em] text-brand-ink border-b-2 border-brand pb-0.5 hover:text-accent-ink hover:border-accent"
          >
            Full Catalogue <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-3 animate-pulse bg-surface p-2 border border-border">
                <div className="aspect-[4/5] bg-stone" />
                <div className="h-3 w-1/3 bg-stone" />
                <div className="h-4 w-3/4 bg-stone" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-surface border border-border-strong p-8 sm:p-12 text-center space-y-4">
            <p className="text-sm text-muted max-w-xl mx-auto">
              Winter campaign products load directly from PostgreSQL once the Go API is connected and seeded with{" "}
              <code className="text-ink font-semibold">go run ./cmd/seed</code> inside{" "}
              <code className="text-ink">services/api</code>.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {eligibleSlugs.slice(0, 6).map((slug) => (
                <Link
                  key={slug}
                  href={`/categories/${slug}`}
                  className="text-[11px] font-heading uppercase tracking-[0.1em] border border-border bg-bg px-3.5 py-2 hover:border-brand hover:text-brand-ink transition-colors"
                >
                  {slug.replace(/-/g, " ")}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Other Reusable Campaigns */}
      {otherCampaigns.length > 0 && (
        <section className="bg-surface border-t border-border py-12 sm:py-16">
          <div className="container-fluid">
            <h2 className="font-heading text-xl sm:text-2xl font-bold mb-6">
              More Campaigns
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherCampaigns.map((cp) => (
                <Link
                  key={cp.id}
                  href={cp.ctaHref || `/shop?campaign=${cp.slug}`}
                  className="group relative aspect-[16/10] bg-ink overflow-hidden border border-border"
                >
                  <img
                    src={cp.imageUrl || "/images/hero-essentials.jpg"}
                    alt={cp.title}
                    className="w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-700 ease-editorial"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <p className="text-[10px] font-heading uppercase tracking-[0.16em] text-brand-light">
                      {cp.badgeLabel || "Campaign"}
                    </p>
                    <h3 className="font-heading text-lg font-bold mt-0.5">
                      {cp.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
