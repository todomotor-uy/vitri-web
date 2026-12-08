'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ChevronRight, Mail } from 'lucide-react'
import RequireAuth from '../components/RequireAuth'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import {
  MEMBER_ROLE_LABELS,
  BOOKINGS,
  acceptInvitation,
  bookingErrorMessage,
  declineInvitation,
  fetchMyOrganizations,
  fetchMyInvitations,
  type OrgSummary,
  type Invitation,
} from '@/lib/erp'
import { BIZ } from '@/lib/tenant'
import { Note, PageTitle } from './ui'

function MyBusinesses() {
  const [list, setList] = useState<OrgSummary[] | null>(null)
  const [invites, setInvites] = useState<Invitation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = () => {
    fetchMyOrganizations()
      .then(setList)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar tus negocios.')))
    fetchMyInvitations()
      .then(setInvites)
      .catch(() => setInvites([]))
  }
  useEffect(load, [])

  const answer = async (inv: Invitation, accept: boolean) => {
    setBusy(inv.id)
    setError(null)
    try {
      if (accept) await acceptInvitation(inv.id)
      else await declineInvitation(inv.id)
      load()
    } catch (err) {
      setError(bookingErrorMessage(err, 'No pudimos responder la invitación.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <PageTitle sub={`Los ${BIZ.many} en los que trabajás: su agenda, su equipo y sus horarios.`}>Mis negocios</PageTitle>
      {error && <Note>{error}</Note>}

      {invites.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-ink inline-flex items-center gap-2">
            <Mail size={16} aria-hidden="true" /> Invitaciones
          </h2>
          <ul className="bg-surface border border-line rounded-[var(--radius-lg)] divide-y divide-line">
            {invites.map((inv) => (
              <li key={inv.id} className="p-4 flex flex-wrap items-center gap-3">
                <Avatar src={inv.organization.logoUrl} name={inv.organization.name} />
                <div className="flex-1 min-w-[180px]">
                  <p className="font-semibold text-ink">{inv.organization.name}</p>
                  <p className="text-xs text-muted">Te invitaron como {MEMBER_ROLE_LABELS[inv.role].toLowerCase()}</p>
                </div>
                <Button size="sm" loading={busy === inv.id} onClick={() => answer(inv, true)}>
                  Aceptar
                </Button>
                <Button size="sm" variant="ghost" disabled={busy === inv.id} onClick={() => answer(inv, false)}>
                  Rechazar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!list && !error && <p className="text-sm text-muted">Cargando…</p>}
      {list && list.length === 0 && invites.length === 0 && (
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-3 text-center">
          <p className="text-body">Todavía no trabajás en ningún {BIZ.one}.</p>
          <p className="text-sm text-muted">
            Si sos del equipo de uno, pedile al dueño que te invite con el email de tu cuenta. Si tenés uno, registralo.
          </p>
          <ButtonLink href="/comercios/solicitar" variant="secondary">
            Registrá tu {BIZ.one}
          </ButtonLink>
        </div>
      )}
      {list && list.length > 0 && (
        <ul className="bg-surface border border-line rounded-[var(--radius-lg)] divide-y divide-line">
          {list.map((b) => (
            <li key={b.id}>
              <Link href={`/negocio/${b.id}`} className="p-4 flex items-center gap-3 hover:bg-sunken">
                <Avatar src={b.logoUrl} name={b.name} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ink truncate">{b.name}</p>
                  <p className="text-xs text-muted">{MEMBER_ROLE_LABELS[b.role]}</p>
                </div>
                {b.status !== 'approved' && <Badge tone="warning">En revisión</Badge>}
                {b.modules?.includes(BOOKINGS) && <Badge tone="positive">Reservas</Badge>}
                <ChevronRight size={16} className="text-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function MyBusinessesPage() {
  return (
    <RequireAuth title="Iniciá sesión para ver tus negocios">
      <MyBusinesses />
    </RequireAuth>
  )
}
