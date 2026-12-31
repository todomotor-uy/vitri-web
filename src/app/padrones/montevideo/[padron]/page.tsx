import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import PadronFichaView from '@/app/components/kasat/padrones/PadronFichaView'
import Unavailable from '@/app/components/kasat/Unavailable'
import {
  getPadronFicha,
  isWave1,
  PADRON_PARAM,
  padronDescription,
  padronTitle,
} from '@/lib/kasat/padrones'
import { kasatMetadata } from '@/lib/kasat/seo'
import { IS_KASAT } from '@/lib/tenant'

// Rendered per request; the API's answer is what gets cached (an hour).
export const dynamic = 'force-dynamic'
// Room for the API's retries (lib/kasat/request).
export const maxDuration = 30

type Props = { params: Promise<{ padron: string }> }

const load = cache(getPadronFicha)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { padron } = await params
  if (!IS_KASAT || !PADRON_PARAM.test(padron)) return {}
  const result = await load(padron)
  if (result.kind === 'not_found') return {}
  if (result.kind === 'unavailable') {
    const n = Number(padron)
    return kasatMetadata({
      title: `Padrón ${n} Montevideo | Kasat`,
      description: padronDescription({ padron: n, barrio_ine: null }),
      path: `/padrones/montevideo/${n}`,
      indexable: false,
    })
  }
  const ficha = result.data
  return kasatMetadata({
    title: padronTitle(ficha).title,
    description: padronDescription(ficha),
    path: `/padrones/montevideo/${ficha.padron}`,
    indexable: isWave1(ficha),
  })
}

export default async function PadronPage({ params }: Props) {
  if (!IS_KASAT) notFound()
  const { padron } = await params
  if (!PADRON_PARAM.test(padron)) notFound()
  const result = await load(padron)
  if (result.kind === 'not_found') notFound()
  if (result.kind === 'unavailable') {
    return (
      <Unavailable title={`No pudimos cargar el padrón ${Number(padron)}.`}>
        <p className="kst-chips">
          {/* A plain link: a full load asks the API again. */}
          <a href={`/padrones/montevideo/${Number(padron)}`}>Reintentar</a>
          <a href="/padrones">Volver al buscador de padrones</a>
        </p>
      </Unavailable>
    )
  }
  return <PadronFichaView ficha={result.data} />
}
