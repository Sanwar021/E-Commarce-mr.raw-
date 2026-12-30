"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Megaphone, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Campaign } from "@/types";

export default function AdminCampaignsPage() {
  const { showToast } = useStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [headline, setHeadline] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [badgeLabel, setBadgeLabel] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/winter-sale-campaign.jpg");
  const [ctaLabel, setCtaLabel] = useState("Shop Collection");
  const [ctaHref, setCtaHref] = useState("/shop");
  const [discountPercent, setDiscountPercent] = useState("");
  const [eligibleCats, setEligibleCats] = useState("");
  const [isActive, setIsActive] = useState(true);

  const load = () => {
    apiFetch<{ items: Campaign[] }>("/admin/campaigns")
      .then((r) => setCampaigns(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/campaigns", {
        method: "POST",
        body: JSON.stringify({
          slug: slug.trim(),
          title: title.trim(),
          headline: headline.trim(),
          subtitle: subtitle.trim(),
          badgeLabel: badgeLabel.trim(),
          imageUrl: imageUrl.trim(),
          ctaLabel: ctaLabel.trim() || "Explore Collection",
          ctaHref: ctaHref.trim() || "/shop",
          discountPercent: discountPercent ? Number(discountPercent) : null,
          eligibleCategories: eligibleCats
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          isActive,
          sortOrder: campaigns.length + 1,
        }),
      });
      showToast("Campaign saved & logged");
      setShowForm(false);
      setSlug("");
      setTitle("");
      setHeadline("");
      setSubtitle("");
      setBadgeLabel("");
      setDiscountPercent("");
      setEligibleCats("");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save campaign");
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/admin/campaigns/${id}`, { method: "DELETE" });
    showToast("Campaign deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
            Seasonal &amp; Editorial
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Campaigns
          </h1>
          <p className="text-xs text-muted mt-1">
            Reusable seasonal campaigns (Winter Collection, Eid, Essentials). All changes are audit-logged.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[40px] inline-flex items-center gap-2 bg-brand hover:bg-brand-hover text-white px-4 py-2 text-[11px] font-heading font-semibold uppercase tracking-[0.12em]"
        >
          <Plus className="w-4 h-4" /> New / Update Campaign
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-bg border border-border-strong p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Campaign Title *" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug (e.g. eid-collection)" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={badgeLabel} onChange={(e) => setBadgeLabel(e.target.value)} placeholder="Badge (e.g. Winter 2026)" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline" className="border border-border-strong px-3 py-2 text-sm md:col-span-2" />
          <input type="number" step="0.01" min="0" max="90" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} placeholder="Discount % (optional)" className="border border-border-strong px-3 py-2 text-sm" />
          <textarea rows={2} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Supporting subtitle" className="border border-border-strong px-3 py-2 text-sm md:col-span-3" />
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Banner Image URL" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="CTA Label" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} placeholder="CTA Link (/winter-collection)" className="border border-border-strong px-3 py-2 text-sm" />
          <input value={eligibleCats} onChange={(e) => setEligibleCats(e.target.value)} placeholder="Eligible category slugs (comma-separated)" className="border border-border-strong px-3 py-2 text-sm md:col-span-2" />
          <label className="inline-flex items-center gap-2 text-xs self-center">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active / visible on storefront
          </label>
          <div className="md:col-span-3 flex flex-wrap gap-3">
            <button type="submit" className="min-h-[42px] bg-ink text-white px-6 py-2.5 text-xs font-heading uppercase tracking-wider">Save Campaign</button>
            <button type="button" onClick={() => setShowForm(false)} className="min-h-[42px] border border-border-strong px-6 py-2.5 text-xs font-heading uppercase tracking-wider">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {campaigns.map((cp) => (
          <div key={cp.id} className="bg-bg border border-border-strong overflow-hidden flex flex-col">
            <div className="aspect-[16/9] bg-ink relative overflow-hidden">
              <img
                src={cp.imageUrl || "/images/winter-sale-campaign.jpg"}
                alt={cp.title}
                className="w-full h-full object-cover opacity-85"
              />
              <span
                className={`absolute top-3 left-3 text-[10px] font-heading font-semibold uppercase tracking-wider px-2.5 py-0.5 ${
                  cp.isActive ? "bg-emerald-600 text-white" : "bg-ink/80 text-white"
                }`}
              >
                {cp.isActive ? "Active" : "Inactive"}
              </span>
              {cp.discountPercent && cp.discountPercent > 0 && (
                <span className="absolute top-3 right-3 bg-sale text-white text-[10px] font-heading font-semibold uppercase px-2 py-0.5">
                  {cp.discountPercent}% Off
                </span>
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-[10px] font-heading uppercase tracking-wider text-brand-ink font-semibold">
                <Megaphone className="w-3.5 h-3.5" />
                {cp.slug}
              </div>
              <h3 className="font-heading text-base font-bold">{cp.title}</h3>
              <p className="text-muted line-clamp-2">{cp.headline || cp.subtitle}</p>
              <div className="mt-auto pt-3 flex items-center justify-between border-t border-border">
                <Link
                  href={cp.ctaHref || "/shop"}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold uppercase text-brand-ink hover:underline"
                >
                  Preview <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(cp.id)}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-sale hover:opacity-75"
                  aria-label="Delete campaign"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
