'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle } from 'lucide-react'
import { deleteMailSettings, fetchMailSettings, saveMailSettings, type MailSettings } from '@/lib/ops-api'
import { translateApiError } from '@/lib/api-error'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

/**
 * The mailbox the site's invitations, booking confirmations and reminders go
 * out from. Saved on its own, apart from the rest of the page: the password is
 * write-only and the API keeps it encrypted.
 */
export default function MailCard() {
  const [loaded, setLoaded] = useState<MailSettings | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fromName, setFromName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const apply = (s: MailSettings) => {
    setLoaded(s)
    setUsername(s.username)
    setFromName(s.fromName)
    setPassword('')
  }

  useEffect(() => {
    fetchMailSettings()
      .then(apply)
      .catch((err) => setError(translateApiError(err, 'No pudimos cargar el correo del sitio')))
  }, [])

  const run = async (action: () => Promise<MailSettings>, ok: string) => {
    setError(null)
    setDone(null)
    setBusy(true)
    try {
      apply(await action())
      setDone(ok)
    } catch (err) {
      setError(translateApiError(err, 'No pudimos guardar el correo'))
    } finally {
      setBusy(false)
    }
  }

  const mailbox = username.trim().toLowerCase()
  const needsPassword = !loaded?.configured || mailbox !== loaded.username
  const dirty = !!loaded && (mailbox !== loaded.username || fromName.trim() !== loaded.fromName || password !== '')

  return (
    <section className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold text-ink">Correo</h2>
        <p className="text-xs text-muted mt-1">
          La casilla de Migadu, del dominio de este sitio, desde la que salen las invitaciones, las confirmaciones de
          reserva y los recordatorios. Sin casilla no se envía nada.
        </p>
      </div>

      {loaded && !loaded.available && (
        <p className="text-sm text-danger-ink">
          El servidor no tiene configurada la clave MAIL_SECRET_KEY, así que no puede guardar contraseñas ni enviar.
        </p>
      )}

      {loaded && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(
              () => saveMailSettings({ username: mailbox, password: password || undefined, fromName: fromName.trim() }),
              'Guardamos la casilla.',
            )
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Casilla"
              type="email"
              autoComplete="off"
              value={username}
              placeholder="noreply@ejemplo.uy"
              onChange={(e) => setUsername(e.target.value)}
              hint="También es el remitente."
            />
            <Input
              label="Contraseña"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={needsPassword ? 'La de esa casilla en Migadu.' : 'Vacía deja la que está guardada.'}
            />
          </div>
          <div className="max-w-[320px]">
            <Input
              label="Nombre del remitente"
              value={fromName}
              maxLength={100}
              onChange={(e) => setFromName(e.target.value)}
              hint="Vacío usa el nombre del sitio."
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              loading={busy}
              disabled={!loaded.available || !dirty || !mailbox || (needsPassword && !password)}
            >
              Guardar la casilla
            </Button>
            {loaded.configured && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm('¿Quitar la casilla? El sitio deja de enviar correo y se descarta el que estaba por salir.'))
                    return
                  run(deleteMailSettings, 'Quitamos la casilla.')
                }}
              >
                Quitar
              </Button>
            )}
          </div>
        </form>
      )}

      {loaded && (loaded.pending > 0 || loaded.failed > 0) && (
        <p className="text-xs text-muted">
          Por enviar: {loaded.pending}. Descartados en los últimos 7 días: {loaded.failed}.
        </p>
      )}
      {loaded?.lastError && <p className="text-xs text-danger-ink">Último error: {loaded.lastError}</p>}

      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-danger-ink">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="flex items-start gap-2 text-sm text-body">
          <CheckCircle size={16} className="flex-shrink-0 mt-0.5 text-accent" aria-hidden="true" />
          {done}
        </p>
      )}
    </section>
  )
}
