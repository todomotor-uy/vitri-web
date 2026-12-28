/* eslint-disable @next/next/no-img-element -- listing photos come from hosts next/image may not allow */
import Link from 'next/link'
import type { ListingAttributeDefinition } from '@/lib/listing-attributes'
import { httpUrl } from '@/lib/kasat/format'
import { priceLabel, specs, type Operation, type Property } from '@/lib/kasat/properties'

export function PropertyCards({ items, definitions }: { items: Property[]; definitions: ListingAttributeDefinition[] }) {
  return (
    <ul className="kst-grid">
      {items.map((p) => {
        const cover = httpUrl(p.images?.[0])
        return (
          <li key={p.id} className="kst-card">
            <Link href={`/propiedades/${p.slug}`} className="kst-property">
              {cover && <img src={cover} alt="" loading="lazy" className="kst-property__photo" />}
              <span className="kst-property__body">
                <span className="kst-metric">{priceLabel(p)}</span>
                <strong>{p.title}</strong>
                <span className="kst-note">{specs(definitions, p).join(' · ')}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

const href = (base: string, operation?: Operation, page = 1) => {
  const q = new URLSearchParams()
  if (operation) q.set('operation', operation)
  if (page > 1) q.set('page', String(page))
  return q.size ? `${base}?${q}` : base
}

export function OperationToggle({ base, active }: { base: string; active?: Operation }) {
  const options: [Operation | undefined, string][] = [[undefined, 'Todas'], ['sale', 'Venta'], ['rent', 'Alquiler']]
  return (
    <nav className="kst-toggle" aria-label="Operación">
      {options.map(([value, label]) => (
        <Link key={label} href={href(base, value)} className="kst-chip" aria-current={value === active ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  )
}

export function Pages({ base, operation, page, lastPage }: { base: string; operation?: Operation; page: number; lastPage: number }) {
  if (lastPage <= 1) return null
  return (
    <nav className="kst-pages kst-pages--split" aria-label="Paginación">
      {page > 1 ? <Link href={href(base, operation, page - 1)}>← Anterior</Link> : <span />}
      <span>
        Página {page} de {lastPage}
      </span>
      {page < lastPage ? <Link href={href(base, operation, page + 1)}>Siguiente →</Link> : <span />}
    </nav>
  )
}
