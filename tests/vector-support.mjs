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
import { createHash, createPrivateKey, sign } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateRawSync, gzipSync } from 'node:zlib'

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

// ---------------------------------------------------------------------------
// Signed status lists for a credential vector's store
// ---------------------------------------------------------------------------
//
// A credential vector supplies its status lists as a `store`, which the
// reference test hands the verifier directly. The browser build takes no
// store: the only status evidence it reads is a bundle's signed lists. So a
// vector with lists in its store goes in as a format 2.0 bundle holding the
// unchanged credential and those lists, signed by the vector's issuer key.
// The vector keys are derived from a label and published on purpose
// (crates/alexandria-verify/tests/vectors.rs, `key`).

/** JCS (RFC 8785) for the plain JSON the vectors hold. */
export function canonicalize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`
  const keys = Object.keys(value).filter(k => value[k] !== undefined).sort()
  return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function base58(bytes) {
  let n = BigInt(`0x${Buffer.from(bytes).toString('hex') || '0'}`)
  let out = ''
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n }
  for (const b of bytes) { if (b !== 0) break; out = `1${out}` }
  return out
}

/** The vectors' deterministic key: the label's bytes repeated to 32. */
function vectorKey(label) {
  const seed = Buffer.alloc(32)
  for (let i = 0; i < 32; i++) seed[i] = label.charCodeAt(i % label.length)
  return createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })
}

/** Sign `document` with eddsa-jcs-2022 as `did`, the way the app signs a credential. */
export function signDataIntegrity(document, label, did, created) {
  const config = {
    '@context': document['@context'],
    type: 'DataIntegrityProof',
    cryptosuite: 'eddsa-jcs-2022',
    created,
    verificationMethod: `${did}#${did.slice('did:key:'.length)}`,
    proofPurpose: 'assertionMethod',
  }
  const { proof: _ignored, ...unsigned } = document
  const sha = text => createHash('sha256').update(text, 'utf8').digest()
  const hashData = Buffer.concat([sha(canonicalize(config)), sha(canonicalize(unsigned))])
  const { '@context': _context, ...proof } = config
  return { ...unsigned, proof: { ...proof, proofValue: `z${base58(sign(null, hashData, vectorKey(label)))}` } }
}

const MIN_BITS = 131072
const LISTS_SIGNED = '2026-05-20T00:00:00Z'

/** The store's hex bitstring as a signed BitstringStatusListCredential. */
function signedList(id, purpose, hex, issuer) {
  const bits = Buffer.alloc(MIN_BITS / 8)
  Buffer.from(hex, 'hex').copy(bits)
  return signDataIntegrity({
    '@context': ['https://www.w3.org/ns/credentials/v2'],
    id,
    type: ['VerifiableCredential', 'BitstringStatusListCredential'],
    issuer,
    validFrom: LISTS_SIGNED,
    credentialSubject: { id: `${id}#list`, type: 'BitstringStatusList', statusPurpose: purpose, encodedList: `u${gzipSync(bits).toString('base64url')}` },
  }, 'vector-issuer', issuer, LISTS_SIGNED)
}

/**
 * What the browser build is given for a credential vector: the bare credential
 * when its store holds no status lists, else a bundle with them signed. Also
 * the status date such a bundle adds to the expected result.
 */
export function inputFor(v) {
  const lists = Object.entries(v.store?.statusLists ?? {})
  if (!lists.length) return { input: JSON.stringify(v.credential), statusValidFrom: undefined }
  const issuer = typeof v.credential.issuer === 'string' ? v.credential.issuer : v.credential.issuer.id
  const entries = [v.credential.credentialStatus].flat()
  const purposeOf = id => entries.find(e => e.statusListCredential === id)?.statusPurpose
  return {
    input: JSON.stringify({
      format_version: 'alexandria-credential-bundle/2.0',
      credentials: [v.credential],
      status_list_credentials: lists.map(([id, hex]) => signedList(id, purposeOf(id), hex, issuer)),
    }),
    statusValidFrom: LISTS_SIGNED,
  }
}
