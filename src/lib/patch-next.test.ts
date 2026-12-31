// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MARKER, NEXT_VERSION, patchNext, patchSource, TARGETS } from '../../scripts/patch-next.mjs'

/** The origin call as Next 16.1.6 ships it, readable and minified. */
const SOURCE = `init = { ...otherInput, signal: isStale ? undefined : signal };
const clonedInit = { ...init, next: { fetchType: 'origin', fetchIdx } };
return originFetch(input, clonedInit).then(async (res)=>res)`
const MINIFIED =
  'a={...i,signal:t?void 0:n}}let u={...a,next:{...a.next,fetchType:"origin",fetchIdx:F}};return e(n,u).then(async e=>e)'

describe('patchSource', () => {
  it.each([
    [
      SOURCE,
      '(clonedInit.vitriRevalidate?clonedInit.vitriRevalidate(originFetch,input,clonedInit):originFetch(input,clonedInit)).then(',
    ],
    [MINIFIED, '(u.vitriRevalidate?u.vitriRevalidate(e,n,u):e(n,u)).then('],
  ])('adds the hook once', (source, expected) => {
    const patched = patchSource(source, 'file')
    expect(patched).toContain(MARKER + expected)
    expect(patchSource(patched, 'file')).toBe(patched)
  })

  it('refuses code it does not recognise', () => {
    expect(() => patchSource('return somethingElse()', 'file')).toThrow('not the code')
    expect(() => patchSource(SOURCE.replace('isStale ? undefined : signal', 'signal'), 'file')).toThrow('not the code')
  })
})

describe('patchNext', () => {
  let dir: string
  const at = (target: string) => path.join(dir, target)
  const contents = () => TARGETS.map((target) => readFileSync(at(target), 'utf8'))

  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'patch-next-'))
    writeFileSync(at('package.json'), JSON.stringify({ version: NEXT_VERSION }))
    for (const target of TARGETS) {
      mkdirSync(path.dirname(at(target)), { recursive: true })
      writeFileSync(at(target), SOURCE)
    }
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('patches every copy, and nothing the second time', () => {
    expect(patchNext(dir)).toBe(TARGETS.length)
    const once = contents()
    expect(patchNext(dir)).toBe(0)
    expect(contents()).toEqual(once)
  })

  it('writes nothing if one copy does not match', () => {
    const last = TARGETS[TARGETS.length - 1]
    writeFileSync(at(last), 'changed')
    expect(() => patchNext(dir)).toThrow(last)
    expect(readFileSync(at(TARGETS[0]), 'utf8')).toBe(SOURCE)
  })

  it('names a missing target and writes nothing', () => {
    const last = TARGETS[TARGETS.length - 1]
    rmSync(at(last))
    expect(() => patchNext(dir)).toThrow(`Patch target ${last} could not be read`)
    expect(readFileSync(at(TARGETS[0]), 'utf8')).toBe(SOURCE)
  })

  it('refuses another version of Next', () => {
    writeFileSync(at('package.json'), JSON.stringify({ version: '16.2.0' }))
    expect(() => patchNext(dir)).toThrow('16.2.0')
  })
})
