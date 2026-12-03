/*
 * Site appearance (fonts + brand colors) managed from Admin → Settings.
 * Shared by the server layout and the admin page, so it must stay free of
 * server-only imports.
 *
 * Values from the API are always passed through sanitizeAppearance() before
 * they reach CSS: fonts must be a known key and colors a #RRGGBB hex, so the
 * generated <style> can never carry injected CSS.
 */

export type FontCategory = "sans" | "serif";

export interface FontOption {
  label: string;
  /** CSS variable set on <html> by next/font (src/styles/fonts.ts). */
  cssVar: string;
  category: FontCategory;
  bangla: boolean;
}

/** Keys must match the server allowlist (appearance.constants.ts). */
export const FONT_OPTIONS = {
  inter: { label: "Inter", cssVar: "--font-inter", category: "sans", bangla: false },
  poppins: { label: "Poppins", cssVar: "--font-opt-poppins", category: "sans", bangla: false },
  roboto: { label: "Roboto", cssVar: "--font-opt-roboto", category: "sans", bangla: false },
  "open-sans": { label: "Open Sans", cssVar: "--font-opt-open-sans", category: "sans", bangla: false },
  lato: { label: "Lato", cssVar: "--font-opt-lato", category: "sans", bangla: false },
  nunito: { label: "Nunito", cssVar: "--font-opt-nunito", category: "sans", bangla: false },
  montserrat: { label: "Montserrat", cssVar: "--font-opt-montserrat", category: "sans", bangla: false },
  "hind-siliguri": { label: "Hind Siliguri", cssVar: "--font-hind", category: "sans", bangla: true },
  "noto-sans-bengali": {
    label: "Noto Sans Bengali",
    cssVar: "--font-opt-noto-sans-bengali",
    category: "sans",
    bangla: true,
  },
  "playfair-display": {
    label: "Playfair Display",
    cssVar: "--font-playfair",
    category: "serif",
    bangla: false,
  },
  merriweather: { label: "Merriweather", cssVar: "--font-opt-merriweather", category: "serif", bangla: false },
  lora: { label: "Lora", cssVar: "--font-opt-lora", category: "serif", bangla: false },
} as const satisfies Record<string, FontOption>;

export type FontKey = keyof typeof FONT_OPTIONS;

export const BODY_FONT_KEYS = [
  "inter",
  "poppins",
  "roboto",
  "open-sans",
  "lato",
  "nunito",
  "montserrat",
  "hind-siliguri",
  "noto-sans-bengali",
] as const satisfies readonly FontKey[];

export const HEADING_FONT_KEYS = [
  "playfair-display",
  "merriweather",
  "lora",
  ...BODY_FONT_KEYS,
] as const satisfies readonly FontKey[];

export type BodyFontKey = (typeof BODY_FONT_KEYS)[number];
export type HeadingFontKey = (typeof HEADING_FONT_KEYS)[number];

export const BASE_FONT_SIZE = { min: 14, max: 18 } as const;

export interface SiteAppearance {
  bodyFont: BodyFontKey;
  headingFont: HeadingFontKey;
  baseFontSize: number;
  primaryColor: string;
  primaryLight: string;
  primaryDark: string;
  navyColor: string;
  navyDeep: string;
}

export type ColorField = "primaryColor" | "primaryLight" | "primaryDark" | "navyColor" | "navyDeep";

/** Mirrors the defaults in globals.css and on the server. */
export const DEFAULT_APPEARANCE: SiteAppearance = {
  bodyFont: "inter",
  headingFont: "playfair-display",
  baseFontSize: 16,
  primaryColor: "#da7c36",
  primaryLight: "#fc9759",
  primaryDark: "#d15100",
  navyColor: "#0d1f3c",
  navyDeep: "#070f1e",
};

/** Which Tailwind color token each setting overrides. */
export const COLOR_TOKENS: Record<ColorField, string> = {
  primaryColor: "--color-orange",
  primaryLight: "--color-orange-light",
  primaryDark: "--color-orange-dark",
  navyColor: "--color-navy",
  navyDeep: "--color-navy-deep",
};

const HEX = /^#[0-9a-f]{6}$/i;

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value);

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
  typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback;

/** Coerces unknown input into a safe SiteAppearance, field by field. */
export function sanitizeAppearance(input: unknown): SiteAppearance {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const color = (field: ColorField) =>
    isHexColor(raw[field]) ? (raw[field] as string).toLowerCase() : DEFAULT_APPEARANCE[field];
  const size = Number(raw["baseFontSize"]);

  return {
    bodyFont: oneOf(BODY_FONT_KEYS, raw["bodyFont"], DEFAULT_APPEARANCE.bodyFont),
    headingFont: oneOf(HEADING_FONT_KEYS, raw["headingFont"], DEFAULT_APPEARANCE.headingFont),
    baseFontSize:
      Number.isInteger(size) && size >= BASE_FONT_SIZE.min && size <= BASE_FONT_SIZE.max
        ? size
        : DEFAULT_APPEARANCE.baseFontSize,
    primaryColor: color("primaryColor"),
    primaryLight: color("primaryLight"),
    primaryDark: color("primaryDark"),
    navyColor: color("navyColor"),
    navyDeep: color("navyDeep"),
  };
}

/** CSS font stack for a key; Bangla glyphs fall back to Hind Siliguri. */
export const fontStack = (key: FontKey): string => {
  const font = FONT_OPTIONS[key];
  const generic =
    font.category === "serif" ? "ui-serif, Georgia, serif" : "ui-sans-serif, system-ui, sans-serif";
  return `var(${font.cssVar}), var(--font-hind), ${generic}`;
};

/**
 * Builds the :root rule injected by the root layout. Only call with a value
 * that went through sanitizeAppearance().
 */
export function appearanceToCss(appearance: SiteAppearance): string {
  const a = sanitizeAppearance(appearance);
  const colors = (Object.keys(COLOR_TOKENS) as ColorField[])
    .map(field => `${COLOR_TOKENS[field]}:${a[field]};`)
    .join("");
  return (
    `:root{` +
    `--site-font-body:${fontStack(a.bodyFont)};` +
    `--site-font-heading:${fontStack(a.headingFont)};` +
    `font-size:${a.baseFontSize}px;` +
    colors +
    `}`
  );
}

export const APPEARANCE_STYLE_ID = "site-appearance";
export const APPEARANCE_CACHE_TAG = "site-appearance";
