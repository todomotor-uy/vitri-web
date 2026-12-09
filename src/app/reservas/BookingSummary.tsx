import Link from 'next/link'
import { Clock, MapPin, User } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { STATUS_LABELS, longDateCap, timeInZone, type Booking, type BookingStatus } from '@/lib/erp'

export const STATUS_TONE: Record<BookingStatus, 'neutral' | 'accent' | 'positive' | 'warning' | 'danger'> = {
  pending: 'warning',
  confirmed: 'positive',
  cancelled: 'neutral',
  completed: 'neutral',
  no_show: 'danger',
}

/** One booking as a row: what, when, where, and its state. */
export default function BookingSummary({ booking, href }: { booking: Booking; href?: string }) {
  const tz = booking.timezone
  const title = booking.offering?.name ?? 'Reserva'
  return (
    <div className="flex flex-wrap items-start gap-3">
      <div className="flex-1 min-w-[220px] space-y-1">
        <p className="text-xs text-muted">{booking.business?.name}</p>
        {href ? (
          <Link href={href} className="font-semibold text-ink hover:text-accent">
            {title}
          </Link>
        ) : (
          <p className="font-semibold text-ink">{title}</p>
        )}
        <p className="text-sm text-body flex items-center gap-1.5">
          <Clock size={13} aria-hidden="true" />
          {longDateCap(booking.startsAt, tz)}, {timeInZone(booking.startsAt, tz)}–{timeInZone(booking.endsAt, tz)}
        </p>
        {booking.location && (
          <p className="text-sm text-muted flex items-center gap-1.5">
            <MapPin size={13} aria-hidden="true" />
            {booking.location.name}
            {booking.location.address ? ` · ${booking.location.address}` : ''}
          </p>
        )}
        {booking.assigned.length > 0 && (
          <p className="text-sm text-muted flex items-center gap-1.5">
            <User size={13} aria-hidden="true" />
            {booking.assigned.map((a) => a.name).join(', ')}
          </p>
        )}
      </div>
      <Badge tone={STATUS_TONE[booking.status]} dot>
        {STATUS_LABELS[booking.status]}
      </Badge>
    </div>
  )
}
