import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight, Brush, Camera, Gem, Image as ImageIcon, Lamp, MapPin, Newspaper, Palette, Plus,
  Scissors, Shirt, Sparkles, Wrench, type LucideIcon,
} from 'lucide-react'
import { fetchClassifieds } from '@/lib/classifieds-api'
import { fetchDealerships } from '@/lib/dealerships-api'
import { getLatestBlogPosts } from '@/lib/blog'
import { fetchEvents, selectHomeEvents, todayKey } from '@/lib/events'
import { formatDate } from '@/lib/format'
import { placeLabel } from '@/lib/location'
import { SITE_CONFIG } from '@/lib/tenant'
import { SITE_LOGO, SITE_NAME, SITE_URL } from '@/lib/site'
import { getSiteSettings } from '@/lib/site-settings.server'
import { hasModule, type CategoryOption } from '@/lib/site-settings'
import type { Classified, Dealership } from '@/types/classified'
import type { SiteEvent } from '@/types/event'
import type { BlogPost } from '@/types/blog'
import ClassifiedCard from '../ClassifiedCard'
import EventListItem from '../EventListItem'
import JsonLd from '../JsonLd'
import PublishLink from '../PublishLink'
import { Avatar } from '../ui/Avatar'

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  photography: Camera,
  paintings: Palette,
  prints: ImageIcon,
  crafts: Scissors,
  ceramics: Brush,
  textiles: Shirt,
  jewelry: Gem,
  decor: Lamp,
  services: Wrench,
  other: Sparkles,
}

/** The order the home shows the categories in; other pages keep the settings'. */
const CATEGORY_ORDER = [
  'crafts', 'ceramics', 'textiles', 'jewelry', 'decor', 'paintings', 'prints', 'photography', 'services', 'other',
]

/** A sorted copy. Keys not in CATEGORY_ORDER go last, in their original order. */
function byHomeOrder(categories: CategoryOption[]): CategoryOption[] {
  const rank = (key: string) => {
    const i = CATEGORY_ORDER.indexOf(key)
    return i < 0 ? CATEGORY_ORDER.length : i
  }
  return [...categories].sort((a, b) => rank(a.key) - rank(b.key))
}

const HANDS = [
  {
    title: 'Manos y oficio',
    text: 'Cerámica, madera, textil, cuero, joyería y más: piezas hechas a mano, con el tiempo y el cuidado de un oficio.',
  },
  {
    title: 'Con nombre e historia',
    text: 'Cada artesano y artista tiene su propia página para mostrar y compartir su trabajo, con su nombre, su historia y su contacto.',
  },
  {
    title: 'Hablás directo con quien lo hizo',
    text: 'Si una pieza te gusta, le escribís a la persona que la hizo. Te cuenta cómo la hizo, de qué materiales y qué más tiene en su taller.',
  },
]

/**
 * Cuadra's home: the people who make the work. After the hero come the
 * categories, what "made by people" means, the artisans and artists, their
 * newest pieces, the fairs and shows (events in progress or upcoming, with
 * their date range) and the news.
 *
 * Every section has an empty state that invites the first artist to publish,
 * because a new site starts with nothing in it. A failed fetch degrades to
 * that state instead of failing the page.
 */
