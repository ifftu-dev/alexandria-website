/**
 * The check before running: the page loads the verifier module and its trust
 * inputs only when their bytes match the hashes built into the page. Fetch and
 * the module import are replaced, so these run without the real module.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { VERIFIER_FILES, VerifierLoadError, loadVerifierModule } from '../composables/useVerifierModule.ts'

const BYTES = {
  'alexandria_verify_wasm.js': 'export default async function init() {}',
  'alexandria_verify_wasm_bg.wasm': '\0asm\x01\0\0\0',
  'trust.json': '{"attestation":[]}',
}
const sha256 = text => createHash('sha256').update(text).digest('hex')
const EXPECTED = Object.fromEntries(Object.entries(BYTES).map(([name, body]) => [name, sha256(body)]))

let n = 0
/** A fresh base per test, since loads are shared per base. */
const base = () => `https://verify.example/t${++n}/verifier/`

/** A fetch serving `files` (name -> body) under any base; a missing name answers 404. */
function serve(files = BYTES) {
  const seen = []
  const fetch = async (input) => {
    const url = String(input)
    seen.push(url)
    const name = url.slice(url.lastIndexOf('/') + 1)
    return name in files ? new Response(files[name]) : new Response('missing', { status: 404 })
  }
  return { fetch, seen }
}

/** A stand-in for the wasm-bindgen glue that records what init was given. */
function glue() {
  const calls = { init: [], imported: [] }
  const importModule = async (url) => {
    calls.imported.push(url)
    return {
      default: async (options) => { calls.init.push(options) },
      inspect: () => '{"kind":"credentials","credentials":[],"dnsNames":[]}',
      verify: () => '{"kind":"credentials","credentials":[]}',
    }
  }
  return { calls, importModule }
}

test('matching bytes load, and the module runs the very bytes that were checked', async () => {
  const { fetch, seen } = serve()
  const { calls, importModule } = glue()
  const at = base()
  const verifier = await loadVerifierModule({ base: at, expected: EXPECTED, fetch, importModule })
  assert.equal(verifier.trust, BYTES['trust.json'])
  assert.equal(typeof verifier.inspect, 'function')
  assert.deepEqual(seen.sort(), VERIFIER_FILES.map(f => `${at}${f}`).sort())
  assert.deepEqual(calls.imported, [`${at}alexandria_verify_wasm.js`])
  const wasm = calls.init[0]?.module_or_path
  assert.ok(wasm instanceof Uint8Array, 'init is handed the checked bytes, not a URL to fetch again')
  assert.equal(Buffer.from(wasm).toString('latin1'), BYTES['alexandria_verify_wasm_bg.wasm'])
  assert.equal(verifier, await loadVerifierModule({ base: at, expected: EXPECTED, fetch, importModule }), 'loaded once and shared')
})

for (const name of VERIFIER_FILES) {
  test(`a changed ${name} ends with no verifier and imports nothing`, async () => {
    const { fetch } = serve({ ...BYTES, [name]: `${BYTES[name]} ` })
    const { calls, importModule } = glue()
    await assert.rejects(
      loadVerifierModule({ base: base(), expected: EXPECTED, fetch, importModule }),
      err => err instanceof VerifierLoadError && err.message.includes(name),
    )
    assert.deepEqual(calls.imported, [])
  })
}

test('a failed fetch ends with no verifier', async () => {
  const missing = { ...BYTES }
  delete missing['trust.json']
  const { calls, importModule } = glue()
  await assert.rejects(
    loadVerifierModule({ base: base(), expected: EXPECTED, fetch: serve(missing).fetch, importModule }),
    err => err instanceof VerifierLoadError && /trust\.json/.test(err.message),
  )
  await assert.rejects(
    loadVerifierModule({ base: base(), expected: EXPECTED, fetch: async () => { throw new TypeError('offline') }, importModule }),
    VerifierLoadError,
  )
  assert.deepEqual(calls.imported, [])
})

test('a page built without hashes loads nothing', async () => {
  const { fetch } = serve()
  const { calls, importModule } = glue()
  await assert.rejects(loadVerifierModule({ base: base(), expected: null, fetch, importModule }), VerifierLoadError)
  const partial = { ...EXPECTED }
  delete partial['trust.json']
  await assert.rejects(loadVerifierModule({ base: base(), expected: partial, fetch, importModule }), /trust\.json/)
  assert.deepEqual(calls.imported, [])
})

test('a failed load is retried on the next call', async () => {
  const at = base()
  const { importModule } = glue()
  await assert.rejects(loadVerifierModule({ base: at, expected: EXPECTED, fetch: async () => { throw new TypeError('offline') }, importModule }))
  const verifier = await loadVerifierModule({ base: at, expected: EXPECTED, fetch: serve().fetch, importModule })
  assert.equal(verifier.trust, BYTES['trust.json'])
})
