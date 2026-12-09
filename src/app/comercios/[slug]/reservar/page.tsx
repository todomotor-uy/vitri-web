import type { Metadata } from 'next'
import { requireModule } from '@/lib/site-settings.server'
import BookingFlow from './BookingFlow'

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ offering?: string }>
}

export const metadata: Metadata = {
  title: 'Reservar',
  // A step of a flow, not a page worth indexing: the storefront is.
  robots: { index: false, follow: true },
}

export default async function ReservarPage({ params, searchParams }: PageProps) {
  await requireModule('bookings')
  const { slug } = await params
  const { offering } = await searchParams
  return <BookingFlow slug={slug} initialOffering={offering} />
}
