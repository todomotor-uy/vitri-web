import Link from 'next/link'
import { SITE_CONFIG } from '@/lib/tenant'
import { KasatLogo } from './KasatLogo'

/** Only what exists on Kasat: no module links and no feedback form (it writes to the API). */
export default function KasatFooter() {
  return (
    <footer className="k-footer">
      <div className="k-footer__in">
        <div style={{ maxWidth: 280 }}>
          <KasatLogo inverse />
          <p style={{ color: 'var(--text-inverse-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6, marginTop: 14 }}>
            {SITE_CONFIG.copy.footerBlurb}
          </p>
        </div>
        <div className="k-footer__cols">
          <div className="k-footer__col">
            <h5>{SITE_CONFIG.name}</h5>
            {SITE_CONFIG.nav.map((l) => (
              <Link key={l.href} href={l.href}>{l.label}</Link>
            ))}
            <Link href="/privacidad">Privacidad</Link>
            {SITE_CONFIG.contactEmail && <a href={`mailto:${SITE_CONFIG.contactEmail}`}>Escribinos</a>}
          </div>
        </div>
      </div>
      <div className="k-footer__bottom">
        <div className="in">
          <span>© {new Date().getFullYear()} {SITE_CONFIG.name} · {SITE_CONFIG.copy.footerTagline}</span>
        </div>
      </div>
    </footer>
  )
}
