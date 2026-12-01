/**
 * The browser build of the reference verifier, run over the shared conformance
 * vectors: vectors in, decisions out. It must give the reference decision,
 * pending reasons and flags for every one.
 *
 * Needs the module in public/verifier (npm run fetch:verifier): skipped without
 * it locally, failed without it in CI (vector-support.mjs, skipWithoutVerifier).
 */
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { inputFor, loadBrowserBuild, skipWithoutVerifier, signDataIntegrity, vectors } from './vector-support.mjs'

/**
 * The only exceptions. These two vectors set a policy other than the default,
 * and the browser build always applies the default, so their decision differs
 * and nothing else does.
 */
const NON_DEFAULT_POLICY = ['09-expired-permissive-policy', '10-type-not-allowed']

const skip = skipWithoutVerifier()
let verifier
before(async () => { if (!skip) verifier = await loadBrowserBuild() })

const run = (input, now, trust = null) => JSON.parse(verifier.verify(input, now, null, trust)).credentials

test('the helper signs a status list exactly as the app does', () => {
  // Ed25519 is deterministic: re-signing a vector's list must give its proof.
  const [[, bundle]] = vectors('bundles')
  const list = bundle.bundle.status_list_credentials[0]
  const resigned = signDataIntegrity(list, 'vector-issuer', list.issuer, list.proof.created)
  assert.equal(resigned.proof.proofValue, list.proof.proofValue)
})

test('every credential vector gives the reference result', { skip }, () => {
  const all = vectors()
  assert.equal(all.length, 31)
  const seen = []
  for (const [name, v] of all) {
    const { input, statusValidFrom } = inputFor(v)
    const [outcome] = run(input, v.verificationTime)
    const expected = { ...v.expect, ...(statusValidFrom ? { statusValidFrom } : {}) }
    if (NON_DEFAULT_POLICY.includes(name)) {
      seen.push(name)
      const { acceptanceDecision: got, ...flags } = outcome.result
      const { acceptanceDecision: want, ...wanted } = expected
      assert.notEqual(got, want, `${name}: listed as an exception but agrees`)
      assert.deepEqual(flags, wanted, name)
      continue
    }
    assert.deepEqual(outcome.result, expected, `${name}: ${v.description}`)
    assert.equal(outcome.decision, expected.acceptanceDecision, name)
    assert.deepEqual(outcome.pendingReasons, expected.pendingReasons, name)
    assert.equal(outcome.statusValidFrom ?? undefined, expected.statusValidFrom, name)
  }
  assert.deepEqual(seen, NON_DEFAULT_POLICY)
})

test('a credential that names status lists is pending when sent bare', { skip }, () => {
  for (const [name, v] of vectors().filter(([, v]) => Object.keys(v.store.statusLists).length)) {
    const [outcome] = run(JSON.stringify(v.credential), v.verificationTime)
    assert.equal(outcome.decision, 'pending', name)
    assert.ok(outcome.pendingReasons.some(r => /^(status|suspension)_list_missing$/.test(r)), name)
  }
})

test('every bundle vector gives the reference result for each credential', { skip }, () => {
  const all = vectors('bundles')
  assert.equal(all.length, 10)
  for (const [name, v] of all) {
    const got = run(JSON.stringify(v.bundle), v.verificationTime).map(({ result: r }) => ({
      credentialId: r.credentialId,
      acceptanceDecision: r.acceptanceDecision,
      pendingReasons: r.pendingReasons,
      revoked: r.revoked,
      suspended: r.suspended,
      ...(r.statusValidFrom ? { statusValidFrom: r.statusValidFrom } : {}),
    }))
    assert.deepEqual(got, v.expect, `${name}: ${v.description}`)
  }
})

test('every attestation vector gives the reference result under its trust inputs', { skip }, () => {
  const all = vectors('attestation')
  assert.equal(all.length, 13)
  for (const [name, v] of all) {
    const [{ result }] = run(JSON.stringify(v.credential), v.verificationTime, JSON.stringify(v.trust))
    assert.deepEqual(
      { attestation: result.attestation, verifiedAssuranceLevel: result.verifiedAssuranceLevel, acceptanceDecision: result.acceptanceDecision },
      v.expect,
      `${name}: ${v.description}`,
    )
  }
})
