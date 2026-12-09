import type { Metadata } from 'next'
import { requireModule } from '@/lib/site-settings.server'

export const metadata: Metadata = {
  title: 'Mi negocio',
  robots: { index: false, follow: false },
}

// The business panel lives on top of storefronts: a business is a storefront.
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireModule('storefronts')
  return children
}
