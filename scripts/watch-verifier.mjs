/**
 * Compare the verifier site with its signed build. Run every five minutes by
 * .github/workflows/verifier-watch.yml; a second, separate copy runs in the
 * monitoring service, so the two alarms share no account.
 *
 * One round:
 *   1. Take the newest published `verify-v*` release of the repository from
 *      the GitHub API, and download its `build-files.json` and Sigstore
 *      bundle from GitHub, never from the verifier's host.
 *   2. `cosign verify-blob` the list: signed by the publish workflow at that
 *      exact tag, issued by GitHub Actions, recorded in the transparency log.
 *   3. Fetch every listed file, the page at `/verify`, and the served list
 *      and bundle from the verifier origin and compare each SHA-256.
 *      `_headers` and `_redirects` are host configuration, not served files;
 *      every response must instead carry `verifierHeaders`, with the script
 *      hashes taken from the listed pages.
 *
 * A difference present in two consecutive rounds fails the run, and GitHub
 * notifies. A difference seen once passes: a deployment replaces files over
 * a few seconds, and the release appears shortly before its files. The
 * previous round's findings are kept in the `--state` file (the workflow
 * carries it between runs in the Actions cache).
 *
 * A round that cannot read the release from GitHub is unavailable: it keeps
 * the previous round's findings, and two unavailable rounds in a row fail the
 * run as a difference does ("could not check"). A list whose signature does
 * not verify is a difference in its own right.
 *
 * Usage:
 *   node scripts/watch-verifier.mjs [--state <file>] [--dry-run <fixture-dir>]
 *
 * Environment: VERIFIER_WATCH_ORIGIN (https origin), VERIFIER_WATCH_REPO
 * (owner/name), VERIFIER_WATCH_IDENTITY (the publish workflow's certificate
 * identity without `@ref`), optional VERIFIER_WATCH_ISSUER and GITHUB_TOKEN.
 *
 * `--dry-run` reads the release and the site from a fixture directory
 * (tests/fixtures/verifier-watch) instead of the network and skips the
 * signature check, which needs the real release.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { FILE_LIST, FILE_LIST_BUNDLE, FILE_LIST_FORMAT } from './build-files.mjs'
import { inlineScriptHashes, verifierHeaders } from './site-target.mjs'

export const TAG_PREFIX = 'verify-v'
export const GITHUB_ACTIONS_ISSUER = 'https://token.actions.githubusercontent.com'
/** Host configuration the list names but the host does not serve as files. */
const HOST_CONFIG = new Set(['_headers', '_redirects'])
const PAGE_PATH = 'verify'
const PAGE_FILE = 'verify.html'
const MAX_FILES = 2000

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

/** The newest published `verify-v*` release, or null. */
export function currentRelease(releases) {
  return releases
    .filter(r => !r.draft && typeof r.tag_name === 'string' && r.tag_name.startsWith(TAG_PREFIX))
    .sort((a, b) => String(b.published_at ?? '').localeCompare(String(a.published_at ?? '')))[0] ?? null
}

/** The certificate identity a list for `tag` must carry. */
export const signerIdentity = (workflowIdentity, tag) => `${workflowIdentity}@refs/tags/${tag}`

/** `origin/<path>` with each segment encoded, or null for a path leaving the root. */
function originUrl(origin, path) {
  const segments = path.split('/')
  if (!path || path.includes('\\') || segments.some(s => !s || s === '.' || s === '..')) return null
  return `${origin}/${segments.map(encodeURIComponent).join('/')}`
}

/**
 * One comparison. `fetch(url)` resolves `{ status, headers, body }` (header
 * names lower-case, body a Buffer) or rejects; `verifySignature(list, bundle,
 * identity)` resolves `{ ok, reason }`. Resolves `{ unavailable }` (the
 * reason) when the release could not be read from GitHub, otherwise
 * `{ tag, commit, filesChecked, findings }`.
 */
