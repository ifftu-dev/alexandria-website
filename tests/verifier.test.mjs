import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { after, test } from 'node:test'
import ts from 'typescript'
import { REQUIRED, installArchive, main, readChecksumFile, readPin } from '../scripts/fetch-verifier.mjs'
import { newerRelease } from '../scripts/check-verifier-release.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const read = path => readFileSync(join(ROOT, path), 'utf8')
const work = mkdtempSync(join(tmpdir(), 'alexandria-verifier-test-'))
after(() => rmSync(work, { recursive: true, force: true }))

let n = 0
/** A tar.gz of `files` (name -> contents), its digest, and a fresh output dir. */
function archive(files, { link } = {}) {
  const dir = join(work, `src-${++n}`)
  mkdirSync(dir)
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body)
  if (link) symlinkSync('/etc/hosts', join(dir, link))
  const file = join(work, `a-${n}.tar.gz`)
  execFileSync('tar', ['-czf', file, '-C', dir, '.'])
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
  return { file, digest, outDir: join(work, `out-${n}`) }
}
const complete = () => Object.fromEntries(REQUIRED.map(name => [name, `fixture ${name}`]))

test('the pin refuses the placeholder and accepts a version with a digest', () => {
  const pin = join(work, 'pin.json')
  writeFileSync(pin, JSON.stringify({ version: 'UNRELEASED', sha256: 'UNRELEASED' }))
  assert.throws(() => readPin(pin), /holds no release.*ALEXANDRIA_VERIFY_WASM_ARCHIVE/s)
  writeFileSync(pin, JSON.stringify({ version: '0.12.0-alpha', sha256: 'a'.repeat(64) }))
  assert.deepEqual(readPin(pin), { version: '0.12.0-alpha', sha256: 'a'.repeat(64) })
})

test('a matching archive is unpacked; a mismatch fails and leaves the output alone', () => {
  const good = archive(complete())
  installArchive({ archive: good.file, expected: good.digest, outDir: good.outDir })
  assert.deepEqual(readdirSync(good.outDir).sort(), [...REQUIRED].sort())

  const bad = archive(complete())
  assert.throws(
    () => installArchive({ archive: bad.file, expected: 'b'.repeat(64), outDir: bad.outDir }),
    /checksum mismatch/,
  )
  assert.equal(existsSync(bad.outDir), false)
})

test('an archive missing a file or carrying a link is refused', () => {
  const partial = archive({ 'alexandria_verify_wasm.js': 'x' })
  assert.throws(() => installArchive({ archive: partial.file, expected: partial.digest, outDir: partial.outDir }), /lacks/)
  const linked = archive(complete(), { link: 'hosts' })
  assert.throws(() => installArchive({ archive: linked.file, expected: linked.digest, outDir: linked.outDir }), /non-file|symlink/)
})

test('an archive entry that climbs out of its root is refused', () => {
  const dir = join(work, `climb-${++n}`)
  mkdirSync(join(dir, 'inner'), { recursive: true })
  for (const name of REQUIRED) writeFileSync(join(dir, 'inner', name), 'x')
  writeFileSync(join(dir, 'escape.txt'), 'outside')
  const file = join(work, `climb-${n}.tar.gz`)
  // -P keeps the `..` that tar would otherwise strip when creating.
  execFileSync('tar', ['-czPf', file, '-C', join(dir, 'inner'), ...REQUIRED, '../escape.txt'])
  assert.match(execFileSync('tar', ['-tzf', file], { encoding: 'utf8' }), /\.\.\/escape\.txt/)
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
  const outDir = join(work, `climb-out-${n}`)
  assert.throws(() => installArchive({ archive: file, expected: digest, outDir }), /outside its root/)
  assert.equal(existsSync(outDir), false)
})

test('the local override is refused in a production deploy', async () => {
  // A wrong digest, so the test can never install over public/verifier: the
  // refusal must come before any checksum is read.
  const local = archive(complete())
  writeFileSync(`${local.file}.sha256`, `${'d'.repeat(64)}  a.tar.gz\n`)
  await assert.rejects(
    main({ ALEXANDRIA_VERIFY_WASM_ARCHIVE: local.file, CONTEXT: 'production' }),
    /ALEXANDRIA_VERIFY_WASM_ARCHIVE.*production/s,
  )
})

test('the local override is checked against its own .sha256', async () => {
  const local = archive(complete())
  const env = { ALEXANDRIA_VERIFY_WASM_ARCHIVE: local.file }
  await assert.rejects(main(env), /no checksum file/)
  writeFileSync(`${local.file}.sha256`, `${'c'.repeat(64)}  a.tar.gz\n`)
  await assert.rejects(main(env), /checksum mismatch/)
  writeFileSync(`${local.file}.sha256`, `${local.digest}  a.tar.gz\n`)
  assert.equal(readChecksumFile(`${local.file}.sha256`), local.digest)
})

