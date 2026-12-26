/**
 * The verifier file you keep (scripts/kept-file.mjs, verify-site/kept/): one
 * HTML file holding the verify page, the verifier and its trust inputs, which
 * runs from disk and makes no request to check a share file or a pasted link.
 *
 * These cover the parts that need no browser: how the build folds Vite's
 * output into one file, the policy it carries, and how the page reads the
 * verifier back out of the file. The browser test is tests/e2e-kept.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { assembleKeptFile, embeddedBlock, externalReferences } from '../scripts/kept-file.mjs'
import { inlineScriptHashes, keptFilePolicy } from '../scripts/site-target.mjs'
import { VerifierLoadError } from '../composables/useVerifierModule.ts'
import { EMBEDDED_ID, decodeEmbedded, keptVerifySource } from '../verify-site/kept/embedded.ts'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const bytes = text => new TextEncoder().encode(text)

/** What Vite writes for the kept build: one module, one stylesheet, an icon. */
const VITE_HTML = `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<title>Verify a credential — Alexandria</title>
<script>window.early = 1</script>
<link rel="icon" type="image/svg+xml" href="./assets/icon-AbC.svg">
<script type="module" crossorigin src="./assets/index-XyZ.js"></script>
<link rel="stylesheet" crossorigin href="./assets/index-QrS.css">
</head>
<body><div id="__nuxt"></div></body>
</html>
`
const ASSETS = {
  'assets/index-XyZ.js': 'const tag = "</script>"; console.log(tag)',
  'assets/index-QrS.css': 'body{font-family:x;background:url(data:image/png;base64,AAAA)}',
  'assets/icon-AbC.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
}
const VERIFIER = {
  'alexandria_verify_wasm.js': bytes('export default async function init() {}'),
  'alexandria_verify_wasm_bg.wasm': new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]),
  'trust.json': bytes('{"roots":[]}'),
}
const LIST_HASH = 'ab'.repeat(32)

function assemble(overrides = {}) {
  return assembleKeptFile({
    html: VITE_HTML,
    readAsset: (path) => {
      if (!(path in ASSETS)) throw new Error(`no asset ${path}`)
      return Buffer.from(ASSETS[path])
    },
    verifierFiles: VERIFIER,
    listHash: LIST_HASH,
    ...overrides,
  })
}

test('the policy allows only the file\'s own scripts, the verifier and the DNS resolver', () => {
  assert.equal(
    keptFilePolicy(["'sha256-b'", "'sha256-a'", "'sha256-a'"]),
    "default-src 'none'; script-src 'wasm-unsafe-eval' blob: 'sha256-a' 'sha256-b'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src https://cloudflare-dns.com; manifest-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'",
  )
})

test('the module and stylesheet are inlined, and assets become data URLs', () => {
  const html = assemble()
  assert.doesNotMatch(html, /\.\/assets\//)
  assert.match(html, /<script type="module">const tag = "<\\\/script>"; console\.log\(tag\)<\/script>/)
  assert.match(html, /<style>body\{font-family:x;/)
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml;base64,/)
  assert.deepEqual(externalReferences(html), [])
})

test('the Vue SSR fallback renders the same comment without HTML parser syntax', () => {
  const fallback = 'e.ssrRender=(e,t)=>t(`<!---->`)'
  const html = assemble({ readAsset: path => Buffer.from(path.endsWith('.js') ? fallback : ASSETS[path]) })
  const module = /<script type="module">(.*?)<\/script>/.exec(html)[1]
  assert.doesNotMatch(module, /<!--/)
  const target = {}
  new Function('e', module)(target)
  assert.equal(target.ssrRender(null, value => value), '<!---->')
})

test('the policy is the first thing in the head and names every inline script by hash', () => {
  const html = assemble()
  const meta = /<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)
  assert.ok(meta, 'policy right after the charset')
  const hashes = inlineScriptHashes(html)
  assert.equal(hashes.length, 2, 'the early classic script and the module; not the data block')
  assert.equal(meta[1], keptFilePolicy(hashes))
})

