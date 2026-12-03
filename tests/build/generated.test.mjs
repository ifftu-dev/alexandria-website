/**
 * Checks on the static output that ships. Run after `npm run generate`:
 *
 *   npm run generate && npm run test:build
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { matching, readRules, served } from '../../scripts/netlify-headers.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const DIST = join(ROOT, 'dist')
assert.ok(existsSync(join(DIST, '_headers')), 'no dist/_headers: run `npm run generate` first')
const rules = readRules(join(DIST, '_headers'))
const html = page => readFileSync(join(DIST, page), 'utf8')

// The site policy exactly as netlify.toml served it before /verify got its own.
const SITE_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://plausible.io; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://plausible.io; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"
const VERIFY_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://cloudflare-dns.com; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"

test('netlify.toml sets no policy, so dist/_headers is the only source', () => {
  assert.doesNotMatch(readFileSync(join(ROOT, 'netlify.toml'), 'utf8'), /^\s*Content-Security-Policy\s*=/m)
})

test('/verify and /verify.html are served exactly their own policy', () => {
  for (const path of ['/verify', '/verify.html']) {
    const csp = served(rules, path)['content-security-policy']
    assert.equal(csp, VERIFY_CSP, path)
    assert.match(csp, /script-src [^;]*'wasm-unsafe-eval'/)
    assert.match(csp, /connect-src 'self' https:\/\/cloudflare-dns\.com;/)
    assert.doesNotMatch(csp, /plausible/)
    // The narrow rule must be the last match, or Netlify serves the site policy.
    assert.equal(matching(rules, path).get('content-security-policy').at(-1), VERIFY_CSP)
  }
})

test('every other path keeps the site policy', () => {
  for (const path of ['/', '/learners', '/blog/introducing-alexandria', '/verifier/alexandria_verify_wasm.js', '/_nuxt/entry.js', '/verify-me', '/404.html']) {
    assert.equal(served(rules, path)['content-security-policy'], SITE_CSP, path)
  }
})

test('the verify page loads no analytics; other pages do', () => {
  assert.doesNotMatch(html('verify.html'), /plausible\.io/)
  for (const page of ['index.html', 'learners.html', 'technology.html']) {
    assert.match(html(page), /<script[^>]+src="https:\/\/plausible\.io\/js\/script\.outbound-links\.file-downloads\.tagged-events\.js"/, page)
  }
})

test('generated links to /verify are plain anchors', () => {
  // A NuxtLink without `external` still renders an <a>, so the HTML alone cannot
  // tell them apart; tests/verifier.test.mjs checks the source. This checks the
  // links survived the change at all.
  assert.match(html('learners.html'), /<a href="\/verify"/)
})

test('the verifier archive is in the output', () => {
  for (const file of ['alexandria_verify_wasm.js', 'alexandria_verify_wasm_bg.wasm', 'trust.json']) {
    assert.ok(existsSync(join(DIST, 'verifier', file)), file)
  }
})

test('the share link is read and cleared before any other script on /verify runs', () => {
  const page = html('verify.html')
  // Every script that executes, in document order; the import map only declares.
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => !/type="importmap"/.test(attrs))
  assert.match(scripts[0]?.[1] ?? '', /data-hid="share-fragment"/)
  assert.match(scripts[0]?.[2] ?? '', /history\.replaceState\(history\.state,'',location\.pathname\+location\.search\)/)
  assert.ok(page.indexOf('data-hid="share-fragment"') < page.indexOf('type="module"'))
})

test('the sample share file is in the output', () => {
  const sample = JSON.parse(readFileSync(join(DIST, 'sample-share.json'), 'utf8'))
  assert.equal(sample.format_version, 'alexandria-credential-bundle/2.0')
  assert.equal(sample.credentials.length, 1)
  assert.ok(sample.status_list_credentials.length >= 1)
  assert.equal(existsSync(join(DIST, 'sample-credential.json')), false)
})