export async function watchRound({ origin, repo, workflowIdentity, fetch, verifySignature }) {
  let releases
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`)
    if (res.status !== 200) return { unavailable: `GitHub releases answered HTTP ${res.status}` }
    releases = JSON.parse(res.body.toString('utf8'))
  }
  catch (error) { return { unavailable: `GitHub releases: ${error.message}` } }
  const release = currentRelease(Array.isArray(releases) ? releases : [])
  if (!release) return { unavailable: `no published ${TAG_PREFIX}* release` }
  const tag = release.tag_name
  const round = { tag, commit: null, filesChecked: 0, findings: [] }
  const finding = (path, expected, served, header = null) => round.findings.push({ path, header, expected, served })

  const prefix = `https://github.com/${repo}/releases/download/${tag}/`
  const asset = name => release.assets?.find(a => a.name === name)?.browser_download_url
  const [listUrl, bundleUrl] = [asset(FILE_LIST), asset(FILE_LIST_BUNDLE)]
  if (!listUrl || !bundleUrl) {
    finding(FILE_LIST_BUNDLE, `release ${tag} carries ${FILE_LIST} and ${FILE_LIST_BUNDLE}`, 'an asset is missing from the release')
    return round
  }
  if (!listUrl.startsWith(prefix) || !bundleUrl.startsWith(prefix)) return { unavailable: `release ${tag} names an asset outside ${prefix}` }
  let listBytes, bundleBytes
  try {
    const [l, b] = [await fetch(listUrl), await fetch(bundleUrl)]
    if (l.status !== 200 || b.status !== 200) return { unavailable: `release assets answered HTTP ${l.status} and ${b.status}` }
    ;[listBytes, bundleBytes] = [l.body, b.body]
  }
  catch (error) { return { unavailable: `release assets: ${error.message}` } }

  const identity = signerIdentity(workflowIdentity, tag)
  const signature = await verifySignature(listBytes, bundleBytes, identity)
  if (!signature.ok) {
    finding(FILE_LIST_BUNDLE, `a signature over ${FILE_LIST} by ${identity}`, `not verified: ${signature.reason}`)
    return round
  }

  let list
  try { list = JSON.parse(listBytes.toString('utf8')) }
  catch (error) {
    finding(FILE_LIST, `a format ${FILE_LIST_FORMAT} file list`, `unreadable: ${error.message}`)
    return round
  }
  const files = list?.files && typeof list.files === 'object' ? Object.entries(list.files) : []
  if (list?.format !== FILE_LIST_FORMAT || files.length > MAX_FILES) {
    finding(FILE_LIST, `format ${FILE_LIST_FORMAT}, at most ${MAX_FILES} files`, `format ${list?.format}, ${files.length} files`)
    return round
  }
  round.commit = list.commit ?? null

  // The page path first, every listed file, then the list and bundle the
  // site serves beside them.
  const targets = []
  if (list.files[PAGE_FILE]) targets.push([PAGE_PATH, list.files[PAGE_FILE]])
  for (const [path, hash] of files) if (!HOST_CONFIG.has(path)) targets.push([path, hash])
  targets.push([FILE_LIST, sha256(listBytes)], [FILE_LIST_BUNDLE, sha256(bundleBytes)])

  const responses = []
  const pages = []
  let pagesMatch = true
  for (const [path, expected] of targets) {
    const url = originUrl(origin, path)
    if (!url) { finding(path, expected, 'not a servable path'); continue }
    round.filesChecked++
    let served
    try {
      const res = await fetch(url)
      responses.push([path, res])
      served = res.status === 200 ? sha256(res.body) : `HTTP ${res.status}`
      if (res.status === 200 && path.endsWith('.html') && served === expected) pages.push(res.body.toString('utf8'))
    }
    catch { served = 'no response' }
    if (served !== expected) {
      if (path.endsWith('.html')) pagesMatch = false
      finding(path, expected, served)
    }
  }

  // Every response carries the verifier's headers. The script hashes come
  // from the listed pages; a changed page is already a finding, so its
  // policy is not compared then.
  const expected = verifierHeaders(pages.flatMap(inlineScriptHashes))
  for (const [name, value] of Object.entries(expected)) {
    const key = name.toLowerCase()
    if (key === 'content-security-policy' && !pagesMatch) continue
    const differing = responses.find(([, res]) => res.headers[key] !== value)
    if (differing) finding(differing[0], value, differing[1].headers[key] ?? 'missing', key)
  }
  return round
}