export default async function CuadraHome() {
  const settings = await getSiteSettings()
  const on = (m: Parameters<typeof hasModule>[1]) => hasModule(settings, m)
  const [works, artists, upcoming, posts] = await Promise.all([
    on('classifieds')
      ? fetchClassifieds({ limit: 12 }).then((r) => r.data).catch((): Classified[] => [])
      : Promise.resolve([] as Classified[]),
    on('storefronts')
      ? fetchDealerships({ limit: 6, revalidate: 300 }).then((r) => r.data).catch((): Dealership[] => [])
      : Promise.resolve([] as Dealership[]),
    // A wide page, so upcoming events survive many fairs being in progress.
    on('events')
      ? fetchEvents({ limit: 40, current: true })
          .then((evs) => selectHomeEvents(evs, todayKey()))
          .catch((): SiteEvent[] => [])
      : Promise.resolve([] as SiteEvent[]),
    on('news') ? getLatestBlogPosts(3).catch((): BlogPost[] => []) : Promise.resolve([] as BlogPost[]),
  ])

  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: SITE_LOGO },
    ...(SITE_CONFIG.contactEmail && {
      contactPoint: { '@type': 'ContactPoint', email: SITE_CONFIG.contactEmail, contactType: 'customer service' },
    }),
  }

  return (
    <div style={{ paddingBottom: 56 }}>
      <JsonLd data={organizationJsonLd} />

      <section className="cu-hero">
        <div className="cu-hero__in">
          <div className="cu-hero__copy">
            <span className="cu-hero__eyebrow">Hecho por personas · Hecho en Uruguay</span>
            <h1>Hecho por personas.</h1>
            <p>
              Artesanías, arte y oficios de Uruguay, con manos reales, oficio e historia detrás de cada pieza.
              Conocé a quien la hizo y hablale directo.
            </p>
            <div className="cu-hero__ctas">
              {on('classifieds') && (
                <Link href="/clasificados" className="tm-btn tm-btn--lg">
                  Conocé las piezas
                </Link>
              )}
              {on('classifieds') && (
                <PublishLink
                  className="tm-btn tm-btn--lg tm-btn--secondary"
                  join="Sumate como artesano o artista"
                >
                  <Plus size={16} aria-hidden="true" /> Publicar mi trabajo
                </PublishLink>
              )}
            </div>
          </div>
          <HeroWall works={works} />
        </div>
      </section>

      {on('classifieds') && (
        <section className="h-sect">
          <div className="h-sect__head">
            <h2>Explorá por oficio</h2>
          </div>
          <div className="cu-cats">
            {byHomeOrder(settings.categories).map((c) => {
              const Icon = CATEGORY_ICONS[c.key] ?? Sparkles
              return (
                <Link key={c.key} href={`/clasificados?category=${c.key}`} className="cu-cat">
                  <Icon size={18} aria-hidden="true" />
                  <span>{c.label}</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <section className="h-sect">
        <div className="h-sect__head">
          <div>
            <h2>Hecho por personas</h2>
            <p>Detrás de cada pieza hay alguien: sus manos, su taller y su forma de hacer las cosas.</p>
          </div>
        </div>
        <div className="cu-hands">
          {HANDS.map((h) => (
            <div key={h.title} className="cu-hand">
              <h3>{h.title}</h3>
              <p>{h.text}</p>
            </div>
          ))}
        </div>
      </section>

      {on('storefronts') && (
        <section className="h-sect">
          <div className="h-sect__head">
            <div>
              <h2>Artesanos y artistas</h2>
              <p>Cada uno con su propia página: su trabajo, su historia y cómo contactarlo</p>
            </div>
            <Link href="/comercios" className="h-link">
              Ver todos <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {artists.length > 0 ? (
            <div className="cu-artists">
              {artists.map((a) => (
                <Link key={a.id} href={`/comercios/${a.slug}`} className="cu-artist">
                  <div className="cu-artist__cover">
                    {a.coverImage && (
                      <Image src={a.coverImage} alt="" fill sizes="(max-width: 760px) 100vw, 33vw" style={{ objectFit: 'cover' }} />
                    )}
                  </div>
                  <div className="cu-artist__b">
                    <Avatar src={a.logoUrl} name={a.name} size="md" tone="accent-soft" />
                    <div className="min-w-0">
                      <h3>{a.name}</h3>
                      {(a.city || a.department) && (
                        <span className="cu-artist__place">
                          <MapPin size={12} aria-hidden="true" /> {placeLabel(a.city, a.department)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="nh-empty">
              <strong>Pronto, los primeros artesanos y artistas</strong>
              Si hacés artesanías, arte u oficios, pedí tu perfil: tu propia página para mostrar y compartir tu
              trabajo hoy, con tu nombre y tu contacto.
            </div>
          )}
        </section>
      )}

      {on('classifieds') && (
        <section className="h-sect">
          <div className="h-sect__head">
            <div>
              <h2>Recién publicadas</h2>
              <p>Lo último que subieron artesanos, artistas y fotógrafos</p>
            </div>
            <Link href="/clasificados" className="h-link">
              Ver todas <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {works.length > 0 ? (
            <div className="nh-grid">
              {works.slice(0, 8).map((c) => (
                <ClassifiedCard key={c.id} classified={c} />
              ))}
            </div>
          ) : (
            <div className="nh-empty">
              <strong>Pronto, las primeras piezas hechas por personas</strong>
              ¿Hacés artesanías, arte u oficios? Pedí tu perfil y, una vez verificado, mostrá tu trabajo.
              <div style={{ marginTop: 16 }}>
                <Link href="/comercios/solicitar" className="tm-btn">
                  <Plus size={16} aria-hidden="true" /> Pedir mi perfil
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {on('storefronts') && (
        <section className="h-sect">
          <div className="nh-band">
            <div>
              <h2>¿Hacés artesanías, arte u oficios?</h2>
              <p>
                En Cuadra, cada pieza tiene a una persona detrás. Pedí tu perfil y tené tu propia página para
                mostrar y compartir tu trabajo hoy, con tu nombre, tu historia y tu contacto. Revisamos cada
                perfil a mano y, si a alguien le interesa tu trabajo, te escribe directo a vos.
              </p>
            </div>
            <div className="nh-band__actions">
              <Link href="/comercios/solicitar" className="tm-btn tm-btn--lg">
                Pedir mi perfil
              </Link>
            </div>
          </div>
        </section>
      )}

      {on('events') && (
        <section className="h-sect">
          <div className="h-sect__head">
            <div>
              <h2>Ferias, muestras y talleres</h2>
              <p>Dónde conocer a quienes lo hacen y ver su trabajo en persona</p>
            </div>
            <Link href="/eventos" className="h-link">
              Ver calendario <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {upcoming.length > 0 ? (
            <div className="ev-list">
              {upcoming.map((e) => (
                <EventListItem key={e.id} event={e} range />
              ))}
            </div>
          ) : (
            <div className="nh-empty">
              <strong>Todavía no hay fechas en el calendario</strong>
              Pronto vas a encontrar acá ferias, muestras y talleres abiertos.
            </div>
          )}
        </section>
      )}

      {on('news') && posts.length > 0 && (
        <section className="h-sect">
          <div className="h-sect__head">
            <div>
              <h2>{SITE_CONFIG.copy.blog.title}</h2>
              <p>Entrevistas a quienes hacen, guías y lo que pasa en ferias, talleres y oficios</p>
            </div>
            <Link href="/blog" className="h-link">
              Ver todas <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="h-posts">
            {posts.map((post) => (
              <Link href={`/blog/${post.slug}`} key={post.id} className="h-post">
                <div className="h-post__top">
                  {post.coverImage
                    ? <Image src={post.coverImage} alt="" fill sizes="(max-width: 1000px) 100vw, 33vw" style={{ objectFit: 'cover' }} />
                    : <Newspaper size={30} aria-hidden="true" />}
                </div>
                <div className="h-post__b">
                  <span className="h-post__tag">{post.tags?.[0] || SITE_CONFIG.copy.blog.title}</span>
                  <h3 className="h-post__t">{post.title}</h3>
                  <span className="h-post__d">{formatDate(post.publishedAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/**
 * A small wall of the latest pieces beside the hero copy, hung like frames.
 * With fewer than three photos there is nothing to hang, so it shows the
 * brand's own two frames instead.
 */
function HeroWall({ works }: { works: Classified[] }) {
  const photos = works.filter((w) => w.images?.[0]).slice(0, 3)
  if (photos.length < 3) {
    return (
      <div className="cu-wall cu-wall--empty" aria-hidden="true">
        <span className="cu-wall__frame cu-wall__frame--back" />
        <span className="cu-wall__frame cu-wall__frame--front">
          <span className="cu-wall__sun" />
        </span>
      </div>
    )
  }
  return (
    <div className="cu-wall">
      {photos.map((w, i) => (
        <Link key={w.id} href={`/clasificados/${w.id}`} className={`cu-wall__item cu-wall__item--${i}`}>
          <Image src={w.images[0]} alt={w.title} fill sizes="(max-width: 760px) 50vw, 22vw" style={{ objectFit: 'cover' }} />
        </Link>
      ))}
    </div>
  )
}
