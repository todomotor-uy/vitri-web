import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Send } from 'lucide-react'
import {
  calendarEntriesByDay,
  eventDays,
  fetchEvents,
  monthGrid,
  monthLabel,
  parseMonth,
  shiftMonth,
  todayKey,
} from '@/lib/events'
import { parseTagParams } from '@/lib/blog-tags'
import { IS_CUADRA, SITE_CONFIG } from '@/lib/tenant'
import type { SiteEvent } from '@/types/event'
import EventListItem from '../components/EventListItem'
import EventTagFilters from '../components/cuadra/EventTagFilters'
import { requireModule } from '@/lib/site-settings.server'

const COPY = SITE_CONFIG.copy.events

export const metadata: Metadata = {
  title: COPY.title,
  description: `${COPY.description} En ${SITE_CONFIG.name}.`,
  alternates: { canonical: '/eventos' },
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/**
 * "Proponer un evento": a mailto to the site's contact address with a form
 * to fill in, so organisers send everything the calendar needs in one email,
 * and say whether they want it promoted.
 */
const PROPOSE_HREF = (() => {
  if (!SITE_CONFIG.contactEmail) return null
  const subject = `Propuesta de evento para ${SITE_CONFIG.name}`
  const body = [
    `Hola, quiero proponer un evento para el calendario de ${SITE_CONFIG.name}.`,
    '',
    'Nombre del evento:',
    'Fecha(s) y horario:',
    'Lugar (dirección y ciudad):',
    'Descripción breve:',
    'Entrada (gratis / precio):',
    'Link o redes del evento:',
    'Organiza:',
    'Contacto (nombre, teléfono o email):',
    '',
    '¿Querés promocionarlo? (destacarlo en el sitio, una nota, redes) Sí / No:',
    '',
    'Si tenés una imagen o afiche, adjuntala a este correo.',
  ].join('\n')
  return `mailto:${SITE_CONFIG.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
})()

interface PageProps {
  /** `tags` and the older `tag` filter the calendar, on Cuadra only. */
  searchParams: Promise<{ mes?: string; tags?: string | string[]; tag?: string | string[] }>
}

/**
 * The calendar: a month grid with each event on every day it covers, and
 * the month's events as a list underneath — the list is the main view on a
 * phone, where the grid only marks the days that have something on.
 */
export default async function EventsPage({ searchParams }: PageProps) {
  await requireModule('events')
  const params = await searchParams
  const month = parseMonth(params.mes)
  // A repeated param arrives as an array: ?tags=a&tags=b reads as ?tags=a,b.
  const tags = IS_CUADRA ? parseTagParams({ tags: params.tags?.toString(), tag: params.tag?.toString() }) : []
  const tagQuery = tags.length > 0 ? `tags=${tags.map(encodeURIComponent).join(',')}` : ''
  const monthHref = (m: string) => `/eventos?mes=${m}${tagQuery && `&${tagQuery}`}`
  const grid = monthGrid(month)
  const today = todayKey()

  // The grid spans six weeks, so ask for exactly that window.
  const to = new Date(`${grid[41]}T00:00:00Z`)
  to.setUTCDate(to.getUTCDate() + 1)
  const events = await fetchEvents({
    from: grid[0],
    to: to.toISOString().slice(0, 10),
    limit: 500,
    ...(tags.length > 0 ? { tags } : {}),
  }).catch((): SiteEvent[] => [])

  // A multi-day event with a schedule shows each day's session at its own
  // time; an event without one shows on every day it spans.
  const byDay = calendarEntriesByDay(events)
  const inMonth = events.filter((e) => eventDays(e).some((d) => d.startsWith(month)))

  const monthNav = (
    <div className="ev__nav">
      <Link href={monthHref(shiftMonth(month, -1))} rel="nofollow" prefetch={false} className="tm-chip" aria-label="Mes anterior">
        <ChevronLeft size={16} aria-hidden="true" />
      </Link>
      <h2 className="ev__month">{monthLabel(month)}</h2>
      <Link href={monthHref(shiftMonth(month, 1))} rel="nofollow" prefetch={false} className="tm-chip" aria-label="Mes siguiente">
        <ChevronRight size={16} aria-hidden="true" />
      </Link>
      {month !== today.slice(0, 7) && (
        <Link href={tagQuery ? `/eventos?${tagQuery}` : '/eventos'} className="text-sm text-accent underline">
          Hoy
        </Link>
      )}
    </div>
  )

  return (
    <div className="ev">
      <div className="ev__head">
        <div>
          <span className="bl__kicker">Calendario</span>
          <h1 className="bl__title">{COPY.title}</h1>
          <p className="bl__sub">{COPY.subtitle}</p>
        </div>
        {PROPOSE_HREF && (
          <a href={PROPOSE_HREF} className="tm-btn tm-btn--secondary ev__propose">
            <Send size={16} aria-hidden="true" /> Proponer un evento
          </a>
        )}
      </div>

      {IS_CUADRA ? (
        <>
          <EventTagFilters tags={tags} />
          {monthNav}
        </>
      ) : (
        monthNav
      )}

      <div className="ev-cal" role="grid" aria-label={`Eventos de ${monthLabel(month)}`}>
        {WEEKDAYS.map((d) => (
          <div key={d} className="ev-cal__wd" role="columnheader">
            {d}
          </div>
        ))}
        {grid.map((day) => {
          const list = byDay.get(day) ?? []
          const classes = [
            'ev-cal__day',
            day.startsWith(month) ? '' : 'ev-cal__day--out',
            day === today ? 'ev-cal__day--today' : '',
            list.length > 0 ? 'ev-cal__day--has' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <div key={day} className={classes} role="gridcell">
              <span className="ev-cal__num">{Number(day.slice(8))}</span>
              <div className="ev-cal__events">
                {list.slice(0, 3).map(({ event: e, time, label }, i) => (
                  <Link
                    key={`${e.id}-${i}`}
                    href={`/eventos/${e.slug}`}
                    className="ev-cal__ev"
                    title={[time, e.title, label].filter(Boolean).join(' · ')}
                  >
                    {time && <span className="ev-cal__time">{time.split('–')[0]}</span>}
                    {e.title}
                  </Link>
                ))}
                {list.length > 3 && <span className="ev-cal__more">+{list.length - 3} más</span>}
              </div>
            </div>
          )
        })}
      </div>

      <section style={{ marginTop: 32 }}>
        <h2 className="ev__month" style={{ marginBottom: 12 }}>
          {inMonth.length > 0 ? `Este mes · ${inMonth.length}` : 'Este mes'}
        </h2>
        {inMonth.length > 0 ? (
          <div className="ev-list">
            {inMonth.map((e) => (
              <EventListItem key={e.id} event={e} />
            ))}
          </div>
        ) : tags.length > 0 ? (
          <div className="nh-empty">
            <strong>
              No hay eventos con la etiqueta {tags.join(', ')} en {monthLabel(month).toLowerCase()}
            </strong>
            Probá con otro mes o{' '}
            <Link href={`/eventos?mes=${month}`} rel="nofollow" prefetch={false} className="text-accent underline">
              mirá todos los eventos
            </Link>
            .
          </div>
        ) : (
          <div className="nh-empty">
            <strong>No hay eventos cargados para {monthLabel(month).toLowerCase()}</strong>
            Probá con otro mes o volvé pronto.
          </div>
        )}
      </section>
    </div>
  )
}
