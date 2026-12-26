/**
 * Shared helpers for the tests that run the browser build of the reference
 * verifier: the conformance vectors, a loader for the module under Node, share
 * links, and the TXT value an organisation publishes.
 *
 * The vectors are a committed copy (tests/fixtures/vectors, see its README).
 * `ALEXANDRIA_VERIFY_VECTORS=<app repo>/crates/alexandria-verify/tests/vectors`
 * reads the app repository's own directory instead, to check the copy has not
 * fallen behind.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const VECTORS = process.env.ALEXANDRIA_VERIFY_VECTORS || join(ROOT, 'tests/fixtures/vectors')
export const VERIFIER_DIR = join(ROOT, 'public/verifier')
export const HAVE_VERIFIER = existsSync(join(VERIFIER_DIR, 'alexandria_verify_wasm_bg.wasm'))
export const NO_VERIFIER = 'no public/verifier: set ALEXANDRIA_VERIFY_WASM_ARCHIVE and run npm run fetch:verifier'

/**
 * The `skip` option for a test that needs the module: false when it is there;
 * the reason to skip when it is not, locally. In CI (`CI=true`) a missing
 * module throws instead, so a broken fetch fails the run rather than skipping
 * the vectors. The CI job that runs before any module can exist sets
 * `ALEXANDRIA_VERIFIER_ABSENT_OK=1`; the job after the fetch does not.
 */
export function skipWithoutVerifier({ present = HAVE_VERIFIER, env = process.env } = {}) {
  if (present) return false
  if (env.CI === 'true' && !env.ALEXANDRIA_VERIFIER_ABSENT_OK) {
    throw new Error(`CI needs the verifier module for these tests: ${NO_VERIFIER}`)
  }
  return NO_VERIFIER
}

/** `[name, vector]` for every numbered vector in `dir` (relative to VECTORS), in order. */
export function vectors(dir = '') {
  const base = join(VECTORS, dir)
  return readdirSync(base)
    .filter(f => /^\d\d-.*\.json$/.test(f))
    .sort()
    .map(f => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(join(base, f), 'utf8'))])
}

export const vector = name => JSON.parse(readFileSync(join(VECTORS, `${name}.json`), 'utf8'))

/**
 * The text of a file the app wrote (tests/fixtures/app-exports), byte for byte.
 * They come from the app's own issue, revoke, share and export-all code, run at
 * 2026-12-24T00:00:00Z on in-memory profiles whose keys are the repeated words
 * `issuer` and `subject`; the keys secure nothing.
 */
export const appExport = name => readFileSync(join(ROOT, 'tests/fixtures/app-exports', `${name}.json`), 'utf8')

/** Import the archive's glue and instantiate it from bytes, as Node cannot fetch file: URLs. */
export async function loadBrowserBuild() {
  const glue = await import(pathToFileURL(join(VERIFIER_DIR, 'alexandria_verify_wasm.js')).href)
  await glue.default({ module_or_path: readFileSync(join(VERIFIER_DIR, 'alexandria_verify_wasm_bg.wasm')) })
  return { inspect: glue.inspect, verify: glue.verify, trust: readFileSync(join(VERIFIER_DIR, 'trust.json'), 'utf8') }
}

/** The fragment a share link carries: `v1.` + base64url of the raw DEFLATE of the file. */
export const shareFragment = file => `v1.${deflateRawSync(Buffer.from(typeof file === 'string' ? file : JSON.stringify(file))).toString('base64url')}`

/** The TXT value an organisation publishes for a descriptor (org::txt_value in the app). */
export const txtValue = descriptor => [`v=alexandria-org1; name=${descriptor.name}`, ...descriptor.keys.map(k => `key=${k}`)].join('; ')


// The app signed these copies of the vector store's status bitmaps. Browser
// verification reads the signed lists carried in the bundle.
const signedStatusLists = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/vectors/signed-status-lists.json'), 'utf8'))

export function inputFor(name, v) {
  if (!Object.keys(v.store?.statusLists ?? {}).length) {
    return { input: JSON.stringify(v.credential), statusValidFrom: undefined }
  }
  const lists = signedStatusLists[name]
  if (!lists) throw new Error(`Missing signed status lists for ${name}`)
  return {
    input: JSON.stringify({
      format_version: 'alexandria-credential-bundle/2.0',
      credentials: [v.credential],
      status_list_credentials: lists,
    }),
    statusValidFrom: lists[0].validFrom,
  }
}
