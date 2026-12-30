import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import { founderCampaign } from "@/lib/founderCampaign";

const categoryEditorials: Record<string, { file: string; alt: string; positionClass: string }> = {
  panjabi: { ...founderCampaign.heritage, positionClass: "object-[73%_15%] sm:object-[center_12%]" },
  "t-shirts": { file: "/images/categories/t-shirts.webp", alt: "Minimalist heavyweight ivory T-shirt in warm architectural shadow.", positionClass: "object-center" },
  shirts: { ...founderCampaign.evening, positionClass: "object-[73%_15%] sm:object-[center_12%]" },
  jackets: { ...founderCampaign.tailored, positionClass: "object-[73%_15%] sm:object-[center_12%]" },
  hoodies: { file: "/images/categories/hoodies.webp", alt: "Heavyweight cream pullover hoodie against a dark slatted architectural wall.", positionClass: "object-center" },
  sweatshirts: { file: "/images/categories/sweatshirts.webp", alt: "Ivory crewneck sweatshirt styled on a stone bench against a cobalt gallery wall.", positionClass: "object-center" },
  coats: { file: "/images/categories/coats.webp", alt: "Tailored ivory wool overcoat displayed in a sunlit brutalist colonnade.", positionClass: "object-center" },
  pants: { file: "/images/categories/pants.webp", alt: "Tailored stone-ivory cotton twill trousers in moody dusk lighting.", positionClass: "object-center" },
  "baggy-pants": { file: "/images/categories/baggy-pants.webp", alt: "Wide-leg ecru denim baggy pants beside a coastal twilight wall.", positionClass: "object-center" },
  shoes: { file: "/images/categories/shoes.webp", alt: "Pebble-grain leather chunky derby shoes on a basalt plinth at dusk.", positionClass: "object-center" },
  sunglasses: { file: "/images/categories/sunglasses.webp", alt: "Sculptural cream acetate sunglasses on dark travertine at coastal blue hour.", positionClass: "object-center" },
  jubba: { file: "/images/categories/jubba.webp", alt: "Minimalist ivory concealed-placket Jubba framed by heritage stone arches.", positionClass: "object-center" },
  kurta: { file: "/images/categories/kurta.webp", alt: "Natural ecru slub-linen kurta overlooking a misty tea garden pavilion.", positionClass: "object-center" },
  shackets: { ...founderCampaign.library, positionClass: "object-[73%_15%] sm:object-[center_12%]" },
};

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const label = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  const editorial = categoryEditorials[slug];
  return (
    <>
      {editorial && (
        <figure className="container-fluid pt-6 sm:pt-10">
          <div className="relative h-64 sm:h-80 lg:h-96 w-full overflow-hidden bg-ink border border-border">
            <img
              src={editorial.file}
              alt={editorial.alt}
              className={`h-full w-full object-cover ${editorial.positionClass}`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
            <figcaption className="absolute bottom-5 left-5 sm:bottom-7 sm:left-7 text-white">
              <p className="text-[10px] font-heading font-semibold uppercase tracking-[0.22em] text-white/80">
                MR RAW420 Edit
              </p>
              <p className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none mt-1">
                {label}
              </p>
            </figcaption>
          </div>
        </figure>
      )}
      <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading category...</div>}>
        <CatalogBrowser title={label} fixedCategory={slug} />
      </Suspense>
    </>
  );
}
