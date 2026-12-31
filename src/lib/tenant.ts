/**
 * Which site this build is.
 *
 * One repo, one Vercel project per site. Each project sets NEXT_PUBLIC_TENANT
 * (todomotor-uy, nauti-uy, ...) and everything brand-specific — name, nav,
 * enabled sections, home page, colours — is read from here.
 *
 * TodoMotor's production project does not set the variable, and must not
 * start sending X-Tenant until its API accepts that header in CORS: a browser
 * preflight against the current API would fail and take every client-side
 * call down with it. So the header is only sent when the tenant is explicit.
 */

export type TenantId = 'todomotor-uy' | 'nauti-uy' | 'cuadra-uy' | 'sora-uy' | 'kasat-uy'

const RAW_TENANT = process.env.NEXT_PUBLIC_TENANT?.trim() || ''

const TENANT_IDS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy', 'sora-uy', 'kasat-uy']

export const TENANT_ID: TenantId = TENANT_IDS.find((t) => t === RAW_TENANT) ?? 'todomotor-uy'

/** Headers that tell the API which site a request belongs to. */
export function tenantHeader(): Record<string, string> {
  return RAW_TENANT ? { 'X-Tenant': RAW_TENANT } : {}
}

export interface NavLink {
  href: string
  label: string
}

export interface SiteFeatures {
  /** Vehicle catalogue: /vehiculos, /vehiculo/*, /marcas, search. */
  catalog: boolean
  guide: boolean
  compare: boolean
  saved: boolean
  dealerships: boolean
  ads: boolean
  /** The events calendar at /eventos. */
  events: boolean
  /**
   * A storefront page also shows what it has sold, under its live listings:
   * for an artist, sold work is part of the portfolio. Elsewhere, sold
   * listings leave the site.
   */
  soldWorks?: boolean
  /**
   * /comercios/solicitar shows its form to visitors without a session, asks
   * them to sign in on submit and confirms on the same page.
   */
  openStorefrontApply: boolean
  /** Storefronts may show an Instagram profile. */
  instagram: boolean
}

/** OG card text: small eyebrow, headline and a line under it. */
export interface OgCopy {
  alt: string
  eyebrow: string
  title: string
  subtitle: string
}

/**
 * Every piece of running text that changes from one site to another. Pages
 * read it from here instead of asking which site they are on.
 */
export interface SiteCopy {
  /** Social description in the root layout. */
  ogDescription: string
  homeOg: OgCopy
  footerBlurb: string
  /** After "© 2026 Name ·" in the footer. */
  footerTagline: string
  /** The 404 line ends with "Volvé al inicio o buscá …". */
  notFoundSearch: string
  blog: {
    /** Menu, admin and <title> name of the news section. */
    title: string
    description: string
    /** "Artículos y novedades sobre <tag> en <market>." */
    market: string
    kicker: string
    heading: string
    intro: string
    og: OgCopy
    feedTitle: string
  }
  classifieds: {
    /** H1 of /clasificados (the menu may call it something else). */
    heading: string
    /** After the count: "12 avisos entre usuarios". */
    countNoun: string
    publishCta: string
    /** Footer link to the whole listing. */
    allLink: string
    title: string
    description: string
    /** After "N avisos entre usuarios ·". */
    summary: string
    titlePlaceholder: string
    descriptionPlaceholder: string
  }
  cityPlaceholder: string
  /** The line under the title of the login modal, when "comentar y publicar" does not fit. */
  login?: {
    /** Google-only modal. */
    google: string
    /** Modal with email and password. */
    email: string
  }
  /** The events calendar (/eventos) and its admin form. */
  events: {
    title: string
    /** Meta description of /eventos. */
    description: string
    subtitle: string
    /** Hint under "Agregar jornada": an example of a multi-day event. */
    multiDayExample: string
    locationPlaceholder: string
  }
  storefronts: {
    /** Meta description of /comercios. */
    indexDescription: string
    /** What approval gives, on /comercios/solicitar. */
    perks: string
    /** What approval gives, for the admin reviewing requests. */
    adminPerks: string
    namePlaceholder: string
    /** Under "Nombre" on the request form, when the default does not fit. */
    nameHint?: string
    /** First crumb of the request form; /clasificados when left out. */
    applyCrumb?: NavLink
    addressPlaceholder: string
    /** "<word> de <name>", the fallback description of a storefront page. */
    listingsWord: string
    /** Under "Todavía no hay …" on an empty /comercios. */
    emptyHint: string
    /** Placeholder of the description on the request form. */
    descriptionPlaceholder: string
    /** Heading of the data block, on the request form and the panel. */
    formSectionTitle: string
    hoursPlaceholder: string
    pendingReviewTitle: string
    pendingReviewBody: string
    /** "Ya tenés un …", where that article does not agree with the noun. */
    approvedTitle?: string
    /** Under the sign-in fallback of the request form, when it cannot name only Google. */
    applySignInHint?: string
    /** The application notices on /clasificados/mis, when "comercio" does not fit. */
    ownListings?: {
      heading: string
      panelLink: string
      pending: string
      /** Followed by ": <reason>" or a full stop. */
      rejected: string
      suspended: string
    }
    /** The panel of someone without an account. */
    noAccountTitle: string
    noAccountBody: string
    noAccountCta: string
    panelTitle: string
    viewStorefront: string
    storefrontUrlLabel: string
    coverHint: string
    /** Placeholder of the storefront page editor. */
    pagePlaceholder: string
    /** Placeholder of the search box over a storefront's listings. */
    inventorySearchPlaceholder: string
    /** Confirmation after applying; only with features.openStorefrontApply. */
    receivedTitle?: string
    /** "{slug}" is replaced with the new account's slug. */
    receivedBody?: string
    /** Only with features.instagram. */
    instagramLabel?: string
    instagramPlaceholder?: string
  }
}

