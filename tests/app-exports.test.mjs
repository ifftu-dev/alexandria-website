/**
 * Files the app really writes, through the whole check /verify runs. The
 * vectors hold the verifier to the reference; these hold the page to the app's
 * exports: a bundle with `credentials[]`, a two-proof set, `did:peer:4`
 * issuers carried once in `did_documents`, and signed status lists.
 */
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { checkCredential } from '../utils/credentialCheck.ts'
import { appExport, loadBrowserBuild, shareFragment, skipWithoutVerifier } from './vector-support.mjs'

const skip = skipWithoutVerifier()
let verifier
before(async () => { if (!skip) verifier = await loadBrowserBuild() })

const NOW = new Date('2026-12-25T00:00:00Z')
const noLookup = async (url) => { throw new Error(`unexpected request to ${url}`) }

async function verdicts(input) {
  const checked = await checkCredential(input, { verifier, fetch: noLookup, now: NOW })
  assert.equal(checked.ok, true, checked.message)
  return checked.views.map(v => [v.verdict, v.reason])
}

/** The export with `change` applied to its parsed form. */
function altered(name, change) {
  const file = JSON.parse(appExport(name))
  change(file)
  return JSON.stringify(file)
}

const VALID = ['Valid', null]
const MISSING = ['Can’t confirm yet', 'Status information is missing.']

test('the exports have the shape the app writes', () => {
  const file = JSON.parse(appExport('share-valid'))
  assert.equal(file.format_version, 'alexandria-credential-bundle/2.0')
  assert.equal(file.did_documents.length, 1)
  assert.match(file.credentials[0].issuer, /^did:peer:4zQm/)
  assert.deepEqual(file.credentials[0].proof.map(p => p.cryptosuite), ['eddsa-jcs-2022', 'mldsa65-jcs-2024'])
})

test('a share file and its link are valid', { skip }, async () => {
  for (const name of ['share-valid', 'share-self-issued']) {
    assert.deepEqual(await verdicts(appExport(name)), [VALID], name)
    assert.deepEqual(await verdicts(shareFragment(appExport(name))), [VALID], `${name} as a link`)
  }
})

test('a revoked share is not valid, alone or beside a valid one', { skip }, async () => {
  const revoked = ['Not valid', 'Revoked by its issuer.']
  assert.deepEqual(await verdicts(appExport('share-revoked')), [revoked])
  assert.deepEqual(await verdicts(appExport('export-all-one-revoked')), [VALID, revoked])
})

test('an altered export is not valid', { skip }, async () => {
  const want = ['Not valid', 'The signature does not match the issuer’s key.']
  const share = altered('share-valid', (f) => { f.credentials[0].credentialSubject.score = 0.99 })
  const single = altered('single-credential', (c) => { c.credentialSubject.level = 5 })
  assert.deepEqual(await verdicts(share), [want])
  assert.deepEqual(await verdicts(single), [want])
})

test('a missing or altered status list is never valid', { skip }, async () => {
  assert.deepEqual(await verdicts(appExport('share-status-missing')), [MISSING])
  assert.deepEqual(await verdicts(appExport('single-credential')), [MISSING])
  assert.deepEqual(await verdicts(altered('share-revoked', (f) => { f.status_list_credentials = [] })), [MISSING])
  const clear = JSON.parse(appExport('share-valid')).status_list_credentials[0].credentialSubject
  const forged = altered('share-revoked', (f) => { f.status_list_credentials[0].credentialSubject = clear })
  assert.deepEqual(await verdicts(forged), [['Can’t confirm yet', 'The status information supplied is not provably the issuer’s.']])
})

test('a cut-off export is refused, not judged', { skip }, async () => {
  const checked = await checkCredential(appExport('share-valid').slice(0, 900), { verifier, fetch: noLookup, now: NOW })
  assert.deepEqual(checked, { ok: false, message: 'That is not valid JSON. Paste the whole file, including the outer braces.' })
})
