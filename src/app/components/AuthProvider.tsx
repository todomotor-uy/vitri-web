'use client'

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import {
    User,
    getStoredToken,
    storeToken,
    removeToken,
    loginWithGoogle,
    fetchCurrentUser,
    type LoginResponse,
} from '@/lib/auth'
import { authMethodsOf } from '@/lib/site-settings'
import { useSiteSettings } from './SiteSettingsProvider'
import EmailLogin from './EmailLogin'
import { IS_CUADRA, IS_SORA, SITE_CONFIG } from '@/lib/tenant'

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (config: Record<string, unknown>) => void
                    prompt: () => void
                    renderButton: (el: HTMLElement, config: Record<string, unknown>) => void
                    revoke: (email: string, cb: () => void) => void
                }
            }
        }
    }
}

interface AuthContextType {
    user: User | null
    token: string | null
    loading: boolean
    login: () => void
    logout: () => void
    /** How many times the login modal was closed without signing in. */
    loginDismissals?: number
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    token: null,
    loading: true,
    login: () => {},
    logout: () => {},
})

export function useAuth() {
    return useContext(AuthContext)
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''

// Fixed wording on purpose: whatever the exchange failed with stays in the console.
const LOGIN_ERROR = 'No pudimos iniciar sesión con Google. Probá de nuevo en un momento.'

export default function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [token, setToken] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [gsiReady, setGsiReady] = useState(false)
    const [showLoginModal, setShowLoginModal] = useState(false)
    const googleBtnRef = useRef<HTMLDivElement | null>(null)
    const [loginDismissals, setLoginDismissals] = useState(0)
    const [loginError, setLoginError] = useState<string | null>(null)
    // Moves on with every new attempt and every close or reopen of the modal,
    // so a late failure cannot put its error on a later one.
    const loginAttempt = useRef(0)
    const authMethods = authMethodsOf(useSiteSettings())
    const emailEnabled = authMethods.includes('email')
    const googleEnabled = authMethods.includes('google')
    // Stable, unlike an inline ref: the email form must keep focus across renders.
    const focusOnMount = useCallback((node: HTMLDivElement | null) => node?.focus(), [])
    const dismissLogin = useCallback(() => {
        loginAttempt.current += 1
        setLoginError(null)
        setShowLoginModal(false)
        setLoginDismissals((n) => n + 1)
    }, [])

    /** What every successful sign-in does, whichever the method. */
    const completeLogin = useCallback((data: LoginResponse) => {
        storeToken(data.token)
        setToken(data.token)
        setUser(data.user)
        setLoginError(null)
        setShowLoginModal(false)
    }, [])

    // Handle Google credential response
    const handleCredentialResponse = useCallback(async (response: { credential: string }) => {
        const attempt = ++loginAttempt.current
        setLoginError(null)
        try {
            completeLogin(await loginWithGoogle(response.credential))
        } catch (err) {
            console.error('Login failed:', err)
            removeToken()
            if (attempt === loginAttempt.current) setLoginError(LOGIN_ERROR)
        }
    }, [completeLogin])

    // Load Google Identity Services script
    useEffect(() => {
        if (typeof window === 'undefined' || !GOOGLE_CLIENT_ID || !googleEnabled) return

        const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
        if (existing) {
            if (window.google?.accounts) {
                // Defer so the state update isn't synchronous within the effect body
                queueMicrotask(() => setGsiReady(true))
            } else {
                // Tag is in the DOM but still in flight — wait for it rather than
                // giving up, which would leave the modal permanently buttonless.
                const onLoad = () => setGsiReady(true)
                existing.addEventListener('load', onLoad)
                return () => existing.removeEventListener('load', onLoad)
            }
            return
        }

        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.defer = true
        script.onload = () => setGsiReady(true)
        document.head.appendChild(script)
    }, [googleEnabled])

    /**
     * Initialize GSI and render the button in one effect, in that order.
     *
     * The button used to be mounted via a callback ref, which React attaches
     * during the commit phase — i.e. *before* the separate effect that called
     * initialize(). Whenever the modal was already mounted at the moment the
     * GSI script finished loading — that is, whenever the modal is opened
     * programmatically on mount — renderButton fired first, Google logged
     * "Failed to render button before calling initialize()" and drew nothing.
     * The modal showed only a Cancel button and logging in was impossible.
     *
     * Doing both here makes the ordering structural instead of a side effect of
     * how the effects happen to be declared, and covers either arrival order —
     * script first, or modal first. Re-initializing on each open is cheap and
     * supported; nothing else in the app depends on initialize() having run
     * (One Tap is off: auto_select is false and prompt() is never called).
     */
    useEffect(() => {
        if (!gsiReady || !showLoginModal || !window.google || !GOOGLE_CLIENT_ID || !googleEnabled) return
        const node = googleBtnRef.current
        if (!node) return

        window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
            ux_mode: 'popup',
            auto_select: false,
            cancel_on_tap_outside: true,
            locale: 'es',
        })

        node.innerHTML = ''
        window.google.accounts.id.renderButton(node, {
            type: 'standard',
            size: 'large',
            theme: 'outline',
            text: 'signin_with',
            shape: 'pill',
            width: 280,
            locale: 'es',
        })
    }, [gsiReady, showLoginModal, handleCredentialResponse, googleEnabled])

    // Escape closes the modal, and focus moves into it on open so keyboard
    // users are not stranded behind the backdrop.
    useEffect(() => {
        if (!showLoginModal) return

        const previouslyFocused = document.activeElement as HTMLElement | null
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') dismissLogin()
        }
        document.addEventListener('keydown', onKeyDown)

        return () => {
            document.removeEventListener('keydown', onKeyDown)
            previouslyFocused?.focus?.()
        }
    }, [showLoginModal, dismissLogin])

    // On mount: validate stored token
    useEffect(() => {
        const stored = getStoredToken()
        if (!stored) {
            queueMicrotask(() => setLoading(false))
            return
        }

        fetchCurrentUser(stored)
            .then((u) => {
                setUser(u)
                setToken(stored)
            })
            .catch(() => {
                removeToken()
            })
            .finally(() => setLoading(false))
    }, [])

    const login = useCallback(() => {
        loginAttempt.current += 1
        setLoginError(null)
        setShowLoginModal(true)
    }, [])

    const logout = useCallback(() => {
        removeToken()
        setUser(null)
        setToken(null)
    }, [])

    return (
        <AuthContext.Provider value={{ user, token, loading, login, logout, loginDismissals }}>
            {children}

            {/* Login modal with real Google button */}
            {showLoginModal && !emailEnabled && (
                <div
                    className="fixed inset-0 z-[1100] flex items-center justify-center bg-[rgba(8,21,46,0.45)] backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) dismissLogin()
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="login-modal-title"
                        tabIndex={-1}
                        ref={(node) => node?.focus()}
                        className="bg-surface border border-line rounded-[var(--radius-xl)] p-8 mx-4 max-w-sm w-full shadow-pop text-center outline-none"
                    >
                        <h3 id="login-modal-title" className="font-display text-lg font-bold text-ink mb-2">
                            Iniciá sesión para continuar
                        </h3>
                        <p className={`text-sm text-muted ${IS_CUADRA ? 'mb-6' : 'mb-2'}`}>
                            {SITE_CONFIG.copy.login?.google ??
                                (IS_SORA
                                    ? 'Usá tu cuenta de Google para reservar y administrar tu negocio'
                                    : 'Usá tu cuenta de Google para comentar y publicar')}
                        </p>
                        {/* Said out loud because the Google button reads as a
                            paywall to people who have not met one before. */}
                        {!IS_CUADRA && (
                            <p className="text-sm font-semibold text-ink mb-6">
                                Crear tu cuenta es gratis.
                            </p>
                        )}
                        <div className="flex justify-center mb-4">
                            <div ref={googleBtnRef} />
                        </div>
                        {loginError && (
                            <p role="alert" className="mb-4 p-3 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
                                {loginError}
                            </p>
                        )}
                        <button
                            onClick={dismissLogin}
                            className="text-xs text-muted hover:text-ink transition-colors mt-2 cursor-pointer"
                        >
                            Cancelar
                        </button>
                    </div>
                </div>
            )}

            {/* Sites with email sign-in; the modal above is the Google-only one. */}
            {showLoginModal && emailEnabled && (
                <div
                    className="fixed inset-0 z-[1100] flex items-center justify-center bg-[rgba(8,21,46,0.45)] backdrop-blur-sm"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) dismissLogin()
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="login-modal-title"
                        tabIndex={-1}
                        ref={focusOnMount}
                        className="bg-surface border border-line rounded-[var(--radius-xl)] p-8 mx-4 max-w-sm w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-pop text-center outline-none"
                    >
                        <EmailLogin
                            // The ref node the GIS effect draws into; it stays mounted
                            // across tabs and views, so the button is never lost.
                            google={googleEnabled && GOOGLE_CLIENT_ID ? <div ref={googleBtnRef} /> : null}
                            attempt={loginAttempt}
                            error={loginError}
                            setError={setLoginError}
                            onSignedIn={completeLogin}
                            onCancel={dismissLogin}
                        />
                    </div>
                </div>
            )}
        </AuthContext.Provider>
    )
}