/** Colours outside CSS: OG images and the web manifest. */
export interface SiteTheme {
  accent: string
  background: string
  /** Favicon and manifest icon. Nil keeps the file-based app/icon.svg. */
  icon?: string
}

export interface SiteConfig {
  id: TenantId
  brand: 'todomotor' | 'nauti' | 'cuadra' | 'sora' | 'kasat'
  name: string
  /** The brand on its own, for running text ("con vidriera en TodoMotor"). */
  shortName: string
  /** Used in `<title>` templates and Open Graph. */
  title: string
  description: string
  keywords: string
  defaultUrl: string
  /** Absent while a site has no mailbox of its own: every mailto is then left out. */
  contactEmail?: string
  /** Logo text split in two so the second half can take the accent colour. */
  logo: [string, string]
  nav: NavLink[]
  features: SiteFeatures
  /**
   * What the site calls a business account. Running text (BIZ) treats it as
   * masculine: "un comercio". `account` is the noun for "Registrá tu …" when
   * the singular names a person rather than a thing ("perfil de artista").
   */
  dealershipLabel: { plural: string; singular: string; account?: string }
  rssTitle: string
  copy: SiteCopy
  theme: SiteTheme
}

const TODOMOTOR: SiteConfig = {
  id: 'todomotor-uy',
  brand: 'todomotor',
  name: 'TodoMotor Uruguay',
  shortName: 'TodoMotor',
  title: 'TodoMotor Uruguay | Fichas Técnicas de Vehículos',
  description:
    'Encontrá las fichas técnicas completas de autos, SUVs, camionetas y motos disponibles en Uruguay. Especificaciones, precios y equipamiento.',
  keywords: 'autos uruguay, motos uruguay, fichas técnicas, precios autos, suvs, camionetas',
  defaultUrl: 'https://todomotor.uy',
  contactEmail: 'contacto@todomotor.uy',
  logo: ['todo', 'motor'],
  nav: [
    { href: '/vehiculos', label: 'Vehículos' },
    { href: '/guia-de-compra', label: 'Guía de compra' },
    { href: '/clasificados', label: 'Clasificados' },
    { href: '/comercios', label: 'Comercios' },
    { href: '/blog', label: 'Blog' },
  ],
  features: { catalog: true, guide: true, compare: true, saved: true, dealerships: true, ads: true, events: false,
    openStorefrontApply: true, instagram: true },
  dealershipLabel: { plural: 'Comercios', singular: 'Comercio' },
  rssTitle: 'Noticias del Motor — TodoMotor Uruguay',
  copy: {
    ogDescription: 'Fichas técnicas de vehículos en Uruguay',
    homeOg: {
      alt: 'TodoMotor Uruguay — Fichas técnicas de vehículos',
      eyebrow: 'Uruguay',
      title: 'Fichas técnicas de autos, SUVs, camionetas y motos',
      subtitle: 'Especificaciones, precios y equipamiento del mercado uruguayo.',
    },
    footerBlurb: '',
    footerTagline: 'Fichas técnicas de vehículos',
    notFoundSearch: 'un vehículo',
    blog: {
      title: 'Noticias del Motor',
      description: 'Las últimas tendencias, lanzamientos y noticias del mundo automotor en Uruguay.',
      market: 'el mercado automotor uruguayo',
      kicker: 'Blog del Motor',
      heading: 'Noticias y novedades del motor en Uruguay',
      intro:
        'Contexto para comprar mejor: lanzamientos, impuestos, normativa y guías del mercado automotor uruguayo.',
      og: {
        alt: 'Noticias del motor en Uruguay — TodoMotor',
        eyebrow: 'Blog del Motor',
        title: 'Noticias y novedades del motor en Uruguay',
        subtitle: 'Lanzamientos, precios, impuestos y guías para comprar mejor.',
      },
      feedTitle: 'Noticias del Motor',
    },
    classifieds: {
      heading: 'Clasificados',
      countNoun: 'avisos entre usuarios',
      publishCta: 'Publicá tu aviso',
      allLink: 'Todos los clasificados',
      title: 'Clasificados de vehículos, repuestos y accesorios',
      description:
        'Avisos entre usuarios en Uruguay: autos, motos, camionetas, repuestos y accesorios. Publicá tu aviso gratis.',
      summary: 'vehículos, repuestos y accesorios',
      titlePlaceholder: 'Ej. Honda Civic 2020 impecable',
      descriptionPlaceholder: 'Detalles del vehículo, kilometraje, estado, etc.',
    },
    cityPlaceholder: 'Ej. Montevideo',
    events: {
      title: 'Eventos',
      description: 'Calendario de salones, lanzamientos, encuentros y eventos del mundo motor en Uruguay.',
      subtitle: 'Salones, lanzamientos, encuentros y carreras en Uruguay.',
      multiDayExample: 'un salón del automóvil de 3 días',
      locationPlaceholder: 'Ej. LATU, Montevideo',
    },
    storefronts: {
      indexDescription:
        'Concesionarias, automotoras y comercios con vidriera en TodoMotor. Mirá su inventario completo y contactalos directo.',
      perks: 'Tu inventario pasa a tener vidriera propia, tus avisos no vencen y podés subir más fotos por vehículo.',
      adminPerks: 'Aprobar le da vidriera propia, avisos que no vencen y más fotos por vehículo.',
      namePlaceholder: 'Ej. Autos del Sur',
      addressPlaceholder: 'Ej. Av. Italia 1234',
      listingsWord: 'Vehículos en venta',
      emptyHint: 'Si tenés uno, registralo y publicá tu inventario con vidriera propia.',
      descriptionPlaceholder: 'Contá a qué se dedica tu comercio.',
      formSectionTitle: 'Datos del negocio',
      hoursPlaceholder: 'Lun a vie de 9 a 18, sáb de 9 a 13',
      pendingReviewTitle: 'Tu solicitud está en revisión',
      pendingReviewBody: 'Te avisamos en cuanto la revisemos.',
      noAccountTitle: 'Todavía no tenés un comercio',
      noAccountBody: 'Registrate y revisamos tu solicitud a mano.',
      noAccountCta: 'Registrá tu comercio',
      panelTitle: 'Mi comercio',
      viewStorefront: 'Ver mi vidriera',
      storefrontUrlLabel: 'Dirección de tu vidriera:',
      coverHint: 'Una foto ancha: tu local, tu flota, tu equipo. Se ve en 3:1.',
      pagePlaceholder: 'Contá quiénes son, qué ofrecen, cómo trabajan… Podés agregar títulos, fotos y videos.',
      receivedTitle: 'Recibimos tu solicitud',
      receivedBody:
        'La revisamos a mano. Cuando esté aprobada, la página pública de tu comercio queda en /comercios/{slug}.',
      instagramLabel: 'Instagram',
      instagramPlaceholder: '@tuusuario o https://instagram.com/tuusuario',
      inventorySearchPlaceholder: 'Buscá dentro de este comercio…',
    },
  },
  theme: { accent: '#1F4FE0', background: '#F6F8FB' },
}

