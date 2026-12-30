"use client";

import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiFetch, formatBDT } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Coupon } from "@/types";

export default function AdminCouponsPage() {
  const { showToast } = useStore();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("1000");

  const load = () => {
    apiFetch<{ items: Coupon[] }>("/admin/coupons")
      .then((r) => setCoupons(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount),
          isActive: true,
        }),
      });
      setCode("");
      showToast("Coupon created");
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create coupon");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Coupons &amp; Promotions</h1>
      <form onSubmit={handleCreate} className="bg-surface border border-border p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
        <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CODE (e.g. EID15)" className="border border-border px-3 py-2 text-sm uppercase" />
        <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed")} className="border border-border px-3 py-2 text-sm bg-surface">
          <option value="percentage">Percentage (%)</option>
          <option value="fixed">Fixed (BDT)</option>
        </select>
        <input required type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="Value" className="border border-border px-3 py-2 text-sm" />
        <input type="number" value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} placeholder="Min Order (BDT)" className="border border-border px-3 py-2 text-sm" />
        <button type="submit" className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Create Coupon</button>
      </form>

      <div className="bg-surface border border-border table-scroll">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-border bg-canvas text-muted uppercase">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Discount</th>
              <th className="p-3">Min Order</th>
              <th className="p-3">Used</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {coupons.map((cp) => (
              <tr key={cp.id}>
                <td className="p-3 font-semibold">{cp.code}</td>
                <td className="p-3">{cp.discountType === "percentage" ? `${cp.discountValue}%` : formatBDT(cp.discountValue)}</td>
                <td className="p-3">{formatBDT(cp.minOrderAmount)}</td>
                <td className="p-3">{cp.usedCount}</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    aria-label={`Delete coupon ${cp.code}`}
                    onClick={async () => {
                      await apiFetch(`/admin/coupons/${cp.id}`, { method: "DELETE" });
                      load();
                    }}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-sale hover:opacity-75"
                  >
                    <Trash2 className="w-4 h-4" />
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
