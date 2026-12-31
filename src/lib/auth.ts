import type { Dealership } from '@/types/classified'
import { ApiError } from '@/lib/api-error'
import { tenantHeader } from '@/lib/tenant'
import { readSid } from '@/lib/analytics/session'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
const TOKEN_KEY = 'todomotor_token'

export interface User {
    id: string
    email: string
    name: string
    avatarUrl: string | null
    role?: string
    /** What this account may do on this site (see lib/permissions). */
    permissions?: string[]
    /** Admin of every site; set by the API, never assignable from the panel. */
    superAdmin?: boolean
    /** The caller's own business account, whatever its review state. */
    dealership?: Dealership
    /**
     * Per-account limits, resolved server-side. An object rather than a bare
     * number so future limits have somewhere to live.
     */
    limits?: { maxImages: number }
    createdAt: string
    updatedAt: string
}

export interface LoginResponse {
    token: string
    user: User
}

export function getStoredToken(): string | null {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(TOKEN_KEY)
}

export function storeToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token)
}

export function removeToken(): void {
    localStorage.removeItem(TOKEN_KEY)
}

/**
 * The anonymous analytics id, for the API to tie a sign-up to the visit. Empty
 * without analytics or before the visitor has one.
 */
function analyticsSid(): { sid?: string } {
    const sid = readSid()
    return sid ? { sid } : {}
}

export async function loginWithGoogle(idToken: string): Promise<LoginResponse> {
    const res = await fetch(`${API_URL}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...tenantHeader() },
        body: JSON.stringify({ idToken, ...analyticsSid() }),
    })

    if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || 'Error al iniciar sesión')
    }

    return res.json()
}

/**
 * The email and password endpoints. A refusal throws ApiError with the HTTP
 * status and the API's code; a request that never arrived rejects with fetch's
 * TypeError. See lib/auth-errors for the wording.
 */
async function postAuth<T>(path: string, body: Record<string, string>): Promise<T> {
    const res = await fetch(`${API_URL}/api/auth/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...tenantHeader() },
        body: JSON.stringify(body),
    })

    if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new ApiError(err.error || `HTTP ${res.status}`, res.status, err.code)
    }

    return res.json()
}

export function loginWithEmail(email: string, password: string): Promise<LoginResponse> {
    return postAuth('login', { email, password, ...analyticsSid() })
}

export function registerWithEmail(name: string, email: string, password: string): Promise<LoginResponse> {
    return postAuth('register', { name, email, password, ...analyticsSid() })
}

export function requestPasswordReset(email: string): Promise<{ message?: string }> {
    return postAuth('forgot-password', { email })
}

export function confirmPasswordReset(token: string, password: string): Promise<{ ok: boolean }> {
    return postAuth('reset-password', { token, password })
}

export async function fetchCurrentUser(token: string): Promise<User> {
    const res = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}`, ...tenantHeader() },
    })

    if (!res.ok) {
        throw new Error('Token inválido o expirado')
    }

    return res.json()
}
