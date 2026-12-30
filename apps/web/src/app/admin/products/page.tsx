"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Category, Paginated, Product } from "@/types";

const VIEW_LABELS = ["Front View", "Back View", "Side View", "Fabric Detail", "Model View"];

export default function AdminProductsPage() {
  const { showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [regularPrice, setRegularPrice] = useState("1500");
  const [salePrice, setSalePrice] = useState("");
  const [campaignSlug, setCampaignSlug] = useState("");
  const [imageUrls, setImageUrls] = useState("");
  const [material, setMaterial] = useState("100% Cotton");
  const [stock, setStock] = useState("15");

  const load = () => {
    apiFetch<Paginated<Product>>("/admin/products?pageSize=60")
      .then((r) => setProducts(r.items || []))
      .catch(() => {});
    apiFetch<{ items: Category[] }>("/admin/categories")
      .then((r) => {
        setCategories(r.items || []);
        if (!categoryId && r.items?.[0]) setCategoryId(r.items[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await apiFetch<{ url: string }>("/admin/uploads", { method: "POST", body: fd });
      setImageUrls((prev) => (prev.trim() ? `${prev.trim()}\n${res.url}` : res.url));
      showToast("Image uploaded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedImages = imageUrls
      .split(/[\n,]/)
      .map((u) => u.trim())
      .filter(Boolean)
      .map((url, idx) => ({
        url,
        altText: `${name} — ${VIEW_LABELS[idx] || `View ${idx + 1}`}`,
        isPrimary: idx === 0,
      }));
    try {
      await apiFetch("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          campaignSlug: campaignSlug.trim(),
          name,
          sku,
          regularPrice: Number(regularPrice),
          salePrice: salePrice ? Number(salePrice) : null,
          status: "active",
          isNewArrival: true,
          material,
          shortDescription: `${name} crafted for MR RAW420.`,
          description: `${name} crafted with ${material}.`,
          images: parsedImages,
          variants: ["S", "M", "L", "XL"].map((sz) => ({
            sku: `${sku || "MR420"}-${sz}-${Date.now().toString().slice(-3)}`,
            size: sz,
            color: "Black",
            colorHex: "#0A0A0A",
            stockQuantity: Number(stock) || 10,
            isActive: true,
          })),
        }),
      });
      setShowForm(false);
      setName("");
      setSku("");
      setCampaignSlug("");
      setImageUrls("");
      load();
      showToast("Product created");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Create failed");
    }
  };

  const handleArchive = async (id: string) => {
    await apiFetch(`/admin/products/${id}`, { method: "DELETE" });
    showToast("Product archived");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Products</h1>
          <p className="text-xs text-muted mt-0.5">{products.length} items in catalogue</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[42px] inline-flex items-center gap-2 bg-ink text-white px-4 py-2.5 text-xs uppercase tracking-wider shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-surface border border-border p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Product Name *" className="border border-border px-3 py-2 text-sm" />
          <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU (e.g. MR-TS-101)" className="border border-border px-3 py-2 text-sm" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="border border-border px-3 py-2 text-sm bg-surface">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input required type="number" value={regularPrice} onChange={(e) => setRegularPrice(e.target.value)} placeholder="Regular Price (BDT)" className="border border-border px-3 py-2 text-sm" />
          <input type="number" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} placeholder="Sale Price (optional)" className="border border-border px-3 py-2 text-sm" />
          <input value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Initial Stock per size" className="border border-border px-3 py-2 text-sm" />
          <input value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="Material" className="border border-border px-3 py-2 text-sm" />
          <input
            list="campaign-options"
            value={campaignSlug}
            onChange={(e) => setCampaignSlug(e.target.value)}
            placeholder="Campaign slug (optional)"
            className="border border-border px-3 py-2 text-sm"
          />
          <datalist id="campaign-options">
            <option value="winter-collection" />
            <option value="everyday-essentials" />
            <option value="traditional-collection" />
            <option value="eid-collection" />
          </datalist>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            className="text-xs self-center"
          />
          <div className="md:col-span-3 space-y-1">
            <textarea
              rows={3}
              value={imageUrls}
              onChange={(e) => setImageUrls(e.target.value)}
              placeholder="Image URLs — one per line (recommended 5 views: Front, Back, Side, Fabric Detail, Model View)"
              className="w-full border border-border px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3 flex flex-wrap gap-3">
            <button type="submit" className="min-h-[42px] bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-wider">Save Product</button>
            <button type="button" onClick={() => setShowForm(false)} className="min-h-[42px] border border-border px-6 py-2.5 text-xs uppercase tracking-wider">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-surface border border-border table-scroll">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border text-muted uppercase bg-canvas">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-3 flex items-center gap-3 min-w-[200px]">
                  {p.images?.[0]?.url ? (
                    <img src={p.images[0].url} alt={p.name} className="w-9 h-11 object-cover bg-stone shrink-0" />
                  ) : (
                    <span className="w-9 h-11 bg-stone border border-border shrink-0 inline-flex items-center justify-center text-[9px] text-muted">N/A</span>
                  )}
                  <span className="font-medium break-words">{p.name}</span>
                </td>
                <td className="p-3 text-muted">{p.sku}</td>
                <td className="p-3">{p.categoryName}</td>
                <td className="p-3 font-medium">
                  {formatBDT(p.salePrice ?? p.regularPrice)}
                </td>
                <td className="p-3">{p.totalStock}</td>
                <td className="p-3 uppercase text-[10px]">{p.status}</td>
                <td className="p-3 text-right whitespace-nowrap space-x-3">
                  <Link
                    href={`/products/${p.slug}`}
                    target="_blank"
                    className="text-ink hover:text-brand-ink inline-block"
                    aria-label="Preview product"
                  >
                    <ExternalLink className="w-4 h-4 inline" />
                  </Link>
                  <button onClick={() => handleArchive(p.id)} className="text-sale hover:opacity-70" aria-label="Archive">
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
