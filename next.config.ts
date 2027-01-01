import type { NextConfig } from "next";

const IS_CUADRA_BUILD = process.env.NEXT_PUBLIC_TENANT?.trim() === 'cuadra-uy'
const IS_SORA_BUILD = process.env.NEXT_PUBLIC_TENANT?.trim() === 'sora-uy'
const IS_KASAT_BUILD = process.env.NEXT_PUBLIC_TENANT?.trim() === 'kasat-uy'
const IS_NAUTI_BUILD = process.env.NEXT_PUBLIC_TENANT?.trim() === 'nauti-uy'

/**
 * Cuadra only: the root app/favicon.ico and app/icon.svg are TodoMotor's, and
 * Next serves them (and links /favicon.ico) on every site. beforeFiles so the
 * rewrite wins over those metadata routes.
 */
const cuadraIconRewrites = [
  { source: '/favicon.ico', destination: '/brand/cuadra-mark.svg' },
  { source: '/icon.svg', destination: '/brand/cuadra-mark.svg' },
]

/** Sora, for the same reason as Cuadra. */
const soraIconRewrites = [
  { source: '/favicon.ico', destination: '/brand/sora-mark.svg' },
  { source: '/icon.svg', destination: '/brand/sora-mark.svg' },
]

/** Kasat, for the same reason as Cuadra. */
const kasatIconRewrites = [
  { source: '/favicon.ico', destination: '/brand/kasat-mark-positive.svg' },
  { source: '/icon.svg', destination: '/brand/kasat-mark-positive.svg' },
]

/**
 * A page that throws notFound() from a route that exists answers 404 with
 * Next's bare error shell instead of the site's not-found page. So a page that
 * does not apply to this build is rewritten before the filesystem to a path no
 * route matches, and the global not-found renders exactly as for any unknown
 * URL. A trailing slash redirects to the bare path first (no trailingSlash), so
 * it is covered too. The pages keep their own notFound() as a safety net.
 *
 * - Not Cuadra: /terminos is Cuadra's page.
 * - Cuadra: /politica-publicitaria is TodoMotor's text; Cuadra has none yet.
 * - Nauti: /terminos, and /politica-publicitaria for the same reason.
 * - Sora: both, for the same reasons.
 * - Kasat: both.
 * - Not Kasat: Kasat's pages, its sitemaps, /api/kasat and its legacy API URLs.
 */
const notFoundRewrites = IS_CUADRA_BUILD
  ? [{ source: '/politica-publicitaria', destination: '/__no-such-page__/politica-publicitaria' }]
  : [
      { source: '/terminos', destination: '/__no-such-page__/terminos' },
      ...(IS_NAUTI_BUILD || IS_SORA_BUILD || IS_KASAT_BUILD
        ? [{ source: '/politica-publicitaria', destination: '/__no-such-page__/politica-publicitaria' }]
        : []),
    ]

const kasatOnlyRewrites = IS_KASAT_BUILD
  ? []
  : [
      { source: '/oportunidades', destination: '/__no-such-page__/oportunidades' },
      { source: '/estimar', destination: '/__no-such-page__/estimar' },
      { source: '/api/kasat/:path*', destination: '/__no-such-page__/api-kasat' },
      // The legacy API URLs that lib/kasat/proxy serves.
      ...['/api/market/:path*', '/api/market-alerts/:path*', '/api/public/market-alerts/unsubscribe'].map(
        (source) => ({ source, destination: '/__no-such-page__/api-kasat' }),
      ),
      { source: '/alertas/baja', destination: '/__no-such-page__/kasat' },
      ...[
        '/padrones', '/padrones/:path*', '/barrios', '/barrios/:path*', '/propiedades', '/propiedades/:path*',
        '/inmobiliaria/:path*', '/sitemap-padrones-w1.xml', '/sitemap-padrones-w1-:chunk.xml', '/kasat-sitemap-w1/:path*',
      ].map((source) => ({ source, destination: '/__no-such-page__/kasat' })),
    ]

/** A route segment cannot be partly dynamic, so the numbered sitemaps have their own path. */
const kasatSitemapRewrites = IS_KASAT_BUILD
  ? [{ source: '/sitemap-padrones-w1-:chunk.xml', destination: '/kasat-sitemap-w1/:chunk' }]
  : []

/**
 * One rewrites() for every build: the per-tenant lists are concatenated here,
 * since spreading two objects that each define rewrites() keeps only the last.
 */
const beforeFilesRewrites = [
  ...(IS_CUADRA_BUILD ? cuadraIconRewrites : []),
  ...(IS_SORA_BUILD ? soraIconRewrites : []),
  ...(IS_KASAT_BUILD ? kasatIconRewrites : []),
  ...notFoundRewrites,
  ...kasatOnlyRewrites,
  ...kasatSitemapRewrites,
]

/**
 * Kasat's old URLs with a page that stands in for them. Each also matches with a
 * trailing slash, as Next lets every custom redirect do.
 */
