"use client";

import React from "react";
import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";

export function FloatingActions() {
  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-3 sm:right-4 md:right-6 z-30 flex flex-col gap-2.5 pointer-events-auto">
      <Link
        href="/contact"
        aria-label="Customer support chat"
        className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-utility text-white flex items-center justify-center shadow-utility hover:scale-105 active:scale-95 transition-transform duration-200"
      >
        <MessageCircle className="w-5 h-5" strokeWidth={1.8} />
      </Link>
      <a
        href="https://wa.me/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact on WhatsApp"
        className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-whatsapp text-white flex items-center justify-center shadow-whatsapp hover:scale-105 active:scale-95 transition-transform duration-200"
      >
        <Phone className="w-5 h-5" strokeWidth={1.8} />
      </a>
    </div>
  );
}
