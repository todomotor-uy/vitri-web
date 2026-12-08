import type { Metadata } from 'next'
import { requireModule } from '@/lib/site-settings.server'

export const metadata: Metadata = {
  title: 'Invitación',
  robots: { index: false, follow: false },
}

// Joining an organization: the panel it leads to lives on top of storefronts.
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireModule('storefronts')
  return children
}
