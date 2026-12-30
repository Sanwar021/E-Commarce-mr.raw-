import React, { Suspense } from "react";
import Link from "next/link";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import { founderCampaign } from "@/lib/founderCampaign";

export default function ShopPage() {
  return (
    <>
      <div className="container-fluid pt-6 sm:pt-10">
        <Link href="/shop?group=Traditional+Wear" className="group relative isolate flex min-h-60 items-end overflow-hidden bg-ink sm:min-h-72">
          <img
            src={founderCampaign.light.file}
            alt={founderCampaign.light.alt}
            className="absolute inset-0 -z-20 size-full object-cover object-[73%_15%] sm:object-[center_12%]"
          />
          <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/30 to-transparent" />
          <span className="m-5 inline-flex min-h-11 items-center border border-white px-4 font-heading text-xs font-bold uppercase tracking-wider text-white group-hover:bg-white group-hover:text-ink sm:m-8">
            Shop traditional wear
          </span>
        </Link>
      </div>
      <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading catalogue...</div>}>
        <CatalogBrowser
          title="All Products"
          description="Explore the complete MR RAW420 menswear collection—everyday essentials, bottom wear, traditional silhouettes, footwear, and accessories."
        />
      </Suspense>
    </>
  );
}
