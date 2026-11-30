import Link from 'next/link'

/**
 * Cuadra's mark: two overlapping frames, the back one filled in the accent
 * and the front one drawn in ink, with a sun in the corner. A framed photo, a
 * wall of a gallery.
 */
export function CuadraMark({ size = 40 }: { size?: number }) {
  return (
    <svg className="tm-logo__mark" width={size} height={size} viewBox="0 0 32 32" fill="none" role="img" aria-label="Cuadra">
      <rect x="3" y="9" width="20" height="20" rx="4" fill="var(--cuadra-salmon, #F08A6B)" />
      <rect x="10" y="3" width="19" height="19" rx="4" stroke="var(--cuadra-ink, #2A211D)" strokeWidth="2.5" fill="var(--bg-app)" />
      <circle cx="19.5" cy="12.5" r="2.5" fill="var(--cuadra-salmon, #F08A6B)" />
    </svg>
  )
}

export function CuadraLogo({ size = 22, inverse = false, className = '' }: { size?: number; inverse?: boolean; className?: string }) {
  const markSize = Math.round(size * 1.4)
  return (
    <Link
      href="/"
      className={['tm-logo', 'cu-logo', inverse ? 'tm-logo--inverse' : '', className].filter(Boolean).join(' ')}
      aria-label="Cuadra, inicio"
    >
      <CuadraMark size={markSize} />
      <span className="tm-logo__wm" style={{ fontSize: size }}>
        <span className="tm-logo__todo">cuadra</span>
        <span className="tm-logo__motor">.</span>
      </span>
    </Link>
  )
}
