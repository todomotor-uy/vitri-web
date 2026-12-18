import Link from 'next/link'
import { X } from 'lucide-react'
import { isSelected } from '@/lib/blog-tags'

const chip = (active: boolean) => (active ? 'tm-chip tm-chip--active' : 'tm-chip')

/**
 * Cuadra's filter pills over the calendar. Plain links, so a filtered view can
 * be shared. A tag without a pill of its own (from an event's tag chips) gets
 * one that says so and clears it.
 */
export default function EventTagFilters({ tags }: { tags: string[] }) {
  const workshops = tags.length === 1 && isSelected(tags, 'Taller')
  const other = tags.length > 0 && !workshops
  return (
    <nav className="flex flex-wrap gap-2 mb-4" aria-label="Filtrar eventos">
      <Link href="/eventos" prefetch={false} className={chip(tags.length === 0)} aria-current={tags.length === 0 ? 'page' : undefined}>
        Todos
      </Link>
      <Link href="/eventos?tags=Taller" rel="nofollow" prefetch={false} className={chip(workshops)} aria-current={workshops ? 'page' : undefined}>
        Talleres
      </Link>
      {other && (
        <Link
          href="/eventos"
          prefetch={false}
          className={`${chip(true)} max-w-full`}
          aria-current="page"
          aria-label={`Filtrando por: ${tags.join(', ')}. Quitar el filtro`}
        >
          <span className="min-w-0 truncate">Filtrando por: {tags.join(', ')}</span>
          <X size={14} aria-hidden="true" className="shrink-0" />
        </Link>
      )}
    </nav>
  )
}
