// Tailwind build for Pantry Pilot and the Open Fridge partner page.
//
// The compiled stylesheet (tailwind.css) is committed, so GitHub Pages serves a plain
// static file: no CDN, no build step at request time. Rebuild it after changing markup:
//   npm run css
//
// Only the site's own files are scanned. runtime/ and vendor/ are left out on purpose:
// the runtime ships its own styles, and its class names would only add unused rules.
module.exports = {
  content: ["./index.html", "./donate/*.html", "./script.js", "./ui.js", "./site.js", "./donate/fridge-data.js", "./donate/site.js"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Apple SD Gothic Neo",
          "Noto Sans KR",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        brand: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
          800: "#065f46",
          900: "#064e3b",
          950: "#022c22",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.18)",
        lift: "0 2px 4px rgba(15, 23, 42, 0.05), 0 18px 40px -20px rgba(15, 23, 42, 0.28)",
        glow: "0 0 0 1px rgba(16, 185, 129, 0.25), 0 12px 32px -12px rgba(16, 185, 129, 0.45)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgba(16, 185, 129, 0.45)" },
          "70%": { boxShadow: "0 0 0 8px rgba(16, 185, 129, 0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(16, 185, 129, 0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "slide-in": {
          "0%": { opacity: "0", transform: "translateY(10px) scale(0.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.4s ease-out both",
        "pulse-ring": "pulse-ring 2.2s ease-out infinite",
        "slide-in": "slide-in 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  // Rows are built as `item item-${status}`, so the status classes never appear as whole
  // strings in the source. Tailwind is told to keep them.
  safelist: ["item-fresh", "item-soon", "item-today", "item-expired"],
  plugins: [],
};