const kasatLegacyRedirects = [
  // The old price map by neighbourhood; nginx also served its file by name.
  { sources: ['/precios', '/precios/index.html'], destination: '/barrios' },
  // The valuation form and the old histories of valuations.
  {
    sources: ['/tasar', '/panel/tasaciones', '/panel/estimaciones', '/admin/tasaciones', '/admin/tasaciones/:id'],
    destination: '/estimar',
  },
  // The relocation landings and everything under them, as the old nginx did.
  {
    sources: [
      '/en/move-to-uruguay', '/pt/morar-no-uruguai', '/es/mudarse-a-uruguay',
      '/de/auswandern-nach-uruguay', '/it/trasferirsi-in-uruguay',
    ].map((landing) => `${landing}/:path*`),
    destination: '/',
  },
].flatMap(({ sources, destination }) => sources.map((source) => ({ source, destination, statusCode: 301 })))

/** Sent on every response. No CSP yet. */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // geolocation stays on for the map picker.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Kasat only: Next's own trailing-slash redirect runs before every other, which
  // would make an old URL that ends in a slash take two hops. redirects() puts the
  // same redirect back, after the legacy ones.
  ...(IS_KASAT_BUILD ? { skipTrailingSlashRedirect: true } : {}),
  // Always inlined, so that builds without analytics can drop its code (see
  // src/lib/analytics/events.ts). '1' on Kasat or when a build opts in.
  env: {
    NEXT_PUBLIC_ANALYTICS_EVENTS:
      IS_KASAT_BUILD || process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === '1' ? '1' : '',
  },
  // Kasat's crawlable pages need title, description and canonical in the <head>
  // of the first response for every client, not streamed in after it.
  ...(IS_KASAT_BUILD ? { htmlLimitedBots: /.*/ } : {}),
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Before cutover every ficha is noindex in its header too. Afterwards it
      // depends on the padrón, which only the page's meta tag can tell.
      ...(IS_KASAT_BUILD && process.env.NEXT_PUBLIC_INDEXABLE !== '1'
        ? [{ source: '/padrones/montevideo/:padron', headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }] }]
        : []),
    ]
  },
  async rewrites() {
    return { beforeFiles: beforeFilesRewrites, afterFiles: [], fallback: [] }
  },
  // Note: the vehicle slug redirects live in src/middleware.ts, not here.
  // The old slugs contain `+`, `(`, `)` and `:`, which path-to-regexp treats as
  // quantifiers and capture groups — `redirects()` cannot express them.

  /**
   * The catalogue moved from `/?category=x` to `/vehiculos?category=x`.
   *
   * Keyed on the presence of the `category` query parameter, so a bare `/` —
   * the home page, and the far more common request — is never redirected. Next
   * carries the rest of the query string over on its own, so brand, fuel, price
   * and sort survive the hop. 308 rather than 301 only because that is what
   * `permanent: true` emits; both are permanent and pass authority.
   */
  async redirects() {
    return [
      // The order matters: the first match wins.
      ...(IS_KASAT_BUILD
        ? [
            ...kasatLegacyRedirects,
            // Stands in for the one skipTrailingSlashRedirect turns off. Ahead of
            // the redirects below, so they still see only bare paths.
            { source: '/:path+/', destination: '/:path+', permanent: true },
          ]
        : []),
      // Kasat only: the old site's agency pages now lead to the application
      // form. statusCode, since `permanent` would emit 308. The query string
      // (UTMs) is carried over by Next.
      ...(IS_KASAT_BUILD
        ? ['/para-inmobiliarias', '/plantilla-propiedades.csv'].map((source) => ({
            source,
            destination: '/comercios/solicitar',
            statusCode: 301,
          }))
        : []),
      {
        source: '/',
        has: [{ type: 'query', key: 'category', value: '(?<category>.*)' }],
        destination: '/vehiculos?category=:category',
        permanent: true,
      },
      {
        source: '/',
        has: [{ type: 'query', key: 'brand' }],
        destination: '/vehiculos',
        permanent: true,
      },
      // Business accounts were "automotoras" (TodoMotor) and "náuticas"
      // (Nauti); both sites now call them comercios. Old links and indexed
      // storefronts keep working.
      { source: '/automotoras', destination: '/comercios', permanent: true },
      { source: '/automotoras/:path*', destination: '/comercios/:path*', permanent: true },
      { source: '/admin/automotoras', destination: '/admin/comercios', permanent: true },
    ];
  },
  images: {
    /**
     * Optimizacion de imagenes: el costo se paga por transformacion nueva y por
     * escritura de cache, no por lectura. Con el catalogo creciendo, cada modelo
     * multiplica sus variantes por cada breakpoint, cada quality y cada formato.
     *
     * minimumCacheTTL a 31 dias: las fotos de un vehiculo no cambian una vez
     * cargadas, y si cambian el slug cambia con ellas.
     * deviceSizes recortado a los cuatro anchos que el diseno usa de verdad
     * (se cayeron 750, 1080, 2048 y 3840).
     * imageSizes cubre los `sizes` fijos de 160px y 240px a 1x y 2x.
     * qualities con un solo valor: no hay ningun `quality=` en el codigo.
     */
    minimumCacheTTL: 2678400,
    formats: ['image/webp'],
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [160, 256, 320, 384],
    qualities: [75],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '**.cloudfront.net',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },
};

export default nextConfig;
