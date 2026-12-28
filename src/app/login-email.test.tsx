/** Email and password sign-in: the login modal, the reset page and the settings. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api-error'
import { authMethodsOf, FALLBACK_SETTINGS, settingsFromTenant, type AuthMethod } from '@/lib/site-settings'
import SiteSettingsProvider from './components/SiteSettingsProvider'
import AuthProvider, { useAuth } from './components/AuthProvider'
import ResetPasswordForm from './restablecer-contrasena/ResetPasswordForm'

const mocks = vi.hoisted(() => ({
  // Before the imports: AuthProvider reads the client id when it is loaded.
  env: (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'test-client'),
  storeToken: vi.fn(),
  loginWithEmail: vi.fn(),
  registerWithEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  confirmPasswordReset: vi.fn(),
  query: 'token=abc',
}))

vi.mock('@/lib/auth', () => ({
  getStoredToken: () => null,
  storeToken: mocks.storeToken,
  removeToken: vi.fn(),
  fetchCurrentUser: vi.fn(),
  loginWithGoogle: vi.fn(),
  loginWithEmail: mocks.loginWithEmail,
  registerWithEmail: mocks.registerWithEmail,
  requestPasswordReset: mocks.requestPasswordReset,
  confirmPasswordReset: mocks.confirmPasswordReset,
}))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(mocks.query) }))

const renderButton = vi.fn((node: HTMLElement) => { node.innerHTML = '<span>google-button</span>' })
const session = { token: 'jwt', user: { id: 'u1', name: 'Ana', email: 'ana@example.com' } }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.query = 'token=abc'
  window.history.replaceState(null, '', '/')
  window.google = { accounts: { id: { initialize: vi.fn(), renderButton, prompt: vi.fn(), revoke: vi.fn() } } }
  document.head.replaceChildren()
})
afterEach(cleanup)

/** The GSI script, already loaded. */
function gsiScript() {
  const script = document.createElement('script')
  script.src = 'https://accounts.google.com/gsi/client'
  document.head.appendChild(script)
}

function Probe() {
  const { login, user, token, loginDismissals } = useAuth()
  return (
    <>
      <button onClick={login}>abrir</button>
      <span data-testid="state">{`${user?.name ?? '-'}|${token ?? '-'}|${loginDismissals}`}</span>
    </>
  )
}

async function mount(authMethods: AuthMethod[], children: React.ReactNode = <Probe />) {
  await act(async () => {
    render(
      <SiteSettingsProvider settings={{ ...FALLBACK_SETTINGS, authMethods }}>
        <AuthProvider>{children}</AuthProvider>
      </SiteSettingsProvider>,
    )
  })
}

async function open(authMethods: AuthMethod[] = ['google', 'email']) {
  await mount(authMethods)
  await act(async () => { fireEvent.click(screen.getByText('abrir')) })
}

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () => act(async () => { fireEvent.submit(document.querySelector('form')!) })
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
const alertText = () => screen.getByRole('alert').textContent

function fill(email = 'ana@example.com', password = 'secreto123') {
  type('Email', email)
  type('Contraseña', password)
}

