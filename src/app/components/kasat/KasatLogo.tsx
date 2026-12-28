/* eslint-disable @next/next/no-img-element -- brand SVGs, served as they are */
import Link from 'next/link'

/** Width over height of the lockup and mark SVGs (public/brand/kasat-*). */
const LOCKUP_RATIO = 181.86 / 48

/**
 * The Kasat lockup. Always the SVG, never the name re-typed in a font, and
 * never under 32px tall. `inverse` is the version for the green footer.
 */
export function KasatLogo({ size = 22, inverse = false, className = '' }: { size?: number; inverse?: boolean; className?: string }) {
  const height = Math.max(32, Math.round(size * 1.5))
  return (
    <Link href="/" className={['kst-logo', className].filter(Boolean).join(' ')}>
      <img
        src={`/brand/kasat-lockup-${inverse ? 'reversed' : 'positive'}.svg`}
        alt="Kasat"
        width={Math.round(height * LOCKUP_RATIO)}
        height={height}
      />
    </Link>
  )
}

export function KasatMark({ size = 48 }: { size?: number }) {
  return <img src="/brand/kasat-mark-positive.svg" alt="Kasat" width={size} height={size} />
}
