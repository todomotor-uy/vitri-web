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

// Runs while the HTML is parsed, before any analytics script: moves the
// one-time token out of the address (fragment or old query) into memory, so
// nothing that records location.href can see it. The form reads it from there.
const TAKE_TOKEN_EARLY = `(function(){try{var h=new URLSearchParams(location.hash.slice(1)).get('token');var q=new URLSearchParams(location.search).get('token');var t=h||q;if(t){window.__vitriResetToken=t;history.replaceState(null,'',location.pathname)}}catch(e){}})()`

export default function ResetPasswordPage() {
  return (
    <>
    <script dangerouslySetInnerHTML={{ __html: TAKE_TOKEN_EARLY }} />
    <Suspense fallback={<p className="max-w-sm mx-auto px-4 py-16 text-sm text-muted text-center">Cargando…</p>}>
      <ResetPasswordForm />
    </Suspense>
    </>
  )
}
