/**
 * The verifier site watcher (scripts/watch-verifier.mjs) over the dry-run
 * fixture, with fetch served from a copy of it and the signature check
 * replaced.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { cosignArgs, currentRelease, evaluate, fixtureFetch, settingsFrom, watchRound } from '../scripts/watch-verifier.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FIXTURE = join(ROOT, 'tests/fixtures/verifier-watch')
const SCRIPT = join(ROOT, 'scripts/watch-verifier.mjs')
const SETTINGS = {
  origin: 'https://verify.example.test',
  repo: 'example/site',
  workflowIdentity: 'https://github.com/example/site/.github/workflows/verifier-publish.yml',
}
const IDENTITY = `${SETTINGS.workflowIdentity}@refs/tags/verify-v1.0.0`
// SHA-256 of `{"roots":[]}\n` (the fixture's trust file) and of `changed\n`.
const TRUST_SHA256 = '64c3e8809223dcac86aa942a0f249edc9f7928e090956c55fb3575c4785800dd'
const CHANGED_SHA256 = '7f8b1dfc466b6249f06cbe55c9174df2578e7754da793fded244ef5cba2a38f1'

/** A copy of the fixture the test may change, removed afterwards. */
function copy(t) {
  const dir = mkdtempSync(join(tmpdir(), 'verifier-watch-test-'))
  cpSync(FIXTURE, dir, { recursive: true })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const accept = async (_list, _bundle, identity) => (identity === IDENTITY ? { ok: true } : { ok: false, reason: `identity ${identity}` })
const reject = async () => ({ ok: false, reason: 'none of the certificates verified' })

async function round(dir, verifySignature = accept, previous = {}) {
  const fetch = await fixtureFetch({ dir, ...SETTINGS })
  const result = await watchRound({ ...SETTINGS, fetch, verifySignature })
  return { result, ...evaluate(previous, result) }
}

test('the current release is the newest published verify-v* one', () => {
  const releases = [
    { tag_name: 'v2.0.0', draft: false, published_at: '2026-12-03T00:00:00Z' },
    { tag_name: 'verify-v1.1.0', draft: true, published_at: null },
    { tag_name: 'verify-v1.0.0', draft: false, published_at: '2026-12-01T00:00:00Z' },
    { tag_name: 'verify-v0.9.0', draft: false, published_at: '2026-11-01T00:00:00Z' },
  ]
  assert.equal(currentRelease(releases).tag_name, 'verify-v1.0.0')
  assert.equal(currentRelease([]), null)
})

test('every file and header matches the signed build', async (t) => {
  const { result, alerts, pending } = await round(copy(t))
  assert.equal(result.tag, 'verify-v1.0.0')
  assert.equal(result.commit, '0123456789abcdef0123456789abcdef01234567')
  // /verify, four files, the served list and bundle; _headers and _redirects are not fetched.
  assert.equal(result.filesChecked, 7)
  assert.deepEqual(result.findings, [])
  assert.deepEqual([alerts, pending], [[], []])
})

test('a file that differs once raises no alert, and matching again clears it', async (t) => {
  const dir = copy(t)
  writeFileSync(join(dir, 'site/verifier/trust.json'), 'changed\n')
  const first = await round(dir)
  assert.deepEqual(first.alerts, [])
  assert.deepEqual(first.pending.map(f => f.path), ['verifier/trust.json'])
  writeFileSync(join(dir, 'site/verifier/trust.json'), '{"roots":[]}\n')
  const second = await round(dir, accept, first.state)
  assert.deepEqual([second.alerts, second.pending], [[], []])
})

test('a file that differs twice raises an alert naming it and both hashes', async (t) => {
  const dir = copy(t)
  writeFileSync(join(dir, 'site/verifier/trust.json'), 'changed\n')
  const first = await round(dir)
  const second = await round(dir, accept, first.state)
  assert.deepEqual(second.alerts, [{ path: 'verifier/trust.json', header: null, expected: TRUST_SHA256, served: CHANGED_SHA256 }])
  assert.deepEqual(second.pending, [])
})

test('a missing file is named with the status it got', async (t) => {
  const dir = copy(t)
  rmSync(join(dir, 'site/sample-share.json'))
  const { pending } = await round(dir)
  assert.deepEqual(pending.map(f => [f.path, f.served]), [['sample-share.json', 'HTTP 404']])
})

test('a missing header is a finding naming the header', async (t) => {
  const dir = copy(t)
  const file = join(dir, 'site/_headers')
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^ {2}Referrer-Policy:.*\n/m, ''))
  const first = await round(dir)
  assert.deepEqual(first.pending, [{ path: 'verify', header: 'referrer-policy', expected: 'no-referrer', served: 'missing' }])
  const second = await round(dir, accept, first.state)
  assert.equal(second.alerts.length, 1)
})

