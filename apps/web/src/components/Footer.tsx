"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Banknote, CreditCard, Globe } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

const walletLogos = [
  { name: "bKash", file: "bkash.svg" },
  { name: "Nagad", file: "nagad.png" },
];

const cardLogos = [
  { name: "Mastercard", file: "mastercard.svg" },
  { name: "Visa", file: "visa.svg" },
];

const paymentTile = "inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-white px-2.5 text-xs font-medium text-ink";

const footerGroups = [
  {
    title: "Shop",
    links: [
      ["All Products", "/shop"],
      ["New Arrivals", "/new-arrivals"],
      ["Best Sellers", "/best-sellers"],
      ["Sale", "/sale"],
    ],
  },
  {
    title: "Collections",
    links: [
      ["Winter Collection", "/winter-collection"],
      ["Jackets", "/categories/jackets"],
      ["Shirts", "/categories/shirts"],
      ["Traditional Wear", "/shop?group=Traditional+Wear"],
    ],
  },
  {
    title: "Help & Support",
    links: [
      ["Track Order", "/track-order"],
      ["Help & FAQ", "/faq"],
      ["Shipping & Delivery", "/shipping-policy"],
      ["Exchange & Return", "/return-policy"],
      ["Contact Us", "/contact"],
    ],
  },
  {
    title: "MR RAW420",
    links: [
      ["About MR RAW420", "/about"],
      ["Wishlist", "/wishlist"],
    ],
  },
];

export function Footer() {
  const { settings, user } = useStore();
  return (
    <footer className="mt-16 bg-bg text-ink">
      <section className="bg-[#d9edf4]">
        <div className="container-fluid flex flex-wrap items-center justify-between gap-5 py-7 md:py-9">
          <p className="max-w-2xl font-heading text-xl font-extrabold uppercase leading-tight tracking-tight sm:text-2xl">
            {settings.brand?.tagline || "Define Your Style. Own Your Identity."}
          </p>
          <Link
            href={user ? "/account" : "/register"}
            className="inline-flex min-h-12 items-center gap-5 bg-ink px-5 text-xs font-bold uppercase tracking-wider text-white"
          >
            {user ? "My Account" : "Create an account"} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div className="container-fluid grid gap-8 py-9 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-12 lg:py-12">
        <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4">
          {footerGroups.map(({ title, links }) => (
            <div key={title}>
              <h2 className="mb-3 font-heading text-sm font-extrabold uppercase tracking-wide">{title}</h2>
              <ul className="space-y-2 text-sm text-muted">
                {links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="inline-block py-0.5 hover:text-ink hover:underline">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <section aria-label="Store information and payments" className="min-w-0 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
          <Link href="/" className="wordmark inline-flex items-center gap-2 text-sm">
            <span className="h-4 w-1 -skew-x-12 bg-accent" aria-hidden="true" />
            MR RAW420
          </Link>
          <p className="mb-4 mt-2 text-sm leading-relaxed text-muted">
            Contemporary menswear, tailored essentials, footwear, and refined traditional wear.
          </p>
          {(settings.brand?.email || settings.brand?.address) && (
            <address className="mb-4 space-y-1 break-words text-xs not-italic text-muted">
              {settings.brand.email && <p>{settings.brand.email}</p>}
              {settings.brand.address && <p>{settings.brand.address}</p>}
            </address>
          )}
          <div className="space-y-3">
            <ul aria-label="Available payment methods" className="flex flex-wrap gap-2">
              <li className={paymentTile}>
                <Banknote size={16} aria-hidden="true" />
                Cash on delivery
              </li>
              {walletLogos.map(({ name, file }) => (
                <li key={name} className={paymentTile}>
                  <Image src={`/payments/${file}`} alt={name} width={54} height={25} className="h-[25px] w-[54px] object-contain" />
                </li>
              ))}
            </ul>
            <div>
              <p className="mb-2 text-xs text-muted">Card payments coming soon</p>
              <ul aria-label="Upcoming card options" className="flex flex-wrap gap-2">
                {cardLogos.map(({ name, file }) => (
                  <li key={name} className={paymentTile}>
                    <Image src={`/payments/${file}`} alt={name} width={42} height={22} className="h-[22px] w-[42px] object-contain" />
                  </li>
                ))}
                <li className={paymentTile}>
                  <CreditCard size={15} aria-hidden="true" />
                  Debit cards
                </li>
                <li className={paymentTile}>
                  <Globe size={15} aria-hidden="true" />
                  International cards
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      <div className="bg-ink text-white/80">
        <div className="container-fluid flex flex-col gap-4 py-6 pb-24 text-xs md:flex-row md:flex-wrap md:items-center md:justify-between md:pb-6">
          <p>Bangladesh &middot; BDT (&#2547;)</p>
          <nav aria-label="Store policies" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy-policy" className="hover:text-white hover:underline">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white hover:underline">Terms &amp; Conditions</Link>
          </nav>
          <p>&copy; {new Date().getFullYear()} MR RAW420. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
