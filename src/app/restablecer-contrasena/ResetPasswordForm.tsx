'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { confirmPasswordReset } from '@/lib/auth'
import { ApiError } from '@/lib/api-error'
import { authErrorMessage, newPasswordError, PASSWORD_HINT } from '@/lib/auth-errors'
import { useAuth } from '../components/AuthProvider'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'

type Status = 'form' | 'done' | 'invalid'

export default function ResetPasswordForm() {
  const params = useSearchParams()
  // Kept in memory so it can be taken out of the address bar, where analytics
  // and browser history would otherwise keep it. Undefined until the address
  // has been read: the server never sees the fragment.
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const { user, login } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<Status>('form')

  useEffect(() => {
    // #token=… is the current link format; ?token=… is in emails already sent.
    const takeToken = (fallback: string | null) => {
      const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('token')
      const found = fromHash || fallback
      if (found) window.history.replaceState(null, '', window.location.pathname)
      return found
    }
    // The inline script on the page may already have taken it out of the address.
    const global = window as Window & { __vitriResetToken?: string }
    const early = global.__vitriResetToken
    delete global.__vitriResetToken
    const initial = takeToken(params.get('token')) || early || null
    // A second run (Strict Mode) finds the address already clean.
    setToken((current) => current || initial)

    // Opening another reset link in this tab only changes the fragment.
    const onHashChange = () => {
      const next = takeToken(null)
      if (!next) return
      setToken(next)
      setStatus('form')
      setError(null)
      setPending(false)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
    // Once, on mount: cleaning the address changes `params`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    const invalid =
      newPasswordError(password) ?? (password !== confirmation ? 'Las contraseñas no coinciden.' : null)
    setError(invalid)
    if (invalid) return

    setPending(true)
    try {
      await confirmPasswordReset(token, password)
      setStatus('done')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid_reset_token') setStatus('invalid')
      else setError(authErrorMessage(err, 'reset'))
      setPending(false)
    }
  }

  if (token === undefined) {
    return <p className="max-w-sm mx-auto px-4 py-16 text-sm text-muted text-center">Cargando…</p>
  }

  const problem = !token
    ? 'Falta el código para restablecer la contraseña. Abrí el link completo que te enviamos por email.'
    : status === 'invalid'
      ? 'El link no es válido o venció. Pedí uno nuevo.'
      : null

  return (
    <div className="max-w-sm mx-auto px-4 py-16 space-y-4 text-center">
      <h1 className="font-display text-2xl font-bold text-ink">Restablecer contraseña</h1>
      {problem ? (
        <>
          <p role="alert" className="text-sm text-body">{problem}</p>
          {!user && (
            <>
              <p className="text-sm text-muted">Podés pedir otro desde “¿Olvidaste tu contraseña?”.</p>
              <Button onClick={login}>Iniciar sesión</Button>
            </>
          )}
        </>
      ) : status === 'done' ? (
        <>
          <p role="status" className="text-sm text-body">Listo, cambiamos tu contraseña.</p>
          {!user && <Button onClick={login}>Iniciar sesión</Button>}
        </>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 text-left">
          {error && (
            <p role="alert" className="p-3 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
              {error}
            </p>
          )}
          <Input
            label="Nueva contraseña"
            name="password"
            type="password"
            autoComplete="new-password"
            hint={PASSWORD_HINT}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            label="Repetí la contraseña"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          <Button type="submit" block loading={pending}>Cambiar contraseña</Button>
        </form>
      )}
      <p>
        <Link href="/" className="text-sm text-accent underline">Volver al inicio</Link>
      </p>
    </div>
  )
}
