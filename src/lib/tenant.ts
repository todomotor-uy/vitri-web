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

export type TenantId = 'todomotor-uy' | 'nauti-uy' | 'cuadra-uy'

const RAW_TENANT = process.env.NEXT_PUBLIC_TENANT?.trim() || ''

const TENANT_IDS: TenantId[] = ['todomotor-uy', 'nauti-uy', 'cuadra-uy']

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
  brand: 'todomotor' | 'nauti' | 'cuadra'
  name: string
  /** The brand on its own, for running text ("con vidriera en TodoMotor"). */
  shortName: string
  /** Used in `<title>` templates and Open Graph. */
  title: string
  description: string
  keywords: string
  defaultUrl: string
  contactEmail: string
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
    openStorefrontApply: false, instagram: false },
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
    { href: '/eventos', label: 'Ferias y muestras' },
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
      alt: 'Cuadra — Fotografía, arte y artesanías de Uruguay',
      eyebrow: 'Hecho en Uruguay',
      title: 'Fotografía, arte y artesanías de quienes las hacen',
      subtitle: 'Fotógrafos, artistas y artesanos publican su trabajo gratis. Contacto directo.',
    },
    footerBlurb:
      'Fotógrafos, artistas y artesanos uruguayos muestran y venden su trabajo. Sin intermediarios: hablás directo con quien lo hace.',
    footerTagline: 'Arte y oficio en Uruguay',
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
        'Fotografía, cuadros, láminas, cerámica, textiles y decoración de autores uruguayos. Publicá tu obra gratis y vendé directo.',
      summary: 'fotografía, arte y artesanías',
      titlePlaceholder: 'Ej. Faro de José Ignacio, copia firmada 40×60',
      descriptionPlaceholder: 'Técnica, medidas, materiales, edición o tiraje, si va con marco, envíos, etc.',
    },
    cityPlaceholder: 'Ej. Montevideo',
    events: {
      title: 'Ferias y muestras',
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

const CONFIGS: Record<TenantId, SiteConfig> = { 'todomotor-uy': TODOMOTOR, 'nauti-uy': NAUTI, 'cuadra-uy': CUADRA }

export const SITE_CONFIG: SiteConfig = CONFIGS[TENANT_ID]

export const IS_NAUTI = SITE_CONFIG.brand === 'nauti'
export const IS_CUADRA = SITE_CONFIG.brand === 'cuadra'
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
