import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export default function SalePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading sale...</div>}>
      <CatalogBrowser
        title="Sale"
        description="Selected menswear pieces at special seasonal pricing."
        fixedSale
      />
    </Suspense>
  );
}
