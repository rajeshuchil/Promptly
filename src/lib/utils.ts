import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind classes safely using clsx + tailwind-merge.
 * Prevents duplicate/conflicting class names.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ─── Color / contrast helpers ────────────────────────────────────────────────
// Planner design tokens are Tailwind palette names ("slate-950", "emerald-500",
// optionally prefixed "bg-"/"text-") or hex. We estimate relative luminance
// (WCAG) from the shade number, adjusted per hue family, so light/dark and
// text/background contrast are decided from the real color — never from
// substring checks like includes("50"), which wrongly matched "slate-950".

const SHADE_LUMINANCE: Record<number, number> = {
  50: 0.95, 100: 0.9, 200: 0.8, 300: 0.65, 400: 0.45, 500: 0.3,
  600: 0.2, 700: 0.13, 800: 0.08, 900: 0.04, 950: 0.02,
};

/** Hue families that are perceptually brighter / darker than their neutral shade scale. */
const FAMILY_LUMINANCE_SCALE: Record<string, number> = {
  yellow: 1.9, amber: 1.7, lime: 1.7, cyan: 1.5, emerald: 1.4, green: 1.3,
  teal: 1.2, sky: 1.3, orange: 1.2,
  blue: 0.6, indigo: 0.5, violet: 0.55, purple: 0.55, fuchsia: 0.8, red: 0.8, rose: 0.85,
};

function stripPrefix(token: string): string {
  return token.trim().replace(/^(bg|text|border|from|to|via)-/, "").replace(/\/\d+$/, "");
}

/** Approximate WCAG relative luminance (0–1) of a design-token color, or null if unparseable. */
export function colorLuminance(token?: string): number | null {
  if (!token) return null;
  const t = stripPrefix(token).toLowerCase();
  if (t === "white") return 1;
  if (t === "black") return 0;
  const hex = t.replace(/^\[|\]$/g, "").match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    const [r, g, b] = [0, 2, 4].map((i) => {
      const v = parseInt(h.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const m = t.match(/^([a-z]+)-(\d{2,3})$/);
  if (!m || !(Number(m[2]) in SHADE_LUMINANCE)) return null;
  const base = SHADE_LUMINANCE[Number(m[2])];
  return Math.min(1, base * (FAMILY_LUMINANCE_SCALE[m[1]] ?? 1));
}

export function contrastRatio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Tailwind class for a token; hex values become arbitrary-value classes (bg-[#0b1020]). */
const asClass = (prefix: string, token: string) => {
  const t = stripPrefix(token).replace(/^\[|\]$/g, "");
  return t.startsWith("#") ? `${prefix}-[${t}]` : `${prefix}-${t}`;
};

/**
 * Dynamic theme configuration resolver based on design tokens.
 * Guarantees readable text/background and button foreground/background pairs
 * even when the planner picks poor token combinations.
 */
export function getThemeClasses(tokens: any) {
  const bgLum = colorLuminance(tokens?.backgroundColor) ?? 0.02; // default slate-950
  const isLight = bgLum > 0.18;

  const bg = tokens?.backgroundColor && colorLuminance(tokens.backgroundColor) !== null
    ? asClass("bg", tokens.backgroundColor) : "bg-slate-950";

  // Body text: honor the planner's textColor only if it contrasts enough (WCAG AA).
  const textLum = colorLuminance(tokens?.textColor);
  const textOk = textLum !== null && contrastRatio(textLum, bgLum) >= 4.5;
  const text = textOk ? asClass("text", tokens.textColor) : isLight ? "text-zinc-950" : "text-slate-50";

  const textMuted = isLight ? "text-zinc-600" : "text-slate-400";
  const border = isLight ? "border-zinc-200" : "border-slate-800/80";
  const borderMuted = isLight ? "border-zinc-100" : "border-slate-900";
  const cardBg = isLight ? "bg-white" : "bg-slate-900/50";
  const cardBgRaised = isLight ? "bg-zinc-100/50" : "bg-slate-900/90";
  const navBg = isLight ? "bg-white/80" : "bg-black/40";

  // Border radius map
  const radiusMap: Record<string, string> = {
    none: "rounded-none",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    "2xl": "rounded-2xl",
    "3xl": "rounded-3xl",
    full: "rounded-full"
  };

  const radius = radiusMap[tokens?.borderRadius] || "rounded-lg";

  // Primary (accent) color. If it would vanish into the page background, use a neutral accent.
  const pLum = colorLuminance(tokens?.primaryColor);
  // A filled button only needs to separate from the page (its label color is chosen separately).
  const primaryVisible = pLum !== null && contrastRatio(pLum, bgLum) >= 1.5;
  const primaryToken: string | null = primaryVisible ? asClass("bg", tokens.primaryColor).slice(3) : null;

  const primaryBg = primaryToken ? `bg-${primaryToken}` : isLight ? "bg-zinc-900" : "bg-indigo-500";
  const primaryText = primaryToken && contrastRatio(pLum!, bgLum) >= 3
    ? `text-${primaryToken}` : isLight ? "text-zinc-900" : "text-slate-100";
  const primaryBorder = primaryToken ? `border-${primaryToken}` : isLight ? "border-zinc-900" : "border-indigo-500";
  const primaryHoverBg = primaryToken ? `hover:bg-${primaryToken}/80` : isLight ? "hover:bg-zinc-900/80" : "hover:bg-indigo-500/80";
  // Button label color: white unless the primary is bright enough that dark text reads better.
  const effPLum = primaryToken ? pLum! : isLight ? 0.04 : 0.12;
  const primaryFg = contrastRatio(1, effPLum) >= 4.5 ? "text-white" : "text-zinc-950";

  return {
    isLight,
    bg,
    text,
    textMuted,
    border,
    borderMuted,
    cardBg,
    cardBgRaised,
    navBg,
    radius,
    primaryBg,
    primaryText,
    primaryBorder,
    primaryHoverBg,
    primaryFg
  };
}
