'use client'

import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import RequireAuth from '../../components/RequireAuth'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { MEMBER_ROLE_LABELS, bookingErrorMessage, claimInviteLink, previewInviteLink, type Invitation } from '@/lib/erp'
import { Note, PageTitle } from '../../negocio/ui'

/**
 * Where an invitation link lands: says which organization and role it is
 * for, and joins on a click. The link works once, for whoever opens it
 * signed in; it is the way in for someone whose account email is not the
 * one they were invited with.
 */
function Join({ token }: { token: string }) {
  const router = useRouter()
  const [inv, setInv] = useState<Invitation | null>(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    previewInviteLink(token)
      .then(setInv)
      .catch(() => setMissing(true))
  }, [token])

  const join = async () => {
    setBusy(true)
    setError(null)
    try {
      const { organizationId } = await claimInviteLink(token)
      router.push(`/negocio/${organizationId}`)
    } catch (err) {
      setError(bookingErrorMessage(err, 'No pudimos sumarte. Pedí un link nuevo.'))
      setBusy(false)
    }
  }

  if (missing) {
    return (
      <div className="space-y-3">
        <PageTitle>Esta invitación ya no sirve</PageTitle>
        <Note tone="info">El link venció, ya se usó o lo anularon. Pedile a quien te invitó que te mande uno nuevo.</Note>
        <Link href="/negocio" className="text-sm text-accent">
          Ir a mis negocios
        </Link>
      </div>
    )
  }
  if (!inv) return <p className="text-sm text-muted">Cargando…</p>

  return (
    <div className="space-y-4">
      <PageTitle sub="Te invitaron a trabajar en el panel de este negocio.">Invitación</PageTitle>
      {error && <Note>{error}</Note>}
      <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-5 flex flex-wrap items-center gap-3">
        <Avatar src={inv.organization.logoUrl} name={inv.organization.name} />
        <div className="flex-1 min-w-[180px]">
          <p className="font-semibold text-ink">{inv.organization.name}</p>
          <p className="text-xs text-muted">Como {MEMBER_ROLE_LABELS[inv.role].toLowerCase()}</p>
        </div>
        <Button loading={busy} onClick={join}>
          Sumarme
        </Button>
      </div>
      <p className="text-xs text-muted">
        Al sumarte, el equipo del negocio ve tu nombre y tu email. Podés salir cuando quieras desde Equipo.
      </p>
    </div>
  )
}

export default function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params)
  return (
    <RequireAuth title="Iniciá sesión para aceptar la invitación" description="Entrás con Google y volvés a esta página.">
      <div className="max-w-xl mx-auto px-4 py-10">
        <Join token={token} />
      </div>
    </RequireAuth>
  )
}
