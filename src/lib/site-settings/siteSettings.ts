/**
 * Site-wide settings edited in Admin → Settings (server: GET /settings/public,
 * GET/PATCH /settings/admin). Shared by server and client code.
 */
export type SiteSettings = {
  platformName: string;
  logo: string | null;
  favicon: string | null;
  contactEmail: string | null;
  supportPhone: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImage: string | null;
  whatsappNumber: string | null;
  whatsappMessage: string | null;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  registrationOpen: boolean;
};

export type EditableSiteSettings = SiteSettings;

export const SITE_SETTINGS_CACHE_TAG = "site-settings";

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  platformName: "Aloskill",
  logo: null,
  favicon: null,
  contactEmail: null,
  supportPhone: null,
  seoTitle: null,
  seoDescription: null,
  ogImage: null,
  whatsappNumber: null,
  whatsappMessage: null,
  maintenanceMode: false,
  maintenanceMessage: null,
  registrationOpen: true,
};

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

const httpsUrl = (value: unknown): string | null => {
  const candidate = text(value, 2048);
  return candidate && /^https:\/\/\S+$/i.test(candidate) ? candidate : null;
};

/** Keeps only known fields with safe values; anything else falls back to defaults. */
export function sanitizeSiteSettings(input: unknown): SiteSettings {
  if (!input || typeof input !== "object") return { ...DEFAULT_SITE_SETTINGS };
  const raw = input as Record<string, unknown>;
  const digits = typeof raw["whatsappNumber"] === "string" ? raw["whatsappNumber"].replace(/\D/g, "") : "";
  return {
    platformName: text(raw["platformName"], 60) ?? DEFAULT_SITE_SETTINGS.platformName,
    logo: httpsUrl(raw["logo"]),
    favicon: httpsUrl(raw["favicon"]),
    contactEmail: text(raw["contactEmail"], 254),
    supportPhone: text(raw["supportPhone"], 24),
    seoTitle: text(raw["seoTitle"], 70),
    seoDescription: text(raw["seoDescription"], 160),
    ogImage: httpsUrl(raw["ogImage"]),
    whatsappNumber: /^\d{8,15}$/.test(digits) ? digits : null,
    whatsappMessage: text(raw["whatsappMessage"], 300),
    maintenanceMode: raw["maintenanceMode"] === true,
    maintenanceMessage: text(raw["maintenanceMessage"], 300),
    registrationOpen: raw["registrationOpen"] !== false,
  };
}
