import Link from 'next/link'
import { MapPin } from 'lucide-react'
import { Avatar } from '../ui/Avatar'
import { ButtonLink } from '../ui/Button'
import { placeLabel } from '@/lib/location'
import { formatPrice } from '@/lib/erp/bookings'
import { MODALITY_LABELS, isModality } from '@/lib/modality'
import type { DirectoryBusiness } from '@/lib/sora/directory'

/** A directory result. A business shows everything it does, not one rubro. */
export default function ServiceCard({ business: b }: { business: DirectoryBusiness }) {
  const href = `/comercios/${b.slug}`
  const city = b.locality || b.city
  const price = formatPrice(b.minPrice, b.currency ?? 'UYU', true)
  const modalities = (b.modalities ?? []).filter(isModality)
  return (
    <article className="so-card">
      <div className="flex items-start gap-3">
        <Avatar src={b.logoUrl} name={b.name} size="md" tone="accent-soft" />
        <div className="min-w-0">
          <h2 className="font-display font-bold text-ink">
            <Link href={href}>{b.name}</Link>
          </h2>
          {(city || b.department) && (
            <p className="text-sm text-muted inline-flex items-center gap-1.5 mt-0.5">
              <MapPin size={12} aria-hidden="true" />
              {placeLabel(city, b.department)}
            </p>
          )}
        </div>
      </div>
      {b.description && <p className="text-sm text-muted line-clamp-2">{b.description}</p>}
      {(b.categories ?? []).length > 0 && (
        <ul className="so-chips" aria-label="Categorías">
          {b.categories.map((c) => (
            <li key={c} className="so-chip">{c}</li>
          ))}
        </ul>
      )}
      {modalities.length > 0 && (
        <ul className="so-chips" aria-label="Modalidades">
          {modalities.map((m) => (
            <li key={m} className="so-chip so-chip--line">{MODALITY_LABELS[m]}</li>
          ))}
        </ul>
      )}
      <div className="so-card__foot">
        <p className="text-sm text-muted">
          {b.offeringCount > 0 && `${b.offeringCount} ${b.offeringCount === 1 ? 'servicio' : 'servicios'}`}
          {price && <strong className="block text-ink">{price}</strong>}
        </p>
        <div className="flex gap-2">
          <ButtonLink href={href} variant="secondary" size="sm">Ver perfil</ButtonLink>
          <ButtonLink href={`${href}/reservar`} size="sm">Reservar</ButtonLink>
        </div>
      </div>
    </article>
  )
}