test('a loosened policy is named with both values', async (t) => {
  const dir = copy(t)
  const file = join(dir, 'site/_headers')
  writeFileSync(file, `${readFileSync(file, 'utf8')}/_nuxt/*\n  Content-Security-Policy: default-src *\n`)
  const { pending } = await round(dir)
  assert.equal(pending.length, 1)
  assert.equal(pending[0].path, '_nuxt/entry.js')
  assert.equal(pending[0].header, 'content-security-policy')
  assert.match(pending[0].expected, /^default-src 'none'; script-src 'self' 'wasm-unsafe-eval' 'sha256-/)
  assert.equal(pending[0].served, 'default-src *')
})

test('a list whose signature does not verify is a finding, and nothing is compared against it', async (t) => {
  const dir = copy(t)
  writeFileSync(join(dir, 'site/verifier/trust.json'), 'changed\n')
  const first = await round(dir, reject)
  assert.equal(first.result.filesChecked, 0)
  assert.equal(first.pending.length, 1)
  const second = await round(dir, reject, first.state)
  assert.equal(second.alerts.length, 1)
  assert.equal(second.alerts[0].path, 'build-files.json.sigstore.json')
  assert.match(second.alerts[0].expected, new RegExp(IDENTITY.replace(/[./]/g, '\\$&')))
  assert.match(second.alerts[0].served, /^not verified: none of the certificates verified/)
})

test('the signature is checked for the release tag, not any tag', async (t) => {
  const seen = []
  await round(copy(t), async (_l, _b, identity) => { seen.push(identity); return { ok: true } })
  assert.deepEqual(seen, [IDENTITY])
})

test('the served list must equal the signed one', async (t) => {
  const dir = copy(t)
  writeFileSync(join(dir, 'site/build-files.json'), '{}\n')
  const { pending } = await round(dir)
  assert.deepEqual(pending.map(f => f.path), ['build-files.json'])
})

test('a round that could not check alerts nothing at first and keeps the previous findings', async (t) => {
  const dir = copy(t)
  writeFileSync(join(dir, 'site/verifier/trust.json'), 'changed\n')
  const first = await round(dir)
  rmSync(join(dir, 'releases.json'))
  const down = await round(dir, accept, first.state)
  assert.match(down.result.unavailable, /HTTP 404/)
  assert.deepEqual(down.alerts, [])
  assert.equal(down.pending.length, 1)
  assert.match(down.pending[0].served, /HTTP 404/)
  cpSync(join(FIXTURE, 'releases.json'), join(dir, 'releases.json'))
  const back = await round(dir, accept, down.state)
  assert.deepEqual(back.alerts.map(f => f.path), ['verifier/trust.json'])
})

test('two consecutive rounds that could not check raise an alert', async (t) => {
  const dir = copy(t)
  rmSync(join(dir, 'releases.json'))
  const first = await round(dir)
  assert.deepEqual(first.alerts, [])
  const second = await round(dir, accept, first.state)
  assert.equal(second.alerts.length, 1)
  assert.equal(second.alerts[0].unavailable, true)
  assert.match(second.alerts[0].served, /GitHub releases answered HTTP 404/)
})

test('a round that checks again clears the could-not-check finding', async (t) => {
  const dir = copy(t)
  rmSync(join(dir, 'releases.json'))
  const down = await round(dir)
  cpSync(join(FIXTURE, 'releases.json'), join(dir, 'releases.json'))
  const back = await round(dir, accept, down.state)
  assert.deepEqual([back.alerts, back.pending, back.state], [[], [], {}])
})

test('cosign checks the exact identity and issuer', () => {
  assert.deepEqual(
    cosignArgs({ list: 'l.json', bundle: 'b.json', identity: IDENTITY, issuer: 'https://token.actions.githubusercontent.com' }),
    ['verify-blob', '--bundle', 'b.json', '--certificate-identity', IDENTITY, '--certificate-oidc-issuer', 'https://token.actions.githubusercontent.com', 'l.json'],
  )
})

test('settings: off without an origin, refused when malformed', () => {
  assert.equal(settingsFrom({}), null)
  const good = { VERIFIER_WATCH_ORIGIN: 'https://verify.example.test/', VERIFIER_WATCH_REPO: 'example/site', VERIFIER_WATCH_IDENTITY: SETTINGS.workflowIdentity }
  assert.deepEqual(settingsFrom(good), { ...SETTINGS, issuer: 'https://token.actions.githubusercontent.com' })
  assert.throws(() => settingsFrom({ ...good, VERIFIER_WATCH_ORIGIN: 'http://verify.example.test' }))
  assert.throws(() => settingsFrom({ ...good, VERIFIER_WATCH_ORIGIN: 'https://verify.example.test/verify' }))
  assert.throws(() => settingsFrom({ ...good, VERIFIER_WATCH_REPO: 'site' }))
  assert.throws(() => settingsFrom({ ...good, VERIFIER_WATCH_IDENTITY: `${SETTINGS.workflowIdentity}@refs/tags/verify-v1` }))
})

test('dry run: the fixture passes, and a difference fails only on the second run', (t) => {
  const out = execFileSync(process.execPath, [SCRIPT, '--dry-run', FIXTURE], { encoding: 'utf8' })
  assert.match(out, /Every file and header matches the signed build/)

  const dir = copy(t)
  const state = join(dir, 'state.json')
  writeFileSync(join(dir, 'site/verifier/trust.json'), 'changed\n')
  const run = () => spawnSync(process.execPath, [SCRIPT, '--dry-run', dir, '--state', state], { encoding: 'utf8', env: { PATH: process.env.PATH } })
  const first = run()
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stdout, /First round, rechecked next run: verifier\/trust\.json/)
  const second = run()
  assert.equal(second.status, 1)
  assert.match(second.stdout, new RegExp(`ALERT \\(two rounds\\) verifier/trust\\.json: signed ${TRUST_SHA256}, served ${CHANGED_SHA256}`))
})

