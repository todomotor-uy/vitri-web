/**
 * The options of /estimar's "Barrio" select, ported from Kasat's barrioGroups.ts.
 * zones.json is a copy of Kasat's GET /api/zones (2026-12-28); the ids are the
 * ones the estimate API knows.
 */
import zones from './zones.json'

export interface Zone {
  id: number
  kind: string
  name: string
  slug: string
  path: string
  display_name: string
}

export interface BarrioGroup {
  department: string
  options: { value: string; label: string }[]
}

export const ZONES: Zone[] = zones

const DEPARTMENT_ORDER = ['Montevideo', 'Canelones', 'Maldonado']

/**
 * Cities and neighborhoods grouped by department. An option carries the short
 * name, unless that name appears twice in the department.
 */
export function groupBarrios(all: Zone[]): BarrioGroup[] {
  const departments = all
    .filter((z) => z.kind === 'admin_area')
    .sort((a, b) => {
      const ia = DEPARTMENT_ORDER.indexOf(a.name)
      const ib = DEPARTMENT_ORDER.indexOf(b.name)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.name.localeCompare(b.name, 'es')
    })
  return departments
    .map((d) => {
      const inDept = all.filter(
        (z) => (z.kind === 'city' || z.kind === 'neighborhood') && z.path.startsWith(`${d.path}/`),
      )
      const counts = new Map<string, number>()
      for (const z of inDept) counts.set(z.name, (counts.get(z.name) ?? 0) + 1)
      const options = inDept
        .map((z) => {
          const whole = z.kind === 'city' && z.name === d.name
          let label = z.name
          if (whole) label = `${d.name} (todo el departamento)`
          else if ((counts.get(z.name) ?? 0) > 1) label = z.display_name
          return { value: String(z.id), label, sort: z.display_name, whole }
        })
        .sort((a, b) => Number(b.whole) - Number(a.whole) || a.sort.localeCompare(b.sort, 'es'))
        .map(({ value, label }) => ({ value, label }))
      return { department: d.name, options }
    })
    .filter((g) => g.options.length > 0)
}

/** The location_id of /estimar?barrio=<slug>, or '' when no neighborhood has it. */
export function barrioIdBySlug(slug: string): string {
  const zone = ZONES.find((z) => z.slug === slug && z.kind === 'neighborhood')
  return zone ? String(zone.id) : ''
}