const NAUTI: SiteConfig = {
  id: 'nauti-uy',
  brand: 'nauti',
  name: 'Cardinal Sur',
  shortName: 'Cardinal Sur',
  title: 'Cardinal Sur | Náutica en Uruguay: clasificados y noticias',
  description:
    'Comprá y vendé lanchas, veleros, motos de agua y equipamiento en Uruguay. Noticias, guías y todo sobre la náutica uruguaya.',
  keywords: 'lanchas uruguay, veleros en venta, motos de agua, náutica uruguay, clasificados náuticos',
  defaultUrl: 'https://cardinalsur.uy',
  contactEmail: 'contacto@cardinalsur.uy',
  logo: ['cardinal', 'sur'],
  nav: [
    // The blog is called Novedades on Cardinal Sur, for now; the URL stays /blog.
    { href: '/blog', label: 'Novedades' },
    { href: '/eventos', label: 'Eventos' },
    { href: '/clasificados', label: 'Clasificados' },
    { href: '/comercios', label: 'Comercios' },
  ],
  features: { catalog: false, guide: false, compare: false, saved: false, dealerships: true, ads: false, events: true,
    openStorefrontApply: false, instagram: false },
  dealershipLabel: { plural: 'Comercios', singular: 'Comercio' },
  rssTitle: 'Noticias náuticas — Cardinal Sur',
  copy: {
    ogDescription: 'Clasificados y noticias de la náutica uruguaya',
    homeOg: {
      alt: 'Cardinal Sur — Clasificados y noticias de la náutica uruguaya',
      eyebrow: 'Náutica en Uruguay',
      title: 'Lanchas, veleros y motos de agua: comprá y vendé',
      subtitle: 'Clasificados gratis y noticias de la náutica uruguaya.',
    },
    footerBlurb: 'Clasificados y noticias de la náutica uruguaya. Lanchas, veleros, motos de agua y todo lo que flota.',
    footerTagline: 'Náutica en Uruguay',
    notFoundSearch: 'en los clasificados',
    blog: {
      title: 'Novedades',
      description: 'Regatas, temporada, novedades y guías para navegar en Uruguay.',
      market: 'la náutica uruguaya',
      kicker: 'Novedades',
      heading: 'Noticias y novedades de la náutica en Uruguay',
      intro:
        'Regatas, temporada, puertos, normativa y guías para comprar, mantener y disfrutar tu embarcación.',
      og: {
        alt: 'Noticias náuticas en Uruguay — Cardinal Sur',
        eyebrow: 'Blog náutico',
        title: 'Noticias y novedades de la náutica en Uruguay',
        subtitle: 'Regatas, temporada, puertos y guías para navegar.',
      },
      feedTitle: 'Noticias náuticas',
    },
    classifieds: {
      heading: 'Clasificados',
      countNoun: 'avisos entre usuarios',
      publishCta: 'Publicá tu aviso',
      allLink: 'Todos los clasificados',
      title: 'Clasificados náuticos: lanchas, veleros y motos de agua',
      description:
        'Avisos náuticos en Uruguay: lanchas, veleros, motos de agua, motores, equipamiento y amarres. Publicá tu aviso gratis.',
      summary: 'embarcaciones, motores y equipamiento',
      titlePlaceholder: 'Ej. Lancha 19 pies con motor fuera de borda',
      descriptionPlaceholder: 'Estado, equipamiento, horas de motor, qué incluye, etc.',
    },
    cityPlaceholder: 'Ej. Punta del Este',
    events: {
      title: 'Eventos',
      description: 'Calendario de regatas, salidas, cursos y eventos náuticos en Uruguay.',
      subtitle: 'Regatas, salidas, cursos y encuentros de la náutica uruguaya.',
      multiDayExample: 'una regata de 3 días',
      locationPlaceholder: 'Ej. Puerto del Buceo',
    },
    storefronts: {
      indexDescription:
        'Náuticas, brokers, guarderías y servicios con vidriera en Cardinal Sur. Mirá su inventario completo y contactalos directo.',
      perks: 'Tu inventario pasa a tener vidriera propia con tu marca y podés subir más fotos por aviso.',
      adminPerks: 'Aprobar le da vidriera propia y más fotos por aviso.',
      namePlaceholder: 'Ej. Náutica del Este',
      addressPlaceholder: 'Ej. Puerto, muelle 3',
      listingsWord: 'Avisos',
      emptyHint: 'Si tenés uno, registralo y publicá tu inventario con vidriera propia.',
      descriptionPlaceholder: 'Contá a qué se dedica tu comercio.',
      formSectionTitle: 'Datos del negocio',
      hoursPlaceholder: 'Lun a vie de 9 a 18, sáb de 9 a 13',
      pendingReviewTitle: 'Tu solicitud está en revisión',
      pendingReviewBody: 'Te avisamos en cuanto la revisemos.',
      noAccountTitle: 'Todavía no tenés un comercio',
      noAccountBody: 'Registrate y revisamos tu solicitud a mano.',
      noAccountCta: 'Registrá tu comercio',
      panelTitle: 'Mi comercio',
      viewStorefront: 'Ver mi vidriera',
      storefrontUrlLabel: 'Dirección de tu vidriera:',
      coverHint: 'Una foto ancha: tu local, tu flota, tu equipo. Se ve en 3:1.',
      pagePlaceholder: 'Contá quiénes son, qué ofrecen, cómo trabajan… Podés agregar títulos, fotos y videos.',
      inventorySearchPlaceholder: 'Buscá dentro de este comercio…',
    },
  },
  theme: { accent: '#0E7C86', background: '#F4F8F9', icon: '/brand/nauti-mark.svg' },
}

