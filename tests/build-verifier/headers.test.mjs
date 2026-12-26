/**
 * The verifier site's response headers, read from the built `_headers` the way
 * Netlify serves them. Run after generating the verifier site (site.test.mjs).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { readRules, served } from '../../scripts/netlify-headers.mjs'

const DIST = fileURLToPath(new URL('../../verify-site/dist/', import.meta.url))
assert.ok(existsSync(join(DIST, '_headers')), 'no verify-site/dist/_headers: run `ALEXANDRIA_SITE=verifier NETLIFY=true npm run generate` first')
const rules = readRules(join(DIST, '_headers'))

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
const files = walk(DIST).map(f => relative(DIST, f).split('\\').join('/'))

// Every inline script a browser runs on these pages: no src, and a type that
// executes (classic, module, or an import map). Data blocks are not run.
const RUNS = new Set(['', 'text/javascript', 'module', 'importmap'])
const inlineHashes = [...new Set(files.filter(f => f.endsWith('.html')).flatMap(f =>
  [...readFileSync(join(DIST, f), 'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => !/\bsrc=/.test(attrs) && RUNS.has(/\btype="([^"]*)"/.exec(attrs)?.[1] ?? ''))
    .map(([, , body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`),
))].sort()

const EXPECTED = {
  'content-security-policy': [
    "default-src 'none'",
    `script-src 'self' 'wasm-unsafe-eval' ${inlineHashes.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self' https://cloudflare-dns.com",
    "manifest-src 'self'",
    "worker-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; '),
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

test('the pages run inline scripts, so the policy names each by hash', () => {
  // The share-fragment reader, the theme bootstrap, Nuxt's config and import map.
  assert.ok(inlineHashes.length >= 4, inlineHashes.join(' '))
})

test('every path is served exactly the verifier policy', () => {
  const paths = ['/', '/verify', '/verify/', '/verify.html', ...files.map(f => `/${f}`)]
  for (const path of paths) {
    const headers = served(rules, path)
    for (const [name, value] of Object.entries(EXPECTED)) assert.equal(headers[name], value, `${name} on ${path}`)
  }
})

test('nothing in the policy allows inline script, eval or another script origin', () => {
  const csp = EXPECTED['content-security-policy']
  const script = /script-src ([^;]*)/.exec(served(rules, '/verify')['content-security-policy'])?.[1] ?? ''
  assert.doesNotMatch(script, /'unsafe-inline'|'unsafe-eval'|https?:|\*/)
  assert.equal(served(rules, '/verify')['content-security-policy'], csp)
})