describe('google and email', () => {
  beforeEach(gsiScript)

  it('has tabs, the fields, the divider and the Google button', async () => {
    await open()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Iniciar sesión' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Crear cuenta' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByText('o')).toBeInTheDocument()
    expect(screen.getByText('google-button')).toBeInTheDocument()
    expect(screen.getByRole('dialog').textContent).not.toContain('cuenta de Google')
  })

  it('keeps the Google button through tabs and views', async () => {
    await open()
    tab('Crear cuenta')
    expect(screen.getByText('google-button')).toBeVisible()
    tab('Iniciar sesión')
    fireEvent.click(screen.getByText('¿Olvidaste tu contraseña?'))
    expect(screen.getByText('google-button')).not.toBeVisible()
    fireEvent.click(screen.getByText('Volver a Iniciar sesión'))
    expect(screen.getByText('google-button')).toBeVisible()
  })

  it('keeps focus in the field when an error appears', async () => {
    await open()
    screen.getByLabelText('Email').focus()
    await submit()
    expect(screen.getByLabelText('Email')).toHaveFocus()
  })

  it('signs in: stores the token, sets the user and closes, without counting a dismissal', async () => {
    mocks.loginWithEmail.mockResolvedValue(session)
    await open()
    fill(' ana@example.com ')
    await submit()
    expect(mocks.loginWithEmail).toHaveBeenCalledWith('ana@example.com', 'secreto123')
    expect(mocks.storeToken).toHaveBeenCalledWith('jwt')
    expect(screen.getByTestId('state').textContent).toBe('Ana|jwt|0')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('registers the same way', async () => {
    mocks.registerWithEmail.mockResolvedValue(session)
    await open()
    tab('Crear cuenta')
    expect(screen.getByText('Mínimo 8 caracteres')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'new-password')
    type('Nombre', 'Ana')
    fill()
    await submit()
    expect(mocks.registerWithEmail).toHaveBeenCalledWith('Ana', 'ana@example.com', 'secreto123')
    expect(screen.getByTestId('state').textContent).toBe('Ana|jwt|0')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('checks the fields before calling the API', async () => {
    await open()
    await submit()
    expect(alertText()).toBe('Completá todos los campos.')
    fill('ana', 'secreto123')
    await submit()
    expect(alertText()).toBe('Ingresá un email válido.')
    fill('ana@example.com', 'corta')
    await submit()
    expect(alertText()).toBe('La contraseña tiene que tener al menos 8 caracteres.')
    tab('Crear cuenta')
    type('Nombre', 'Ana')
    fill('ana@example.com', 'ñ'.repeat(37))
    await submit()
    expect(alertText()).toContain('demasiado larga')
    expect(mocks.loginWithEmail).not.toHaveBeenCalled()
    expect(mocks.registerWithEmail).not.toHaveBeenCalled()
  })

  it.each([
    [new ApiError('Email o contraseña incorrectos', 401), 'Email o contraseña incorrectos.'],
    [new ApiError('x', 401, 'email_uses_google'), 'Esta cuenta ingresa con Google. Continuá con Google o restablecé tu contraseña.'],
    [new ApiError('Tu cuenta está suspendida', 403), 'Tu cuenta está suspendida'],
    [new ApiError('x', 403, 'auth_method_disabled'), 'El ingreso con email y contraseña no está disponible en este sitio.'],
    [new ApiError('Too many requests, try again in a minute', 429), 'Hiciste demasiados intentos seguidos. Esperá un minuto y probá de nuevo.'],
    [new TypeError('Failed to fetch'), 'No pudimos conectarnos. Revisá tu conexión e intentá otra vez.'],
  ])('words a failed sign-in: %s', async (error, message) => {
    mocks.loginWithEmail.mockRejectedValue(error)
    await open()
    fill()
    await submit()
    expect(alertText()).toBe(message)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(mocks.storeToken).not.toHaveBeenCalled()
  })

  it('offers the sign-in tab when the email is already registered', async () => {
    mocks.registerWithEmail.mockRejectedValue(new ApiError('x', 409, 'email_already_registered'))
    await open()
    tab('Crear cuenta')
    type('Nombre', 'Ana')
    fill()
    await submit()
    expect(alertText()).toContain('Ya existe una cuenta con ese email. Iniciá sesión.')
    fireEvent.click(screen.getByText('Ir a Iniciar sesión'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com')
    expect(screen.getByRole('tab', { name: 'Iniciar sesión' })).toHaveAttribute('aria-selected', 'true')
  })

  it('clears the error on tab switch and on reopen', async () => {
    await open()
    await submit()
    tab('Crear cuenta')
    expect(screen.queryByRole('alert')).toBeNull()
    await submit()
    fireEvent.click(screen.getByText('Cancelar'))
    fireEvent.click(screen.getByText('abrir'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByTestId('state').textContent).toBe('-|-|1')
  })

  it.each(['tab', 'reopen'])('does not show a late failure after a %s', async (how) => {
    let reject!: (e: Error) => void
    mocks.loginWithEmail.mockReturnValue(new Promise((_, r) => { reject = r }))
    await open()
    fill()
    await submit()
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeDisabled()
    if (how === 'tab') tab('Crear cuenta')
    else {
      fireEvent.click(screen.getByText('Cancelar'))
      fireEvent.click(screen.getByText('abrir'))
    }
    await act(async () => reject(new ApiError('late', 401)))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('asks for reset instructions and answers with the generic message', async () => {
    const message = 'Si existe una cuenta con ese email, te enviamos instrucciones para restablecer la contraseña.'
    mocks.requestPasswordReset.mockResolvedValue({ message })
    await open()
    fireEvent.click(screen.getByText('¿Olvidaste tu contraseña?'))
    type('Email', 'nadie@example.com')
    await submit()
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith('nadie@example.com')
    expect(screen.getByText(message)).toHaveAttribute('role', 'status')
  })
})

describe('email only', () => {
  it('has no Google button and leaves the GSI script alone', async () => {
    await open(['email'])
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.queryByText('o')).toBeNull()
    expect(document.querySelector('script[src*="accounts.google.com"]')).toBeNull()
    expect(window.google!.accounts.id.initialize).not.toHaveBeenCalled()
    expect(renderButton).not.toHaveBeenCalled()
  })
})

describe('/restablecer-contrasena', () => {
  async function send(password = 'secreto123', again = password) {
    type(/Nueva contraseña/, password)
    type('Repetí la contraseña', again)
    await submit()
  }

  it('changes the password, takes the token out of the address and does not sign in', async () => {
    const replace = vi.spyOn(window.history, 'replaceState')
    mocks.confirmPasswordReset.mockResolvedValue({ ok: true })
    await mount(['email'], <ResetPasswordForm />)
    expect(replace).toHaveBeenCalledWith(null, '', window.location.pathname)
    await send('secreto123', 'otracosa1')
    expect(alertText()).toBe('Las contraseñas no coinciden.')
    await send()
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith('abc', 'secreto123')
    expect(screen.getByText('Listo, cambiamos tu contraseña.')).toHaveAttribute('role', 'status')
    expect(mocks.storeToken).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it.each([
    [new ApiError('x', 400, 'invalid_reset_token'), 'El link no es válido o venció. Pedí uno nuevo.'],
    [new ApiError('x', 429), 'Hiciste demasiados intentos seguidos. Esperá un minuto y probá de nuevo.'],
    [new TypeError('Failed to fetch'), 'No pudimos conectarnos. Revisá tu conexión e intentá otra vez.'],
  ])('words a failure: %s', async (error, message) => {
    mocks.confirmPasswordReset.mockRejectedValue(error)
    await mount(['email'], <ResetPasswordForm />)
    await send()
    expect(alertText()).toBe(message)
  })

  it.each([
    ['#token=', '#token=from-hash', '', 'from-hash'],
    ['?token=', '', 'token=from-query', 'from-query'],
    ['both, the fragment winning', '#token=from-hash', 'token=from-query', 'from-hash'],
  ])('reads the token from %s and cleans the address', async (_, hash, query, token) => {
    window.history.replaceState(null, '', `/restablecer-contrasena${query && `?${query}`}${hash}`)
    mocks.query = query
    mocks.confirmPasswordReset.mockResolvedValue({ ok: true })
    const replace = vi.spyOn(window.history, 'replaceState')
    await mount(['email'], <ResetPasswordForm />)
    expect(replace).toHaveBeenCalledWith(null, '', '/restablecer-contrasena')
    expect(window.location.href).not.toContain('token')
    await send()
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith(token, 'secreto123')
  })

  it('keeps the token under Strict Mode, which runs effects twice', async () => {
    window.history.replaceState(null, '', '/restablecer-contrasena#token=once')
    mocks.query = ''
    mocks.confirmPasswordReset.mockResolvedValue({ ok: true })
    await mount(['email'], <StrictMode><ResetPasswordForm /></StrictMode>)
    await send()
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith('once', 'secreto123')
  })

  it('takes a second link opened in the same tab', async () => {
    mocks.confirmPasswordReset.mockResolvedValue({ ok: true })
    await mount(['email'], <ResetPasswordForm />)
    await act(async () => {
      window.history.replaceState(null, '', '/restablecer-contrasena#token=newer')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(window.location.hash).toBe('')
    await send()
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith('newer', 'secreto123')
  })

  it('uses the token the inline script took out of the address before hydration', async () => {
    window.history.replaceState(null, '', '/restablecer-contrasena')
    mocks.query = ''
    ;(window as Window & { __vitriResetToken?: string }).__vitriResetToken = 'early'
    mocks.confirmPasswordReset.mockResolvedValue({ ok: true })
    await mount(['email'], <StrictMode><ResetPasswordForm /></StrictMode>)
    await send()
    expect(mocks.confirmPasswordReset).toHaveBeenCalledWith('early', 'secreto123')
    // Read once, then removed: the token does not linger as a global.
    expect('__vitriResetToken' in window).toBe(false)
  })

  it('ships an inline script that clears the token from the address while parsing', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/app/restablecer-contrasena/page.tsx', 'utf8')
    expect(src).toContain('window.__vitriResetToken=t')
    expect(src).toContain("history.replaceState(null,'',location.pathname)")
    const script = src.match(/const TAKE_TOKEN_EARLY = `([^`]+)`/)![1]
    for (const [url, want] of [
      ['/restablecer-contrasena#token=h1', 'h1'],
      ['/restablecer-contrasena?token=q1', 'q1'],
      ['/restablecer-contrasena?token=q1#token=h1', 'h1'],
    ] as const) {
      window.history.replaceState(null, '', url)
      delete (window as Window & { __vitriResetToken?: string }).__vitriResetToken
      new Function(script)()
      expect((window as Window & { __vitriResetToken?: string }).__vitriResetToken).toBe(want)
      expect(window.location.pathname + window.location.search + window.location.hash).toBe('/restablecer-contrasena')
    }
    delete (window as Window & { __vitriResetToken?: string }).__vitriResetToken
  })

  it('says so when the link has no token', async () => {
    mocks.query = ''
    await mount(['email'], <ResetPasswordForm />)
    expect(alertText()).toContain('Falta el código')
    expect(document.querySelector('form')).toBeNull()
  })
})

describe('authMethods setting', () => {
  it.each([undefined, null, [], 'email', ['sms'], {}])('is Google only for %j', (value) => {
    const settings = settingsFromTenant({ authMethods: value })
    expect(authMethodsOf(settings)).toEqual(['google'])
    expect(settings).not.toHaveProperty('authMethods')
  })

  it('leaves the field out when the API says Google only', () => {
    expect(settingsFromTenant({ authMethods: ['google'] })).toEqual(settingsFromTenant({}))
  })

  it.each([
    [['email'], ['email']],
    [['google', 'email'], ['google', 'email']],
    [['email', 'sms'], ['email']],
  ])('reads %j', (value, expected) => {
    expect(authMethodsOf(settingsFromTenant({ authMethods: value }))).toEqual(expected)
  })
})
