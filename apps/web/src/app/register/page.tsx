"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser, refreshCart, showToast } = useStore();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      await refreshUser();
      await refreshCart();
      showToast("Account created successfully");
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16 md:py-24">
      <div className="text-center mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Join MR RAW420</p>
        <h1 className="store-title mt-1">Create Account</h1>
      </div>
      <form onSubmit={handleSubmit} className="bg-surface border border-border p-5 sm:p-7 space-y-4">
        <div>
          <label className="block text-xs text-muted mb-1">Full Name *</label>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Email *</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Phone Number (BD)</label>
          <input placeholder="017XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">Password (min 8 characters) *</label>
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-border px-3 py-2.5 text-sm outline-none focus:border-ink" />
        </div>
        {error && <p className="text-xs text-sale">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-ink text-white py-3 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90 disabled:bg-muted"
        >
          {busy ? "Creating account..." : "Create Account"}
        </button>
        <p className="text-xs text-center text-muted pt-2">
          Already have an account?{" "}
          <Link href="/login" className="text-ink font-medium underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
