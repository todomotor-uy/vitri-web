import type { Metadata } from 'next'
import { Suspense } from 'react'
import ResetPasswordForm from './ResetPasswordForm'

export const metadata: Metadata = {
  title: 'Restablecer contraseña',
  robots: { index: false, follow: false },
  // The link carries a one-time token: do not pass the address on.
  referrer: 'no-referrer',
  alternates: { canonical: '/restablecer-contrasena' },
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="max-w-sm mx-auto px-4 py-16 text-sm text-muted text-center">Cargando…</p>}>
      <ResetPasswordForm />
    </Suspense>
  )
}
