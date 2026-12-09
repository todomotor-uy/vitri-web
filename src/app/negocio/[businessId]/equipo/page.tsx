'use client'

import { useEffect, useState } from 'react'
import { Copy, Link2, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { useAuth } from '../../../components/AuthProvider'
import {
  MEMBER_ROLE_LABELS,
  bookingErrorMessage,
  fetchMembers,
  inviteLinkUrl,
  inviteMember,
  removeMember,
  renewInviteLink,
  updateMember,
  type Member,
  type MemberRole,
} from '@/lib/erp'
import { Card, Note, PageTitle, useAction } from '../../ui'
import { useBiz } from '../BizContext'

const ROLE_HINTS: Record<MemberRole, string> = {
  owner: 'Todo, incluido el equipo y quién es dueño.',
  manager: `Todo menos tocar a los dueños: agenda, servicios, horarios y equipo.`,
  staff: 'Su propia agenda y sus horarios.',
}

export default function TeamPage() {
  const biz = useBiz()
  const router = useRouter()
  const { user } = useAuth()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<MemberRole>('staff')
  const { busy, error, done, run, setError } = useAction()
  // The link of the last invitation made or renewed: the API shows its
  // secret only once, so it lives here until the page is left.
  const [link, setLink] = useState<{ who: string; url: string; emailed: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const showLink = (m: Member) => {
    if (!m.inviteToken) return
    setLink({ who: m.inviteEmail || m.email || '', url: inviteLinkUrl(m.inviteToken), emailed: !!m.emailed })
    setCopied(false)
  }

  const load = () =>
    fetchMembers(biz.id)
      .then(setMembers)
      .catch((err) => setError(bookingErrorMessage(err, 'No pudimos cargar el equipo.')))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.id])

  const roles: MemberRole[] = biz.role === 'owner' ? ['owner', 'manager', 'staff'] : ['manager', 'staff']
  const canTouch = (m: Member) => biz.isManager && (biz.role === 'owner' || m.role !== 'owner')

  return (
    <div className="space-y-4 max-w-3xl">
      <PageTitle sub="Quién trabaja acá y qué puede hacer en el panel.">Equipo</PageTitle>
      {error && <Note>{error}</Note>}
      {done && <Note tone="ok">{done}</Note>}
      {link && (
        <Card
          title="Link de invitación"
          hint={`${
            link.emailed
              ? `Se lo estamos mandando por mail a ${link.who || 'la persona'}. También se lo podés pasar vos.`
              : `Mandáselo a ${link.who || 'la persona'} por donde quieras.`
          } Sirve una sola vez y vence; si se pierde, generá otro.`}
        >
          <div className="flex gap-2 items-center">
            <code className="flex-1 min-w-0 truncate text-xs bg-sunken rounded-[var(--radius-md)] px-3 py-2">{link.url}</code>
            <Button
              size="sm"
              variant="secondary"
              iconLeft={<Copy size={14} aria-hidden="true" />}
              onClick={() =>
                navigator.clipboard
                  .writeText(link.url)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }
            >
              {copied ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        {!members && <p className="text-sm text-muted">Cargando…</p>}
        <ul className="divide-y divide-line">
          {(members ?? []).map((m) => {
            const me = !!user && m.userId === user.id
            return (
              <li key={m.id} className="py-3 flex flex-wrap items-center gap-3">
                <Avatar src={m.avatarUrl} name={m.name || m.email || '?'} />
                <div className="flex-1 min-w-[180px]">
                  <p className="font-semibold text-ink">
                    {m.name || m.email}
                    {me && <span className="text-muted font-normal"> (vos)</span>}
                  </p>
                  {m.name && <p className="text-xs text-muted">{m.email}</p>}
                  {m.status === 'invited' && canTouch(m) && (
                    <button
                      type="button"
                      disabled={busy}
                      className="inline-flex items-center gap-1 text-xs text-accent hover:underline disabled:opacity-50"
                      onClick={() =>
                        run(async () => {
                          showLink(await renewInviteLink(biz.id, m.id))
                          await load()
                        }, 'Generamos un link nuevo; el anterior ya no sirve.')
                      }
                    >
                      <Link2 size={12} aria-hidden="true" /> Nuevo link
                    </button>
                  )}
                </div>
                {m.status === 'invited' &&
                  (m.expired ? <Badge tone="danger">Invitación vencida</Badge> : <Badge tone="warning">Invitación pendiente</Badge>)}
                {canTouch(m) && !me ? (
                  <span className="w-[150px]">
                    <Select
                      size="sm"
                      value={m.role}
                      aria-label={`Rol de ${m.name || m.email}`}
                      onChange={(e) =>
                        run(async () => {
                          await updateMember(biz.id, m.id, e.target.value as MemberRole)
                          await load()
                        }, 'Cambiamos el rol.')
                      }
                      options={roles.map((r) => ({
                        value: r,
                        label: MEMBER_ROLE_LABELS[r],
                      }))}
                    />
                  </span>
                ) : (
                  <Badge>{MEMBER_ROLE_LABELS[m.role]}</Badge>
                )}
                {(canTouch(m) || me) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      const what = me ? '¿Seguro que querés dejar este negocio?' : `¿Sacar a ${m.name || m.email} del equipo?`
                      if (!window.confirm(what)) return
                      run(
                        async () => {
                          await removeMember(biz.id, m.id)
                          if (me) router.push('/negocio')
                          else await load()
                        },
                        me ? undefined : 'Listo.',
                      )
                    }}
                  >
                    {me ? 'Salir' : m.status === 'invited' ? 'Anular' : 'Sacar'}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </Card>

      {biz.isManager && (
        <Card title="Invitar a alguien" hint="Con el email de su cuenta de Google: la ve en Mis negocios cuando entra. También te damos un link para mandarle, que sirve aunque use otro email.">
          <form
            className="grid sm:grid-cols-[1fr_180px_auto] gap-2 items-end"
            onSubmit={(e) => {
              e.preventDefault()
              if (!email.trim()) return
              run(
                async () => {
                  showLink(await inviteMember(biz.id, email.trim(), role))
                  setEmail('')
                  await load()
                },
                'Invitación creada.',
                'No pudimos invitarla. Revisá el email.',
              )
            }}
          >
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Select
              label="Rol"
              value={role}
              onChange={(e) => setRole(e.target.value as MemberRole)}
              options={roles.map((r) => ({
                value: r,
                label: MEMBER_ROLE_LABELS[r],
              }))}
            />
            <Button type="submit" loading={busy} iconLeft={<UserPlus size={15} aria-hidden="true" />}>
              Invitar
            </Button>
          </form>
          <p className="text-xs text-muted">{ROLE_HINTS[role]}</p>
        </Card>
      )}
    </div>
  )
}
