import type { Metadata } from "next";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { IS_KASAT, IS_TODOMOTOR, SITE_CONFIG } from "@/lib/tenant";
import { spaceGrotesk, hankenGrotesk, jetbrainsMono } from "./fonts";
import AuthProvider from "./components/AuthProvider";
import SavedProvider from "./components/SavedProvider";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import SiteAnalytics from "./components/SiteAnalytics";
import ErrorReporter from "./components/ErrorReporter";
import DomErrorBoundary from "./components/DomErrorBoundary";
import { TAKE_BAJA_TOKEN_EARLY } from "./alertas/baja/takeToken";
import SiteSettingsProvider from "./components/SiteSettingsProvider";
import { getSiteSettings } from "@/lib/site-settings.server";
import { SITE_ICONS } from "@/lib/brand-icons";

// Required behind the literal env check, not imported, so that builds without
// analytics leave the tracker out of their bundles (see lib/analytics/events).
const AnalyticsTracker =
  process.env.NEXT_PUBLIC_TENANT === 'kasat-uy' || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("./components/AnalyticsTracker") as typeof import("./components/AnalyticsTracker")).default
    : null;

const OG_DESCRIPTION = SITE_CONFIG.copy.ogDescription;

export const metadata: Metadata = {
  // Each portal's own mark; TodoMotor keeps the file-based app/icon.svg.
  // Cuadra also sets shortcut and apple to its mark (see brand-icons.ts).
  ...(SITE_ICONS ? { icons: SITE_ICONS } : {}),
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_CONFIG.title,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  keywords: SITE_CONFIG.keywords,
  openGraph: {
    title: SITE_CONFIG.name,
    description: OG_DESCRIPTION,
    type: "website",
    siteName: SITE_NAME,
    locale: "es_UY",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_CONFIG.name,
    description: OG_DESCRIPTION,
  },
  // Search Console ownership, per site (each Vercel project sets its own).
  // Google also needs it before it shows the site's name on its sign-in.
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
  robots: {
    // A tenant on a preview domain stays out of the index until launch.
    index: IS_TODOMOTOR || process.env.NEXT_PUBLIC_INDEXABLE === '1',
    follow: true,
    'max-image-preview': 'large' as const,
  },
  alternates: {
    canonical: "/",
    // Kasat has no news section, so no feed to announce.
    ...(IS_KASAT
      ? {}
      : {
          types: {
            'application/rss+xml': [{ url: '/blog/rss.xml', title: SITE_CONFIG.rssTitle }],
          },
        }),
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  return (
    <html lang="es" data-tenant={IS_TODOMOTOR ? undefined : SITE_CONFIG.brand} className={`${spaceGrotesk.variable} ${hankenGrotesk.variable} ${jetbrainsMono.variable}`}>
      {/* Before any other script of the site; see alertas/baja/takeToken. */}
      {IS_KASAT ? (
        <head>
          <script dangerouslySetInnerHTML={{ __html: TAKE_BAJA_TOKEN_EARLY }} />
        </head>
      ) : null}
      <body className="antialiased">
        <SiteSettingsProvider settings={settings}>
          <AuthProvider>
            <SavedProvider>
              <DomErrorBoundary>
                <SiteHeader />
                <main className="min-h-screen">
                  {children}
                </main>
                <SiteFooter />
              </DomErrorBoundary>
            </SavedProvider>
          </AuthProvider>
        </SiteSettingsProvider>
        {/* Outside the providers on purpose: none of these read app context,
            and keeping them out means a provider re-render cannot remount a
            measurement tag and double-count a pageview. */}
        <SiteAnalytics />
        <ErrorReporter />
        {AnalyticsTracker ? <AnalyticsTracker /> : null}
      </body>
    </html>
  );
}
