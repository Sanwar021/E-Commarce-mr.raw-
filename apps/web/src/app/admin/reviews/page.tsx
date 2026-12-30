"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Review } from "@/types";

export default function AdminReviewsPage() {
  const { showToast } = useStore();
  const [reviews, setReviews] = useState<Review[]>([]);

  const load = () => {
    apiFetch<{ items: Review[] }>("/admin/reviews")
      .then((r) => setReviews(r.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const toggleApproval = async (id: string, isApproved: boolean) => {
    await apiFetch(`/admin/reviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ isApproved: !isApproved }),
    });
    showToast("Review status updated");
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Reviews Moderation</h1>
      <div className="bg-surface border border-border divide-y divide-border text-xs">
        {reviews.length === 0 ? (
          <p className="p-8 text-center text-muted">No customer reviews submitted yet.</p>
        ) : (
          reviews.map((rv) => (
            <div key={rv.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{rv.productName} · {rv.rating}/5</p>
                <p className="text-muted">by {rv.userName} {rv.isVerifiedPurchase ? "(Verified Buyer)" : ""}</p>
                <p className="mt-1.5 text-ink break-words">{rv.comment}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleApproval(rv.id, rv.isApproved)}
                className={`min-h-[40px] px-3 py-1.5 border text-[11px] uppercase tracking-wider shrink-0 ${
                  rv.isApproved ? "border-ink bg-ink text-white" : "border-border bg-surface text-ink"
                }`}
              >
                {rv.isApproved ? "Approved" : "Hidden"}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
