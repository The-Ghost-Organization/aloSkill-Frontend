import {
  Hind_Siliguri,
  Inter,
  Lato,
  Lora,
  Merriweather,
  Montserrat,
  Noto_Sans_Bengali,
  Nunito,
  Open_Sans,
  Playfair_Display,
  Poppins,
  Roboto,
} from "next/font/google";

/*
 * Site fonts. Every font is self-hosted by next/font at build time (no runtime
 * request to Google). Each one exposes a CSS variable on <html>; the admin
 * "Appearance" setting only chooses which variable --site-font-body and
 * --site-font-heading point to (see src/lib/appearance).
 *
 * The defaults (Inter, Playfair Display, Hind Siliguri) are preloaded. The
 * other options use preload: false, so their files are only downloaded when
 * the admin actually selects them.
 *
 * Keep the keys in src/lib/appearance/fonts.ts and the server allowlist
 * (aloskill-server: src/modules/appearance/appearance.constants.ts) in sync.
 */

// ── Defaults (preloaded) ─────────────────────────────────────────────
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

export const hindSiliguri = Hind_Siliguri({
  subsets: ["latin", "bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});

// ── Optional fonts (loaded only when selected) ───────────────────────
// next/font requires literal options, so display/preload are repeated per font.
export const poppins = Poppins({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-opt-poppins",
});

export const roboto = Roboto({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-opt-roboto",
});

export const openSans = Open_Sans({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-opt-open-sans",
});

export const lato = Lato({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-opt-lato",
});

export const nunito = Nunito({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-opt-nunito",
});

export const montserrat = Montserrat({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-opt-montserrat",
});

export const notoSansBengali = Noto_Sans_Bengali({
  display: "swap",
  preload: false,
  subsets: ["bengali", "latin"],
  variable: "--font-opt-noto-sans-bengali",
});

export const merriweather = Merriweather({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-opt-merriweather",
});

export const lora = Lora({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-opt-lora",
});

/** All font variable classes, applied once on <html>. */
export const fontVariables = [
  inter,
  playfair,
  hindSiliguri,
  poppins,
  roboto,
  openSans,
  lato,
  nunito,
  montserrat,
  notoSansBengali,
  merriweather,
  lora,
]
  .map(font => font.variable)
  .join(" ");
