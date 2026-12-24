import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef5ff",
          100: "#dbeaff",
          200: "#bcd7ff",
          300: "#8ebaff",
          400: "#5993ff",
          500: "#3172f5",
          600: "#1d5fe5",
          700: "#1749b8",
          800: "#153c95",
          900: "#122f73",
          950: "#0c1e4a",
        },
        ink: "#172033",
      },
      boxShadow: {
        soft: "0 8px 30px rgba(15, 23, 42, .05)",
        card: "0 1px 2px rgba(15, 23, 42, .04), 0 8px 30px rgba(15, 23, 42, .045)",
        pop: "0 20px 50px rgba(18, 47, 115, .16)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-hind)", "ui-sans-serif", "system-ui", "sans-serif"],
        bengali: ["var(--font-hind)", "var(--font-inter)", "sans-serif"],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "slide-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        "fade-in": "fade-in .18s ease-out",
        "slide-up": "slide-up .22s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
