/**
 * Lazy loader for the browser build of the reference verifier.
 *
 * scripts/fetch-verifier.mjs unpacks the pinned release archive into
 * `public/verifier/`, served at `/verifier/`. Only /verify may call this: its
 * policy is the one that allows `'wasm-unsafe-eval'` (nuxt.config.ts), and
 * every other page's policy refuses the module.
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

interface Glue {
  default: (init?: { module_or_path?: string | URL }) => Promise<unknown>
  inspect: VerifierModule['inspect']
  verify: VerifierModule['verify']
}

function isGlue(value: unknown): value is Glue {
  if (typeof value !== 'object' || value === null) return false
  const m = value as Record<string, unknown>
  return typeof m.default === 'function' && typeof m.inspect === 'function' && typeof m.verify === 'function'
}

export const VERIFIER_BASE = '/verifier/'

const loaded = new Map<string, Promise<VerifierModule>>()

/** Fetch, compile and instantiate once per base URL; later calls share the promise. */
export function loadVerifierModule(base: string = VERIFIER_BASE): Promise<VerifierModule> {
  let pending = loaded.get(base)
  if (!pending) {
    pending = (async () => {
      const glueUrl = new URL('alexandria_verify_wasm.js', new URL(base, globalThis.location?.href)).href
      const glue: unknown = await import(/* @vite-ignore */ glueUrl)
      if (!isGlue(glue)) throw new Error('the verifier module does not export inspect, verify and init')
      const wasmUrl = new URL('alexandria_verify_wasm_bg.wasm', glueUrl)
      const [, trustRes] = await Promise.all([
        glue.default({ module_or_path: wasmUrl }),
        fetch(new URL('trust.json', glueUrl)),
      ])
      if (!trustRes.ok) throw new Error(`trust.json answered ${trustRes.status}`)
      return { inspect: glue.inspect, verify: glue.verify, trust: await trustRes.text() }
    })()
    // A failed load (offline, refused by policy) may be retried by calling again.
    pending.catch(() => loaded.delete(base))
    loaded.set(base, pending)
  }
  return pending
}

export function useVerifierModule() {
  return { load: loadVerifierModule }
}
