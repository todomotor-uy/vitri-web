/** Figures grouped by hand, so they do not depend on the ICU of Node or the browser. */
export function integer(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export const perM2 = (value: number) => `USD ${integer(value)}/m²`

export const squareMetres = (value: number | null | undefined) => (value == null ? '—' : `${integer(value)} m²`)

export const regimeLabel = (regime: string) =>
  regime === 'PH' ? 'Propiedad horizontal' : regime === 'CO' ? 'Común' : regime
