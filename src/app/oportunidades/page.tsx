import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PanelView from '@/app/components/kasat/oportunidades/PanelView'
import PublicView from '@/app/components/kasat/oportunidades/PublicView'
import RegisteredView from '@/app/components/kasat/oportunidades/RegisteredView'
import ViewSwitcher from '@/app/components/kasat/oportunidades/ViewSwitcher'
import { parseView } from '@/app/components/kasat/oportunidades/views'
import { getMarketList, getPublicTeaser, getSampleTeaser, getScope } from '@/lib/kasat/oportunidades'
import { DEFAULT_FILTERS, listQuery, REGISTERED_PAGE_SIZE } from '@/lib/kasat/panel'
import { IS_KASAT } from '@/lib/tenant'

export const metadata: Metadata = {
  title: { absolute: 'Oportunidades inmobiliarias de hoy en Uruguay — Kasat' },
  description:
    'Cada día, 3 o 4 propiedades publicadas por debajo de su valor estimado, seleccionadas por Kasat. Información orientativa.',
  alternates: { canonical: '/oportunidades' },
  robots: { index: false, follow: true },
}

/**
 * Kasat's /oportunidades. There is no sign-in yet, so ?vista= picks which of the
 * three views to show. Other sites do not have it (next.config rewrites the path
 * to their 404; the gate below covers the rest).
 */
export default async function OportunidadesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  if (!IS_KASAT) notFound()
  const params = await searchParams
  const view = parseView(params.vista)

  return (
    <>
      <ViewSwitcher active={view} />
      {await renderView(view, params.fuertes !== '0')}
    </>
  )
}

/** Each view asks only for its own data: the public ones never receive the list. */
async function renderView(view: ReturnType<typeof parseView>, strongOnly: boolean) {
  if (view === 'publica') return <PublicView teaser={await getPublicTeaser()} />
  if (view === 'muestra') return <PublicView teaser={getSampleTeaser()} />
  if (view === 'registrado') {
    const query = new URLSearchParams({ operation: 'sale', page: '1', page_size: String(REGISTERED_PAGE_SIZE) })
    return <RegisteredView initial={await getMarketList(query, 'registered')} />
  }
  const filters = { ...DEFAULT_FILTERS, strong_only: strongOnly }
  const [list, scope] = await Promise.all([getMarketList(listQuery(filters, 'sale', 1), 'admin'), getScope()])
  return <PanelView key={String(strongOnly)} initial={list} scope={scope.data} startFilters={filters} />
}
