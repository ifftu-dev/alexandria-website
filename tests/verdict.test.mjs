/**
 * Result to view: the pure mapping from one verification outcome of the browser
 * build to what /verify shows. The wording is protocol specification §14.12c
 * (app repository, docs/protocol-specification.md).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusalMessage, verdictCounts, verdictView } from '../utils/verdict.ts'

const KEY = 'did:key:z6MkvwtuLDu19TcdGubq4U8c81JmgULwCSrdExbBCCZ6oVQT'

/** An accepted outcome with no status lists, changed by `result` and `outcome` fields. */
function outcome({ decision = 'accept', pendingReasons = [], provenance = { case: 'key', key: KEY }, statusValidFrom = null, ...result } = {}) {
  return {
    index: 0,
    credentialId: 'urn:uuid:c',
    decision,
    pendingReasons,
    provenance,
    statusValidFrom,
    result: {
      credentialId: 'urn:uuid:c',
      validSignature: true,
      issuerResolved: true,
      revoked: false,
      statusValid: true,
      expired: false,
      subjectBound: true,
      integrityAnchored: false,
      suspended: false,
      superseded: false,
      verificationTime: '2026-12-01T00:00:00Z',
      ...(statusValidFrom ? { statusValidFrom } : {}),
      pendingReasons,
      attestation: { outcome: 'not_supplied' },
      verifiedAssuranceLevel: 'local',
      acceptanceDecision: decision,
      ...result,
    },
  }
}

const NEW_LINK = 'Ask the holder for a new share link.'
const USE_APP = 'Check the credential with the Alexandria app.'

