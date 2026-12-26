import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { finishOutput } from '../scripts/finish-output.mjs'
import { siteTarget, verifyPageUrl } from '../scripts/site-target.mjs'
import { follow, parseRedirects } from './netlify-redirects.mjs'

const work = mkdtempSync(join(tmpdir(), 'alexandria-site-target-'))
after(() => rmSync(work, { recursive: true, force: true }))

// What Nitro leaves in the marketing site's dist/_redirects, trimmed.
const NITRO_REDIRECTS = '/open  /app-open.html  200\n/recruiter  /employers  301\n\n/* /404.html 404'
const ORIGIN = 'https://verify.example.test'

let n = 0
function marketingOutput() {
  const dir = join(work, `out-${++n}`)
  mkdirSync(dir)
  writeFileSync(join(dir, '_redirects'), NITRO_REDIRECTS)
  for (const page of ['verify.html', 'learners.html']) writeFileSync(join(dir, page), '<!doctype html>')
  return dir
}
const servedFile = dir => path => existsSync(join(dir, `${path.replace(/\/$/, '')}.html`)) || existsSync(join(dir, path))

test('with the verifier origin set, the old address redirects with its path and fragment', async () => {
  const dir = marketingOutput()
  await finishOutput({ outDir: dir, env: { ALEXANDRIA_VERIFY_ORIGIN: ORIGIN } })
  const rules = parseRedirects(readFileSync(join(dir, '_redirects'), 'utf8'))
  const go = address => follow(rules, address, servedFile(dir))

  // The page file is still in the output; the rule must win over it.
  assert.deepEqual(go('https://site.example.test/verify'), { status: 301, url: `${ORIGIN}/verify` })
  assert.deepEqual(go('https://site.example.test/verify#vp=abc.def'), { status: 301, url: `${ORIGIN}/verify#vp=abc.def` })
  assert.deepEqual(go('https://site.example.test/verify/#vp=abc'), { status: 301, url: `${ORIGIN}/verify#vp=abc` })
  assert.deepEqual(go('https://site.example.test/verify.html?x=1#vp=abc'), { status: 301, url: `${ORIGIN}/verify?x=1#vp=abc` })
  // Everything else is left as Nitro wrote it.
  assert.equal(go('https://site.example.test/learners'), null)
  assert.deepEqual(go('https://site.example.test/recruiter'), { status: 301, url: 'https://site.example.test/employers' })
  assert.deepEqual(go('https://site.example.test/verify-me'), { status: 404, url: 'https://site.example.test/404.html' })
})

test('with the verifier origin unset, there is no redirect rule and _redirects is unchanged', async () => {
  const dir = marketingOutput()
  await finishOutput({ outDir: dir, env: {} })
  assert.equal(readFileSync(join(dir, '_redirects'), 'utf8'), NITRO_REDIRECTS)
  const rules = parseRedirects(NITRO_REDIRECTS)
  assert.equal(follow(rules, 'https://site.example.test/verify#vp=abc', servedFile(dir)), null)
})

test('the verifier origin must be a bare https origin', () => {
  for (const bad of ['http://verify.example.test', 'https://verify.example.test/verify', 'verify.example.test', 'https://verify.example.test/#x', 'https://user@verify.example.test']) {
    assert.throws(() => siteTarget({ ALEXANDRIA_VERIFY_ORIGIN: bad }), /ALEXANDRIA_VERIFY_ORIGIN/, bad)
  }
  assert.equal(siteTarget({ ALEXANDRIA_VERIFY_ORIGIN: `${ORIGIN}/` }).verifyOrigin, ORIGIN)
  assert.equal(siteTarget({ ALEXANDRIA_VERIFY_ORIGIN: '' }).verifyOrigin, null)
})

test('the build target is chosen by ALEXANDRIA_SITE', () => {
  assert.deepEqual(siteTarget({}), { verifier: false, outDir: 'dist', verifyOrigin: null })
  assert.deepEqual(siteTarget({ ALEXANDRIA_SITE: 'verifier' }), { verifier: true, outDir: 'verify-site/dist', verifyOrigin: null })
  assert.throws(() => siteTarget({ ALEXANDRIA_SITE: 'blog' }), /ALEXANDRIA_SITE/)
})

test('the verify page names the verifier origin as its address when it is set', () => {
  assert.equal(verifyPageUrl(siteTarget({ ALEXANDRIA_VERIFY_ORIGIN: ORIGIN })), 'https://verify.example.test/verify')
  assert.equal(verifyPageUrl(siteTarget({ ALEXANDRIA_SITE: 'verifier', ALEXANDRIA_VERIFY_ORIGIN: ORIGIN })), 'https://verify.example.test/verify')
  assert.equal(verifyPageUrl(siteTarget({})), 'https://alexandria.ifftu.dev/verify')
})