/**
 * Cuadra: photographers, painters and artisans showing and selling their own
 * work. A listing is a piece; an artist's storefront is their portfolio. The
 * print service is not code: it is a storefront like any other.
 */
const CUADRA: SiteConfig = {
  id: 'cuadra-uy',
  brand: 'cuadra',
  name: 'Cuadra',
  shortName: 'Cuadra',
  title: 'Cuadra | Fotografía, arte y artesanías de Uruguay',
  description:
    'Fotógrafos, artistas y artesanos uruguayos muestran y venden su trabajo. Fotografía, cuadros, cerámica, textiles y decoración, con contacto directo con quien lo hace.',
  keywords:
    'fotografía uruguay, artesanías uruguay, cuadros en venta, arte uruguayo, fotógrafos uruguayos, cerámica, decoración',
  defaultUrl: 'https://cuadra.uy',
  contactEmail: 'contacto@cuadra.uy',
  logo: ['cuadra', '.'],
  nav: [
    { href: '/clasificados', label: 'Obras' },
    { href: '/comercios', label: 'Artistas' },
    { href: '/eventos', label: 'Ferias, muestras y talleres' },
    { href: '/blog', label: 'Novedades' },
  ],
  features: {
    catalog: false, guide: false, compare: false, saved: false, dealerships: true, ads: false, events: true,
    soldWorks: true,
    openStorefrontApply: true, instagram: true,
  },
  dealershipLabel: { plural: 'Artistas', singular: 'Artista', account: 'perfil de artista' },
  rssTitle: 'Novedades — Cuadra',
  copy: {
    ogDescription: 'Fotografía, arte y artesanías de autores uruguayos',
    homeOg: {
      alt: 'Cuadra — Hecho por personas: artesanías, arte y oficios de Uruguay',
      eyebrow: 'HECHO EN URUGUAY',
      title: 'Hecho por personas.',
      subtitle: 'Artesanías, arte y oficios con nombre, manos e historia.',
    },
    footerBlurb:
      'Artesanías, arte y oficios hechos por personas en Uruguay. Sin intermediarios: hablás directo con quien lo hace.',
    footerTagline: 'Hecho por personas, en Uruguay',
    notFoundSearch: 'entre las obras',
    blog: {
      title: 'Novedades',
      description: 'Entrevistas, ferias, muestras y guías para fotógrafos, artistas y artesanos en Uruguay.',
      market: 'el arte y las artesanías de Uruguay',
      kicker: 'Novedades',
      heading: 'Arte, fotografía y oficio en Uruguay',
      intro: 'Entrevistas con autores, ferias y muestras, y guías para mostrar, cuidar y vender tu trabajo.',
      og: {
        alt: 'Novedades de arte y artesanías en Uruguay — Cuadra',
        eyebrow: 'Novedades',
        title: 'Arte, fotografía y oficio en Uruguay',
        subtitle: 'Entrevistas, ferias, muestras y guías para autores.',
      },
      feedTitle: 'Novedades',
    },
    classifieds: {
      heading: 'Obras',
      countNoun: 'obras publicadas',
      publishCta: 'Publicá tu obra',
      allLink: 'Todas las obras',
      title: 'Obras en venta: fotografía, cuadros y artesanías',
      description:
        'Artesanías, cerámica, textiles, fotografía, cuadros y láminas hechos por personas en Uruguay. Publicá tu obra y vendé directo.',
      summary: 'fotografía, arte y artesanías',
      titlePlaceholder: 'Ej. Faro de José Ignacio, copia firmada 40×60',
      descriptionPlaceholder: 'Técnica, medidas, materiales, edición o tiraje, si va con marco, envíos, etc.',
    },
    cityPlaceholder: 'Ej. Montevideo',
    events: {
      title: 'Ferias, muestras y talleres',
      description: 'Calendario de ferias, muestras, exposiciones y talleres de fotografía, arte y artesanía en Uruguay.',
      subtitle: 'Ferias, muestras, exposiciones y talleres para ver el trabajo en persona.',
      multiDayExample: 'una feria de fin de semana',
      locationPlaceholder: 'Ej. Espacio de Arte Contemporáneo',
    },
    storefronts: {
      indexDescription:
        'Fotógrafos, artistas, artesanos y talleres con portfolio en Cuadra. Mirá todo su trabajo y contactalos directo.',
      perks: 'Tu trabajo pasa a tener un portfolio propio con tu nombre y podés subir más fotos por obra.',
      adminPerks: 'Aprobar le da portfolio propio y más fotos por obra.',
      namePlaceholder: 'Ej. Taller Mar de Fondo',
      nameHint: 'Así firmás tu trabajo, y define la dirección de tu perfil.',
      applyCrumb: { href: '/comercios', label: 'Artistas' },
      addressPlaceholder: 'Ej. Ciudad Vieja, taller con cita previa',
      listingsWord: 'Obras',
      emptyHint: 'Si hacés fotos, cuadros o artesanías, pedí tu perfil y mostrá todo tu trabajo en un solo lugar.',
      descriptionPlaceholder: 'Contá qué hacés, con qué técnicas y materiales, y dónde se puede ver tu trabajo.',
      formSectionTitle: 'Datos del perfil',
      hoursPlaceholder: 'Ej. Con cita previa, o ferias de fin de semana',
      pendingReviewTitle: 'Tu solicitud está en revisión',
      pendingReviewBody: 'La revisamos a mano. Cuando esté aprobada vas a poder publicar tus obras.',
      noAccountTitle: 'Todavía no tenés un perfil de artista',
      noAccountBody: 'Pedí tu perfil y lo revisamos a mano.',
      noAccountCta: 'Registrá tu perfil de artista',
      panelTitle: 'Mi perfil',
      viewStorefront: 'Ver mi perfil',
      storefrontUrlLabel: 'Dirección de tu perfil:',
      coverHint: 'Una foto ancha: tu taller, tu trabajo, una muestra. Se ve en 3:1.',
      pagePlaceholder:
        'Contá qué hacés, con qué técnicas y materiales, y dónde se puede ver tu trabajo. Podés agregar títulos, fotos y videos.',
      receivedTitle: 'Recibimos tu solicitud',
      receivedBody:
        'La revisamos a mano. Cuando el perfil esté aprobado vas a poder publicar tus obras. El perfil público queda en /comercios/{slug}.',
      instagramLabel: 'Instagram',
      instagramPlaceholder: '@tuusuario o https://instagram.com/tuusuario',
      inventorySearchPlaceholder: 'Buscá entre las obras de este perfil…',
    },
  },
  theme: { accent: '#C24F35', background: '#FFF7F3', icon: '/brand/cuadra-mark.svg' },
}

