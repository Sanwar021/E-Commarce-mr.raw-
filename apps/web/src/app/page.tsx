"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Headphones,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { founderCampaign, getCampaignPhoto, getCategoryVisual } from "@/lib/founderCampaign";
import { ProductCard } from "@/components/ProductCard";
import DEFAULT_SLIDES from "@/data/founder-hero.json";
import type { Banner, Campaign, Category, Paginated, Product } from "@/types";

const heroArt = new Map(DEFAULT_SLIDES.map((slide) => [slide.imageUrl, slide]));
const campaignLinks = [
  { label: "Jackets", href: "/categories/jackets" },
  { label: "Shirts", href: "/categories/shirts" },
  { label: "Streetwear", href: "/categories/baggy-pants" },
  { label: "Traditional Wear", href: "/categories/panjabi" },
  { label: "Shop All", href: "/shop" },
];

export default function HomePage() {
  const [heroBanners, setHeroBanners] = useState<Banner[]>([]);
  const [featuredBanners, setFeaturedBanners] = useState<Banner[]>([]);
  const [winterCampaign, setWinterCampaign] = useState<Campaign | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [email, setEmail] = useState("");
  const [subMsg, setSubMsg] = useState("");
  const [subErr, setSubErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: Banner[] }>("/banners?placement=hero").catch(() => ({ items: [] })),
      apiFetch<{ items: Banner[] }>("/banners?placement=featured_collection").catch(() => ({ items: [] })),
      apiFetch<Campaign | null>("/campaigns/winter-collection").catch(() => null),
      apiFetch<{ items: Category[] }>("/categories").catch(() => ({ items: [] })),
      apiFetch<Paginated<Product>>("/products?newArrival=true&pageSize=8").catch(() => ({ items: [] })),
      apiFetch<Paginated<Product>>("/products?bestSeller=true&pageSize=4").catch(() => ({ items: [] })),
    ]).then(([hb, fb, wc, cats, na, bs]) => {
      setHeroBanners(hb.items || []);
      setFeaturedBanners(fb.items || []);
      setWinterCampaign(wc);
      setCategories(cats.items || []);
      setNewArrivals(na.items || []);
      setBestSellers(bs.items || []);
      setLoading(false);
    });
  }, []);

  const visibleHeroBanners = heroBanners.filter(
    (banner) => banner.imageUrl !== "/images/founder-hero/evening.webp"
      && banner.imageUrl !== founderCampaign.evening.file,
  );
  const slides = visibleHeroBanners.length > 0
    ? visibleHeroBanners.map((banner) => {
        const art = heroArt.get(banner.imageUrl);
        return {
          id: banner.id,
          eyebrow: art?.eyebrow ?? "MR RAW420",
          title: banner.title,
          subtitle: banner.subtitle,
          ctaLabel: banner.ctaLabel || "Shop collection",
          ctaHref: banner.ctaHref || "/shop",
          secondaryCtaLabel: banner.secondaryCtaLabel,
          secondaryCtaHref: banner.secondaryCtaHref,
          imageUrl: banner.imageUrl,
          alt: art?.alt ?? banner.title,
          background: art?.background ?? "#211e1a",
          desktopPosition: art?.desktopPosition ?? "50% 35%",
          mobilePosition: art?.mobilePosition ?? "50% 35%",
        };
      })
    : DEFAULT_SLIDES.filter((slide) => slide.id !== "evening");

  useEffect(() => {
    if (paused || prefersReduced || slides.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 6500);
    return () => clearInterval(t);
  }, [paused, prefersReduced, slides.length]);

  const activeIndex = slideIdx % slides.length;
  const activeHero = slides[activeIndex];
  const campaignPhoto = getCampaignPhoto(activeHero.imageUrl);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubMsg("");
    setSubErr("");
    try {
      const res = await apiFetch<{ message: string }>("/newsletter", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setSubMsg(res.message);
      setEmail("");
    } catch (err) {
      setSubErr(err instanceof Error ? err.message : "Subscription failed");
    }
  };

  return (
    <div className="w-full min-w-0 overflow-x-clip">
      {/* SECTION 04 — HERO CAROUSEL (fluid 320px -> 1920px, reduced-motion safe) */}
      <section
        aria-label="Featured collection carousel"
        className="campaign-hero relative isolate grid w-full text-white lg:min-h-[clamp(540px,72svh,760px)] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[1fr_auto]"
        style={{ backgroundColor: activeHero.background }}
      >
        <div className={`relative aspect-[5/4] overflow-hidden min-[480px]:aspect-[16/10] lg:row-start-1 lg:row-span-2 lg:aspect-auto ${campaignPhoto ? "lg:col-span-2 lg:col-start-1" : "lg:col-start-2"}`}>
          <img
            key={activeHero.id}
            src={campaignPhoto?.file ?? activeHero.imageUrl}
            alt={campaignPhoto?.alt ?? activeHero.alt}
            fetchPriority={activeIndex === 0 ? "high" : "auto"}
            style={{
              "--hero-mobile-position": campaignPhoto ? "73% 40%" : activeHero.mobilePosition,
              "--hero-desktop-position": campaignPhoto ? "center 10%" : activeHero.desktopPosition,
            } as React.CSSProperties}
            className="absolute inset-0 h-full w-full object-cover [object-position:var(--hero-mobile-position)] lg:[object-position:var(--hero-desktop-position)]"
          />
          {campaignPhoto && <div className="absolute inset-0 hidden bg-gradient-to-r from-black/85 via-black/30 to-transparent lg:block" />}
        </div>

        <div className="relative z-10 px-5 pb-8 pt-8 sm:px-10 lg:col-start-1 lg:row-start-1 lg:self-center lg:py-12 lg:pl-[clamp(2.5rem,6vw,8rem)] lg:pr-4">
          <p className="font-heading text-[10px] font-semibold uppercase tracking-[0.26em] text-white/85 sm:text-xs">
            {activeHero.eyebrow}
          </p>
          <h1 className="mt-3 max-w-[13ch] font-heading text-[clamp(2.15rem,5.3vw,5.75rem)] font-black uppercase leading-[0.95] tracking-[-0.045em]">
            {activeHero.title}
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/90 sm:text-base">
            {activeHero.subtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
            <Link
              href={activeHero.ctaHref}
              className="inline-flex min-h-[44px] items-center gap-3 border border-white bg-white px-5 py-2.5 font-heading text-[11px] font-semibold uppercase tracking-[0.12em] text-ink transition-colors hover:bg-transparent hover:text-white"
            >
              {activeHero.ctaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {activeHero.secondaryCtaHref && activeHero.secondaryCtaLabel && (
              <Link
                href={activeHero.secondaryCtaHref}
                className="inline-flex min-h-[44px] items-center border border-white/60 px-5 py-2.5 font-heading text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-white hover:text-ink"
              >
                {activeHero.secondaryCtaLabel}
              </Link>
            )}
          </div>
        </div>

        {slides.length > 1 && (
          <div className="relative z-10 flex flex-wrap items-center gap-1 px-5 pb-5 sm:gap-2 sm:px-10 lg:col-start-1 lg:row-start-2 lg:pb-8 lg:pl-[clamp(2.5rem,6vw,8rem)] lg:pr-6">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show slide ${index + 1}: ${slide.title}`}
                aria-pressed={index === activeIndex}
                onClick={() => {
                  setSlideIdx(index);
                  setPaused(true);
                }}
                className={`flex h-11 min-w-7 items-center justify-center border-b-2 font-heading text-[11px] tabular-nums transition-colors sm:min-w-8 ${
                  index === activeIndex
                    ? "border-[#ead1ad] font-semibold text-[#faf6ee]"
                    : "border-white/25 text-white/70 hover:border-white hover:text-white"
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </button>
            ))}
            {!prefersReduced && (
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                aria-label={paused ? "Resume slideshow" : "Pause slideshow"}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:bg-white/15"
              >
                {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        )}
      </section>

      <nav aria-label="Shop collections" className="border-b border-border bg-surface">
        <ul className="container-fluid flex flex-wrap justify-center gap-x-6 gap-y-1 py-3 sm:gap-x-10">
          {campaignLinks.map(({ label, href }) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-heading text-xs font-bold uppercase tracking-wider hover:text-brand-ink">
                {label} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* SECTION 05 — FEATURED COLLECTIONS */}
      <section className="bg-bg container-fluid py-12 sm:py-16 md:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
          {(featuredBanners.length > 0
            ? featuredBanners.slice(0, 3)
            : [
                {
                  id: "fc1",
                  title: "New Season",
                  subtitle: "Fresh silhouettes in cotton, linen, and structured twill.",
                  ctaLabel: "Shop Now",
                  ctaHref: "/new-arrivals",
                  imageUrl: "/images/founder-jackets.jpg",
                },
                {
                  id: "fc2",
                  title: "Everyday Essentials",
                  subtitle: "Heavyweight tees, Oxford shirts, and tailored bottoms.",
                  ctaLabel: "Explore",
                  ctaHref: "/shop?group=Clothing",
                  imageUrl: "/images/founder-shirts.jpg",
                },
                {
                  id: "fc3",
                  title: "Modern Streetwear",
                  subtitle: "Oversized fits, baggy pants, cargos, and court sneakers.",
                  ctaLabel: "Explore",
                  ctaHref: "/categories/baggy-pants",
                  imageUrl: "/images/founder-edit.jpg",
                },
              ]
          ).map((fb) => (
            <Link
              key={fb.id}
              href={fb.ctaHref || "/shop"}
              className="group relative aspect-[4/5] overflow-hidden bg-ink"
            >
              <img
                src={getCampaignPhoto(fb.imageUrl)?.file ?? fb.imageUrl}
                alt=""
                className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-editorial ${getCampaignPhoto(fb.imageUrl) ? "object-[73%_20%]" : "object-center"}`}
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 lg:bottom-6 lg:left-6 lg:right-6 text-white min-w-0">
                <h3 className="font-heading text-2xl md:text-[1.15rem] lg:text-2xl xl:text-3xl font-black uppercase leading-none tracking-tight break-words">{fb.title}</h3>
                <p className="text-xs text-white/80 mt-1.5 line-clamp-2">{fb.subtitle}</p>
                <span className="mt-3 lg:mt-4 inline-flex min-h-10 items-center gap-1.5 lg:gap-2 border border-white px-2.5 lg:px-3 text-[10px] lg:text-[11px] font-heading font-bold uppercase tracking-wider text-white transition-colors group-hover:bg-white group-hover:text-ink whitespace-nowrap">
                  {fb.ctaLabel || "Explore"} <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 06 — NEW ARRIVALS */}
      <section className="bg-surface border-y border-border py-12 sm:py-16 md:py-20">
        <div className="container-fluid">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
            <div className="min-w-0">
              <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
                Just Dropped
              </p>
              <h2 className="font-heading text-section font-bold tracking-tight mt-1">
                New Arrivals
              </h2>
              <p className="text-sm text-muted mt-1.5 max-w-xl">
                Discover our latest menswear releases loaded directly from the MR RAW420 catalogue.
              </p>
            </div>
            <Link
              href="/new-arrivals"
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-heading font-semibold uppercase tracking-[0.14em] text-brand-ink border-b-2 border-brand pb-0.5 hover:text-accent-ink hover:border-accent transition-colors"
            >
              Shop All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-3 animate-pulse bg-bg p-2 border border-border">
                  <div className="aspect-[4/5] bg-surface" />
                  <div className="h-3 w-1/3 bg-surface" />
                  <div className="h-4 w-3/4 bg-surface" />
                </div>
              ))}
            </div>
          ) : newArrivals.length === 0 ? (
            <div className="bg-bg border border-border-strong p-6 sm:p-10 text-center text-sm text-muted">
              Connect PostgreSQL and run <code className="text-ink font-semibold">go run ./cmd/seed</code> inside <code className="text-ink">services/api</code> to populate New Arrivals.
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
              {newArrivals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 07 — SHOP BY CATEGORY */}
      <section className="bg-bg container-fluid py-12 sm:py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-accent-ink">
              Full Catalogue
            </p>
            <h2 className="font-heading text-section font-bold tracking-tight mt-1">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="min-h-[40px] inline-flex items-center text-xs font-heading font-semibold uppercase tracking-[0.14em] border-b-2 border-ink pb-0.5 hover:text-brand-ink hover:border-brand transition-colors"
          >
            View All
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-3.5">
          {categories.map((cat) => {
            const visual = cat.imageUrl ? getCategoryVisual(cat.imageUrl) : null;
            return (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group relative block aspect-[4/5] overflow-hidden bg-ink border border-border/80 hover:border-ink transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-brand"
              >
                {visual ? (
                  <img
                    src={visual.src}
                    alt={cat.name}
                    className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105 ${visual.objectPositionClass}`}
                    loading="lazy"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#232629] via-[#17191c] to-[#0b0c0e]" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent transition-opacity duration-300 group-hover:from-black/85" />
                <div className="relative flex h-full flex-col justify-end p-2.5 sm:p-3 xl:p-3.5 text-white min-w-0">
                  <p className="font-heading text-[11px] lg:text-[10px] xl:text-xs font-bold uppercase tracking-[0.09em] lg:tracking-[0.06em] xl:tracking-[0.12em] leading-tight drop-shadow-sm truncate">
                    {cat.name}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-heading uppercase tracking-[0.12em] text-white/75 transition-all duration-300 group-hover:text-white group-hover:translate-x-0.5">
                    {cat.productCount ? `${cat.productCount} Styles` : "Explore"}
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* SECTION 08 — BEST SELLERS */}
      <section className="bg-surface border-y border-border py-12 sm:py-16 md:py-20">
        <div className="container-fluid">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
            <div>
              <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
                Customer Favorites
              </p>
              <h2 className="font-heading text-section font-bold tracking-tight mt-1">
                Best Sellers
              </h2>
            </div>
            <Link
              href="/best-sellers"
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-heading font-semibold uppercase tracking-[0.14em] text-brand-ink border-b-2 border-brand pb-0.5 hover:text-accent-ink hover:border-accent transition-colors"
            >
              Shop Best Sellers <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {bestSellers.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
              {bestSellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="bg-bg border border-border-strong p-6 sm:p-8 text-center text-sm text-muted">
              Best-selling products load automatically from PostgreSQL once the API &amp; seed data are running.
            </div>
          )}
        </div>
      </section>

      {/* SECTION 09 — EDITORIAL BRAND SECTION */}
      <section className="container-fluid py-12 sm:py-16 md:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-border-strong bg-bg overflow-hidden">
          <div className="aspect-[4/3] lg:aspect-auto lg:min-h-[420px] bg-surface overflow-hidden">
            <img
              src={founderCampaign.cafe.file}
              alt={founderCampaign.cafe.alt}
              className="w-full h-full object-cover object-[73%_20%]"
              loading="lazy"
            />
          </div>
          <div className="p-6 sm:p-10 md:p-14 lg:p-16 flex flex-col justify-center bg-surface">
            <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.2em] text-accent-ink mb-3">
              Editorial
            </p>
            <h2 className="font-editorial text-editorial-title font-normal text-ink">
              The MR RAW420 Edit
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed mt-4 sm:mt-5 max-w-md">
              Built around disciplined proportions, versatile layering, and reliable fabrics—our collection bridges contemporary street silhouettes with refined traditional wear for everyday confidence.
            </p>
            <div className="mt-7 sm:mt-8">
              <Link
                href="/shop"
                className="min-h-[44px] inline-flex items-center justify-center bg-brand hover:bg-brand-hover text-white px-7 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
              >
                Shop New In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 10 — CONFIGURABLE SEASONAL CAMPAIGN (default: Winter Collection) */}
      <section className="relative flex min-h-[clamp(400px,54vw,560px)] items-center justify-center bg-ink overflow-hidden py-12 px-5 sm:px-6">
        <img
          src={winterCampaign?.imageUrl || "/images/winter-sale-campaign.jpg"}
          alt={winterCampaign?.title || "MR RAW420 — Winter Collection"}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/25" />
        <div className="relative z-10 flex flex-col items-center justify-center text-center text-white max-w-4xl mx-auto">
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.22em] text-brand-light mb-3">
            {winterCampaign?.title || "MR RAW420 — WINTER COLLECTION"}
            {winterCampaign?.discountPercent && winterCampaign.discountPercent > 0
              ? ` · Up to ${winterCampaign.discountPercent}% Off`
              : ""}
          </p>
          <h2 className="font-heading text-editorial-title font-bold tracking-tight max-w-4xl">
            {winterCampaign?.headline || "ELEVATE YOUR WINTER WARDROBE."}
          </h2>
          <p className="text-sm sm:text-base text-white/85 max-w-xl mt-3 sm:mt-4">
            {winterCampaign?.subtitle ||
              "Discover refined layers, contemporary essentials and premium winter styles — jackets, coats, hoodies, sweatshirts, shackets, and baggy pants."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6 sm:mt-7">
            <Link
              href={winterCampaign?.ctaHref || "/winter-collection"}
              className="min-h-[44px] inline-flex items-center justify-center bg-accent hover:bg-accent-hover text-white px-7 sm:px-8 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
            >
              {winterCampaign?.ctaLabel || "SHOP WINTER COLLECTION"}
            </Link>
            <Link
              href="/categories/coats"
              className="min-h-[44px] inline-flex items-center justify-center border border-white/80 text-white hover:bg-white hover:text-ink px-7 sm:px-8 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
            >
              VIEW COATS &amp; JACKETS
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 11 — QUALITY & TRUST */}
      <section className="container-fluid py-12 sm:py-16 md:py-20">
        <div className="text-center mb-8 sm:mb-12">
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.2em] text-brand-ink">
            Craft &amp; Standards
          </p>
          <h2 className="font-heading text-section font-bold mt-1">
            Quality you can trust
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[
            { num: "01", title: "Carefully Selected Materials", desc: "Combed cotton, breathable linen blends, and structured twill chosen for daily comfort." },
            { num: "02", title: "Attention to Finishing", desc: "Clean seams, durable collars, and consistent tailoring across every silhouette." },
            { num: "03", title: "Comfortable Everyday Styles", desc: "Relaxed and tailored cuts designed to move naturally through work and leisure." },
            { num: "04", title: "Customer-Focused Service", desc: "Transparent order tracking, clear policies, and responsive support." },
          ].map((item) => (
            <div key={item.num} className="bg-surface border border-border-strong p-5 sm:p-6">
              <span className="font-heading text-3xl font-bold text-accent">{item.num}</span>
              <h3 className="font-heading text-base font-semibold mt-3 sm:mt-4">{item.title}</h3>
              <p className="text-xs sm:text-sm text-muted mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 12 — CUSTOMER SERVICE STRIP */}
      <section className="bg-surface border-y border-border">
        <div className="container-fluid py-8 sm:py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {[
            { icon: ShieldCheck, title: "Secure Shopping", desc: "ISO/IEC 27002 aligned controls" },
            { icon: Truck, title: "Delivery Info", desc: "Configurable inside/outside Dhaka" },
            { icon: CreditCard, title: "Payment Methods", desc: "COD, bKash & Nagad verification" },
            { icon: RefreshCw, title: "Exchange Policy", desc: "Review policy before ordering" },
            { icon: Headphones, title: "Customer Support", desc: "Live order tracking & help" },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="w-5 h-5 shrink-0 text-brand-ink mt-0.5" strokeWidth={1.6} />
              <div className="min-w-0">
                <h3 className="text-xs font-heading font-semibold uppercase tracking-[0.08em]">{title}</h3>
                <p className="text-xs text-muted mt-1">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 13 — NEWSLETTER */}
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center">
        <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.2em] text-brand-ink">
          Newsletter
        </p>
        <h2 className="font-editorial text-editorial-title mt-2">
          Stay Updated With MR RAW420
        </h2>
        <p className="text-sm text-muted mt-3">
          Get notified on new drops, seasonal edits, and exclusive releases.
        </p>
        <form onSubmit={handleSubscribe} className="mt-7 flex flex-col sm:flex-row gap-3">
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email address"
            className="flex-1 min-h-[44px] bg-surface border border-border-strong px-4 py-3 text-sm outline-none focus:border-brand"
          />
          <button
            type="submit"
            className="min-h-[44px] bg-brand hover:bg-brand-hover text-white px-7 py-3 text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors"
          >
            Subscribe
          </button>
        </form>
        {subMsg && (
          <p role="status" className="text-xs text-emerald-700 mt-3 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> {subMsg}
          </p>
        )}
        {subErr && (
          <p role="alert" className="text-xs text-sale mt-3">
            {subErr}
          </p>
        )}
      </section>
    </div>
  );
}
