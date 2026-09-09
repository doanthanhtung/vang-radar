import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "rgb(var(--color-background, 11 18 32) / <alpha-value>)",
        foreground: "rgb(var(--color-foreground, 248 250 252) / <alpha-value>)",
        border: "rgb(var(--color-border, 42 54 72) / <alpha-value>)",
        muted: "rgb(var(--color-muted, 170 182 200) / <alpha-value>)",
        panel: "rgb(var(--color-panel, 22 32 51) / <alpha-value>)",
        gold: "#d9b159",
        positive: "#4ade80",
        warning: "#f59e0b",
        caution: "#ef4444",
        unreliable: "#94a3b8"
      },
      boxShadow: {
        panel: "0 22px 55px rgba(2, 6, 23, 0.28)"
      }
    }
  },
  plugins: []
};

export default config;
