"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { apiFetch, isAdminRole } from "@/lib/api";
import { useStore } from "@/components/StoreProvider";
import type { User } from "@/types";

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, authLoading, refreshUser, showToast } = useStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user && isAdminRole(user.roles)) {
      router.replace("/admin");
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!isAdminRole(res.user?.roles)) {
        // Immediately revoke session if a non-admin customer attempts admin login
        await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
        await refreshUser();
        setError(
          "Access denied. This account does not have administrator privileges."
        );
        return;
      }

      await refreshUser();
      showToast(`Welcome back, ${res.user.fullName}`);
      router.replace("/admin");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid administrator credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-bg">
      {/* Left Editorial Brand Panel (desktop) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-ink text-white overflow-hidden flex-col justify-between p-12 xl:p-16">
        <img
          src="/images/hero-winter.jpg"
          alt="MR RAW420 Admin Console"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-ink/40" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" />
            <span className="wordmark text-lg tracking-[0.22em]">MR RAW420</span>
          </div>
          <span className="text-[10px] font-heading font-semibold uppercase tracking-[0.18em] bg-white/10 border border-white/20 px-3 py-1">
            Restricted Console
          </span>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.2em] text-brand-light mb-3">
            Internal Operations
          </p>
          <h1 className="font-heading text-4xl xl:text-5xl font-bold tracking-tight leading-[1.08]">
            Admin Command Center.
          </h1>
          <p className="text-sm xl:text-base text-white/80 mt-4 leading-relaxed">
            Dedicated management console for MR RAW420 catalogue, variants, inventory,
            orders, campaigns, store configuration, and full administrator audit trails.
          </p>

          <div className="grid grid-cols-2 gap-4 mt-10 pt-8 border-t border-white/15">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-brand-light shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-heading font-semibold uppercase tracking-[0.08em]">
                  RBAC Protected
                </p>
                <p className="text-[11px] text-white/65 mt-0.5">
                  Role-scoped API access per staff account.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Activity className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-heading font-semibold uppercase tracking-[0.08em]">
                  Audit Logged
                </p>
                <p className="text-[11px] text-white/65 mt-0.5">
                  Every login and change is recorded in PostgreSQL.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-brand-light shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-heading font-semibold uppercase tracking-[0.08em]">
                  HttpOnly + CSRF
                </p>
                <p className="text-[11px] text-white/65 mt-0.5">
                  Rotated server sessions with lockout protection.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-heading font-semibold uppercase tracking-[0.08em]">
                  Separate Portal
                </p>
                <p className="text-[11px] text-white/65 mt-0.5">
                  Isolated from customer storefront sessions &amp; UI.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-[11px] text-white/50">
          MR RAW420 · Authorized Personnel Only
        </p>
      </div>

      {/* Right Sign-In Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-4 sm:p-10 md:p-14 bg-surface/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 lg:hidden">
            <span className="w-2 h-2 rounded-full bg-accent inline-block" />
            <span className="wordmark text-sm">MR RAW420</span>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors ml-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Storefront
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto my-8 sm:my-10">
          <div className="bg-bg border border-border-strong p-5 sm:p-9 shadow-sm">
            <div className="mb-7">
              <p className="text-[11px] font-heading font-semibold uppercase tracking-[0.18em] text-brand-ink">
                Admin Console
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                Sign in to Admin
              </h2>
              <p className="text-xs text-muted mt-2 leading-relaxed">
                Enter your administrator credentials created via{" "}
                <code className="text-ink font-medium">cmd/create-admin</code>.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 border border-sale/40 bg-sale/5 text-sale text-xs px-4 py-3 leading-relaxed"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-[11px] font-heading font-semibold uppercase tracking-[0.12em] text-ink mb-1.5"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full min-h-[44px] bg-bg border border-border-strong px-3.5 py-2.5 text-sm outline-none focus:border-brand transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-[11px] font-heading font-semibold uppercase tracking-[0.12em] text-ink mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full min-h-[44px] bg-bg border border-border-strong pl-3.5 pr-11 py-2.5 text-sm outline-none focus:border-brand transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-muted hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] mt-2 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white text-xs font-heading font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Sign In to Dashboard
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-border flex items-start gap-2.5 text-[11px] text-muted">
              <ShieldCheck className="w-4 h-4 text-brand-ink shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Failed logins are rate-limited and locked temporarily after 5 attempts.
                All administrator sign-ins and mutations are logged with IP address.
              </p>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-muted text-center">
          Customer looking to track an order?{" "}
          <Link href="/login" className="text-brand-ink hover:underline font-medium">
            Customer Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
