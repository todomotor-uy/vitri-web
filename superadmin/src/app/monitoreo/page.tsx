import type { Metadata } from 'next'
import MonitoringView from '@/components/views/MonitoringView'

export const metadata: Metadata = { title: 'Monitoreo · Vitri superadmin' }

export default function Page() {
  return <MonitoringView />
}