/**
 * Sora: booking personal-care services (hair, barber, massage, nails…).
 *
 * The name may still change and there is no domain yet. Everything that says
 * the brand lives here (name, wordmark, texts), in styles/sora.css (palette)
 * and in public/brand/sora-mark.svg; `theme` and SORA_MARK in lib/og.tsx repeat
 * the palette for images, which cannot read CSS.
 */
const SORA_NAME = 'Sora'
const SORA_TAGLINE = 'Tu próximo turno, sin vueltas'

/** Without a domain: the project's own URL on Vercel, or the local server. */
const SORA_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')

const SORA: SiteConfig = {
  id: 'sora-uy',
  brand: 'sora',
  name: SORA_NAME,
  shortName: SORA_NAME,
  title: `${SORA_NAME} | Turnos de belleza y cuidado personal en Uruguay`,
  description:
    'Encontrá y reservá peluquería, barbería, masajes, uñas, estética, depilación y cejas y pestañas en Uruguay. En el local, a domicilio u online.',
  keywords: 'turnos uruguay, peluquería, barbería, masajes, uñas, estética, depilación, cejas y pestañas',
  defaultUrl: SORA_URL,
  // None until the brand has a domain and a mailbox of its own.
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
  logo: ['sora', '.'],
  nav: [
    { href: '/comercios', label: 'Explorar' },
    { href: '/blog', label: 'Novedades' },
    { href: '/reservas', label: 'Mis reservas' },
    { href: '/comercios/solicitar', label: 'Sumá tu negocio' },
  ],
  features: {
    catalog: false, guide: false, compare: false, saved: false, dealerships: true, ads: false, events: false,
    openStorefrontApply: true, instagram: true,
  },
  dealershipLabel: { plural: 'Negocios', singular: 'Negocio' },
  rssTitle: `Novedades — ${SORA_NAME}`,
  copy: {
    ogDescription: 'Reservá servicios de belleza y cuidado personal en Uruguay',
    homeOg: {
      alt: `${SORA_NAME} — ${SORA_TAGLINE}`,
      eyebrow: 'Belleza y cuidado personal',
      title: SORA_TAGLINE,
      subtitle: 'Peluquería, barbería, masajes, uñas y más en Uruguay.',
    },
    footerBlurb: 'Turnos de belleza y cuidado personal en Uruguay: en el local, a domicilio u online.',
    footerTagline: SORA_TAGLINE,
    notFoundSearch: 'un servicio',
    blog: {
      title: 'Novedades',
      description: 'Notas y guías sobre belleza y cuidado personal en Uruguay.',
      market: 'el cuidado personal en Uruguay',
      kicker: 'Novedades',
      heading: 'Belleza y cuidado personal en Uruguay',
      intro: 'Guías, ideas y novedades para cuidarte.',
      og: {
        alt: `Novedades — ${SORA_NAME}`,
        eyebrow: 'Novedades',
        title: 'Belleza y cuidado personal en Uruguay',
        subtitle: 'Guías, ideas y novedades para cuidarte.',
      },
      feedTitle: 'Novedades',
    },
    classifieds: {
      heading: 'Productos',
      countNoun: 'avisos publicados',
      publishCta: 'Publicá tu aviso',
      allLink: 'Todos los productos',
      title: 'Productos y servicios de cuidado personal',
      description: 'Productos y servicios de belleza y cuidado personal en Uruguay.',
      summary: 'productos y servicios de cuidado personal',
      titlePlaceholder: 'Ej. Kit de cuidado capilar',
      descriptionPlaceholder: 'Contá qué es, en qué estado está y cómo se entrega.',
    },
    cityPlaceholder: 'Ej. Montevideo',
    events: {
      title: 'Eventos',
      description: 'Talleres y eventos de belleza y cuidado personal en Uruguay.',
      subtitle: 'Talleres y encuentros.',
      multiDayExample: 'un curso de 3 días',
      locationPlaceholder: 'Ej. Montevideo',
    },
    storefronts: {
      indexDescription:
        'Peluquerías, barberías, estudios y profesionales del cuidado personal en Uruguay. Elegí el servicio y reservá tu turno.',
      perks: `Tu negocio pasa a tener su página en ${SORA_NAME}, con tus servicios, precios y agenda para recibir reservas.`,
      adminPerks: 'Aprobar le da página propia. Las reservas se activan aparte, en los módulos del negocio.',
      namePlaceholder: 'Ej. Estudio Lila',
      nameHint: 'Es el nombre que ven tus clientes, y define la dirección de tu página.',
      applyCrumb: { href: '/comercios', label: 'Negocios' },
      addressPlaceholder: 'Ej. Av. Brasil 1234',
      listingsWord: 'Servicios',
      emptyHint: 'Si tenés un negocio o estudio, sumalo y empezá a recibir reservas.',
      descriptionPlaceholder: 'Contá qué servicios ofrecés, dónde y cómo trabajás.',
      formSectionTitle: 'Datos del negocio',
      hoursPlaceholder: 'Lun a vie de 9 a 18, sáb de 9 a 13',
      pendingReviewTitle: 'Tu solicitud está en revisión',
      pendingReviewBody: 'La revisamos a mano. Cuando esté aprobada vas a poder cargar tus servicios.',
      noAccountTitle: 'Todavía no tenés un negocio',
      noAccountBody: 'Sumá tu negocio o estudio y revisamos tu solicitud a mano.',
      noAccountCta: 'Sumá tu negocio o estudio',
      panelTitle: 'Mi negocio',
      viewStorefront: 'Ver mi página',
      storefrontUrlLabel: 'Dirección de tu página:',
      coverHint: 'Una foto ancha: tu local, tu trabajo, tu equipo. Se ve en 3:1.',
      pagePlaceholder: 'Contá quiénes son, qué ofrecen, cómo trabajan… Podés agregar títulos, fotos y videos.',
      receivedTitle: 'Recibimos tu solicitud',
      receivedBody:
        'La revisamos a mano. Cuando esté aprobada vas a poder cargar tus servicios. La página pública queda en /comercios/{slug}.',
      instagramLabel: 'Instagram',
      instagramPlaceholder: '@tuusuario o https://instagram.com/tuusuario',
      inventorySearchPlaceholder: 'Buscá dentro de este negocio…',
    },
  },
  theme: { accent: '#5B3A70', background: '#FAF8FB', icon: '/brand/sora-mark.svg' },
}

