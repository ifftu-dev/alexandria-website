import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { after, test } from 'node:test'
import ts from 'typescript'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const output = mkdtempSync(join(tmpdir(), 'alexandria-plugin-index-'))
after(() => rmSync(output, { recursive: true, force: true }))
writeFileSync(join(output, 'pluginIndex.mjs'), ts.transpileModule(read('utils/pluginIndex.ts'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText)
const {
  parsePluginIndex, fetchReleasePluginIndex, resolvePluginIndex, pluginListings, formatDownloadSize,
} = await import(pathToFileURL(join(output, 'pluginIndex.mjs')).href)

const committed = JSON.parse(read('data/plugin-index.json'))
const clone = value => structuredClone(value)
const RELEASES_URL = 'https://api.github.com/repos/ifftu-dev/alexandria/releases?per_page=10'
const assetUrl = tag => `https://github.com/ifftu-dev/alexandria/releases/download/${tag}/plugin-index.json`
const json = (body, init) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' }, ...init })

/** A fetch that answers from a URL → Response map and records what was asked. */
function fakeFetch(routes) {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url: String(url), init })
    const route = routes[String(url)]
    if (!route) throw new Error(`unexpected request ${url}`)
    return typeof route === 'function' ? route(init) : route.clone()
  }
  return Object.assign(fn, { calls })
}

test('the committed index validates', () => {
  const index = parsePluginIndex(committed)
  assert.ok(index, 'data/plugin-index.json must pass parsePluginIndex')
  assert.equal(index.plugins.length, committed.plugins.length)
})

test('validation rejects anything off format', () => {
  const broken = [
    null, [], 'x', {},
    { ...clone(committed), format: 2 },
    { ...clone(committed), format: '1' },
    { ...clone(committed), release: '' },
    { ...clone(committed), release: 'v1 <script>' },
    { ...clone(committed), plugins: [] },
    { ...clone(committed), plugins: 'none' },
  ]
  const entryEdits = [
    p => { delete p.plugin_id },
    p => { p.name = '' },
    p => { p.name = 42 },
    p => { p.description = null },
    p => { p.version = 'latest' },
    p => { p.slug = 'Has Spaces' },
    p => { p.kinds = [] },
    p => { p.kinds = ['interactive', 'interactive'] },
    p => { p.kinds = ['magic'] },
    p => { p.platforms = ['macos', 'beos'] },
    p => { p.platforms = 'macos' },
    p => { p.subject_tags = [1] },
    p => { p.scope = 'everywhere' },
    p => { p.download_bytes = -1 },
    p => { p.download_bytes = 1.5 },
    p => { p.download_bytes = '100' },
    p => { p.name = 'tab\there' },
  ]
  for (const edit of entryEdits) {
    const index = clone(committed)
    edit(index.plugins[0])
    broken.push(index)
  }
  const duplicate = clone(committed)
  duplicate.plugins.push(clone(duplicate.plugins[0]))
  broken.push(duplicate)

  for (const [i, value] of broken.entries()) {
    assert.equal(parsePluginIndex(value), null, `case ${i} should be rejected`)
  }
})

test('validation passes only known fields through', () => {
  const index = clone(committed)
  index.extra = 'top'
  index.plugins[0].injected = '<b>not shown</b>'
  const parsed = parsePluginIndex(index)
  assert.ok(parsed)
  assert.equal('extra' in parsed, false)
  assert.equal('injected' in parsed.plugins[0], false)
})

test('fetch takes the first release that carries plugin-index.json, prereleases included', async () => {
  const newer = { ...clone(committed), release: 'v9.0.0-alpha' }
  const get = fakeFetch({
    [RELEASES_URL]: json([
      { tag_name: 'v9.1.0', draft: false, prerelease: false, assets: [{ name: 'Alexandria.dmg', browser_download_url: 'https://github.com/ifftu-dev/alexandria/releases/download/v9.1.0/Alexandria.dmg' }] },
      { tag_name: 'v9.0.0-alpha', draft: false, prerelease: true, assets: [{ name: 'plugin-index.json', size: 100, browser_download_url: assetUrl('v9.0.0-alpha') }] },
      { tag_name: 'v8.0.0', draft: false, prerelease: false, assets: [{ name: 'plugin-index.json', browser_download_url: assetUrl('v8.0.0') }] },
    ]),
    [assetUrl('v9.0.0-alpha')]: json(newer),
  })
  const index = await fetchReleasePluginIndex({ fetch: get })
  assert.equal(index.release, 'v9.0.0-alpha')
  assert.deepEqual(get.calls.map(c => c.url), [RELEASES_URL, assetUrl('v9.0.0-alpha')])
  assert.equal(get.calls[0].init.headers.Authorization, undefined, 'the build fetch is unauthenticated')
  assert.ok(get.calls.every(c => c.init.signal instanceof AbortSignal), 'every request carries the timeout')
})

