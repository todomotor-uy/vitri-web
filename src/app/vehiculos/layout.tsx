import DomErrorBoundary from '@/app/components/DomErrorBoundary'
import { requireModule } from '@/lib/site-settings.server'

// 404 on a site that does not run the catalog module (see /admin/sitio).
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireModule('catalog')
  // Inside error.tsx, so it can name the component behind a DOM error.
  return <DomErrorBoundary>{children}</DomErrorBoundary>
}
