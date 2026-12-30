"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { PublicSettings } from "@/types";

export default function AdminSettingsPage() {
  const { showToast } = useStore();
  const [announcementText, setAnnouncementText] = useState("");
  const [insideDhaka, setInsideDhaka] = useState("70");
  const [outsideDhaka, setOutsideDhaka] = useState("130");
  const [bkashNumber, setBkashNumber] = useState("");
  const [nagadNumber, setNagadNumber] = useState("");
  const [brandPhone, setBrandPhone] = useState("");
  const [brandAddress, setBrandAddress] = useState("");

  useEffect(() => {
    apiFetch<PublicSettings>("/admin/settings")
      .then((s) => {
        setAnnouncementText(s.announcement?.text || "");
        setInsideDhaka(String(s.delivery?.insideDhakaCharge ?? 70));
        setOutsideDhaka(String(s.delivery?.outsideDhakaCharge ?? 130));
        setBkashNumber(s.payments?.bkashNumber || "");
        setNagadNumber(s.payments?.nagadNumber || "");
        setBrandPhone(s.brand?.phone || "");
        setBrandAddress(s.brand?.address || "");
      })
      .catch(() => {});
  }, []);

  const save = async (key: string, value: unknown) => {
    await apiFetch(`/admin/settings/${key}`, {
      method: "PUT",
      body: JSON.stringify(value),
    });
    showToast(`Saved ${key} settings`);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold">Store Settings</h1>

      <div className="bg-surface border border-border p-6 space-y-3">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Announcement Bar</h2>
        <input value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} className="w-full border border-border px-3 py-2 text-sm" />
        <button onClick={() => save("announcement", { enabled: true, text: announcementText })} className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Save</button>
      </div>

      <div className="bg-surface border border-border p-6 space-y-3">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Delivery Charges (BDT)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-muted mb-1">Inside Dhaka (৳)</label>
            <input type="number" value={insideDhaka} onChange={(e) => setInsideDhaka(e.target.value)} className="w-full min-h-[42px] border border-border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Outside Dhaka (৳)</label>
            <input type="number" value={outsideDhaka} onChange={(e) => setOutsideDhaka(e.target.value)} className="w-full min-h-[42px] border border-border px-3 py-2 text-sm" />
          </div>
        </div>
        <button onClick={() => save("delivery", { insideDhakaCharge: Number(insideDhaka), outsideDhakaCharge: Number(outsideDhaka), freeDeliveryAbove: 0 })} className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Save</button>
      </div>

      <div className="bg-surface border border-border p-6 space-y-3">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Manual Mobile Payments</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input value={bkashNumber} onChange={(e) => setBkashNumber(e.target.value)} placeholder="bKash Merchant/Personal Number" className="min-h-[42px] border border-border px-3 py-2 text-sm" />
          <input value={nagadNumber} onChange={(e) => setNagadNumber(e.target.value)} placeholder="Nagad Merchant/Personal Number" className="min-h-[42px] border border-border px-3 py-2 text-sm" />
        </div>
        <button onClick={() => save("payments", { codEnabled: true, bkashEnabled: true, bkashNumber, nagadEnabled: true, nagadNumber })} className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Save</button>
      </div>

      <div className="bg-surface border border-border p-6 space-y-3">
        <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Brand Contact Info</h2>
        <input value={brandPhone} onChange={(e) => setBrandPhone(e.target.value)} placeholder="Phone" className="w-full border border-border px-3 py-2 text-sm" />
        <input value={brandAddress} onChange={(e) => setBrandAddress(e.target.value)} placeholder="Address" className="w-full border border-border px-3 py-2 text-sm" />
        <button onClick={() => save("brand", { name: "MR RAW420", tagline: "Define Your Style. Own Your Identity.", phone: brandPhone, address: brandAddress, email: "support@mrraw420.example" })} className="bg-ink text-white px-5 py-2 text-xs uppercase tracking-wider">Save</button>
      </div>
    </div>
  );
}
