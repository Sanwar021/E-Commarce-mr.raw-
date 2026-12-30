"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Home,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  ChevronDown,
  Grid2x2,
} from "lucide-react";
import { apiFetch, formatBDT, isAdminRole } from "@/lib/api";
import { getCategoryVisual } from "@/lib/founderCampaign";
import { useStore } from "@/components/StoreProvider";
import type { Category, Product } from "@/types";

const GROUP_ORDER = [
  "Clothing",
  "Bottom Wear",
  "Traditional Wear",
  "Footwear & Accessories",
];

const POPULAR_SEARCHES = ["Panjabi", "Oversized T-Shirt", "Baggy Pant", "Hoodie", "Jubba", "Sneakers"];

export function Navbar() {
  const router = useRouter();
  const { user, cart, setCartOpen, categories, settings, wishlistIds } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenu(null);
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ items: Product[] }>(`/search/suggestions?q=${encodeURIComponent(trimmed)}`)
        .then((r) => setSuggestions(r.items || []))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const grouped = GROUP_ORDER.reduce<Record<string, Category[]>>((acc, g) => {
    acc[g] = categories.filter((c) => c.groupName === g);
    return acc;
  }, {});

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const itemCount = cart?.itemCount || 0;
  const announcement = settings.announcement;

  return (
    <>
      {/* 01. Announcement Bar */}
      {announcement?.enabled !== false && (
        <div className="bg-ink text-white text-[11px] font-heading font-bold tracking-[0.14em] uppercase py-2.5 px-4 text-center">
          <span className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-accent inline-block shrink-0" />
            <span className="break-words">{announcement?.text || "New Season Collection Now Available — MR RAW420"}</span>
          </span>
        </div>
      )}

      {/* 02. Main Sticky Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 border-b ${
          scrolled
            ? "bg-bg/95 backdrop-blur-md border-border-strong shadow-sm"
            : "bg-bg border-border"
        }`}
        onMouseLeave={() => setActiveMenu(null)}
      >
        {/* Utility Row */}
        <div className="container-fluid hidden items-center justify-between py-2 text-xs text-muted md:flex">
          <div className="order-2 flex items-center gap-5">
            <Link href="/track-order" className="hover:text-brand-ink transition-colors duration-200">
              Track Order
            </Link>
            <Link href="/faq" className="hover:text-brand-ink transition-colors duration-200">
              Help &amp; FAQ
            </Link>
            <Link href="/contact" className="hover:text-brand-ink transition-colors duration-200">
              Contact
            </Link>
            <Link href="/return-policy" className="hover:text-brand-ink">Returns &amp; Exchanges</Link>
          </div>
          <div className="flex items-center gap-5">
            {user && isAdminRole(user.roles) && (
              <Link href="/admin" className="text-brand-ink font-semibold hover:underline">
                Admin Dashboard
              </Link>
            )}
            <span>{settings.brand?.phone || "Currency: BDT (৳)"}</span>
          </div>
        </div>
        <div className="container-fluid flex min-h-[64px] items-center justify-between gap-2 border-t border-border/60 md:gap-4">
          {/* Left: Mobile toggle + Wordmark */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              className="xl:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center -ml-2 text-ink hover:text-brand-ink transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              href="/"
              className="wordmark flex items-center gap-2 whitespace-nowrap text-sm text-ink sm:text-base focus-visible:outline-2 focus-visible:outline-brand"
            >
              <span className="h-4 w-1 bg-accent -skew-x-12 hidden sm:inline-block" />
              MR RAW420
            </Link>
          </div>

          {/* Center: Desktop nav */}
          <nav
            aria-label="Main navigation"
            className="hidden xl:flex items-center gap-4 2xl:gap-6 text-[12px] font-heading font-bold tracking-[0.09em] uppercase whitespace-nowrap"
          >
            <Link href="/shop" className="hover:text-brand-ink transition-colors duration-200 py-6 border-b-2 border-transparent hover:border-brand">
              Shop
            </Link>
            {["Clothing", "Traditional Wear", "Footwear & Accessories"].map((grp) => (
              <div
                key={grp}
                className="relative"
                onMouseEnter={() => setActiveMenu(grp)}
              >
                <Link
                  href={`/shop?group=${encodeURIComponent(grp)}`}
                  aria-expanded={activeMenu === grp}
                  className={`flex items-center gap-1 py-6 border-b-2 transition-colors duration-200 ${
                    activeMenu === grp
                      ? "text-brand-ink border-brand"
                      : "text-ink border-transparent hover:text-brand-ink hover:border-brand"
                  }`}
                >
                  {grp === "Footwear & Accessories" ? "Shoes & Accessories" : grp}
                  <ChevronDown className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
            <Link href="/winter-collection" className="hover:text-brand-ink transition-colors duration-200 py-6 border-b-2 border-transparent hover:border-brand">
              Winter
            </Link>
            <Link href="/new-arrivals" className="hover:text-brand-ink transition-colors duration-200 py-6 border-b-2 border-transparent hover:border-brand">
              New In
            </Link>
            <Link href="/best-sellers" className="hover:text-brand-ink transition-colors duration-200 py-6 border-b-2 border-transparent hover:border-brand">
              Best Sellers
            </Link>
            <Link href="/sale" className="text-sale hover:text-sale-hover transition-colors duration-200 py-6 border-b-2 border-transparent hover:border-sale">
              Sale
            </Link>
          </nav>

          {/* Right: Icons */}
          <div className="flex items-center gap-0.5 sm:gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center transition-colors duration-200 hover:text-brand-ink 2xl:min-w-32 2xl:justify-between 2xl:gap-3 2xl:bg-surface 2xl:px-3"
              aria-label="Search"
              aria-expanded={searchOpen}
            >
              <span className="hidden text-sm 2xl:inline">Search</span>
              <Search className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>
            <Link
              href={user ? "/account" : "/login"}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full hover:bg-surface hover:text-brand-ink transition-colors duration-200"
              aria-label="Account"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </Link>
            <Link
              href="/wishlist"
              className="relative min-w-[44px] min-h-[44px] items-center justify-center rounded-full hover:bg-surface hover:text-brand-ink transition-colors duration-200 hidden sm:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.7} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-brand text-white text-[9px] font-semibold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full hover:bg-surface hover:text-brand-ink transition-colors duration-200"
              aria-label="Shopping Bag"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.7} />
              {itemCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white text-[9px] font-semibold flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mega Menu Dropdown */}
        {activeMenu && (
          <div className="hidden xl:block absolute left-0 right-0 bg-bg border-b border-border-strong shadow-xl animate-ig-page">
            <div className="max-w-[1440px] mx-auto px-8 py-9 grid grid-cols-4 gap-8">
              <div>
                <h3 className="text-[11px] font-heading font-semibold uppercase tracking-[0.16em] text-brand-ink mb-4">
                  {activeMenu}
                </h3>
                <ul className="space-y-2.5 text-sm">
                  {(grouped[activeMenu] || []).map((cat) => (
                    <li key={cat.id}>
                      <Link
                        href={`/categories/${cat.slug}`}
                        onClick={() => setActiveMenu(null)}
                        className="text-ink hover:text-accent-ink transition-colors"
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              {activeMenu === "Clothing" && (
                <div>
                  <h3 className="text-[11px] font-heading font-semibold uppercase tracking-[0.16em] text-brand-ink mb-4">
                    Bottom Wear
                  </h3>
                  <ul className="space-y-2.5 text-sm">
                    {(grouped["Bottom Wear"] || []).map((cat) => (
                      <li key={cat.id}>
                        <Link
                          href={`/categories/${cat.slug}`}
                          onClick={() => setActiveMenu(null)}
                          className="text-ink hover:text-accent-ink transition-colors"
                        >
                          {cat.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className={`${activeMenu === "Clothing" ? "col-span-2" : "col-span-3"} flex justify-end gap-5`}>
                {(grouped[activeMenu] || []).slice(0, 2).map((cat) => {
                  const visual = cat.imageUrl ? getCategoryVisual(cat.imageUrl) : null;
                  return (
                    <Link
                      key={cat.id}
                      href={`/categories/${cat.slug}`}
                      onClick={() => setActiveMenu(null)}
                      className="group relative block w-52 aspect-[4/5] overflow-hidden bg-ink border border-border hover:border-ink transition-colors"
                    >
                      {visual ? (
                        <img
                          src={visual.src}
                          alt={cat.name}
                          className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105 ${visual.objectPositionClass}`}
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#232629] via-[#17191c] to-[#0b0c0e]" />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <div className="relative flex h-full flex-col justify-end p-4 text-white">
                        <p className="font-heading text-xs font-bold uppercase tracking-[0.12em]">
                          {cat.name}
                        </p>
                        <span className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-white/75 group-hover:text-white transition-colors">
                          Shop Edit
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 03. Search Experience */}
        {searchOpen && (
          <div className="border-t border-border bg-surface">
            <div className="max-w-3xl mx-auto px-4 py-4 sm:py-6">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 border-b-2 border-brand pb-2.5">
                <Search className="w-4 h-4 text-brand-ink" />
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Search products"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Panjabi, Oversized T-Shirt, Cargo Pant, SKU..."
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center -mr-2 hover:text-accent-ink shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>

              {query.trim().length < 2 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-muted mr-1">Popular:</span>
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        router.push(`/search?q=${encodeURIComponent(term)}`);
                      }}
                      className="min-h-[38px] sm:min-h-[32px] text-xs bg-bg border border-border-strong px-3 py-1.5 hover:border-brand hover:text-brand-ink transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              {suggestions.length > 0 && (
                <div className="mt-4 divide-y divide-border bg-bg border border-border max-h-[60svh] overflow-y-auto">
                  {suggestions.map((p) => (
                    <Link
                      key={p.id}
                      href={`/products/${p.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3 sm:gap-4 py-2.5 px-3 hover:bg-surface transition-colors"
                    >
                      {p.images?.[0]?.url && <img
                        src={p.images[0].url}
                        alt={p.name}
                        className="w-12 h-14 object-cover bg-surface shrink-0"
                      />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{p.name}</p>
                        <p className="text-xs text-muted truncate">{p.categoryName}</p>
                      </div>
                      <span className="text-sm font-semibold text-brand-ink shrink-0">
                        {formatBDT(p.salePrice ?? p.regularPrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex" role="dialog" aria-modal="true" aria-label="Mobile navigation menu">
          <div className="fixed inset-0 bg-ink/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-80 max-w-[85vw] bg-bg h-full overflow-y-auto flex flex-col pb-safe">
            <div className="flex items-center justify-between px-4 h-16 bg-surface border-b border-border-strong shrink-0">
              <span className="wordmark text-sm">MR RAW420</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center -mr-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-6 text-sm flex-1">
              <div className="space-y-0.5 font-heading font-semibold uppercase text-xs tracking-[0.1em]">
                <Link href="/shop" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center hover:text-brand-ink">All Products</Link>
                <Link href="/winter-collection" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center hover:text-brand-ink">Winter Collection</Link>
                <Link href="/new-arrivals" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center hover:text-brand-ink">New Arrivals</Link>
                <Link href="/best-sellers" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center hover:text-brand-ink">Best Sellers</Link>
                <Link href="/sale" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center text-sale">Sale</Link>
              </div>
              {GROUP_ORDER.map((grp) => (
                <div key={grp}>
                  <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.14em] text-brand-ink mb-2">
                    {grp}
                  </p>
                  <div className="space-y-0.5 pl-3 border-l-2 border-border-strong">
                    {(grouped[grp] || []).map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex min-h-[40px] items-center text-ink hover:text-accent-ink"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="pt-4 border-t border-border space-y-0.5 text-muted">
                <Link href="/track-order" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center">Track Order</Link>
                <Link href="/about" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center">About Us</Link>
                <Link href="/contact" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center">Contact</Link>
                {user && isAdminRole(user.roles) && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex min-h-[40px] items-center text-brand-ink font-semibold">
                    Admin Dashboard
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-bg border-t border-border-strong grid grid-cols-5 min-h-[64px] pb-safe text-[10px] font-medium"
      >
        <Link href="/" className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-ink hover:text-brand-ink">
          <Home className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="leading-tight truncate max-w-full">Home</span>
        </Link>
        <Link href="/shop" className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-ink hover:text-brand-ink">
          <Grid2x2 className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="leading-tight truncate max-w-full">Shop</span>
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-ink hover:text-accent-ink"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="leading-tight truncate max-w-full">Bag{itemCount > 0 ? ` (${itemCount})` : ""}</span>
        </button>
        <Link href="/wishlist" className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-ink hover:text-brand-ink">
          <Heart className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="leading-tight truncate max-w-full">Wishlist</span>
        </Link>
        <Link href={user ? "/account" : "/login"} className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 text-ink hover:text-brand-ink">
          <User className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="leading-tight truncate max-w-full">Account</span>
        </Link>
      </nav>
    </>
  );
}
