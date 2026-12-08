import type { Metadata } from 'next'
import { requireModule } from '@/lib/site-settings.server'

export const metadata: Metadata = {
  title: 'Mis reservas',
  robots: { index: false, follow: false },
}

// 404 on a site that does not run the bookings module (see /admin/sitio).
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireModule('bookings')
  return children
}
