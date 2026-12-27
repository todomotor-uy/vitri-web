/** Where a bookable service happens (the API's offering `modality`). */
export type Modality = 'in_person' | 'at_home' | 'online'

export const DEFAULT_MODALITY: Modality = 'in_person'

export const MODALITIES: Modality[] = ['in_person', 'at_home', 'online']

export const MODALITY_LABELS: Record<Modality, string> = {
  in_person: 'En local',
  at_home: 'A domicilio',
  online: 'Online',
}

export function isModality(value: unknown): value is Modality {
  return MODALITIES.includes(value as Modality)
}
