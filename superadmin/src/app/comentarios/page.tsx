import type { Metadata } from 'next'
import FeedbackView from '@/components/views/FeedbackView'

export const metadata: Metadata = { title: 'Comentarios · Vitri superadmin' }

export default function Page() {
  return <FeedbackView />
}
