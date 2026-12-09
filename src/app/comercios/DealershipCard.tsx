import Link from 'next/link'
import { MapPin } from 'lucide-react'
import { Avatar } from '../components/ui/Avatar'
import { placeLabel } from '@/lib/location'
import type { Dealership } from '@/types/classified'

export default function DealershipCard({ dealership: d }: { dealership: Dealership }) {
  return (
    <Link
      href={`/comercios/${d.slug}`}
      className="bg-surface border border-line rounded-[var(--radius-lg)] p-5 flex items-start gap-3 hover:border-accent transition-colors"
    >
      <Avatar src={d.logoUrl} name={d.name} size="md" tone="accent-soft" />
      <div className="min-w-0">
        <h2 className="font-display font-bold text-ink truncate">{d.name}</h2>
        {(d.city || d.department) && (
          <p className="text-sm text-muted inline-flex items-center gap-1.5 mt-0.5">
            <MapPin size={12} aria-hidden="true" />
            {placeLabel(d.city, d.department)}
          </p>
        )}
        {d.description && (
          <p className="text-sm text-muted mt-2 line-clamp-2">{d.description}</p>
        )}
      </div>
    </Link>
  )
}
