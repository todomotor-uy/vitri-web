/** Names for the site sections. The ERP's modules bring their own from the API. */
export const PORTAL_MODULES: Record<string, { label: string; description: string }> = {
  news: { label: 'Novedades', description: 'Notas, etiquetas y RSS.' },
  events: { label: 'Eventos', description: 'El calendario de eventos.' },
  classifieds: { label: 'Clasificados', description: 'Avisos de los usuarios.' },
  storefronts: { label: 'Comercios', description: 'Cuentas de negocio con su página.' },
  catalog: { label: 'Catálogo de vehículos', description: 'Fichas, comparador y guía de compra.' },
  ads: { label: 'Publicidad', description: 'Espacios de anuncios.' },
  listing_attributes: { label: 'Atributos de avisos', description: 'Campos propios en formularios y filtros.' },
  notifications: { label: 'Notificaciones', description: 'Correos del sitio a sus usuarios.' },
  seller_location: { label: 'Ubicación de vendedores', description: 'Localidad obligatoria; la dirección no se publica.' },
}

export const POLICIES = [
  { value: 'auto', label: 'Activado para todas las empresas' },
  { value: 'optional', label: 'Cada dueño decide' },
  { value: 'restricted', label: 'Solo las que habilite el portal' },
]
