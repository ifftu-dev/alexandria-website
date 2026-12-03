/**
 * Checks on the verifier site's static output. Run after generating it:
 *
 *   ALEXANDRIA_SITE=verifier NETLIFY=true npm run generate && npm run test:build:verifier
 */
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { follow, readRedirects } from '../netlify-redirects.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const BASE = join(ROOT, 'verify-site')
const DIST = join(BASE, 'dist')
assert.ok(existsSync(join(DIST, '_headers')), 'no verify-site/dist/_headers: run `ALEXANDRIA_SITE=verifier NETLIFY=true npm run generate` first')

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
const files = walk(DIST).map(f => relative(DIST, f).split('\\').join('/')).sort()
const text = file => readFileSync(join(DIST, file), 'utf8')
const textFiles = files.filter(f => /\.(html|js|mjs|css|json|webmanifest|txt|xml)$/.test(f) || !f.includes('.'))

// Everything the verifier site may serve. Anything else is a failure, so a new
// page, module or public file reaches this host only by being added here.
const ALLOWED = [
  /^verify\.html$/,
  /^verify\/_payload\.json$/,
  // Nuxt's SPA fallback and the not-found page, both this one app.
  /^200\.html$/,
  /^404\.html$/,
  /^_headers$/,
  /^_redirects$/,
  /^_nuxt\/[\w.-]+\.(js|css|woff2)$/,
  /^_nuxt\/builds\/latest\.json$/,
  /^_nuxt\/builds\/meta\/[\w-]+\.json$/,
  // The pinned verifier archive: the module, its glue, trust inputs, licences.
  /^verifier\/[\w.-]+$/,
  /^sample-share\.json$/,
  /^(icon\.svg|favicon\.ico|favicon-(16x16|32x32)\.png|apple-touch-icon\.png|android-chrome-(192x192|512x512)\.png|site\.webmanifest)$/,
]

test('the output holds only the verify page, the verifier and what the page loads', () => {
  const unexpected = files.filter(f => !ALLOWED.some(re => re.test(f)))
  assert.deepEqual(unexpected, [])
  for (const file of ['verify.html', 'verifier/alexandria_verify_wasm.js', 'verifier/alexandria_verify_wasm_bg.wasm', 'verifier/trust.json', 'sample-share.json', '_headers', '_redirects']) {
    assert.ok(files.includes(file), file)
  }
})

test('no analytics, form or service-worker code is in any file', () => {
  const problems = []
  for (const file of textFiles) {
    const body = text(file)
    if (/plausible\.io/.test(body)) problems.push(`${file}: analytics origin`)
    if (/\/api\/(early-access|pilot|partner|enquiry)/.test(body)) problems.push(`${file}: form endpoint`)
    if (/serviceWorker\s*\.\s*register/.test(body)) problems.push(`${file}: service worker`)
    if (/<form\b/.test(body)) problems.push(`${file}: form element`)
  }
  assert.deepEqual(problems, [])
})

test('the verifier host has no functions and its config publishes this output', () => {
  assert.equal(existsSync(join(DIST, '.netlify')), false)
  assert.equal(existsSync(join(BASE, 'netlify', 'functions')), false)
  assert.equal(existsSync(join(BASE, 'netlify', 'edge-functions')), false)
  const toml = readFileSync(join(BASE, 'netlify.toml'), 'utf8')
  assert.doesNotMatch(toml, /^\s*\[(functions|edge_functions|\[plugins\]|\[headers\]|\[redirects\])/m)
  assert.match(toml, /^\s*publish = "dist"$/m)
  assert.match(toml, /^\s*ALEXANDRIA_SITE = "verifier"$/m)
  assert.ok(statSync(DIST).isDirectory())
})

test('the root opens the verify page and other paths go to the main site', () => {
  const rules = readRedirects(join(DIST, '_redirects'))
  const served = path => files.includes(path.slice(1)) || files.includes(`${path.slice(1)}.html`)
  const host = 'https://verify.example.test'
  assert.deepEqual(follow(rules, `${host}/#vp=abc`, served), { status: 301, url: `${host}/verify#vp=abc` })
  assert.equal(follow(rules, `${host}/verify#vp=abc`, served), null)
  assert.equal(follow(rules, `${host}/verifier/trust.json`, served), null)
  assert.deepEqual(follow(rules, `${host}/technology`, served), { status: 301, url: 'https://alexandria.ifftu.dev/technology' })
  assert.deepEqual(follow(rules, `${host}/blog/introducing-alexandria`, served), { status: 301, url: 'https://alexandria.ifftu.dev/blog/introducing-alexandria' })
})

test('the verify page carries no marketing chrome', () => {
  const page = text('verify.html')
  assert.doesNotMatch(page, /application\/ld\+json/)
  assert.doesNotMatch(page, /Join the waiting list|Waiting list/)
  assert.match(page, /<a href="https:\/\/alexandria\.ifftu\.dev\/?"/)
})
