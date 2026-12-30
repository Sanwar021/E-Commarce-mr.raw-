"use client";

import React, { useEffect, useRef, useState } from "react";
import { ZoomIn } from "lucide-react";

interface ImageMagnifierProps {
  src: string;
  alt: string;
  zoom?: number;
  className?: string;
}

/**
 * Interactive mouse-hover auto-magnifying zoom image component.
 * - Smoothly zooms around the pointer position on hover (desktop pointer devices).
 * - Displays a subtle zoom hint badge before hover and hides it while magnified.
 * - Respects prefers-reduced-motion and remains clean on touch devices.
 */
export function ImageMagnifier({
  src,
  alt,
  zoom = 2.35,
  className = "",
}: ImageMagnifierProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canHover, setCanHover] = useState(true);

  useEffect(() => {
    const motionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverMQ = window.matchMedia("(hover: hover) and (pointer: fine)");
    setReducedMotion(motionMQ.matches);
    setCanHover(hoverMQ.matches);
    const onMotion = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    const onHover = (e: MediaQueryListEvent) => setCanHover(e.matches);
    motionMQ.addEventListener("change", onMotion);
    hoverMQ.addEventListener("change", onHover);
    return () => {
      motionMQ.removeEventListener("change", onMotion);
      hoverMQ.removeEventListener("change", onHover);
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = Math.min(Math.max(0, e.clientX - rect.left), rect.width);
    const py = Math.min(Math.max(0, e.clientY - rect.top), rect.height);
    setOrigin({
      x: (px / rect.width) * 100,
      y: (py / rect.height) * 100,
    });
    setLensPos({ x: px, y: py });
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => canHover && setZoomed(true)}
      onMouseLeave={() => setZoomed(false)}
      onMouseMove={handleMove}
      onFocus={() => setZoomed(false)}
      className={`relative w-full h-full overflow-hidden bg-surface select-none ${
        canHover ? (zoomed ? "cursor-zoom-out" : "cursor-zoom-in") : ""
      } ${className}`}
      role="img"
      aria-label={alt}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transformOrigin: `${origin.x}% ${origin.y}%`,
          transform: zoomed ? `scale(${zoom})` : "scale(1)",
          transition: reducedMotion
            ? "none"
            : zoomed
            ? "transform 0.12s ease-out"
            : "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="w-full h-full object-cover will-change-transform"
      />

      {/* Subtle floating magnifier reticle while hovering */}
      {canHover && zoomed && (
        <div
          aria-hidden="true"
          style={{
            left: lensPos.x,
            top: lensPos.y,
            transform: "translate(-50%, -50%)",
          }}
          className="pointer-events-none absolute w-24 h-24 rounded-full border border-white/75 shadow-[0_0_0_1px_rgba(10,10,10,0.25)] bg-white/5"
        />
      )}

      {/* Subtle zoom hint badge */}
      {canHover && !zoomed && (
        <div className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-ink/80 text-white text-[10px] font-heading uppercase tracking-[0.12em] px-2.5 py-1.5 backdrop-blur-sm">
          <ZoomIn className="w-3.5 h-3.5" />
          Hover to Zoom
        </div>
      )}

      {/* Active magnification badge */}
      {canHover && zoomed && (
        <div className="pointer-events-none absolute top-3 right-3 bg-brand/90 text-white text-[10px] font-heading font-semibold uppercase tracking-[0.12em] px-2.5 py-1">
          {zoom.toFixed(1)}× Zoom
        </div>
      )}
    </div>
  );
}
