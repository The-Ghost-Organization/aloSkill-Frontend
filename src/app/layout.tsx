import MaintenanceGate from "@/components/shared/maintenance/MaintenanceGate";
import { APPEARANCE_STYLE_ID, appearanceToCss } from "@/lib/appearance/appearance";
import { getSiteAppearance } from "@/lib/appearance/getSiteAppearance";
import { getSiteSettings } from "@/lib/site-settings/getSiteSettings";
import { SiteSettingsProvider } from "@/lib/site-settings/SiteSettingsContext";
import { fontVariables } from "@/styles/fonts.ts";
import type { Metadata } from "next";
import { SessionProvider } from "./contexts/SessionContext.tsx";
import "./globals.css";

const baseMetadata: Metadata = {
  metadataBase: new URL("https://aloskill.com"),
  title: {
    default: "আলো স্কিল - Start Learning Today",
    template: "%s | আলো স্কিল",
  },
  description: "Master in-demand skills and discover great books — all in one platform, in Bangla.",
  keywords: ["learning", "education", "bangla", "courses", "books", "bangladesh"],
  authors: [{ name: "Alo Skill", url: "https://aloskill.com" }],
  creator: "Alo Skill",
  publisher: "Alo Skill",
  openGraph: {
    type: "website",
    locale: "bn_BD",
    url: "https://aloskill.com",
    title: "আলো স্কিল - Start Learning Today",
    description:
      "Master in-demand skills and discover great books — all in one platform, in Bangla.",
    siteName: "আলো স্কিল",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "আলো স্কিল",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "আলো স্কিল - Start Learning Today",
    description:
      "Master in-demand skills and discover great books — all in one platform, in Bangla.",
    images: ["/twitter-image.jpg"],
    creator: "@aloskill",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "your-google-verification-code",
    yandex: "your-yandex-verification-code",
  },
};

/**
 * Default metadata, with the SEO fields from Admin → Settings layered on top.
 * Pages that set their own title still use the "%s | <site name>" template.
 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = settings.seoTitle ?? (baseMetadata.title as { default: string }).default;
  const description = settings.seoDescription ?? baseMetadata.description ?? undefined;
  const ogImages = settings.ogImage
    ? [{ url: settings.ogImage, width: 1200, height: 630, alt: settings.platformName }]
    : baseMetadata.openGraph?.images;
  return {
    ...baseMetadata,
    title: {
      default: title,
      template: `%s | ${settings.seoTitle ? settings.platformName : "আলো স্কিল"}`,
    },
    description,
    openGraph: { ...baseMetadata.openGraph, title, description, images: ogImages },
    twitter: {
      ...baseMetadata.twitter,
      title,
      description,
      images: settings.ogImage ? [settings.ogImage] : baseMetadata.twitter?.images,
    },
    // Admin-set favicon wins; otherwise the bundled public/favicon.ico.
    icons: { icon: settings.favicon || "/favicon.ico" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [appearance, siteSettings] = await Promise.all([getSiteAppearance(), getSiteSettings()]);

  return (
    <html
      lang='en'
      className={fontVariables}
    >
      <head>
        {/* Admin-managed theme (Admin → Settings → Appearance). The CSS is built
            only from sanitized values: allowlisted font keys and hex colors. */}
        <style
          id={APPEARANCE_STYLE_ID}
          dangerouslySetInnerHTML={{ __html: appearanceToCss(appearance) }}
        />
      </head>
      <body className='antialiased'>
        <SiteSettingsProvider value={siteSettings}>
          <SessionProvider>
            <MaintenanceGate>
              <main>{children}</main>
            </MaintenanceGate>
          </SessionProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
