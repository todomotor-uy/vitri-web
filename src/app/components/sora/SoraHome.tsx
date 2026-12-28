import Link from 'next/link'
import {
  ArrowRight, Eye, Flower2, Hand, Home, Laptop, Scissors, Slice, Sparkles, Store, Waves, type LucideIcon,
} from 'lucide-react'
import { getSiteSettings } from '@/lib/site-settings.server'
import { hasModule } from '@/lib/site-settings'
import { SITE_CONFIG } from '@/lib/tenant'
import { SITE_LOGO, SITE_NAME, SITE_URL } from '@/lib/site'
import { MODALITIES, MODALITY_LABELS, type Modality } from '@/lib/modality'
import { categoryChoices } from '@/lib/sora/categories'
import { directoryHref } from '@/lib/sora/directory'
import JsonLd from '../JsonLd'
import SoraSearch from './SoraSearch'

/** By key; a category the site adds gets the generic one. */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  peluqueria: Scissors,
  barberia: Slice,
  masajes: Waves,
  unas: Hand,
  estetica: Flower2,
  depilacion: Sparkles,
  cejas_pestanas: Eye,
}

const MODALITY_CARDS: Record<Modality, { icon: LucideIcon; text: string }> = {
  in_person: { icon: Store, text: 'Andá al salón o estudio.' },
  at_home: { icon: Home, text: 'El profesional va hasta vos.' },
  online: { icon: Laptop, text: 'Asesorías a distancia.' },
}

const STEPS = [
  { title: 'Buscá', text: 'Elegí el servicio, la zona y la modalidad que te sirve.' },
  { title: 'Elegí el horario', text: 'Mirá los servicios, precios y horarios libres de cada negocio.' },
  { title: 'Reservá', text: 'Confirmá tus datos. Te mostramos si el turno queda confirmado o lo confirma el negocio.' },
]

export default async function SoraHome() {
  const settings = await getSiteSettings()
  const searchable = hasModule(settings, 'storefronts') && hasModule(settings, 'bookings')
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: SITE_LOGO },
    ...(SITE_CONFIG.contactEmail && {
      contactPoint: { '@type': 'ContactPoint', email: SITE_CONFIG.contactEmail, contactType: 'customer service' },
    }),
  }

  return (
    <div style={{ paddingBottom: 56 }}>
      <JsonLd data={organizationJsonLd} />

      <section className="so-hero">
        <div className="so-hero__in">
          <span className="so-eyebrow">{SITE_CONFIG.copy.homeOg.eyebrow}</span>
          <h1>{SITE_CONFIG.copy.homeOg.title}</h1>
          <p>{SITE_CONFIG.copy.footerBlurb}</p>
          {searchable && <SoraSearch />}
        </div>
      </section>

      {searchable && (
        <>
          <section className="h-sect">
            <div className="h-sect__head">
              <div>
                <h2>¿Qué te querés hacer?</h2>
              </div>
              <Link href={directoryHref()} className="h-link">
                Ver todo <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="so-cats">
              {categoryChoices(settings).map((c) => {
                const Icon = CATEGORY_ICONS[c.key] ?? Sparkles
                return (
                  <Link key={c.key} href={directoryHref({ category: c.value })} className="so-cat">
                    <Icon size={22} aria-hidden="true" />
                    {c.label}
                  </Link>
                )
              })}
            </div>
          </section>

          <section className="h-sect">
            <div className="h-sect__head">
              <div>
                <h2>Donde te quede mejor</h2>
              </div>
            </div>
            <div className="so-modes">
              {MODALITIES.map((m) => {
                const { icon: Icon, text } = MODALITY_CARDS[m]
                return (
                  <Link key={m} href={directoryHref({ modality: m })} className="so-mode">
                    <Icon size={22} aria-hidden="true" />
                    <span>
                      <strong>{MODALITY_LABELS[m]}</strong>
                      {text}
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        </>
      )}

      <section className="h-sect">
        <div className="h-sect__head">
          <div>
            <h2>Cómo funciona</h2>
          </div>
        </div>
        <ol className="so-steps">
          {STEPS.map((s) => (
            <li key={s.title}>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {hasModule(settings, 'storefronts') && (
        <section className="h-sect">
          <div className="so-band">
            <div>
              <h2>Sumá tu negocio o estudio</h2>
              <p>{SITE_CONFIG.copy.storefronts.perks}</p>
            </div>
            <Link href="/comercios/solicitar" className="tm-btn">
              Sumá tu negocio o estudio
            </Link>
          </div>
        </section>
      )}
    </div>
  )
}
