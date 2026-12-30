"use client";

import React, { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    setMsg(res.message);
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <h1 className="store-title text-center">Reset Password</h1>
      <p className="text-xs text-muted text-center mt-2">
        Enter your account email to request a password reset link.
      </p>
      <form onSubmit={handleSubmit} className="bg-surface border border-border p-5 sm:p-7 mt-6 space-y-4">
        <input
          type="email"
          required
          aria-label="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full min-h-[44px] border border-border px-3 py-2.5 text-sm outline-none focus:border-ink"
        />
        <button type="submit" className="w-full min-h-[44px] bg-ink text-white py-3 text-xs uppercase tracking-[0.14em] font-semibold">
          Send Reset Link
        </button>
        {msg && <p className="text-xs text-emerald-700">{msg}</p>}
        <p className="text-center text-xs">
          <Link href="/login" className="underline text-muted hover:text-ink">Back to sign in</Link>
        </p>
      </form>
    </div>
  );
}
