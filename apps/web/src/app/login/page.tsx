"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, isAdminRole } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { User } from "@/types";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, refreshCart, showToast } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await apiFetch<{ user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await refreshUser();
      await refreshCart();
      showToast("Welcome back");
      if (isAdminRole(res.user.roles)) {
        router.push("/admin");
      } else {
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16 md:py-24">
      <div className="text-center mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted">MR RAW420 Account</p>
        <h1 className="store-title mt-1">Sign In</h1>
      </div>
      <form onSubmit={handleSubmit} className="bg-surface border border-border p-5 sm:p-7 space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs text-muted mb-1">Email</label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] border border-border px-3 py-2.5 text-sm outline-none focus:border-ink"
          />
        </div>
        <div>
          <label htmlFor="login-password" className="block text-xs text-muted mb-1">Password</label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[44px] border border-border px-3 py-2.5 text-sm outline-none focus:border-ink"
          />
        </div>
        {error && <p className="text-xs text-sale">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[44px] bg-ink text-white py-3 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90 disabled:bg-muted"
        >
          {busy ? "Signing in..." : "Sign In"}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2">
          <Link href="/forgot-password" className="text-muted hover:text-ink underline">
            Forgot password?
          </Link>
          <Link href="/register" className="text-ink font-medium underline">
            Create account
          </Link>
        </div>
      </form>
    </div>
  );
}
