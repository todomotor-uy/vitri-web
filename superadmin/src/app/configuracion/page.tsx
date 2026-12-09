import type { Metadata } from 'next'
import ConfigView from '@/components/views/ConfigView'

export const metadata: Metadata = { title: 'Configuración · Vitri superadmin' }

export default function Page() {
  return <ConfigView />
}
