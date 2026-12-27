/**
 * Turning backend failures into something a person can act on.
 *
 * The API answers with free-form English prose in `error` ("Payment service not
 * configured", "limit: must be between 1 and 50"), and the classifieds client
 * used to render that verbatim — wrapped in `API Error (503): …` — straight
 * into the UI of an all-Spanish site.
 *
 * `ApiError` keeps the original text for logs while carrying the status code,
 * and `translateApiError` maps that status onto Spanish. Mapping by status is
 * the ceiling until the API exposes stable error codes; until then the caller's
 * `fallback` supplies the context that the status alone cannot ("Error al
 * guardar" vs "Error al subir la foto").
 */
export class ApiError extends Error {
  readonly status: number
  /** The API's stable error code, when it sends one. */
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const BY_STATUS: Record<number, string> = {
  401: 'Se cerró tu sesión. Iniciá sesión de nuevo y reintentá.',
  403: 'No tenés permiso para hacer esto.',
  404: 'No encontramos esta publicación. Puede que la hayan eliminado.',
  409: 'Alguien más modificó esto mientras trabajabas. Recargá la página.',
  413: 'El archivo pesa demasiado.',
  429: 'Hiciste demasiados intentos seguidos. Esperá un momento.',
}

/** Returns a message safe to show to the user. Never leaks backend prose. */
export function translateApiError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const mapped = BY_STATUS[err.status]
    if (mapped) return mapped
    if (err.status >= 500) {
      return 'El servicio no está disponible en este momento. Probá de nuevo en unos minutos.'
    }
    return fallback
  }

  // fetch() rejects with a TypeError when the request never reached the server.
  if (err instanceof TypeError) {
    return 'No pudimos conectarnos. Revisá tu conexión e intentá otra vez.'
  }

  return fallback
}

// A 409 on a storefront application is not a concurrent edit: something is
// already taken. Only the text below ever reaches the screen.
const APPLICATION_BY_CODE: Record<string, string> = {
  application_pending: 'Ya tenés una solicitud en revisión.',
  application_exists: 'Tu cuenta ya tiene una solicitud registrada. Recargá la página para ver su estado.',
  name_taken: 'Ese nombre ya está en uso. Elegí otro.',
  slug_taken: 'Ya hay una página con una dirección igual. Probá con otro nombre.',
}

// An API without codes is recognised by its exact wording.
const APPLICATION_BY_MESSAGE: Record<string, string> = {
  'Ese nombre está reservado, elegí otro': 'Ese nombre está reservado. Elegí otro.',
  'Ya existe una solicitud para esta cuenta, o ese nombre está en uso':
    'Tu cuenta ya tiene una solicitud, o ese nombre está en uso. Si todavía no enviaste ninguna, probá con otro nombre.',
}

const APPLICATION_CONFLICT =
  'No pudimos registrar tu solicitud: puede que ya tengas una o que ese nombre esté en uso. Recargá la página o probá con otro nombre.'

const own = (map: Record<string, string>, key: string) => (Object.hasOwn(map, key) ? map[key] : undefined)

/** translateApiError for POST /api/dealerships. */
export function translateApplicationError(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status === 409) {
    return own(APPLICATION_BY_CODE, err.code ?? '') ?? own(APPLICATION_BY_MESSAGE, err.message) ?? APPLICATION_CONFLICT
  }
  return translateApiError(err, fallback)
}
