/** Spanish wording and client-side checks for email and password sign-in. */
import { ApiError } from '@/lib/api-error'

export type AuthAction = 'login' | 'register' | 'forgot' | 'reset'

const FALLBACK: Record<AuthAction, string> = {
  login: 'No pudimos iniciar sesión. Probá de nuevo en un momento.',
  register: 'No pudimos crear tu cuenta. Probá de nuevo en un momento.',
  forgot: 'No pudimos enviar las instrucciones. Probá de nuevo en un momento.',
  reset: 'No pudimos cambiar tu contraseña. Probá de nuevo en un momento.',
}

export function authErrorMessage(err: unknown, action: AuthAction, googleEnabled = true): string {
  if (err instanceof TypeError) return 'No pudimos conectarnos. Revisá tu conexión e intentá otra vez.'
  if (!(err instanceof ApiError)) return FALLBACK[action]

  switch (err.code) {
    case 'email_uses_google':
      if (!googleEnabled) return 'Esa cuenta se creó con Google. Restablecé tu contraseña para entrar con tu email.'
      return action === 'register'
        ? 'Ese email ya tiene una cuenta con Google. Ingresá con Google o restablecé tu contraseña.'
        : 'Esta cuenta ingresa con Google. Continuá con Google o restablecé tu contraseña.'
    case 'email_already_registered':
      return 'Ya existe una cuenta con ese email. Iniciá sesión.'
    case 'auth_method_disabled':
      return 'El ingreso con email y contraseña no está disponible en este sitio.'
    case 'invalid_reset_token':
      return 'El link no es válido o venció. Pedí uno nuevo.'
  }

  if (err.status === 429) return 'Hiciste demasiados intentos seguidos. Esperá un minuto y probá de nuevo.'
  if (err.status === 401 && action === 'login') return 'Email o contraseña incorrectos.'
  // A suspended account: the API's own message says so.
  if (err.status === 403) return err.message
  if (err.status === 400) {
    if (action === 'forgot') return EMAIL_ERROR
    if (action === 'register') return 'Revisá los datos ingresados e intentá otra vez.'
    if (action === 'reset') return 'Esa contraseña no es válida. Probá con otra.'
  }
  if (err.status >= 500) return 'El servicio no está disponible en este momento. Probá de nuevo en unos minutos.'
  return FALLBACK[action]
}

export const EMAIL_ERROR = 'Ingresá un email válido.'
export const PASSWORD_HINT = 'Mínimo 8 caracteres'

export function emailError(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : EMAIL_ERROR
}

/** The API's rule: at least 8 characters and at most 72 bytes. */
export function newPasswordError(password: string): string | null {
  if ([...password].length < 8) return 'La contraseña tiene que tener al menos 8 caracteres.'
  if (new TextEncoder().encode(password).length > 72) return 'La contraseña es demasiado larga. Probá con una más corta.'
  return null
}
