import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { IS_KASAT } from '@/lib/tenant'
import UnsubscribeForm from './UnsubscribeForm'

export const metadata: Metadata = {
  title: 'Darte de baja de una alerta',
  alternates: { canonical: '/alertas/baja' },
  robots: { index: false, follow: false },
}

/** The unsubscribe link of Kasat's alert mails: /alertas/baja#t=<token>. */
export default function BajaPage() {
  // Other sites are rewritten to their 404 before this (next.config).
  if (!IS_KASAT) notFound()
  return <UnsubscribeForm />
}