test('the verifier files and the list hash sit in one data block, read back byte for byte', () => {
  const html = assemble()
  const block = new RegExp(`<script type="application/json" id="${EMBEDDED_ID}">([^<]+)</script>`).exec(html)
  assert.ok(block, 'data block present')
  const { listHash, files } = decodeEmbedded(block[1])
  assert.equal(listHash, LIST_HASH)
  assert.deepEqual([...files.keys()].sort(), Object.keys(VERIFIER).sort())
  for (const [name, content] of Object.entries(VERIFIER)) assert.equal(sha256(files.get(name)), sha256(content), name)
  assert.equal(embeddedBlock({ listHash: null, files: {} }), `<script type="application/json" id="${EMBEDDED_ID}">{"listHash":null,"files":{}}</script>`)
})

test('the build refuses an asset it cannot find or anything that would load from elsewhere', () => {
  assert.throws(() => assemble({ html: VITE_HTML.replace('icon-AbC.svg', 'missing.svg') }), /no asset/)
  assert.throws(
    () => assemble({ html: VITE_HTML.replace('</head>', '<script src="https://cdn.example/x.js"></script>\n</head>') }),
    /loads from outside the file: script src="https:\/\/cdn\.example\/x\.js"/,
  )
  assert.throws(() => assemble({ readAsset: path => Buffer.from(path.endsWith('.js') ? 'x("<!--")' : ASSETS[path]) }), /<!--/)
})

test('external references: links out are fine, anything fetched is not', () => {
  assert.deepEqual(externalReferences('<a href="https://example.org/docs">x</a><a href="#top">y</a><img src="data:image/png;base64,AA">'), [])
  assert.deepEqual(
    externalReferences('<img src="/logo.png"><link rel="stylesheet" href="https://fonts.example/x.css"><a href="/technology">t</a><script src="x.js"></script>'),
    ['img src="/logo.png"', 'link href="https://fonts.example/x.css"', 'a href="/technology"', 'script src="x.js"'],
  )
})

test('the page loads the verifier from the file\'s own bytes, checked against the built-in hashes, with no fetch', async (t) => {
  const realFetch = globalThis.fetch
  globalThis.fetch = () => { throw new Error('the kept file made a request') }
  t.after(() => { globalThis.fetch = realFetch })

  const glue = {
    default: async ({ module_or_path }) => { glue.wasm = module_or_path },
    inspect: () => '{}',
    verify: () => '{}',
  }
  const imported = []
  const files = new Map(Object.entries(VERIFIER))
  const expected = Object.fromEntries(Object.entries(VERIFIER).map(([name, content]) => [name, sha256(content)]))
  const source = keptVerifySource({
    base: 'kept:/test-1/',
    embedded: { listHash: LIST_HASH, files },
    expected,
    sample: { kind: 'sample' },
    importGlue: async (code) => { imported.push(new TextDecoder().decode(code)); return glue },
  })
  const verifier = await source.loadVerifier()
  assert.equal(verifier.trust, '{"roots":[]}')
  assert.deepEqual(imported, ['export default async function init() {}'])
  assert.deepEqual([...glue.wasm], [...VERIFIER['alexandria_verify_wasm_bg.wasm']])
  assert.equal(await source.listHash(), LIST_HASH)
  assert.deepEqual(await source.sample(), { kind: 'sample' })

  const changed = new Map(files)
  changed.set('trust.json', bytes('{"roots":["other"]}'))
  const bad = keptVerifySource({ base: 'kept:/test-2/', embedded: { listHash: null, files: changed }, expected, sample: {}, importGlue: async () => glue })
  await assert.rejects(bad.loadVerifier(), VerifierLoadError)
  const empty = keptVerifySource({ base: 'kept:/test-3/', embedded: null, expected, sample: {}, importGlue: async () => glue })
  await assert.rejects(empty.loadVerifier(), VerifierLoadError)
})
