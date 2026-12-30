import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Searching...</div>}>
      <CatalogBrowser title="Search Results" />
    </Suspense>
  );
}