test('resolve falls back to the committed index on every kind of failure', async () => {
  const goodList = json([{ tag_name: 'v9', assets: [{ name: 'plugin-index.json', browser_download_url: assetUrl('v9') }] }])
  const failures = {
    'network error': async () => { throw new TypeError('fetch failed') },
    'rate limited': fakeFetch({ [RELEASES_URL]: json({ message: 'API rate limit exceeded' }, { status: 403 }) }),
    'not a list': fakeFetch({ [RELEASES_URL]: json({ message: 'Not Found' }) }),
    'no release has the asset': fakeFetch({ [RELEASES_URL]: json([{ tag_name: 'v9', assets: [] }]) }),
    'foreign download URL': fakeFetch({
      [RELEASES_URL]: json([{ tag_name: 'v9', assets: [{ name: 'plugin-index.json', browser_download_url: 'https://evil.example/plugin-index.json' }] }]),
    }),
    'asset download fails': fakeFetch({ [RELEASES_URL]: goodList, [assetUrl('v9')]: new Response('gone', { status: 404 }) }),
    'asset is not JSON': fakeFetch({ [RELEASES_URL]: goodList, [assetUrl('v9')]: new Response('<html>') }),
    'asset fails validation': fakeFetch({ [RELEASES_URL]: goodList, [assetUrl('v9')]: json({ ...clone(committed), format: 2 }) }),
    'timeout': (url, init) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason))
    }),
  }
  for (const [name, get] of Object.entries(failures)) {
    const resolved = await resolvePluginIndex(committed, { fetch: get, timeoutMs: 50 })
    assert.equal(resolved.source, 'committed', name)
    assert.equal(resolved.index.release, committed.release, name)
    assert.ok(resolved.reason, `${name} records why`)
  }
})

test('resolve refuses to build from an invalid committed index', async () => {
  await assert.rejects(resolvePluginIndex({ format: 1 }, { fetch: async () => { throw new Error('offline') } }))
})

test('listings are sorted by name and use plain words', () => {
  const listings = pluginListings(parsePluginIndex(committed))
  const names = listings.map(l => l.name)
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en')))
  assert.equal(listings.length, committed.plugins.length)

  const byName = Object.fromEntries(listings.map(l => [l.name, l]))
  assert.equal(byName['Chart Maker'].kinds, 'Interactive and graded')
  assert.equal(byName['Code Editor: Python'].kinds, 'Graded')
  assert.equal(byName['Multiple Choice Question'].download, 'Included with the app')
  assert.equal(byName['Code Editor: Python'].download, '10.1 MB')
  assert.equal(byName['Chart Maker'].download, '76 KB')
  assert.equal(byName['Chart Maker'].platforms, 'macOS, Windows, Linux, iOS and Android')
  assert.equal(formatDownloadSize(0), 'Under 1 KB')
})

/**
 * What public/app-open.html does when the OS does not hand the link to the app:
 * `alexandria://` + path + search, with the path taken from the visited URL.
 */
function interstitialTarget(href) {
  const url = new URL(href)
  return 'alexandria://' + url.pathname.replace(/^\/+/, '') + url.search
}

test('every Open in Alexandria link decodes to the plugin browser route', () => {
  for (const plugin of committed.plugins) {
    const [listing] = pluginListings({ ...committed, plugins: [plugin] })
    const link = new URL(listing.openUrl)
    assert.equal(link.origin, 'https://alexandria.ifftu.dev')
    assert.equal(link.pathname, '/open', 'the /open* path the AASA file and _redirects already claim')

    const deep = new URL(interstitialTarget(listing.openUrl))
    assert.equal(deep.protocol, 'alexandria:')
    const route = deep.searchParams.get('route')
    assert.equal(route, `/plugins/browse?plugin=${encodeURIComponent(plugin.plugin_id)}`)
    assert.match(route, /^\/(?!\/)/, 'a same-document absolute path, never protocol-relative')
    assert.equal(new URL(route, 'alexandria://app').searchParams.get('plugin'), plugin.plugin_id)
    assert.equal(new URL(route, 'alexandria://app').hash, '', 'the # in a did:key id stays inside the parameter')
  }
})

test('the page renders listings from the build-time index, not a copy of its own', () => {
  const page = read('pages/plugins.vue')
  assert.match(page, /from '#build\/plugin-index\.mjs'/)
  assert.match(page, /pluginListings\(pluginIndex\)/)
  assert.match(page, /v-for="p in listings"/)
  assert.match(page, /:href="p\.openUrl"/)
  assert.match(page, /download on first use/i)
  assert.match(read('modules/plugin-index.ts'), /data\/plugin-index\.json/)
})

test('the Open links need no new deep-link paths', () => {
  const aasa = JSON.parse(read('public/.well-known/apple-app-site-association'))
  assert.ok(aasa.applinks.details.some(d => d.paths.includes('/open*')))
  assert.match(read('public/_redirects'), /^\/open\s+\/app-open\.html\s+200$/m)
})
