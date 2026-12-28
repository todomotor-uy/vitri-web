import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import EstimarForm from '@/app/components/kasat/estimar/EstimarForm'
import { barrioIdBySlug, groupBarrios, ZONES } from '@/lib/kasat/barrios'
import { IS_KASAT } from '@/lib/tenant'

export const metadata: Metadata = {
  title: { absolute: 'Estimá el precio de tu propiedad gratis — Kasat' },
  description:
    'Conocé cuánto vale tu casa o apartamento en minutos, con precios de mercado reales de tu barrio. Creá tu cuenta gratis y ves la estimación al instante.',
  alternates: { canonical: '/estimar' },
  robots: { index: false, follow: true },
}

/**
 * Kasat's /estimar. Anyone sees the form; only the preview session gets a number
 * (app/api/kasat/estimate/preview). Other sites do not have it (next.config
 * rewrites the path to their 404; the gate below covers the rest).
 */
export default async function EstimarPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  if (!IS_KASAT) notFound()
  const { barrio } = await searchParams
  return (
    <EstimarForm
      groups={groupBarrios(ZONES)}
      initialLocationId={typeof barrio === 'string' ? barrioIdBySlug(barrio) : ''}
    />
  )
}
