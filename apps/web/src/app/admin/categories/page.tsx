"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Category } from "@/types";

export default function AdminCategoriesPage() {
  const { showToast } = useStore();
  const [cats, setCats] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [groupName, setGroupName] = useState("Clothing");
  const [imageUrl, setImageUrl] = useState("");

  const load = () => {
    apiFetch<{ items: Category[] }>("/admin/categories")
      .then((r) => setCats(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          name,
          groupName,
          imageUrl: imageUrl || "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80",
          sortOrder: cats.length + 1,
          isActive: true,
        }),
      });
      setName("");
      setImageUrl("");
      showToast("Category created");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create category");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Categories</h1>
      <form onSubmit={handleCreate} className="bg-surface border border-border p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New Category Name" className="border border-border px-3 py-2 text-sm" />
        <select value={groupName} onChange={(e) => setGroupName(e.target.value)} className="border border-border px-3 py-2 text-sm bg-surface">
          <option value="Clothing">Clothing</option>
          <option value="Bottom Wear">Bottom Wear</option>
          <option value="Traditional Wear">Traditional Wear</option>
          <option value="Footwear & Accessories">Footwear &amp; Accessories</option>
        </select>
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Image URL (optional)" className="border border-border px-3 py-2 text-sm" />
        <button type="submit" className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Add Category</button>
      </form>

      <div className="bg-surface border border-border overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border bg-canvas text-muted uppercase">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Group</th>
              <th className="p-3">Products</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {cats.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-medium flex items-center gap-2.5">
                  {c.imageUrl ? (
                    <img src={c.imageUrl} alt={c.name} className="w-8 h-10 object-cover bg-stone border border-border shrink-0" />
                  ) : (
                    <span className="w-8 h-10 bg-stone border border-border shrink-0 inline-flex items-center justify-center text-[9px] uppercase text-muted">
                      N/A
                    </span>
                  )}
                  {c.name}
                </td>
                <td className="p-3 text-muted">{c.slug}</td>
                <td className="p-3">{c.groupName}</td>
                <td className="p-3">{c.productCount || 0}</td>
                <td className="p-3 uppercase text-[10px]">{c.isActive ? "Active" : "Inactive"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
