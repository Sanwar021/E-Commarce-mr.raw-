"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { FloatingActions } from "@/components/FloatingActions";

/**
 * Separates the customer storefront chrome (Navbar, CartDrawer, Footer, FloatingActions)
 * from the standalone Admin Console (/admin and /admin/login).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");

  if (isAdmin) {
    return <div className="min-h-screen w-full min-w-0">{children}</div>;
  }

  return (
    <div className="storefront flex min-h-screen min-w-0 flex-col">
      <Navbar />
      <CartDrawer />
      <main id="main-content" className="flex-1 w-full min-w-0">
        {children}
      </main>
      <Footer />
      <FloatingActions />
    </div>
  );
}
