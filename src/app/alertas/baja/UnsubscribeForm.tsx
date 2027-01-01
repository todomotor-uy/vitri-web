'use client'

/**
 * Opening the page changes nothing: mail scanners follow links. The baja is the
 * button's POST. The token comes in the fragment, which no server receives, and
 * is taken out of the address bar before the measurement tags can read it.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, ButtonLink } from '../../components/ui/Button'
import './takeToken'

type State = 'reading' | 'confirm' | 'sending' | 'done' | 'failed' | 'limited' | 'no-token'

export default function UnsubscribeForm() {
  const token = useRef<string | null>(null)
  const [state, setState] = useState<State>('reading')

  useEffect(() => {
    if (token.current === null) {
      // The layout's early script has normally taken it already.
      token.current = new URLSearchParams(window.location.hash.slice(1)).get('t') ?? window.__kasatBajaToken ?? ''
      delete window.__kasatBajaToken
      if (window.location.hash) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      }
    }
    // After the effect: the server cannot render what only the fragment says.
    queueMicrotask(() => setState(token.current ? 'confirm' : 'no-token'))
  }, [])

  async function unsubscribe() {
    setState('sending')
    try {
      const res = await fetch('/api/public/market-alerts/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current }),
      })
      if (res.status === 429) return setState('limited')
      const body = res.ok ? await res.json() : null
      setState(body?.ok === true ? 'done' : 'failed')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <h1 className="text-2xl font-medium text-ink mb-4">Darte de baja de una alerta</h1>
      <div role="status" className="text-muted mb-8">
        {state === 'reading' && <p>Cargando…</p>}
        {(state === 'confirm' || state === 'sending') && (
          <p>¿Querés dejar de recibir los mails de esta alerta?</p>
        )}
        {/* The API answers the same for any token, so this does not claim more. */}
        {state === 'done' && (
          <p>Listo, registramos tu pedido. Si el enlace era válido, no vas a recibir más mails de esta alerta.</p>
        )}
        {state === 'failed' && <p>No pudimos darte de baja. Probá de nuevo en un momento.</p>}
        {state === 'limited' && <p>Hay demasiadas solicitudes. Probá de nuevo en un rato.</p>}
        {state === 'no-token' && (
          <p>Este enlace está incompleto. Abrilo de nuevo desde el mail de la alerta.</p>
        )}
      </div>
      {(state === 'confirm' || state === 'sending' || state === 'failed' || state === 'limited') && (
        <Button size="lg" loading={state === 'sending'} onClick={unsubscribe}>
          {state === 'failed' || state === 'limited' ? 'Reintentar' : 'Confirmar la baja'}
        </Button>
      )}
      {(state === 'done' || state === 'no-token') && (
        <ButtonLink href="/" size="lg">Ir al inicio</ButtonLink>
      )}
    </div>
  )
}