test('dry run: a release that cannot be read fails on the second run', (t) => {
  const dir = copy(t)
  const state = join(dir, 'state.json')
  rmSync(join(dir, 'releases.json'))
  const run = () => spawnSync(process.execPath, [SCRIPT, '--dry-run', dir, '--state', state], { encoding: 'utf8', env: { PATH: process.env.PATH } })
  const first = run()
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stdout, /Could not check, rechecked next run: GitHub releases answered HTTP 404/)
  const second = run()
  assert.equal(second.status, 1)
  assert.match(second.stdout, /ALERT \(two rounds\) could not check: GitHub releases answered HTTP 404/)
})

test('the watch workflow runs every five minutes, read-only, off until its origin is set', () => {
  const yaml = readFileSync(join(ROOT, '.github/workflows/verifier-watch.yml'), 'utf8')
  assert.match(yaml, /^ {2}schedule:\n {4}- cron: "\*\/5 \* \* \* \*"$/m)
  assert.match(yaml, /^permissions:\n {2}contents: read$/m)
  assert.doesNotMatch(yaml, /secrets\.|id-token|contents: write|environment:/)
  assert.match(yaml, /^ {4}if: vars\.VERIFIER_WATCH_ORIGIN != '' \|\| inputs\.dry_run$/m)
  assert.match(yaml, /sigstore\/cosign-installer@/)
  assert.match(yaml, /node scripts\/watch-verifier\.mjs --state \.verifier-watch\/state\.json/)
  assert.match(yaml, /node scripts\/watch-verifier\.mjs --dry-run tests\/fixtures\/verifier-watch/)
  assert.match(yaml, /VERIFIER_WATCH_IDENTITY: https:\/\/github\.com\/\$\{\{ github\.repository \}\}\/\.github\/workflows\/verifier-publish\.yml$/m)
})
