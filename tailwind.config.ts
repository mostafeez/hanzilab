import type { Config } from "tailwindcss";
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { bg: c("bg"), surface: c("surface"), ink: c("ink"), muted: c("muted"), line: c("line"), brand: c("brand"), "brand-dark": c("brand-dark"), "brand-light": c("brand-light"), accent: c("accent"), ok: c("ok"), "ok-soft": c("ok-soft"), danger: c("danger"), "danger-soft": c("danger-soft") } } },
  plugins: [],
} satisfies Config;
