'use client'

import { useCallback, useState } from 'react'
import { Check, MessageSquare, Undo2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { FilterChip } from '../ui/FilterChip'
import { Empty, ErrorNote, Pager, Section } from '../pieces'
import { translateApiError } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { dateTime } from '@/lib/format'
import { type FeedbackItem, fetchFeedback, markFeedback } from '@/lib/superadmin-api'

// ============================================
// Feedback
// ============================================

const FEEDBACK_TABS = [
  { value: 'unread', label: 'Sin leer' },
  { value: 'read', label: 'Leídos' },
  { value: 'all', label: 'Todos' },
]

export function FeedbackList({
  tenant,
  siteName,
  siteUrl,
  onChange,
}: {
  tenant: string
  siteName: (id: string) => string
  siteUrl: (id: string) => string
  onChange: () => void
}) {
  const [status, setStatus] = useState('unread')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const fetcher = useCallback(() => fetchFeedback({ status, tenant: tenant || undefined, page }), [status, tenant, page])
  const res = useFetch(fetcher)
  const loading = res.loading
  const error = actionError ?? (res.error ? translateApiError(res.error, 'No pudimos cargar los comentarios') : null)
  const items = res.data?.data ?? []
  const unread = res.data?.unread ?? 0
  const lastPage = res.data?.meta.lastPage ?? 1

  const toggle = async (item: FeedbackItem) => {
    setBusy(item.id)
    setActionError(null)
    try {
      await markFeedback(item.id, !item.readAt)
      res.reload()
      onChange()
    } catch (err) {
      setActionError(translateApiError(err, 'No pudimos actualizar el comentario'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Section
      title="Bandeja"
      aside={
        <div className="flex gap-2 flex-wrap">
          {FEEDBACK_TABS.map((t) => (
            <FilterChip
              key={t.value}
              active={status === t.value}
              count={t.value === 'unread' ? unread : undefined}
              onClick={() => {
                setStatus(t.value)
                setPage(1)
              }}
            >
              {t.label}
            </FilterChip>
          ))}
        </div>
      }
    >
      {error && <ErrorNote message={error} />}
      {!error && !loading && items.length === 0 && (
        <Empty>{status === 'unread' ? 'No hay comentarios sin leer.' : 'Todavía no hay comentarios.'}</Empty>
      )}
      {items.length > 0 && (
        <ul className="bg-surface border border-line rounded-[var(--radius-lg)] divide-y divide-hairline">
          {items.map((f) => (
            <li key={f.id} className="p-4 flex gap-3 items-start">
              <MessageSquare
                size={16}
                aria-hidden="true"
                className={['flex-shrink-0 mt-1', f.readAt ? 'text-muted' : 'text-accent'].join(' ')}
              />
              <div className="min-w-0 flex-1">
                <p className={['text-sm whitespace-pre-wrap break-words', f.readAt ? 'text-muted' : 'text-ink'].join(' ')}>
                  {f.message}
                </p>
                <p className="text-xs text-muted mt-1 flex flex-wrap gap-x-2">
                  <span>{dateTime(f.createdAt)}</span>
                  <span>· {siteName(f.tenantId)}</span>
                  {f.page && (
                    <span>
                      ·{' '}
                      <a href={`${siteUrl(f.tenantId)}${f.page}`} target="_blank" rel="noreferrer" className="font-mono hover:underline">
                        {f.page}
                      </a>
                    </span>
                  )}
                  <span>
                    ·{' '}
                    {f.userEmail ? (
                      <a href={`mailto:${f.userEmail}`} className="hover:underline">
                        {f.userName || f.userEmail}
                      </a>
                    ) : f.contact ? (
                      <>Anónimo, contacto: {f.contact}</>
                    ) : (
                      'Anónimo'
                    )}
                  </span>
                </p>
              </div>
              <Button
                size="sm"
                variant={f.readAt ? 'ghost' : 'secondary'}
                loading={busy === f.id}
                iconLeft={f.readAt ? <Undo2 size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                onClick={() => void toggle(f)}
              >
                {f.readAt ? 'Marcar sin leer' : 'Marcar leído'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} lastPage={lastPage} busy={loading} onPage={setPage} />
    </Section>
  )
}
