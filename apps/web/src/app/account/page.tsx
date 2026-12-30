"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, Package, User as UserIcon } from "lucide-react";
import { apiFetch, BD_DISTRICTS, formatBDT, isAdminRole } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { Address, Order } from "@/types";

export default function AccountPage() {
  const router = useRouter();
  const { user, authLoading, refreshUser, showToast } = useStore();
  const [tab, setTab] = useState<"orders" | "profile" | "addresses">("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrDistrict, setAddrDistrict] = useState("Dhaka");
  const [addrArea, setAddrArea] = useState("");
  const [addrStreet, setAddrStreet] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || "");
      setAddrName(user.fullName);
      setAddrPhone(user.phone || "");
      apiFetch<{ items: Order[] }>("/orders").then((r) => setOrders(r.items || [])).catch(() => {});
      apiFetch<{ items: Address[] }>("/customers/addresses").then((r) => setAddresses(r.items || [])).catch(() => {});
    }
  }, [user, authLoading, router]);

  if (authLoading || !user) {
    return <div className="p-16 text-center text-sm text-muted">Loading account...</div>;
  }

  const handleLogout = async () => {
    await apiFetch("/auth/logout", { method: "POST" });
    await refreshUser();
    router.push("/");
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/customers/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName, phone }),
      });
      await refreshUser();
      showToast("Profile updated");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const a = await apiFetch<Address>("/customers/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: addrLabel,
          fullName: addrName,
          phone: addrPhone,
          district: addrDistrict,
          area: addrArea,
          streetAddress: addrStreet,
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [a, ...prev]);
      setAddrArea("");
      setAddrStreet("");
      showToast("Address saved");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save address");
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-10 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6 mb-8">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted">My Account</p>
          <h1 className="store-title mt-1 break-words">{user.fullName}</h1>
          <p className="text-xs text-muted mt-0.5 break-all">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdminRole(user.roles) && (
            <Link href="/admin" className="min-h-[42px] inline-flex items-center bg-ink text-white px-4 py-2 text-xs uppercase tracking-wider">
              Admin Panel
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="min-h-[42px] inline-flex items-center gap-1.5 border border-border px-4 py-2 text-xs uppercase tracking-wider hover:border-ink"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <aside className="grid content-start grid-cols-1 gap-2 sm:grid-cols-2 md:col-span-3 md:grid-cols-1">
          {[
            { id: "orders", label: "Orders", icon: Package },
            { id: "profile", label: "Profile", icon: UserIcon },
            { id: "addresses", label: "Addresses", icon: MapPin },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as "orders" | "profile" | "addresses")}
              className={`w-full flex items-center gap-2.5 px-4 py-3 text-xs uppercase tracking-[0.12em] text-left border ${
                tab === id ? "bg-ink text-white border-ink" : "bg-surface text-ink border-border hover:border-ink"
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </aside>

        <div className="md:col-span-9">
          {tab === "orders" && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-surface border border-border p-12 text-center">
                  <p className="text-sm text-muted">You have not placed any orders yet.</p>
                  <Link href="/shop" className="inline-block mt-4 bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-[0.14em]">
                    Start Shopping
                  </Link>
                </div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="order-panel space-y-4 p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                      <div>
                        <p className="font-semibold text-sm">{o.orderNumber}</p>
                        <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase bg-stone px-2 py-0.5 font-medium">
                          {o.orderStatus}
                        </span>
                        <span className="font-semibold text-sm">{formatBDT(o.totalAmount)}</span>
                      </div>
                    </div>
                    <div className="text-xs text-muted space-y-1.5">
                      {o.items?.map((it) => (
                        <div key={it.id} className="flex justify-between gap-3">
                          <span className="min-w-0 break-words">{it.productName} ({it.size}/{it.color}) × {it.quantity}</span>
                          <span className="shrink-0 font-medium text-ink">{formatBDT(it.lineTotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "profile" && (
            <form onSubmit={handleProfileSave} className="bg-surface border border-border p-6 space-y-4 max-w-lg">
              <h2 className="text-xs uppercase tracking-[0.14em] font-semibold">Profile Details</h2>
              <div>
                <label className="block text-xs text-muted mb-1">Full Name</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-border px-3 py-2 text-sm outline-none focus:border-ink" />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Phone Number (BD)</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-border px-3 py-2 text-sm outline-none focus:border-ink" />
              </div>
              <button type="submit" className="bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-[0.14em]">
                Save Changes
              </button>
            </form>
          )}

          {tab === "addresses" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addresses.map((a) => (
                  <div key={a.id} className="bg-surface border border-border p-4 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{a.label}</span>
                      <button
                        onClick={async () => {
                          await apiFetch(`/customers/addresses/${a.id}`, { method: "DELETE" });
                          setAddresses((prev) => prev.filter((x) => x.id !== a.id));
                        }}
                        className="text-sale hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                    <p>{a.fullName} · {a.phone}</p>
                    <p className="text-muted">{a.streetAddress}, {a.area}, {a.district}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddAddress} className="bg-surface border border-border p-6 space-y-3">
                <h3 className="text-xs uppercase tracking-[0.14em] font-semibold">Add New Address</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (Home/Office)" className="border border-border px-3 py-2 text-sm" />
                  <input required value={addrName} onChange={(e) => setAddrName(e.target.value)} placeholder="Recipient Name" className="border border-border px-3 py-2 text-sm" />
                  <input required value={addrPhone} onChange={(e) => setAddrPhone(e.target.value)} placeholder="017XXXXXXXX" className="border border-border px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={addrDistrict} onChange={(e) => setAddrDistrict(e.target.value)} className="border border-border px-3 py-2 text-sm bg-surface">
                    {BD_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <input value={addrArea} onChange={(e) => setAddrArea(e.target.value)} placeholder="Area / Upazila" className="border border-border px-3 py-2 text-sm" />
                </div>
                <input required value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="Full street address" className="w-full border border-border px-3 py-2 text-sm" />
                <button type="submit" className="bg-ink text-white px-6 py-2.5 text-xs uppercase tracking-[0.14em]">
                  Save Address
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
