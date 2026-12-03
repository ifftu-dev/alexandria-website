/**
 * How the verifier file you keep carries the verifier, and how its page reads
 * it back.
 *
 * scripts/kept-file.mjs writes one data block into the file:
 *
 *   <script type="application/json" id="alexandria-verifier-files">
 *     {"listHash": "<sha256 of the release's build-files.json>" | null,
 *      "files": {"<name>": "<base64>", ...}}
 *   </script>
 *
 * holding the verifier's JavaScript glue, its WebAssembly and `trust.json`, and
 * the hash of the file list of the verifier site built from the same commit.
 * The browser does not run a data block, so it needs no place in the policy.
 *
 * keptVerifySource hands those bytes to the same loader the site uses
 * (composables/useVerifierModule.ts), so they are checked against the hashes
 * compiled into the page before anything runs. The glue is then run from the
 * checked bytes through a blob URL, and the WebAssembly is instantiated from
 * them. Nothing is fetched.
 */
import { loadVerifierModule } from '../../composables/useVerifierModule.ts'
import type { VerifierHashes } from '../../composables/useVerifierModule.ts'
import type { VerifySource } from '../../utils/verifySource.ts'

export const EMBEDDED_ID = 'alexandria-verifier-files'

export interface Embedded {
  listHash: string | null
  files: Map<string, Uint8Array<ArrayBuffer>>
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/** The data block's text, decoded. Throws on anything but the format above. */
export function decodeEmbedded(json: string): Embedded {
  const data: unknown = JSON.parse(json)
  if (typeof data !== 'object' || data === null) throw new Error('the verifier data block is not an object')
  const { listHash, files } = data as { listHash?: unknown, files?: unknown }
  if (listHash !== null && typeof listHash !== 'string') throw new Error('the verifier data block has no list hash')
  if (typeof files !== 'object' || files === null) throw new Error('the verifier data block has no files')
  const decoded = new Map<string, Uint8Array<ArrayBuffer>>()
  for (const [name, value] of Object.entries(files)) {
    if (typeof value !== 'string') throw new Error(`the verifier data block holds no bytes for ${name}`)
    decoded.set(name, fromBase64(value))
  }
  return { listHash, files: decoded }
}

/** The data block in `doc`, or null when it is missing or unreadable. */
export function readEmbedded(doc: Document): Embedded | null {
  const text = doc.getElementById(EMBEDDED_ID)?.textContent
  if (!text) return null
  try { return decodeEmbedded(text) }
  catch { return null }
}

/** Runs the glue from its bytes: a module script made from a blob URL. */
export async function importFromBytes(code: Uint8Array<ArrayBuffer>): Promise<unknown> {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  try { return await import(/* @vite-ignore */ url) }
  finally { URL.revokeObjectURL(url) }
}

export interface KeptSourceOptions {
  /**
   * A name for the files, never fetched; the loader caches by it, so tests
   * give each source its own.
   */
  base?: string
  embedded: Embedded | null
  /** The hashes compiled into the page (utils/verifierBuild.ts). */
  expected: VerifierHashes | null
  sample: unknown
  importGlue?: (code: Uint8Array<ArrayBuffer>) => Promise<unknown>
}

const GLUE = 'alexandria_verify_wasm.js'

/** Where the kept file's page gets its verifier, list hash and sample: from inside the file. */
export function keptVerifySource({ base = 'kept:/verifier/', embedded, expected, sample, importGlue = importFromBytes }: KeptSourceOptions): VerifySource {
  const serve = async (url: string): Promise<Response> => {
    const name = url.slice(url.lastIndexOf('/') + 1)
    const bytes = embedded?.files.get(name)
    return bytes ? new Response(bytes) : new Response(null, { status: 404 })
  }
  return {
    loadVerifier: () => loadVerifierModule({
      base,
      expected,
      fetch: serve,
      // The loader has already checked these bytes against the page's hash.
      importModule: async () => {
        const glue = embedded?.files.get(GLUE)
        if (!glue) throw new Error(`the file holds no ${GLUE}`)
        return importGlue(glue)
      },
    }),
    listHash: async () => embedded?.listHash ?? null,
    sample: async () => sample,
  }
}
