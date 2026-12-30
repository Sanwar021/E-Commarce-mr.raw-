"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

interface InvItem {
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  stockQuantity: number;
  threshold: number;
}

interface Movement {
  id: string;
  productName: string;
  sku: string;
  delta: number;
  stockAfter: number;
  reason: string;
  createdAt: string;
}

export default function AdminInventoryPage() {
  const { showToast } = useStore();
  const [items, setItems] = useState<InvItem[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);

  const load = () => {
    apiFetch<{ items: InvItem[]; movements: Movement[] }>("/admin/inventory")
      .then((r) => {
        setItems(r.items || []);
        setMovements(r.movements || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const adjust = async (variantId: string, delta: number) => {
    try {
      await apiFetch(`/admin/inventory/${variantId}/adjust`, {
        method: "POST",
        body: JSON.stringify({ delta, reason: delta > 0 ? "restock" : "manual_deduction", notes: "Adjusted from Admin" }),
      });
      showToast("Stock updated");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Adjustment failed");
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Inventory &amp; Stock Movements</h1>

      <div className="bg-surface border border-border table-scroll">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border bg-canvas text-muted uppercase">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Variant</th>
              <th className="p-3">Stock</th>
              <th className="p-3 text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((it) => (
              <tr key={it.variantId}>
                <td className="p-3 font-medium">{it.productName}</td>
                <td className="p-3 text-muted">{it.sku}</td>
                <td className="p-3">{it.size} / {it.color}</td>
                <td className={`p-3 font-semibold ${it.stockQuantity <= it.threshold ? "text-sale" : ""}`}>
                  {it.stockQuantity}
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => adjust(it.variantId, -1)} className="min-w-[36px] min-h-[34px] px-2.5 py-1 border border-border hover:border-ink">-1</button>
                    <button type="button" onClick={() => adjust(it.variantId, 5)} className="min-w-[36px] min-h-[34px] px-2.5 py-1 border border-border hover:border-ink">+5</button>
                    <button type="button" onClick={() => adjust(it.variantId, 10)} className="min-w-[36px] min-h-[34px] px-2.5 py-1 bg-ink text-white">+10</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-surface border border-border p-5">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold mb-3">Recent Movements</h2>
        {movements.length === 0 ? (
          <p className="text-xs text-muted">No stock movements recorded yet.</p>
        ) : (
          <div className="divide-y divide-border text-xs">
            {movements.map((m) => (
              <div key={m.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{m.productName}</strong> ({m.sku}) — {m.reason}
                </span>
                <span className={m.delta >= 0 ? "text-emerald-700 font-medium" : "text-sale font-medium"}>
                  {m.delta > 0 ? `+${m.delta}` : m.delta} (after: {m.stockAfter})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
