import { ImageResponse } from 'next/og'
import { SITE_NAME } from './site'
import { SITE_CONFIG } from './tenant'

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

const ACCENT = SITE_CONFIG.theme.accent
const INK = SITE_CONFIG.brand === 'kasat' ? '#1A1F1C' : SITE_CONFIG.brand === 'cuadra' ? '#2A211D' : SITE_CONFIG.brand === 'sora' ? '#1F1B24' : '#0E131B'
const MUTED = SITE_CONFIG.brand === 'kasat' ? '#5A645D' : SITE_CONFIG.brand === 'cuadra' ? '#7D665D' : SITE_CONFIG.brand === 'sora' ? '#6E6676' : '#6B7686'
const PAPER = SITE_CONFIG.theme.background
/** The faint glow in the top right corner. */
const GLOW = SITE_CONFIG.brand === 'kasat' ? '#E1EAE5' : SITE_CONFIG.brand === 'cuadra' ? '#FDE6DD' : SITE_CONFIG.brand === 'sora' ? '#F1EBF5' : '#EDF2FF'
/** Under the name. Sora has no domain to show yet. */
const HOST_LINE = SITE_CONFIG.brand === 'sora' ? 'Uruguay' : new URL(SITE_CONFIG.defaultUrl).host

/**
 * The brand mark, inlined as a data URI. It must not be fetched over the
 * network: OG images are generated at build time, where /brand/*.svg is not
 * yet served by anything.
 */
const MARK_SVG = `<svg width="120" height="120" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1" y="1" width="46" height="46" rx="12" fill="${ACCENT}"/>
  <path d="M12.74 31.5 A13 13 0 1 1 35.26 31.5" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
  <line x1="12.74" y1="18.5" x2="15.34" y2="20" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
  <line x1="24" y1="12" x2="24" y2="15" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
  <line x1="35.26" y1="18.5" x2="32.66" y2="20" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
  <line x1="21.5" y1="28.7" x2="30.3" y2="16" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
  <circle cx="24" cy="25" r="3" fill="#FFFFFF"/>
  <circle cx="24" cy="25" r="1.3" fill="${ACCENT}"/>
</svg>`

const NAUTI_MARK_SVG = `<svg width="120" height="120" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1" y="1" width="46" height="46" rx="12" fill="${ACCENT}"/>
  <path d="M14 9 H34 L24 20 Z" fill="#fff"/>
  <path d="M14 22 H34 L24 33 Z" fill="#fff" opacity="0.75"/>
  <path d="M10 38 C13.5 35.5 16.5 35.5 20 38 C23.5 40.5 26.5 40.5 30 38 C33.5 35.5 36.5 35.5 38 37.1" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>
</svg>`

/** Cuadra's mark keeps the brand salmon; the darker accent is for text and buttons. */
const CUADRA_SALMON = '#F08A6B'
const CUADRA_MARK_SVG = `<svg width="120" height="120" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="9" width="20" height="20" rx="4" fill="${CUADRA_SALMON}"/>
  <rect x="10" y="3" width="19" height="19" rx="4" stroke="${INK}" stroke-width="2.5" fill="${PAPER}"/>
  <circle cx="19.5" cy="12.5" r="2.5" fill="${CUADRA_SALMON}"/>
</svg>`

/** public/brand/sora-mark.svg, in the theme's accent. */
const SORA_MARK_SVG = `<svg width="120" height="120" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="1" y="1" width="46" height="46" rx="14" fill="${ACCENT}"/>
  <path d="M24 10 C29 16 29 22 24 27 C19 22 19 16 24 10 Z" fill="#fff"/>
  <path d="M11 20 C19 20 23 24 24 32 C16 32 12 28 11 20 Z" fill="#fff" opacity="0.75"/>
  <path d="M37 20 C29 20 25 24 24 32 C32 32 36 28 37 20 Z" fill="#fff" opacity="0.75"/>
  <path d="M15 37 H33" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
</svg>`

/** public/brand/kasat-mark-positive.svg. */
const KASAT_MARK_SVG = `<svg width="120" height="120" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
  <path fill="#1F4D3A" d="M0 0H34L48 14V48H0Z"/>
  <path fill="#E4E4DE" d="M13.13 34.30L13.13 15.30L17.92 15.30L17.92 25.12L27.73 15.30L34.18 15.30L26.30 23.18L35.39 34.30L29.37 34.30L23.06 26.41L17.92 31.56L17.92 34.30Z"/>
</svg>`

const MARKS: Record<typeof SITE_CONFIG.brand, string> = {
  todomotor: MARK_SVG,
  nauti: NAUTI_MARK_SVG,
  cuadra: CUADRA_MARK_SVG,
  sora: SORA_MARK_SVG,
  kasat: KASAT_MARK_SVG,
}

const MARK_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(MARKS[SITE_CONFIG.brand]).toString('base64')}`

interface OgImageOptions {
  /** Small uppercase label above the title. */
  eyebrow: string
  title: string
  subtitle: string
}

/**
 * Shared 1200x630 social card. Everything is self-contained — no remote fonts,
 * no remote images — so generation never depends on the network.
 */
export function renderOgImage({ eyebrow, title, subtitle }: OgImageOptions) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: PAPER,
          backgroundImage: `radial-gradient(80% 120% at 85% -10%, ${GLOW} 0%, ${PAPER} 55%)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MARK_DATA_URI} width={96} height={96} alt="" />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 40, fontWeight: 700, color: INK, letterSpacing: '-0.02em' }}>
              {SITE_NAME}
            </span>
            <span style={{ fontSize: 24, color: MUTED }}>{HOST_LINE}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span
            style={{
              fontSize: 26,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: ACCENT,
              marginBottom: 20,
            }}
          >
            {eyebrow}
          </span>
          <span
            style={{
              fontSize: 76,
              fontWeight: 700,
              color: INK,
              lineHeight: 1.05,
              letterSpacing: '-0.035em',
            }}
          >
            {title}
          </span>
          <span style={{ fontSize: 32, color: MUTED, marginTop: 24, lineHeight: 1.3 }}>
            {subtitle}
          </span>
        </div>

        <div style={{ display: 'flex', height: 10, borderRadius: 5, background: ACCENT, width: 200 }} />
      </div>
    ),
    OG_SIZE
  )
}