// [case, outcome, expected headline fields]
const TABLE = [
  ['valid, dated by its status lists', outcome({ statusValidFrom: '2026-11-12T09:30:00Z' }),
    { state: 'valid', verdict: 'Valid', symbol: '✓', reason: null, nextStep: null, provenance: `Signed by ${KEY}`, caution: false, status: 'Issuer’s status as of November 12, 2026' }],
  ['valid, names no status list', outcome(),
    { state: 'valid', verdict: 'Valid', symbol: '✓', reason: null, nextStep: null, provenance: `Signed by ${KEY}`, caution: false, status: 'This credential names no status list, so it cannot be revoked.' }],
  ['valid, organisation lists the key', outcome({ provenance: { case: 'organisation', name: 'Org Ltd', domain: 'org.example' } }),
    { state: 'valid', provenance: 'Issued by Org Ltd (org.example)', caution: false }],
  ['valid, organisation does not list the key', outcome({ provenance: { case: 'organisation_key_not_listed', key: KEY, name: 'Org Ltd', domain: 'org.example' } }),
    { state: 'valid', provenance: `Signed by ${KEY}. Org Ltd does not list this key, so it does not stand behind this credential.`, caution: false }],
  ['valid, organisation unnamed and not listing the key', outcome({ provenance: { case: 'organisation_key_not_listed', key: KEY, name: null, domain: 'org.example' } }),
    { state: 'valid', provenance: `Signed by ${KEY}. org.example does not list this key, so it does not stand behind this credential.` }],
  ['valid, organisation could not be checked', outcome({ provenance: { case: 'organisation_unchecked', key: KEY, name: 'Org Ltd', domain: 'org.example' } }),
    { state: 'valid', provenance: `Signed by ${KEY}. It names Org Ltd; that could not be checked.`, caution: false }],
  ['valid, self-reported: caution, verdict unchanged', outcome({ provenance: { case: 'self_reported' } }),
    { state: 'valid', verdict: 'Valid', symbol: '✓', provenance: 'Self-reported. Nothing outside the holder’s device checked these figures.', caution: true }],

  ['revoked', outcome({ decision: 'reject', revoked: true, statusValidFrom: '2026-05-10T00:00:00Z' }),
    { state: 'not-valid', verdict: 'Not valid', symbol: '✕', reason: 'Revoked by its issuer.', nextStep: null, provenance: null, status: null }],
  ['suspended', outcome({ decision: 'reject', suspended: true }),
    { state: 'not-valid', reason: 'Suspended by its issuer, who may reinstate it.' }],
  ['expired', outcome({ decision: 'reject', expired: true }),
    { state: 'not-valid', reason: 'Expired.' }],
  ['signature first, before revoked', outcome({ decision: 'reject', validSignature: false, revoked: true }),
    { state: 'not-valid', reason: 'The signature does not match the issuer’s key.' }],
  ['issuer before signature it could not check', outcome({ decision: 'reject', validSignature: false, issuerResolved: false }),
    { state: 'not-valid', reason: 'The issuer could not be identified, so the signature was not checked.' }],
  ['revoked before suspended and expired', outcome({ decision: 'reject', revoked: true, suspended: true, expired: true }),
    { state: 'not-valid', reason: 'Revoked by its issuer.' }],
  ['suspended before expired', outcome({ decision: 'reject', suspended: true, expired: true }),
    { state: 'not-valid', reason: 'Suspended by its issuer, who may reinstate it.' }],
  ['invalid attestation evidence', outcome({ decision: 'reject', attestation: { outcome: 'invalid', reason: 'wrong_nonce' } }),
    { state: 'not-valid', reason: 'Its device attestation evidence is invalid.' }],
  ['subject not a DID', outcome({ decision: 'reject', subjectBound: false }),
    { state: 'not-valid', reason: 'It is not bound to a person: its subject is not a DID.' }],
  ['custody defect', outcome({ decision: 'reject', custodyDefects: ['issuer_custody_self_issued'] }),
    { state: 'not-valid', reason: 'It says the issuer held the answers, but it is self-issued.' }],
  ['coverage statement mismatch', outcome({ decision: 'reject', coverageStatementMismatch: true }),
    { state: 'not-valid', reason: 'Its coverage statement does not match the integrity assertion.' }],
  ['rejected for a reason the result does not flag', outcome({ decision: 'reject' }),
    { state: 'not-valid', reason: 'It fails verification.' }],

  ['status list missing', outcome({ decision: 'pending', pendingReasons: ['status_list_missing'] }),
    { state: 'cannot-confirm', verdict: 'Can’t confirm yet', symbol: '?', reason: 'Status information is missing.', nextStep: NEW_LINK, provenance: null, status: null }],
  ['suspension list missing', outcome({ decision: 'pending', pendingReasons: ['suspension_list_missing'] }),
    { state: 'cannot-confirm', reason: 'Status information is missing.', nextStep: NEW_LINK }],
  ['status list unavailable', outcome({ decision: 'pending', pendingReasons: ['status_list_unavailable'] }),
    { state: 'cannot-confirm', reason: 'The status information supplied is not provably the issuer’s.', nextStep: NEW_LINK }],
  ['unavailable before missing', outcome({ decision: 'pending', pendingReasons: ['status_list_missing', 'suspension_list_unavailable'] }),
    { state: 'cannot-confirm', reason: 'The status information supplied is not provably the issuer’s.', nextStep: NEW_LINK }],
  ['issuer key missing, first of all', outcome({ decision: 'pending', issuerResolved: false, pendingReasons: ['status_list_missing', 'issuer_key_missing'] }),
    { state: 'cannot-confirm', reason: 'This tool cannot identify the issuer.', nextStep: USE_APP }],
  ['issuer key unavailable', outcome({ decision: 'pending', issuerResolved: false, pendingReasons: ['issuer_key_unavailable'] }),
    { state: 'cannot-confirm', reason: 'This tool cannot identify the issuer.', nextStep: USE_APP }],
  ['supersession state unavailable', outcome({ decision: 'pending', pendingReasons: ['supersession_state_unavailable'] }),
    { state: 'cannot-confirm', reason: 'Whether a newer credential replaces it could not be checked.', nextStep: USE_APP }],
  ['integrity anchor unavailable', outcome({ decision: 'pending', pendingReasons: ['integrity_anchor_unavailable'] }),
    { state: 'cannot-confirm', reason: 'The public record it names could not be checked.', nextStep: USE_APP }],
  ['a reason this page does not know', outcome({ decision: 'pending', pendingReasons: ['something_new'] }),
    { state: 'cannot-confirm', reason: 'The verifier did not say what is missing.', nextStep: USE_APP }],
]

