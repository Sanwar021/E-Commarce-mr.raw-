import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg-rgb) / <alpha-value>)",
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-primary-rgb) / <alpha-value>)",
        muted: "rgb(var(--text-muted-rgb) / <alpha-value>)",
        brand: {
          DEFAULT: "rgb(var(--brand-rgb) / <alpha-value>)",
          ink: "rgb(var(--brand-ink-rgb) / <alpha-value>)",
          hover: "rgb(var(--brand-ink-hover-rgb) / <alpha-value>)",
          light: "rgb(var(--brand-light-rgb) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          ink: "rgb(var(--accent-ink-rgb) / <alpha-value>)",
          hover: "rgb(var(--accent-ink-hover-rgb) / <alpha-value>)",
        },
        sale: {
          DEFAULT: "rgb(var(--sale-rgb) / <alpha-value>)",
          hover: "rgb(var(--sale-hover-rgb) / <alpha-value>)",
        },
        border: {
          DEFAULT: "rgb(var(--border-rgb) / <alpha-value>)",
          strong: "rgb(var(--border-strong-rgb) / <alpha-value>)",
          neutral: "rgb(var(--border-neutral-rgb) / <alpha-value>)",
        },
        whatsapp: "var(--whatsapp)",
        utility: "var(--utility-blue)",
        // Keep stone alias mapped to warm surface for existing pages
        stone: "rgb(var(--surface-rgb) / <alpha-value>)",
        canvas: "rgb(var(--bg-rgb) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        heading: ["var(--font-montserrat)", "Montserrat", "sans-serif"],
        display: ["var(--font-montserrat)", "Montserrat", "sans-serif"],
        editorial: ['"Times New Roman"', "Times", "Georgia", "serif"],
      },
      boxShadow: {
        whatsapp: "rgba(37, 211, 102, 0.7) 0px 10px 24px -8px",
        utility: "rgba(13, 110, 253, 0.7) 0px 10px 24px -8px",
      },
      transitionTimingFunction: {
        editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
        snappy: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
