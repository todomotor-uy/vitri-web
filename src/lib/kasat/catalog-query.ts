/** The list behind /propiedades and a storefront: ?operation= and ?page= applied. */
import { getAttributeDefinitions, getProperties, operationFilter, parseOperation } from './properties'

export type SearchParams = { [key: string]: string | string[] | undefined }

export async function loadCatalog(params: SearchParams, dealership?: string) {
  const definitions = await getAttributeDefinitions()
  // The toggle only exists when the site's attributes can express it.
  const toggle = !!operationFilter(definitions, 'sale') && !!operationFilter(definitions, 'rent')
  const operation = toggle ? parseOperation(params.operation) : undefined
  const page = typeof params.page === 'string' && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1
  const result = await getProperties({
    page,
    dealership,
    attributes: operation ? (operationFilter(definitions, operation) ?? undefined) : undefined,
  })
  return { definitions, toggle, operation, page, result }
}
