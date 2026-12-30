import React from "react";

export function InfoPage({
  eyebrow,
  title,
  sections,
  portrait,
}: {
  eyebrow: string;
  title: string;
  portrait?: { src: string; alt: string };
  sections: { heading: string; body: string }[];
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 md:py-20">
      <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{eyebrow}</p>
      <h1 className="store-title mt-2 pb-6 border-b border-border break-words">
        {title}
      </h1>
      {portrait && (
        <img src={portrait.src} alt={portrait.alt} className="mt-8 w-full max-h-[640px] object-cover object-[center_35%]" />
      )}
      <div className="mt-8 space-y-8 text-sm leading-relaxed">
        {sections.map((s) => (
          <section key={s.heading} className="min-w-0">
            <h2 className="text-base font-semibold mb-2 break-words">{s.heading}</h2>
            <p className="text-muted break-words">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
