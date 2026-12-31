'use client'

import { useRef, useState, type MutableRefObject } from 'react'
import { loginWithEmail, registerWithEmail, requestPasswordReset, type LoginResponse } from '@/lib/auth'
import { ApiError } from '@/lib/api-error'
import { authErrorMessage, emailError, newPasswordError, PASSWORD_HINT } from '@/lib/auth-errors'
import { IS_CUADRA, IS_SORA, SITE_CONFIG } from '@/lib/tenant'
import { Button } from './ui/Button'
import { Input } from './ui/Input'

type View = 'login' | 'register' | 'forgot'

const TABS = [
  { id: 'login', label: 'Iniciar sesión' },
  { id: 'register', label: 'Crear cuenta' },
] as const

const FORGOT_SENT = 'Si existe una cuenta con ese email, te enviamos instrucciones para restablecer la contraseña.'

const LINK = 'text-xs text-accent underline cursor-pointer'

interface EmailLoginProps {
  /** Where the Google button is drawn; null when the site does not offer it. */
  google: React.ReactNode
  /** AuthProvider's counter: a reply to anything but the latest attempt is not shown. */
  attempt: MutableRefObject<number>
  error: string | null
  setError: (error: string | null) => void
  onSignedIn: (data: LoginResponse) => void
  onCancel: () => void
}

/** The inside of the login modal on sites with email and password sign-in. */
export default function EmailLogin({ google, attempt, error, setError, onSignedIn, onCancel }: EmailLoginProps) {
  const [view, setView] = useState<View>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const [taken, setTaken] = useState(false)
  // Which submit owns the pending state.
  const request = useRef(0)

  const clear = () => {
    setError(null)
    setTaken(false)
  }

  const show = (next: View) => {
    attempt.current += 1
    request.current += 1
    clear()
    setPending(false)
    setSent(null)
    setPassword('')
    setView(next)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const address = email.trim()
    const fullName = name.trim()
    clear()

    const empty = !address || (view !== 'forgot' && !password) || (view === 'register' && !fullName)
    const invalid = empty
      ? 'Completá todos los campos.'
      : (emailError(address) ??
        (view === 'register'
          ? newPasswordError(password)
          : view === 'login' && [...password].length < 8
            ? 'La contraseña tiene que tener al menos 8 caracteres.'
            : null))
    if (invalid) {
      setError(invalid)
      return
    }

    const mine = ++attempt.current
    const own = ++request.current
    setPending(true)
    try {
      if (view === 'forgot') {
        const res = await requestPasswordReset(address)
        if (mine === attempt.current) setSent(res.message || FORGOT_SENT)
      } else {
        onSignedIn(
          view === 'register'
            ? await registerWithEmail(fullName, address, password)
            : await loginWithEmail(address, password),
        )
      }
    } catch (err) {
      if (mine === attempt.current) {
        setError(authErrorMessage(err, view, google !== null))
        setTaken(err instanceof ApiError && err.code === 'email_already_registered')
      }
    } finally {
      if (own === request.current) setPending(false)
    }
  }

  // Left and right move between the two tabs, as a tablist is expected to.
  const onTabKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next = view === 'login' ? 'register' : 'login'
    show(next)
    document.getElementById(`login-tab-${next}`)?.focus()
  }

  return (
    <>
      <h3 id="login-modal-title" className="font-display text-lg font-bold text-ink mb-2">
        {view === 'forgot' ? 'Restablecé tu contraseña' : 'Iniciá sesión para continuar'}
      </h3>
      <p className={`text-sm text-muted ${view !== 'forgot' && !IS_CUADRA ? 'mb-2' : 'mb-4'}`}>
        {view === 'forgot'
          ? 'Ingresá tu email y te enviamos las instrucciones.'
          : (SITE_CONFIG.copy.login?.email ??
            (IS_SORA
              ? 'Ingresá a tu cuenta para reservar y administrar tu negocio'
              : 'Ingresá a tu cuenta para comentar y publicar'))}
      </p>
      {view !== 'forgot' && !IS_CUADRA && <p className="text-sm font-semibold text-ink mb-4">Crear tu cuenta es gratis.</p>}

      {view !== 'forgot' && (
        <div role="tablist" aria-label="Acceso a tu cuenta" className="flex border-b border-line mb-4">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`login-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              aria-controls="login-panel"
              tabIndex={view === tab.id ? 0 : -1}
              onClick={() => view !== tab.id && show(tab.id)}
              onKeyDown={onTabKey}
              className={`flex-1 pb-2 -mb-px border-b-2 text-sm font-semibold cursor-pointer ${
                view === tab.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 p-3 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
          {error}
          {taken && (
            <button type="button" onClick={() => show('login')} className="block mx-auto mt-1 underline cursor-pointer">
              Ir a Iniciar sesión
            </button>
          )}
        </div>
      )}

      <div
        id="login-panel"
        {...(view !== 'forgot' ? { role: 'tabpanel', 'aria-labelledby': `login-tab-${view}` } : {})}
      >
        {sent ? (
          <p role="status" className="mb-4 text-sm text-body">{sent}</p>
        ) : (
          <form key={view} onSubmit={submit} noValidate className="flex flex-col gap-3 text-left">
            {view === 'register' && (
              <Input label="Nombre" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            )}
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {view !== 'forgot' && (
              <Input
                label="Contraseña"
                name="password"
                type="password"
                autoComplete={view === 'register' ? 'new-password' : 'current-password'}
                hint={view === 'register' ? PASSWORD_HINT : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            <Button type="submit" block loading={pending}>
              {view === 'login' ? 'Iniciar sesión' : view === 'register' ? 'Crear cuenta' : 'Enviar instrucciones'}
            </Button>
          </form>
        )}
        {view === 'login' && (
          <button type="button" onClick={() => show('forgot')} className={`${LINK} mt-3`}>
            ¿Olvidaste tu contraseña?
          </button>
        )}
        {view === 'forgot' && (
          <button type="button" onClick={() => show('login')} className={`${LINK} mt-3`}>
            Volver a Iniciar sesión
          </button>
        )}
      </div>

      {google && (
        <div hidden={view === 'forgot'}>
          <div className="flex items-center gap-3 my-4 text-xs text-muted">
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
            o
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
          </div>
          <div className="flex justify-center">{google}</div>
        </div>
      )}

      <button onClick={onCancel} className="block mx-auto text-xs text-muted hover:text-ink transition-colors mt-4 cursor-pointer">
        Cancelar
      </button>
    </>
  )
}