test('a result maps to the verdict, provenance, status line and next step', () => {
  for (const [name, input, want] of TABLE) {
    const view = verdictView(input)
    const got = {
      state: view.state, verdict: view.verdict, symbol: view.symbol, reason: view.reason, nextStep: view.nextStep,
      provenance: view.provenance?.text ?? null, caution: view.provenance?.caution ?? false, status: view.status,
    }
    for (const key of Object.keys(want)) assert.deepEqual(got[key], want[key], `${name}: ${key}`)
  }
})

test('a pending result never maps to the acceptance state', () => {
  const reasons = ['status_list_missing', 'status_list_unavailable', 'suspension_list_missing', 'suspension_list_unavailable',
    'issuer_key_missing', 'issuer_key_unavailable', 'supersession_state_unavailable', 'integrity_anchor_unavailable', 'unknown_reason']
  const valid = verdictView(outcome())
  for (const reasonSet of [[], ...reasons.map(r => [r]), reasons]) {
    // Even a result whose every flag looks clean, with a dated status.
    const view = verdictView(outcome({ decision: 'pending', pendingReasons: reasonSet, statusValidFrom: '2026-11-12T00:00:00Z' }))
    assert.notEqual(view.state, valid.state, String(reasonSet))
    assert.notEqual(view.verdict, valid.verdict, String(reasonSet))
    assert.notEqual(view.symbol, valid.symbol, String(reasonSet))
    assert.ok(view.reason, `${reasonSet}: names what could not be read`)
    assert.ok(view.nextStep, `${reasonSet}: gives one next step`)
  }
})

test('details carry the checks, the codes, where the status came from and what was not checked', () => {
  const revoked = verdictView(outcome({ decision: 'reject', revoked: true, statusValidFrom: '2026-05-10T00:00:00Z' })).details
  assert.deepEqual(revoked.reasonCodes, ['revoked'])
  assert.equal(revoked.checks.find(c => c.label === 'Revocation')?.state, 'fail')
  assert.equal(revoked.checks.find(c => c.label === 'Signature')?.state, 'pass')
  assert.match(revoked.statusSource, /supplied with the credential by whoever shared it/)
  assert.match(revoked.statusSource, /May 10, 2026/)
  assert.match(revoked.holder, /cannot tell who holds the credential/)
  assert.ok(revoked.notChecked.some(line => /chain/i.test(line)))

  const missing = verdictView(outcome({ decision: 'pending', pendingReasons: ['status_list_missing'] })).details
  assert.deepEqual(missing.reasonCodes, ['status_list_missing'])
  assert.equal(missing.checks.find(c => c.label === 'Revocation')?.state, 'unknown')
  assert.match(missing.statusSource, /No status/)

  const android = verdictView(outcome({ attestation: { outcome: 'unverifiable', platform: 'android' } })).details
  assert.ok(android.notChecked.some(line => /attestation evidence this page cannot check/.test(line)))
})

test('several results count as three verdicts and nothing more', () => {
  const views = [
    outcome(), outcome({ statusValidFrom: '2026-11-12T00:00:00Z' }),
    outcome({ decision: 'pending', pendingReasons: ['status_list_missing'] }),
  ].map(verdictView)
  assert.deepEqual(verdictCounts(views), { valid: 2, cannotConfirm: 1, notValid: 0 })
})

test('an input the verifier refuses is described in plain words', () => {
  assert.match(refusalMessage('{"error":"unrecognised"}'), /not a credential, share file or share link/)
  assert.match(refusalMessage('{"error":"share_link","reason":"encoding"}'), /share link is damaged/)
  assert.match(refusalMessage('{"error":"share_link","reason":"no_fragment"}'), /carries no credential/)
  assert.match(refusalMessage('{"error":"json","reason":"invalid"}'), /not valid JSON/)
  assert.match(refusalMessage('{"error":"json","reason":"too_large"}'), /larger than/)
  assert.match(refusalMessage('{"error":"credential","index":1,"reason":"invalid"}'), /Item 2/)
  assert.match(refusalMessage(new Error('boom')), /could not run the check/)
})
