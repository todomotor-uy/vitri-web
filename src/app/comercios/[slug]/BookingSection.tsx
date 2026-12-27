import Link from 'next/link'
import { CalendarCheck, Clock, MapPin } from 'lucide-react'
import { ButtonLink } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { IS_SORA } from '@/lib/tenant'
import { MODALITY_LABELS, isModality } from '@/lib/modality'
import { durationChoices, formatDuration, formatPrice, hoursLines, type BookingInfo } from '@/lib/erp'

/**
 * What a business that takes bookings shows on its page: what it offers, a
 * way into the booking flow, and its structured opening hours per location.
 *
 * Server-rendered from the same payload the booking flow uses, so the page
 * and the flow never disagree about what is on offer.
 */
export default function BookingSection({ slug, info }: { slug: string; info: BookingInfo }) {
  const v = info.vocabulary
  const offerings = info.offerings
  // The hours that take bookings: the business's own when it has no agenda per
  // location (a location's hours then say nothing about when you can book),
  // otherwise each location's.
  const locations = (info.businessHours && !info.agendas.locations ? [info.businessHours] : info.locations).filter((l) => l.hours.length > 0)

  return (
    <section
      aria-labelledby="booking-heading"
      className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 mb-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="booking-heading" className="font-display text-xl font-bold text-ink inline-flex items-center gap-2">
            <CalendarCheck size={18} aria-hidden="true" />
            {v.offerings}
          </h2>
          <p className="text-sm text-muted mt-1">
            Elegí qué querés, el día y el horario.{' '}
            {info.policy.requiresApproval ? 'El comercio confirma cada pedido.' : 'La confirmación es inmediata.'}
          </p>
        </div>
        {offerings.length > 0 && (
          <ButtonLink href={`/comercios/${slug}/reservar`} iconLeft={<CalendarCheck size={16} aria-hidden="true" />}>
            Reservar
          </ButtonLink>
        )}
      </div>

      {offerings.length === 0 ? (
        <p className="text-sm text-muted">Todavía no hay nada para reservar.</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {offerings.map((o) => {
            const price = formatPrice(o.price, o.currency, o.priceFrom)
            return (
              <li key={o.id} className="py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <Link
                    href={`/comercios/${slug}/reservar?offering=${o.id}`}
                    className="font-semibold text-ink hover:text-accent"
                  >
                    {o.name}
                  </Link>
                  {o.description && <p className="text-sm text-muted line-clamp-2">{o.description}</p>}
                </div>
                <span className="text-sm text-muted inline-flex items-center gap-1">
                  <Clock size={13} aria-hidden="true" />
                  {(o.mode === 'session' ? [o.durationMin] : durationChoices(o.durationMin, o.durationOptions)).map(formatDuration).join(' o ')}
                </span>
                {o.mode === 'session' && <Badge size="sm">Con horarios fijos</Badge>}
                {IS_SORA && isModality(o.modality) && <Badge size="sm">{MODALITY_LABELS[o.modality]}</Badge>}
                {price && <span className="text-sm font-semibold text-ink">{price}</span>}
              </li>
            )
          })}
        </ul>
      )}

      {locations.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line">
          {locations.map((l) => (
            <div key={l.id}>
              <p className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
                <MapPin size={13} aria-hidden="true" />
                {l.name}
                {l.openNow !== undefined && (
                  <Badge size="sm" tone={l.openNow ? 'positive' : 'neutral'} dot>
                    {l.openNow ? 'Abierto ahora' : 'Cerrado ahora'}
                  </Badge>
                )}
              </p>
              {l.address && <p className="text-xs text-muted mb-2">{l.address}</p>}
              <dl className="text-sm grid grid-cols-[110px_1fr] gap-y-0.5">
                {hoursLines(l.hours).map((h) => (
                  <div key={h.day} className="contents">
                    <dt className="text-muted">{h.day}</dt>
                    <dd className={h.windows === 'Cerrado' ? 'text-muted' : 'text-body'}>{h.windows}</dd>
                  </div>
                ))}
              </dl>
              {l.exceptions.length > 0 && (
                <p className="text-xs text-muted mt-2">
                  Días especiales:{' '}
                  {l.exceptions
                    .slice(0, 3)
                    .map((e) =>
                      `${e.startDate === e.endDate ? e.startDate : `${e.startDate} al ${e.endDate}`} ${
                        e.kind === 'closed' ? (e.start ? `cerrado ${e.start}–${e.end}` : 'cerrado') : `abierto ${e.start ?? ''}–${e.end ?? ''}`
                      }`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