test('the release check reports only a later release that carries the asset', () => {
  const release = (tag, publishedAt, asset = true, draft = false) => ({
    tag_name: tag, published_at: publishedAt, draft, html_url: `https://example.test/${tag}`,
    assets: asset ? [{ name: `alexandria-verify-wasm-${tag.slice(1)}.tar.gz` }] : [{ name: 'other.dmg' }],
  })
  const releases = [
    release('v0.14.0-alpha', '2027-03-01T00:00:00Z', true, true),
    release('v0.13.0-alpha', '2027-02-01T00:00:00Z', false),
    release('v0.12.0-alpha', '2027-01-01T00:00:00Z'),
    release('v0.11.0-alpha', '2026-12-01T00:00:00Z'),
  ]
  assert.equal(newerRelease(releases, '0.12.0-alpha'), null, 'drafts and releases without the asset do not count')
  assert.equal(newerRelease(releases, '0.11.0-alpha')?.version, '0.12.0-alpha')
  assert.equal(newerRelease(releases, null)?.version, '0.12.0-alpha', 'the placeholder is behind any carrying release')
  assert.equal(newerRelease([release('v0.11.0-alpha', '2026-12-01T00:00:00Z', false)], null), null)
})

test('every link to /verify is a full page load', () => {
  const walk = dir => readdirSync(join(ROOT, dir), { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`])
  const sources = ['pages', 'components', 'layouts', 'middleware', 'composables', 'utils']
    .flatMap(walk).concat(['app.vue', 'error.vue']).filter(p => /\.(vue|ts)$/.test(p))
  const problems = []
  for (const path of sources) {
    for (const [i, line] of read(path).split('\n').entries()) {
      const at = `${path}:${i + 1}`
      // The path is VERIFY_PATH (utils/verifyPath.ts) wherever a link or command
      // reaches it, so the full-load rule has one name to search for.
      if (/<NuxtLink\b[^>]*\bto="\/verify[/"#?]/.test(line)) problems.push(`${at} NuxtLink to a literal /verify`)
      if (/<NuxtLink\b[^>]*:to="VERIFY_PATH"/.test(line) && !/\bexternal\b/.test(line)) problems.push(`${at} NuxtLink without external`)
      if (/\bto: '\/verify'/.test(line)) problems.push(`${at} nav item to a literal /verify`)
      if (/\bto: VERIFY_PATH\b/.test(line) && !/external: true/.test(line)) problems.push(`${at} nav item without external: true`)
      if (/\bgo\(\s*['"`]\/verify/.test(line)) problems.push(`${at} palette command to a literal /verify`)
      if (/(?:router\.push|navigateTo)\(\s*(?:['"`]\/verify|VERIFY_PATH)/.test(line)) problems.push(`${at} client-side navigation`)
    }
  }
  assert.deepEqual(problems, [])
  // The palette reaches /verify through go(), which must hand it to the browser.
  assert.match(read('components/CommandPalette.vue'), /if \(isVerifyPath\(path\)\) window\.location\.assign\(path\)/)
  assert.match(read('layouts/landing.vue'), /:external="'external' in item && item\.external"/)
})

test('the verifier module loads through loadVerifierModule', { skip: !existsSync(join(ROOT, 'public/verifier/trust.json')) && 'run npm run fetch:verifier first' }, async (t) => {
  // Transpile the composable on its own; it has no Nuxt imports by design.
  const dir = mkdtempSync(join(work, 'composable-'))
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
  const out = join(dir, 'useVerifierModule.js')
  writeFileSync(out, ts.transpileModule(read('composables/useVerifierModule.ts'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText)
  // Node's fetch has no file: scheme; serve the unpacked archive from disk.
  const realFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    if (url.protocol !== 'file:') return realFetch(input)
    const type = url.pathname.endsWith('.wasm') ? 'application/wasm' : 'application/json'
    return new Response(readFileSync(url), { headers: { 'content-type': type } })
  })
  const { loadVerifierModule } = await import(pathToFileURL(out).href)
  const base = pathToFileURL(join(ROOT, 'public/verifier/')).href
  const verifier = await loadVerifierModule(base)
  assert.equal(verifier, await loadVerifierModule(base), 'loaded once and shared')
  assert.equal(typeof verifier.trust, 'string')
  const inspected = JSON.parse(verifier.inspect(JSON.stringify([])))
  assert.ok('kind' in inspected && 'dnsNames' in inspected)
})