const UNAVAILABLE = 'unavailable'
const keyOf = f => (f.unavailable ? UNAVAILABLE : f.header ? `header:${f.header}` : `file:${f.path}`)

/**
 * Split this round's findings into alerts (also in the previous round) and
 * pending (first seen now). `previous` maps keys to findings; the result's
 * `state` is what the next round compares with. An unavailable round adds a
 * "could not check" finding to the previous state, so a second one in a row
 * alerts, and the findings before it still count in the round after it.
 */
export function evaluate(previous, round) {
  if (round.unavailable) {
    const finding = { path: null, header: null, expected: 'a readable release to compare with', served: round.unavailable, unavailable: true }
    const state = { ...previous, [UNAVAILABLE]: finding }
    return UNAVAILABLE in previous
      ? { alerts: [finding], pending: [], state }
      : { alerts: [], pending: [finding], state }
  }
  const state = Object.fromEntries(round.findings.map(f => [keyOf(f), f]))
  const alerts = round.findings.filter(f => keyOf(f) in previous)
  const pending = round.findings.filter(f => !(keyOf(f) in previous))
  return { alerts, pending, state }
}

/** The `cosign verify-blob` arguments for one list. */
export function cosignArgs({ list, bundle, identity, issuer }) {
  return ['verify-blob', '--bundle', bundle, '--certificate-identity', identity, '--certificate-oidc-issuer', issuer, list]
}

/** Verify with the `cosign` on PATH (the workflow installs it). */
export function cosignVerifier(issuer) {
  const run = promisify(execFile)
  return async (listBytes, bundleBytes, identity) => {
    const dir = mkdtempSync(join(tmpdir(), 'verifier-watch-'))
    try {
      const list = join(dir, FILE_LIST)
      const bundle = join(dir, FILE_LIST_BUNDLE)
      writeFileSync(list, listBytes)
      writeFileSync(bundle, bundleBytes)
      await run('cosign', cosignArgs({ list, bundle, identity, issuer }), { timeout: 60_000 })
      return { ok: true }
    }
    catch (error) {
      const reason = String(error.stderr || error.message).trim().split('\n').at(-1)
      return { ok: false, reason }
    }
    finally { rmSync(dir, { recursive: true, force: true }) }
  }
}

/**
 * Network fetch. GitHub requests follow redirects (release downloads move to
 * GitHub's asset hosts); verifier-origin requests follow at most three and only
 * within the origin, so a redirect elsewhere shows as its status.
 */
export function networkFetch({ origin, token }) {
  return async (url) => {
    const onOrigin = url.startsWith(`${origin}/`)
    const headers = { 'user-agent': 'alexandria-website-verifier-watch' }
    if (url.startsWith('https://api.github.com/')) {
      headers.accept = 'application/vnd.github+json'
      if (token) headers.authorization = `Bearer ${token}`
    }
    if (onOrigin) headers['cache-control'] = 'no-cache'
    let current = url
    for (let hop = 0; ; hop++) {
      const res = await globalThis.fetch(current, { headers, redirect: onOrigin ? 'manual' : 'follow', signal: AbortSignal.timeout(30_000) })
      const location = res.headers.get('location')
      if (onOrigin && res.status >= 300 && res.status < 400 && location && hop < 3) {
        const next = new URL(location, current)
        if (next.origin === origin) { current = next.href; continue }
      }
      return {
        status: res.status,
        headers: Object.fromEntries([...res.headers].map(([k, v]) => [k.toLowerCase(), v])),
        body: Buffer.from(await res.arrayBuffer()),
      }
    }
  }
}

/**
 * Fetch from a fixture directory: `releases.json`, `release/<asset>` and
 * `site/<path>`, served with the headers `site/_headers` gives that path, the
 * way Netlify reads it. `/verify` serves `site/verify.html`.
 */
