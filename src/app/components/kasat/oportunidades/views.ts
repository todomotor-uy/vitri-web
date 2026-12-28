/** The preview's stand-in for being signed out, registered or admin/VIP. */
export const VIEWS = [
  { id: 'publica', label: 'Pública (vacía — estado real hoy)' },
  { id: 'muestra', label: 'Pública (muestra 4 picks)' },
  { id: 'registrado', label: 'Registrado' },
  { id: 'admin', label: 'Admin / VIP' },
] as const

export type ViewId = (typeof VIEWS)[number]['id']

/** ?vista=; anything unknown is the public view. */
export function parseView(value: string | string[] | undefined): ViewId {
  return VIEWS.find((v) => v.id === value)?.id ?? 'publica'
}
