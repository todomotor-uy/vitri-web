import { afterEach, describe, expect, it, vi } from 'vitest'
import samples from './fixtures/padrones_title_examples.json'
import {
  barrioDisplayName,
  estimarHref,
  fichaIndexable,
  isWave1,
  PADRON_PARAM,
  padronDescription,
  padronTitle,
  titleCase,
  WAVE1_BARRIOS,
} from './padrones'
import { kasatRobots, kasatUrl } from './seo'

afterEach(() => vi.unstubAllEnvs())

const ine = (barrio: string) => Object.keys(WAVE1_BARRIOS).find((k) => WAVE1_BARRIOS[k] === barrio)!

describe('title ladder', () => {
  it.each(samples.examples)('padrón $padron takes step $step', (s) => {
    const got = padronTitle({ padron: s.padron, barrio_ine: ine(s.barrio), primary_address: s.primary_address })
    expect(got).toEqual({ title: s.title, step: s.step })
    expect(got.title.length).toBe(s.length)
    expect(got.title.length).toBeLessThan(65)
  })

  it.each(samples.without_address)('padrón $padron without an address starts at step 3', (s) => {
    const got = padronTitle({ padron: s.padron, barrio_ine: ine(s.barrio), primary_address: null })
    expect([3, 4]).toContain(got.step)
    expect(got.title.length).toBeLessThan(65)
  })

  it('stays under 65 for the longest Wave 1 inputs', () => {
    for (const barrio_ine of Object.keys(WAVE1_BARRIOS)) {
      expect(padronTitle({ padron: 999999, barrio_ine, primary_address: null }).title.length).toBeLessThan(65)
    }
  })

  it('writes addresses and barrios in title case', () => {
    expect(titleCase('9 DE ABRIL 1615')).toBe('9 de Abril 1615')
    expect(titleCase('AV BRASIL 2851 A')).toBe('Av Brasil 2851 A')
    expect(barrioDisplayName('PQUE BATLLE VILLA DOLORES')).toBe('Parque Batlle')
    expect(barrioDisplayName('CIUDAD VIEJA')).toBe('Ciudad Vieja')
    expect(barrioDisplayName(null)).toBe('')
  })

  it('uses the description template, within 165 characters', () => {
    expect(padronDescription({ padron: 434, barrio_ine: 'CORDON' })).toBe(
      'Consultá el padrón 434 en Cordón, Montevideo: régimen, superficie, año de construcción, unidades PH y permisos de obra aprobados. Datos abiertos DNC e IM.',
    )
    expect(padronDescription({ padron: 999999, barrio_ine: 'PUNTA CARRETAS' }).length).toBeLessThanOrEqual(165)
  })

  it('accepts 1 to 9 digits only', () => {
    expect(['1', '123456789'].every((p) => PADRON_PARAM.test(p))).toBe(true)
    expect(['', 'a', '-1', '1.5', '1234567890', '4a'].some((p) => PADRON_PARAM.test(p))).toBe(false)
  })
})

describe('Wave 1', () => {
  const f = (barrio_ine: string | null, regime: string, permit_count: number) => ({ barrio_ine, regime, permit_count })

  it('is PH or a permit, inside the seven barrios', () => {
    for (const barrio of Object.keys(WAVE1_BARRIOS)) {
      expect(isWave1(f(barrio, 'PH', 0))).toBe(true)
      expect(isWave1(f(barrio, 'CO', 1))).toBe(true)
      expect(isWave1(f(barrio, 'CO', 0))).toBe(false)
    }
    expect(Object.keys(WAVE1_BARRIOS)).toHaveLength(7)
    expect(isWave1(f('PQUE BATLLE VILLA DOLORES', 'PH', 0))).toBe(true)
    expect(isWave1(f('PALERMO', 'PH', 5))).toBe(false)
    expect(isWave1(f('toString', 'PH', 5))).toBe(false)
    expect(isWave1(f(null, 'PH', 5))).toBe(false)
  })

  it('indexes only the cohort, and only with the flag on', () => {
    expect(fichaIndexable(f('POCITOS', 'PH', 0))).toBe(false)
    expect(kasatRobots(true)).toEqual({ index: false, follow: true })
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', '1')
    expect(fichaIndexable(f('POCITOS', 'PH', 0))).toBe(true)
    expect(fichaIndexable(f('POCITOS', 'CO', 0))).toBe(false)
    expect(kasatRobots(true)).toEqual({ index: true, follow: true })
    expect(kasatRobots(false)).toEqual({ index: false, follow: true })
  })

  it('puts canonicals on kasat.uy whatever the site URL is', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://kasat-uy.vercel.app')
    expect(kasatUrl('/padrones/montevideo/434')).toBe('https://kasat.uy/padrones/montevideo/434')
  })
})

describe('estimarHref', () => {
  const f = { barrio_ine: 'CORDON', barrio_slug: 'cordon', built_m2: 120, regime: 'CO' }

  it('prefills barrio and m²', () => {
    expect(estimarHref(f)).toBe('/estimar?barrio=cordon&m2=120')
    expect(estimarHref({ ...f, barrio_ine: 'PQUE BATLLE VILLA DOLORES', barrio_slug: null })).toBe(
      '/estimar?barrio=parque-batlle&m2=120',
    )
  })

  it('leaves out what it does not know, and a PH building’s area', () => {
    expect(estimarHref({ ...f, regime: 'PH' })).toBe('/estimar?barrio=cordon')
    expect(estimarHref({ barrio_ine: null, barrio_slug: null, built_m2: null, regime: 'CO' })).toBe('/estimar')
  })
})
