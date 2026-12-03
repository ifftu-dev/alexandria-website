/**
 * One check on /verify: read the input, look up the organisations it names,
 * verify, and word each result.
 *
 * The only request to another origin the page makes is here: a TXT lookup for
 * each name the verifier asks for, to Cloudflare's DNS-over-HTTPS resolver (the
 * operator the app's own lookup falls back to), and only when a credential
 * names an organisation. Lookups run in parallel with a five-second limit each.
 * A failed or timed-out lookup is passed on as `null`, which changes the
 * provenance line and never the verdict. The resolver learns the domain; the
 * credential and the holder stay in the page.
 *
 * Pure apart from the `fetch` it is given, so tests stub the resolver.
 */
import type { VerifierModule } from '../composables/useVerifierModule.ts'
import { DOH_ORIGIN } from './resolver.ts'
import { refusalMessage, verdictView } from './verdict.ts'
import type { CredentialOutcome, VerdictView } from './verdict.ts'

/** On DOH_ORIGIN, which every verify page policy allows (utils/resolver.ts). */
export const RESOLVER = `${DOH_ORIGIN}/dns-query`
export const LOOKUP_TIMEOUT_MS = 5000

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

export interface LookupOptions {
  fetch: Fetch
  timeoutMs?: number
}

/**
 * One TXT record from a DoH JSON `data` field. The resolver keeps the record's
 * presentation form: each character-string quoted, a long record split into
 * several (`"a" "b"`), with `\"`, `\\` and `\DDD` escapes, where `\DDD` is
 * one byte in decimal. Unquote and join, collecting bytes and decoding them
 * as UTF-8 at the end, so a character whose bytes are escaped (or split
 * between two strings) comes through whole.
 */
export function txtRecord(data: string): string {
  if (!data.trimStart().startsWith('"')) return data
  const utf8 = new TextEncoder()
  const bytes: number[] = []
  const text = (chunk: string) => { for (const b of utf8.encode(chunk)) bytes.push(b) }
  let quoted = false
  for (let i = 0; i < data.length; i++) {
    const c = data[i]!
    if (c === '"') { quoted = !quoted; continue }
    if (!quoted) continue
    if (c === '\\') {
      const digits = data.slice(i + 1, i + 4)
      if (/^\d{3}$/.test(digits) && Number(digits) < 256) { bytes.push(Number(digits)); i += 3 }
      else if (i + 1 < data.length) { text(data[i + 1]!); i += 1 }
      continue
    }
    // Keep a surrogate pair together so it encodes as one character.
    const code = c.charCodeAt(0)
    if (code >= 0xD800 && code < 0xDC00 && i + 1 < data.length) { text(c + data[i + 1]); i += 1 }
    else text(c)
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

interface DohAnswer { type?: unknown, data?: unknown }

/**
 * The TXT records at `name`, `[]` when the name has none, or `null` when the
 * lookup failed or took longer than the limit.
 */
export async function lookupTxt(name: string, { fetch, timeoutMs = LOOKUP_TIMEOUT_MS }: LookupOptions): Promise<string[] | null> {
  const abort = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<null>((resolve) => {
    timer = setTimeout(() => { abort.abort(); resolve(null) }, timeoutMs)
  })
  const lookup = (async (): Promise<string[] | null> => {
    const res = await fetch(`${RESOLVER}?name=${encodeURIComponent(name)}&type=TXT`, {
      headers: { accept: 'application/dns-json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: abort.signal,
    })
    if (!res.ok) return null
    const body: unknown = await res.json()
    if (typeof body !== 'object' || body === null) return null
    const { Status, Answer } = body as { Status?: unknown, Answer?: unknown }
    if (Status === 3) return [] // NXDOMAIN: the domain answered, and publishes nothing there
    if (Status !== 0) return null
    if (!Array.isArray(Answer)) return []
    return (Answer as DohAnswer[])
      .filter(a => a.type === 16 && typeof a.data === 'string')
      .map(a => txtRecord(a.data as string))
  })().catch(() => null)
  try {
    return await Promise.race([lookup, timedOut])
  }
  finally {
    clearTimeout(timer)
  }
}

export type CheckResult =
  | { ok: false, message: string }
  | {
      ok: true
      /** What the input was: `share_link`, `bundle`, `credential` or `credentials`. */
      kind: string
      /** The DNS names looked up. */
      lookups: string[]
      outcomes: CredentialOutcome[]
      views: VerdictView[]
    }

export interface CheckOptions extends LookupOptions {
  verifier: VerifierModule
  now?: Date
}

function parse<T>(json: string): T {
  return JSON.parse(json) as T
}

/** Check `input` (a share link or its fragment, a share file, a credential or an array of them). */
export async function checkCredential(input: string, { verifier, now = new Date(), ...lookup }: CheckOptions): Promise<CheckResult> {
  let names: string[]
  try {
    names = parse<{ dnsNames: string[] }>(verifier.inspect(input)).dnsNames
  }
  catch (error) {
    return { ok: false, message: refusalMessage(error) }
  }
  const found = await Promise.all(names.map(name => lookupTxt(name, lookup)))
  const answers = Object.fromEntries(names.map((name, i) => [name, found[i]]))
  try {
    const { kind, credentials } = parse<{ kind: string, credentials: CredentialOutcome[] }>(
      verifier.verify(input, now.toISOString(), JSON.stringify(answers), verifier.trust),
    )
    return { ok: true, kind, lookups: names, outcomes: credentials, views: credentials.map(verdictView) }
  }
  catch (error) {
    return { ok: false, message: refusalMessage(error) }
  }
}
