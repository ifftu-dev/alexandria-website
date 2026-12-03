/**
 * Lazy loader for the browser build of the reference verifier.
 *
 * scripts/fetch-verifier.mjs unpacks the pinned release archive into
 * `public/verifier/`, served at `/verifier/`, and records the SHA-256 of each
 * file the page runs in `verifier.build.json`, which the build compiles into
 * the page (utils/verifierBuild.ts). Before running anything, the loader
 * fetches the module, its glue and `trust.json`, hashes them and compares with
 * those hashes. A mismatch, a missing hash or a failed fetch ends in a
 * `VerifierLoadError` and no module: the page then gives no answer. This
 * catches a half-finished or stale deployment; it does not make the page
 * independent of the host that serves it (docs/verify-guarantees.md).
 *
 * The WebAssembly is instantiated from the checked bytes, and `trust` is the
 * checked text. The glue is imported by URL right after its bytes were
 * checked, since the page's policy allows scripts only from its own origin.
 *
 * Only /verify may call this: its policy is the one that allows
 * `'wasm-unsafe-eval'` (nuxt.config.ts), and every other page's policy refuses
 * the module.
 *
 * The calls are the wrapper's own: JSON strings in, JSON strings out. `trust`
 * is the raw `trust.json` from the same archive, ready to pass to `verify`.
 */
export interface VerifierModule {
  /** `{kind, credentials, dnsNames}` as JSON. */
  inspect: (input: string) => string
  /** One entry per credential as JSON; `now` is RFC 3339. */
  verify: (input: string, now: string, dnsAnswers?: string | null, trust?: string | null) => string
  /** The attestation trust inputs the archive shipped, as JSON text. */
  trust: string
}

/** The files the page runs, each checked against its built-in hash. */
export const VERIFIER_FILES = ['alexandria_verify_wasm.js', 'alexandria_verify_wasm_bg.wasm', 'trust.json'] as const

/** The JavaScript glue, imported to run the module. */
export const VERIFIER_GLUE = VERIFIER_FILES[0]

/** The SHA-256 (lowercase hex) of each of VERIFIER_FILES. */
export type VerifierHashes = Readonly<Record<string, string>>

/** The verifier could not be loaded as built; the page shows no verdict. */
export class VerifierLoadError extends Error {
  override name = 'VerifierLoadError'
}

interface Glue {
  default: (init?: { module_or_path?: BufferSource | string | URL }) => Promise<unknown>
  inspect: VerifierModule['inspect']
  verify: VerifierModule['verify']
}

function isGlue(value: unknown): value is Glue {
  if (typeof value !== 'object' || value === null) return false
  const m = value as Record<string, unknown>
  return typeof m.default === 'function' && typeof m.inspect === 'function' && typeof m.verify === 'function'
}

/** Lowercase hex SHA-256 of `bytes`. */
export async function sha256Hex(bytes: BufferSource): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')
}

export const VERIFIER_BASE = '/verifier/'

type Fetch = (input: string) => Promise<Response>

export interface LoadOptions {
  /** Where the files are served; defaults to `/verifier/`. */
  base?: string
  /** The hashes built into the page; `null` when the build recorded none. */
  expected: VerifierHashes | null
  fetch?: Fetch
  /** Imports the glue; replaced in tests. */
  importModule?: (url: string) => Promise<unknown>
}

async function fetchChecked(url: URL, name: string, expected: VerifierHashes, fetch: Fetch): Promise<Uint8Array<ArrayBuffer>> {
  const want = expected[name]
  if (!want) throw new VerifierLoadError(`the page carries no hash for ${name}`)
  let res: Response
  try { res = await fetch(url.href) }
  catch (error) { throw new VerifierLoadError(`${name} did not load: ${String(error)}`) }
  if (!res.ok) throw new VerifierLoadError(`${name} answered ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  const got = await sha256Hex(bytes)
  if (got !== want) throw new VerifierLoadError(`${name} is not the file this page was built with (sha256 ${got}, expected ${want})`)
  return bytes
}

const loaded = new Map<string, Promise<VerifierModule>>()

/** Check, then compile and instantiate once per base URL; later calls share the promise. */
export function loadVerifierModule({
  base = VERIFIER_BASE,
  expected,
  fetch = url => globalThis.fetch(url),
  importModule = url => import(/* @vite-ignore */ url),
}: LoadOptions): Promise<VerifierModule> {
  let pending = loaded.get(base)
  if (!pending) {
    pending = (async () => {
      if (!expected) throw new VerifierLoadError('the page was built without the verifier\'s hashes')
      const root = new URL(base, globalThis.location?.href)
      const [, wasm, trust] = await Promise.all(
        VERIFIER_FILES.map(name => fetchChecked(new URL(name, root), name, expected, fetch)),
      )
      const glue: unknown = await importModule(new URL(VERIFIER_GLUE, root).href)
      if (!isGlue(glue)) throw new VerifierLoadError('the verifier module does not export inspect, verify and init')
      await glue.default({ module_or_path: wasm! })
      return { inspect: glue.inspect, verify: glue.verify, trust: new TextDecoder().decode(trust) }
    })()
    // A failed load (offline, refused by policy) may be retried by calling again.
    pending.catch(() => loaded.delete(base))
    loaded.set(base, pending)
  }
  return pending
}
