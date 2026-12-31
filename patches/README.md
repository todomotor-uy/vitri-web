# Build-time patch to Next 16.1.6

`scripts/patch-next.mjs` edits the installed copy of Next in `node_modules`. This folder holds only this note: there are no `.patch` files.

## What it does

It adds one hook where Next's patched fetch calls the original fetch:

```js
originFetch(input, init)
// becomes
init.vitriRevalidate ? init.vitriRevalidate(originFetch, input, init) : originFetch(input, init)
```

The inserted code is preceded by the `/*vitri-patch-next*/` marker, so running the script again changes nothing.

`serverFetch` (`src/lib/server-fetch.ts`) sets `init.vitriRevalidate`, which lets it retry and time out the fetch Next makes directly.

## Why

When a Data Cache entry is stale, Next revalidates it in the background by calling the original fetch itself, without our signal. That call never comes back through `serverFetch`, so it gets neither its retries nor its timeout. This caused the incident of 2026-12-30.

## Scope

Only `GET` and `HEAD` requests made through `serverFetch` on the server. Other fetches, other methods and browser code behave as before.

- Background revalidation: the hook retries, with a timeout on each attempt.
- Foreground revalidation (static regeneration): `serverFetch` is still waiting and retries by itself; the hook only puts the timeout back.

## Files it touches

The list is `TARGETS` in `scripts/patch-next.mjs`, relative to `node_modules/next/`:

- `dist/server/lib/patch-fetch.js`
- `dist/esm/server/lib/patch-fetch.js`
- `dist/compiled/next-server/app-route.runtime.prod.js`
- `dist/compiled/next-server/app-route.runtime.dev.js`
- `dist/compiled/next-server/app-route-turbo.runtime.prod.js`
- `dist/compiled/next-server/app-route-turbo.runtime.dev.js`
- `dist/compiled/next-server/app-route-experimental.runtime.prod.js`
- `dist/compiled/next-server/app-route-experimental.runtime.dev.js`
- `dist/compiled/next-server/app-route-turbo-experimental.runtime.prod.js`
- `dist/compiled/next-server/app-route-turbo-experimental.runtime.dev.js`

## How it is applied

| When | Command | If the patch cannot be applied |
|---|---|---|
| `npm install` (`postinstall`) | `node scripts/patch-next.mjs --warn` | prints the error, install continues |
| `npm run dev` | `node scripts/patch-next.mjs && next dev` | fails |
| `npm run build` | `node scripts/patch-next.mjs && next build` | fails |
| `npm test` | `node scripts/patch-next.mjs && vitest run` | fails |

It fails if the installed Next is not 16.1.6, a target file cannot be read, or a file's code is not what the patch expects. No file is patched unless all of them pass.

Calling `next build`, `next dev` or `vitest` directly (for example with `npx`) skips the script. An unpatched Next ignores the hook without any error, so always build through `npm run build`.

## Changing the Next version

**Every version bump, patch releases included, requires reviewing and re-porting this patch.** Changing only `NEXT_VERSION` is not enough.

1. Set the new exact version of `next` in `package.json` and install. The `postinstall` warning is expected.
2. In the new `dist/server/lib/patch-fetch.js`, check how stale entries are revalidated: whether Next still calls the original fetch directly and still removes the `signal` to do it. If Next now covers retries and timeout itself, consider removing the patch.
3. Find every copy of that code under `node_modules/next/dist` (for example `grep -rlE "fetchType: ?.origin" node_modules/next/dist`) and update `TARGETS`.
4. Update `ORIGIN_CALL`, `SIGNAL_STRIPPED` and `NEXT_VERSION` in the script, the sample code in `src/lib/patch-next.test.ts`, and this note.
5. Run `node scripts/patch-next.mjs`, then `npm test` (`src/lib/server-fetch.revalidate.test.ts` exercises the installed Next) and `npm run build`.
