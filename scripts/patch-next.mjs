/**
 * Adds one hook to Next's patched fetch, so that src/lib/server-fetch.ts can
 * retry the revalidation of a stale Data Cache entry. Next does that by calling
 * the original fetch directly, which no application code can wrap in time.
 *
 * The only change, where Next calls the original fetch:
 *
 *   originFetch(input, init)
 *   -> init.vitriRevalidate ? init.vitriRevalidate(originFetch, input, init) : originFetch(input, init)
 *
 * Runs before `dev`, `build` and `test`, and on postinstall (`--warn`, so an
 * install that changes Next is not blocked; the build still is). Safe to repeat.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const NEXT_VERSION = '16.1.6'
export const HOOK = 'vitriRevalidate'
export const MARKER = '/*vitri-patch-next*/'

/** Every copy of patch-fetch in Next: the two bundled into our chunks, and the route handler runtimes. */
export const TARGETS = [
  'dist/server/lib/patch-fetch.js',
  'dist/esm/server/lib/patch-fetch.js',
  ...['', '-turbo', '-experimental', '-turbo-experimental'].flatMap((flavour) =>
    ['prod', 'dev'].map((mode) => `dist/compiled/next-server/app-route${flavour}.runtime.${mode}.js`)
  ),
]

/** The origin call, in source, compiled and minified form: it follows the `fetchType: 'origin'` init. */
const ORIGIN_CALL =
  /(fetchType:\s*["']origin["'],\s*fetchIdx(?::\s*[\w$]+)?\s*\}\s*\};\s*return\s+)([\w$]+)\(([\w$]+),\s*([\w$]+)\)(?=\.then\()/g
/** The hook tells a revalidation apart by Next removing the signal. */
const SIGNAL_STRIPPED = /signal:\s*[\w$]+\s*\?\s*(?:undefined|void 0)\s*:\s*[\w$]+/

export function patchSource(source, label) {
  if (source.includes(MARKER)) return source
  const found = source.match(ORIGIN_CALL)?.length ?? 0
  if (found !== 1 || !SIGNAL_STRIPPED.test(source)) {
    throw new Error(
      `${label} is not the code this patch was written for (origin calls found: ${found}). ` +
        'Check scripts/patch-next.mjs against this version of Next.'
    )
  }
  return source.replace(
    ORIGIN_CALL,
    (_, before, fetcher, input, init) =>
      `${before}${MARKER}(${init}.${HOOK}?${init}.${HOOK}(${fetcher},${input},${init}):${fetcher}(${input},${init}))`
  )
}

/** Patches the Next installed at `nextDir`. Nothing is written unless every file matches. */
export function patchNext(nextDir) {
  const { version } = JSON.parse(readFileSync(path.join(nextDir, 'package.json'), 'utf8'))
  if (version !== NEXT_VERSION) {
    throw new Error(`Next ${version} is installed, but scripts/patch-next.mjs was written for ${NEXT_VERSION}.`)
  }

  const changes = TARGETS.flatMap((target) => {
    const file = path.join(nextDir, target)
    let source
    try {
      source = readFileSync(file, 'utf8')
    } catch (error) {
      throw new Error(
        `Patch target ${target} could not be read from Next ${version} (${error.code}). See patches/README.md.`,
        { cause: error }
      )
    }
    const patched = patchSource(source, target)
    return patched === source ? [] : [{ file, patched }]
  })
  for (const { file, patched } of changes) {
    writeFileSync(`${file}.tmp`, patched)
    renameSync(`${file}.tmp`, file)
  }
  return changes.length
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const count = patchNext(fileURLToPath(new URL('../node_modules/next', import.meta.url)))
    console.log(`[patch-next] ${count ? `patched ${count} files` : 'already patched'}`)
  } catch (error) {
    console.error(`[patch-next] ${error.message}`)
    if (!process.argv.includes('--warn')) process.exit(1)
  }
}
