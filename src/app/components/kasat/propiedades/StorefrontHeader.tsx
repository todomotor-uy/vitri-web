/* eslint-disable @next/next/no-img-element -- logos come from hosts next/image may not allow */
import { httpUrl } from '@/lib/kasat/format'
import { instagramUrl, type Storefront } from '@/lib/kasat/properties'

/** One owner per inmobiliaria: there is no team to show. */
export default function StorefrontHeader({ storefront: s }: { storefront: Storefront }) {
  const logo = httpUrl(s.logoUrl)
  const contact = [s.contactEmail, s.phone, s.whatsapp].filter(Boolean)
  const links = [
    ['Sitio web', httpUrl(s.website)],
    ['Instagram', instagramUrl(s.instagram)],
    ['Facebook', httpUrl(s.facebookUrl)],
  ].filter((l): l is [string, string] => !!l[1])
  return (
    <header className="kst-section">
      {logo && <img src={logo} alt="" width={88} height={88} className="kst-logo88" />}
      <h1 className="kst-h1">{s.name}</h1>
      {s.description && <p className="kst-pre">{s.description}</p>}
      {contact.length > 0 && <p>{contact.join(' · ')}</p>}
      {links.length > 0 && (
        <p className="kst-chips">
          {links.map(([label, url]) => (
            <a key={label} href={url} target="_blank" rel="noopener nofollow noreferrer">
              {label}
            </a>
          ))}
        </p>
      )}
    </header>
  )
}
