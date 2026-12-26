/**
 * The signature check in scripts/rebuild-verifier.mjs, with cosign replaced
 * by a stand-in script or left out.
 */
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { checkListSignature, cosignRunner, signatureArgs } from '../scripts/rebuild-verifier.mjs'

const WORKFLOW = 'https://github.com/ifftu-dev/alexandria-website/.github/workflows/verifier-publish.yml'
const ISSUER = 'https://token.actions.githubusercontent.com'
const LIST = Buffer.from('{"format":1}\n')
const BUNDLE = Buffer.from('{"bundle":true}\n')

function dir(t) {
  const d = mkdtempSync(join(tmpdir(), 'rebuild-verifier-test-'))
  t.after(() => rmSync(d, { recursive: true, force: true }))
  return d
}

/** A `cosign` stand-in that records its arguments and exits with `code`. */
function fakeCosign(t, code, stderr = '') {
  const d = dir(t)
  const bin = join(d, 'cosign')
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' "$@" > "${join(d, 'args')}"\nprintf '%s' '${stderr}' >&2\nexit ${code}\n`)
  chmodSync(bin, 0o755)
  return { command: bin, args: () => readFileSync(join(d, 'args'), 'utf8').trim().split('\n') }
}

test('a tag is checked against the publish workflow at exactly that tag', () => {
  assert.deepEqual(signatureArgs({ list: 'l', bundle: 'b', ref: 'verify-v1.2.0' }), [
    'verify-blob', '--bundle', 'b', '--certificate-identity', `${WORKFLOW}@refs/tags/verify-v1.2.0`, '--certificate-oidc-issuer', ISSUER, 'l',
  ])
})

test('any other ref is checked against the publish workflow at some verify-v* tag', () => {
  assert.deepEqual(signatureArgs({ list: 'l', bundle: 'b', ref: '0123abc' }), [
    'verify-blob', '--bundle', 'b',
    '--certificate-identity-regexp', '^https://github\\.com/ifftu-dev/alexandria-website/\\.github/workflows/verifier-publish\\.yml@refs/tags/verify-v',
    '--certificate-oidc-issuer', ISSUER, 'l',
  ])
})

test('with cosign installed, a list whose bundle verifies is verified', (t) => {
  const cosign = fakeCosign(t, 0)
  const result = checkListSignature({ listBytes: LIST, bundleBytes: BUNDLE, ref: 'verify-v1.0.0', run: cosignRunner({ command: cosign.command }) })
  assert.deepEqual(result, { status: 'verified' })
  const args = cosign.args()
  assert.equal(args[0], 'verify-blob')
  assert.ok(args.includes(`${WORKFLOW}@refs/tags/verify-v1.0.0`))
})

test('with cosign installed, a bundle that does not verify fails with cosign\'s reason', (t) => {
  const cosign = fakeCosign(t, 1, 'Error: none of the expected identities matched')
  const result = checkListSignature({ listBytes: LIST, bundleBytes: BUNDLE, ref: 'verify-v1.0.0', run: cosignRunner({ command: cosign.command }) })
  assert.equal(result.status, 'failed')
  assert.match(result.reason, /none of the expected identities matched/)
})

test('without cosign, the list is unverified and the reason says so', (t) => {
  const result = checkListSignature({ listBytes: LIST, bundleBytes: BUNDLE, ref: 'verify-v1.0.0', run: cosignRunner({ command: join(dir(t), 'no-cosign-here') }) })
  assert.equal(result.status, 'unverified')
  assert.match(result.reason, /cosign is not installed/)
})

test('without a bundle, the list is unverified and cosign is not run', () => {
  const result = checkListSignature({ listBytes: LIST, bundleBytes: null, ref: 'verify-v1.0.0', run: () => { throw new Error('ran') } })
  assert.equal(result.status, 'unverified')
  assert.match(result.reason, /no Sigstore bundle/)
})

test('a list whose bundle does not verify stops the rebuild before anything is fetched', (t) => {
  const cosign = fakeCosign(t, 1, 'Error: no matching signatures')
  const d = dir(t)
  writeFileSync(join(d, 'build-files.json'), LIST)
  writeFileSync(join(d, 'build-files.json.sigstore.json'), BUNDLE)
  const script = new URL('../scripts/rebuild-verifier.mjs', import.meta.url).pathname
  const out = spawnSync(process.execPath, [script, 'verify-v1.0.0', '--list', join(d, 'build-files.json'), '--repo', join(d, 'no-repo')], {
    encoding: 'utf8',
    env: { PATH: `${dirname(cosign.command)}:${process.env.PATH}` },
  })
  assert.equal(out.status, 1)
  assert.match(out.stderr, /does not verify for verify-v1\.0\.0: Error: no matching signatures/)
  assert.match(out.stderr, /nothing was rebuilt/)
})
