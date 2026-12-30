import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export default function BestSellersPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading best sellers...</div>}>
      <CatalogBrowser
        title="Best Sellers"
        description="Our most requested everyday essentials and signature traditional pieces."
        fixedBestSeller
      />
    </Suspense>
  );
}