/**
 * Kasat: real estate. A preview shell (/oportunidades, /estimar, padrones,
 * barrios, propiedades), served from its own components (components/kasat/) and data
 * layer (lib/kasat/). It runs none of the portal's modules, so most of `copy`
 * below is never shown; it is filled in because SiteConfig requires it.
 */
const KASAT: SiteConfig = {
  id: 'kasat-uy',
  brand: 'kasat',
  name: 'Kasat',
  shortName: 'Kasat',
  title: 'Kasat — Comprá o vendé tu próximo hogar',
  description:
    'Casas y apartamentos en Uruguay. Mirá las oportunidades publicadas por debajo de su valor estimado.',
  keywords: 'inmuebles uruguay, casas en venta, apartamentos en venta, alquiler, oportunidades inmobiliarias',
  defaultUrl: process.env.NEXT_PUBLIC_SITE_URL || 'https://kasat.uy',
  contactEmail: 'hola@kasat.uy',
  logo: ['kasat', ''],
  nav: [
    { href: '/oportunidades', label: 'Oportunidades' },
    { href: '/estimar', label: 'Estimar precio' },
    { href: '/padrones', label: 'Buscador de padrones' },
  ],
  features: {
    catalog: false, guide: false, compare: false, saved: false, dealerships: false, ads: false, events: false,
    openStorefrontApply: false, instagram: false,
  },
  dealershipLabel: { plural: 'Inmobiliarias', singular: 'Inmobiliaria' },
  rssTitle: 'Novedades — Kasat',
  copy: {
    ogDescription: 'Oportunidades inmobiliarias en Uruguay',
    homeOg: {
      alt: 'Kasat — Oportunidades inmobiliarias en Uruguay',
      eyebrow: 'Uruguay',
      title: 'Encontrá la propiedad que buscás',
      subtitle: 'Casas y apartamentos publicados por debajo de su valor estimado.',
    },
    footerBlurb: 'Encontrá la propiedad que buscás.',
    footerTagline: 'Montevideo, Uruguay',
    notFoundSearch: 'en las oportunidades',
    blog: {
      title: 'Novedades',
      description: 'Novedades del mercado inmobiliario uruguayo.',
      market: 'el mercado inmobiliario uruguayo',
      kicker: 'Novedades',
      heading: 'Novedades inmobiliarias de Uruguay',
      intro: 'Mercado, barrios y guías.',
      og: {
        alt: 'Novedades — Kasat',
        eyebrow: 'Novedades',
        title: 'Novedades inmobiliarias de Uruguay',
        subtitle: 'Mercado, barrios y guías.',
      },
      feedTitle: 'Novedades',
    },
    classifieds: {
      heading: 'Propiedades',
      countNoun: 'avisos publicados',
      publishCta: 'Publicá tu propiedad',
      allLink: 'Todas las propiedades',
      title: 'Propiedades en venta y alquiler',
      description: 'Casas y apartamentos en venta y alquiler en Uruguay.',
      summary: 'casas y apartamentos',
      titlePlaceholder: 'Ej. Apartamento de 2 dormitorios',
      descriptionPlaceholder: 'Contá cómo es la propiedad.',
    },
    cityPlaceholder: 'Ej. Montevideo',
    login: {
      google: 'Usá tu cuenta de Google para gestionar tu inmobiliaria',
      email: 'Ingresá a tu cuenta para gestionar tu inmobiliaria',
    },
    events: {
      title: 'Eventos',
      description: 'Eventos inmobiliarios en Uruguay.',
      subtitle: 'Eventos.',
      multiDayExample: 'una feria de 3 días',
      locationPlaceholder: 'Ej. Montevideo',
    },
    storefronts: {
      indexDescription: 'Inmobiliarias en Kasat.',
      perks: 'Tu inmobiliaria pasa a tener su página.',
      adminPerks: 'Aprobar le da página propia.',
      namePlaceholder: 'Ej. Inmobiliaria del Puerto',
      nameHint: 'Es el nombre que van a ver quienes buscan propiedades, y define la dirección de tu página.',
      applyCrumb: { href: '/', label: 'Inicio' },
      addressPlaceholder: 'Ej. Av. Italia 1234',
      listingsWord: 'Propiedades',
      emptyHint: 'Todavía no hay inmobiliarias.',
      descriptionPlaceholder: 'Contá a qué se dedica tu inmobiliaria.',
      formSectionTitle: 'Datos de la inmobiliaria',
      hoursPlaceholder: 'Lun a vie de 9 a 18',
      pendingReviewTitle: 'Tu solicitud está en revisión',
      pendingReviewBody: 'Te avisamos en cuanto la revisemos.',
      noAccountTitle: 'Todavía no tenés una inmobiliaria',
      noAccountBody: 'Registrate y revisamos tu solicitud a mano.',
      noAccountCta: 'Registrá tu inmobiliaria',
      approvedTitle: 'Ya tenés una inmobiliaria',
      applySignInHint: 'Iniciá sesión y volvés justo a esta página.',
      ownListings: {
        heading: 'Tu cuenta inmobiliaria',
        panelLink: 'Mi inmobiliaria',
        pending: 'La solicitud de tu inmobiliaria está en revisión. Te avisamos acá cuando esté resuelta.',
        rejected: 'La solicitud de tu inmobiliaria fue rechazada',
        suspended: 'La cuenta de tu inmobiliaria está suspendida. Escribinos si creés que es un error.',
      },
      panelTitle: 'Mi inmobiliaria',
      viewStorefront: 'Ver mi página',
      storefrontUrlLabel: 'Dirección de tu página:',
      coverHint: 'Una foto ancha. Se ve en 3:1.',
      pagePlaceholder: 'Contá quiénes son y cómo trabajan…',
      inventorySearchPlaceholder: 'Buscá dentro de esta inmobiliaria…',
    },
  },
  theme: { accent: '#1F4D3A', background: '#F4F4F0', icon: '/brand/kasat-mark-positive.svg' },
}

