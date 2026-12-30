"use client";

import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Banner } from "@/types";

export default function AdminBannersPage() {
  const { showToast } = useStore();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [ctaHref, setCtaHref] = useState("/shop");
  const [placement, setPlacement] = useState("hero");

  const load = () => {
    apiFetch<{ items: Banner[] }>("/admin/banners")
      .then((r) => setBanners(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/banners", {
        method: "POST",
        body: JSON.stringify({
          title,
          subtitle,
          imageUrl,
          ctaLabel: "Shop Now",
          ctaHref,
          placement,
          sortOrder: banners.length + 1,
          isActive: true,
        }),
      });
      setTitle("");
      setSubtitle("");
      setImageUrl("");
      showToast("Banner created");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create banner");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Banners &amp; Featured Collections</h1>
      <form onSubmit={handleCreate} className="bg-surface border border-border p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Banner Title" className="border border-border px-3 py-2 text-sm" />
        <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtitle" className="border border-border px-3 py-2 text-sm" />
        <select value={placement} onChange={(e) => setPlacement(e.target.value)} className="border border-border px-3 py-2 text-sm bg-surface">
          <option value="hero">Hero Slider</option>
          <option value="featured_collection">Featured Collection</option>
          <option value="campaign">Campaign</option>
        </select>
        <input required value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL" className="border border-border px-3 py-2 text-sm md:col-span-2" />
        <input value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} placeholder="Target URL (/shop)" className="border border-border px-3 py-2 text-sm" />
        <button type="submit" className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Add Banner</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {banners.map((b) => (
          <div key={b.id} className="bg-surface border border-border overflow-hidden">
            <img src={b.imageUrl} alt={b.title} className="w-full h-40 object-cover bg-stone" />
            <div className="p-4 flex items-start justify-between gap-2 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">{b.placement}</p>
                <p className="font-semibold mt-0.5">{b.title}</p>
              </div>
              <button
                type="button"
                aria-label={`Delete banner ${b.title}`}
                onClick={async () => {
                  await apiFetch(`/admin/banners/${b.id}`, { method: "DELETE" });
                  load();
                }}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-sale hover:opacity-75 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
