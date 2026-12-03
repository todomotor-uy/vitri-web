import {
  formatListingAttributeRows,
  type ListingAttributeDefinition,
} from '@/lib/listing-attributes'

/**
 * Label, value and unit for a listing's attributes. Renders nothing when the
 * listing has no values to show, which is every listing while the module is off
 * (the API omits `attributes`) and any listing that never filled them in.
 */
export default function ListingAttributeValues({
  definitions,
  attributes,
}: {
  definitions: ListingAttributeDefinition[]
  attributes?: Record<string, unknown> | null
}) {
  const rows = formatListingAttributeRows(definitions, attributes)
  if (rows.length === 0) return null

  return (
    <div>
      <h2 className="font-display text-lg font-bold text-ink mb-3">Detalles</h2>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
        {rows.map((row) => (
          <div key={row.key}>
            <dt className="tm-eyebrow">{row.label}</dt>
            <dd className="text-sm text-ink font-mono mt-0.5 break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