const CONFIGS: Record<TenantId, SiteConfig> = {
  'todomotor-uy': TODOMOTOR,
  'nauti-uy': NAUTI,
  'cuadra-uy': CUADRA,
  'sora-uy': SORA,
  'kasat-uy': KASAT,
}

export const SITE_CONFIG: SiteConfig = CONFIGS[TENANT_ID]

export const IS_NAUTI = SITE_CONFIG.brand === 'nauti'
export const IS_CUADRA = SITE_CONFIG.brand === 'cuadra'
export const IS_SORA = SITE_CONFIG.brand === 'sora'
export const IS_KASAT = SITE_CONFIG.brand === 'kasat'
/**
 * TodoMotor is the one site built around the vehicle catalogue: its own home,
 * header, footer and sitemap. Every other site is a portal (news, calendar,
 * listings, storefronts) and shares those.
 */
export const IS_TODOMOTOR = SITE_CONFIG.brand === 'todomotor'

/** What this site calls a business account, ready for running text. */
export const BIZ = {
  one: SITE_CONFIG.dealershipLabel.singular.toLowerCase(),
  many: SITE_CONFIG.dealershipLabel.plural.toLowerCase(),
  One: SITE_CONFIG.dealershipLabel.singular,
  Many: SITE_CONFIG.dealershipLabel.plural,
  /** The account itself, for "Registrá tu …" and "Ya tenés un …". */
  account: SITE_CONFIG.dealershipLabel.account ?? SITE_CONFIG.dealershipLabel.singular.toLowerCase(),
}
