import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export default function NewArrivalsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading new arrivals...</div>}>
      <CatalogBrowser
        title="New Arrivals"
        description="Latest seasonal silhouettes added to the MR RAW420 catalogue."
        fixedNewArrival
      />
    </Suspense>
  );
}