export async function fixtureFetch({ dir, origin, repo }) {
  const { readRules, served } = await import('../tests/netlify-headers.mjs')
  const rules = readRules(join(dir, 'site', '_headers'))
  const releases = `https://api.github.com/repos/${repo}/releases?per_page=100`
  const downloads = `https://github.com/${repo}/releases/download/`
  const file = (path, headers = {}) => existsSync(path)
    ? { status: 200, headers, body: readFileSync(path) }
    : { status: 404, headers, body: Buffer.from('Not found') }
  return async (url) => {
    if (url === releases) return file(join(dir, 'releases.json'))
    if (url.startsWith(downloads)) return file(join(dir, 'release', url.split('/').at(-1)))
    if (url.startsWith(`${origin}/`)) {
      const path = decodeURIComponent(new URL(url).pathname)
      if (HOST_CONFIG.has(path.slice(1))) return file(join(dir, 'site', '.absent'), served(rules, path))
      return file(join(dir, 'site', path === `/${PAGE_PATH}` ? PAGE_FILE : path.slice(1)), served(rules, path))
    }
    throw new Error(`no fixture for ${url}`)
  }
}

/** Settings from the environment, or null when the origin is unset (watcher off). */
export function settingsFrom(env) {
  const origin = env.VERIFIER_WATCH_ORIGIN?.trim()
  if (!origin) return null
  let url
  try { url = new URL(origin) }
  catch { url = null }
  if (!url || url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash) throw new Error(`VERIFIER_WATCH_ORIGIN must be an https origin with no path (got ${JSON.stringify(origin)})`)
  const repo = env.VERIFIER_WATCH_REPO?.trim() ?? ''
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('VERIFIER_WATCH_REPO must be owner/name')
  const workflowIdentity = env.VERIFIER_WATCH_IDENTITY?.trim() ?? ''
  if (!workflowIdentity.startsWith('https://') || workflowIdentity.includes('@')) throw new Error('VERIFIER_WATCH_IDENTITY must be the workflow identity without @ref')
  return { origin: url.origin, repo, workflowIdentity, issuer: env.VERIFIER_WATCH_ISSUER?.trim() || GITHUB_ACTIONS_ISSUER }
}

const describe = f => f.unavailable ? `could not check: ${f.served}` : `${f.header ? `${f.header} header on ${f.path}` : f.path}: signed ${f.expected}, served ${f.served}`

async function main(argv, env) {
  const flag = name => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1] }
  const stateFile = flag('--state')
  const fixture = flag('--dry-run')
  const settings = settingsFrom(fixture
    ? { VERIFIER_WATCH_ORIGIN: 'https://verify.example.test', VERIFIER_WATCH_REPO: 'example/site', VERIFIER_WATCH_IDENTITY: 'https://github.com/example/site/.github/workflows/verifier-publish.yml', ...env }
    : env)
  if (!settings) {
    console.log('verifier-watch: VERIFIER_WATCH_ORIGIN is unset; nothing to check.')
    return 0
  }
  const fetch = fixture ? await fixtureFetch({ dir: fixture, ...settings }) : networkFetch({ origin: settings.origin, token: env.GITHUB_TOKEN })
  const verifySignature = fixture
    ? async () => { console.log('verifier-watch: dry run, signature check skipped'); return { ok: true } }
    : cosignVerifier(settings.issuer)

  const previous = stateFile && existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')).findings ?? {} : {}
  const round = await watchRound({ ...settings, fetch, verifySignature })
  const { alerts, pending, state } = evaluate(previous, round)
  if (stateFile) {
    mkdirSync(dirname(stateFile), { recursive: true })
    writeFileSync(stateFile, `${JSON.stringify({ findings: state }, null, 2)}\n`)
  }

  const lines = round.unavailable
    ? [
        ...alerts.map(f => `ALERT (two rounds) ${describe(f)}`),
        ...pending.map(f => `Could not check, rechecked next run: ${f.served}`),
      ]
    : [
        `${settings.origin} against ${round.tag} (${round.commit ?? 'no commit'}): ${round.filesChecked} files checked.`,
        ...(round.findings.length ? [] : ['Every file and header matches the signed build.']),
        ...alerts.map(f => `ALERT (two rounds) ${describe(f)}`),
        ...pending.map(f => `First round, rechecked next run: ${describe(f)}`),
      ]
  for (const line of lines) console.log(`verifier-watch: ${line}`)
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${lines.map(l => `- ${l}`).join('\n')}\n`)
  return alerts.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2), process.env)
    .then(code => process.exit(code))
    .catch((error) => { console.error(`\nverifier-watch: ${error.message}\n`); process.exit(1) })
}
