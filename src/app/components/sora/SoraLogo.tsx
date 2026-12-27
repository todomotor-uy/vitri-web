import Link from 'next/link'
import { SITE_CONFIG } from '@/lib/tenant'

/** Same drawing as public/brand/sora-mark.svg: an open bloom. */
export function SoraMark({ size = 40 }: { size?: number }) {
  return (
    <svg className="tm-logo__mark" width={size} height={size} viewBox="0 0 48 48" fill="none" role="img" aria-label={SITE_CONFIG.name}>
      <rect x="1" y="1" width="46" height="46" rx="14" fill="var(--accent)" />
      <path d="M24 10 C29 16 29 22 24 27 C19 22 19 16 24 10 Z" fill="#fff" />
      <path d="M11 20 C19 20 23 24 24 32 C16 32 12 28 11 20 Z" fill="#fff" opacity="0.75" />
      <path d="M37 20 C29 20 25 24 24 32 C32 32 36 28 37 20 Z" fill="#fff" opacity="0.75" />
      <path d="M15 37 H33" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export function SoraLogo({ size = 22, inverse = false, className = '' }: { size?: number; inverse?: boolean; className?: string }) {
  const markSize = Math.round(size * 1.5)
  return (
    <Link href="/" className={['tm-logo', inverse ? 'tm-logo--inverse' : '', className].filter(Boolean).join(' ')}>
      <SoraMark size={markSize} />
      <span className="tm-logo__wm" style={{ fontSize: size }}>
        <span className="tm-logo__todo">{SITE_CONFIG.logo[0]}</span><span className="tm-logo__motor">{SITE_CONFIG.logo[1]}</span>
      </span>
    </Link>
  )
}
