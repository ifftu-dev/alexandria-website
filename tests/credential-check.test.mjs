/**
 * The organisation lookup and the check that wraps it: inspect, look up each
 * DNS name the verifier asks for, verify, word the result. The resolver is
 * stubbed; the verifier is the real browser build (skipped without it).
 */
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { LOOKUP_TIMEOUT_MS, RESOLVER, checkCredential, lookupTxt, txtRecord } from '../utils/credentialCheck.ts'
import { HAVE_VERIFIER, NO_VERIFIER, loadBrowserBuild, shareFragment, txtValue, vector } from './vector-support.mjs'

const skip = !HAVE_VERIFIER && NO_VERIFIER
let verifier
before(async () => { if (HAVE_VERIFIER) verifier = await loadBrowserBuild() })

/** A DoH JSON answer for `name` carrying TXT records given as their `data` strings. */
const answer = (name, ...data) => Response.json({ Status: 0, Answer: data.map(d => ({ name, type: 16, TTL: 300, data: d })) })
/** A fetch that never answers unless aborted. */
const hanging = (_url, init) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))

test('TXT data is unquoted and its strings joined', () => {
  for (const [data, want] of [
    ['"v=alexandria-org1; name=Org"', 'v=alexandria-org1; name=Org'],
    ['"v=alexandria-org1; key=did:key:z6Mk" "abc"', 'v=alexandria-org1; key=did:key:z6Mkabc'],
    ['"say \\"hi\\""', 'say "hi"'],
    ['"a\\059b"', 'a;b'],
    ['"back\\\\slash"', 'back\\slash'],
    ['unquoted', 'unquoted'],
  ]) assert.equal(txtRecord(data), want, data)
})

test('escaped bytes are decoded as UTF-8, across split strings', () => {
  // "Université" as a resolver presents it: é is the two bytes \195\169.
  assert.equal(txtRecord('"v=alexandria-org1; name=Universit\\195\\169 de Lyon"'), 'v=alexandria-org1; name=Université de Lyon')
  // A record split between the two bytes of one character still joins whole.
  assert.equal(txtRecord('"name=Universit\\195" "\\169; key=did:key:z6Mk"'), 'name=Université; key=did:key:z6Mk')
  // Raw (unescaped) non-ASCII passes through, and quotes and backslashes unescape.
  assert.equal(txtRecord('"name=Ærø \\"Co\\" a\\\\b"'), 'name=Ærø "Co" a\\b')
})

test('a lookup asks the one resolver for the name, in its JSON form', async () => {
  const seen = []
  const fetch = async (url, init) => { seen.push({ url: String(url), init }); return answer('_alexandria.org.example', '"a" "b"', '"c"') }
  assert.deepEqual(await lookupTxt('_alexandria.org.example', { fetch }), ['ab', 'c'])
  const [{ url, init }] = seen
  assert.equal(url, `${RESOLVER}?name=_alexandria.org.example&type=TXT`)
  assert.equal(new Headers(init.headers).get('accept'), 'application/dns-json')
  assert.equal(init.credentials, 'omit')
  assert.equal(init.referrerPolicy, 'no-referrer')
  assert.equal(LOOKUP_TIMEOUT_MS, 5000)
})

test('a name that does not exist has no records; a failure or a timeout is null', async () => {
  const name = '_alexandria.org.example'
  assert.deepEqual(await lookupTxt(name, { fetch: async () => Response.json({ Status: 3 }) }), [])
  assert.deepEqual(await lookupTxt(name, { fetch: async () => Response.json({ Status: 0, Answer: [{ name, type: 5, data: 'x.' }] }) }), [])
  assert.equal(await lookupTxt(name, { fetch: async () => Response.json({ Status: 2 }) }), null)
  assert.equal(await lookupTxt(name, { fetch: async () => new Response('no', { status: 503 }) }), null)
  assert.equal(await lookupTxt(name, { fetch: async () => { throw new TypeError('offline') } }), null)
  assert.equal(await lookupTxt(name, { fetch: async () => new Response('not json') }), null)
  const started = Date.now()
  assert.equal(await lookupTxt(name, { fetch: hanging, timeoutMs: 40 }), null)
  assert.ok(Date.now() - started < 1000)
})

// The organisation lookup, end to end, with the request stubbed four ways.
// Vector 20's credential names org.example; its descriptor lists the key,
// vector 21's does not.
test('key listed, key not listed, lookup failed, lookup timed out: one verdict, four provenance lines', { skip }, async () => {
  const v = vector('20-organisation-backing-verified')
  const input = JSON.stringify(v.credential)
  const now = new Date(v.verificationTime)
  const name = '_alexandria.org.example'
  const key = v.credential.issuer.id
  const listed = txtValue(v.organisationDescriptor)
  const notListed = txtValue(vector('21-organisation-key-not-listed').organisationDescriptor)
  // The listed record arrives split in two strings, as a long TXT record does.
  const split = `"${listed.slice(0, 40)}" "${listed.slice(40)}"`

  const cases = {
    'key listed': { fetch: async () => answer(name, split), line: 'Issued by Vector Organisation Ltd (org.example)' },
    'key not listed': { fetch: async () => answer(name, `"${notListed}"`), line: `Signed by ${key}. Vector Organisation does not list this key, so it does not stand behind this credential.` },
    'lookup failed': { fetch: async () => { throw new TypeError('offline') }, line: `Signed by ${key}. It names Vector Organisation; that could not be checked.` },
    'lookup timed out': { fetch: hanging, line: `Signed by ${key}. It names Vector Organisation; that could not be checked.` },
  }
  const seen = []
  for (const [label, { fetch, line }] of Object.entries(cases)) {
    const checked = await checkCredential(input, { verifier, fetch, now, timeoutMs: 40 })
    assert.equal(checked.ok, true, label)
    const [view] = checked.views
    assert.equal(view.provenance?.text, line, label)
    const { provenance: _p, details: { provenance: _dp, ...details }, ...headline } = view
    seen.push({ headline, details })
  }
  assert.equal(seen[0].headline.verdict, 'Valid')
  for (const other of seen.slice(1)) assert.deepEqual(other, seen[0])
})

test('a credential that names no organisation makes no request', { skip }, async () => {
  let requests = 0
  const fetch = async () => { requests++; return Response.json({ Status: 0 }) }
  const v = vector('01-valid')
  const checked = await checkCredential(JSON.stringify(v.credential), { verifier, fetch, now: new Date(v.verificationTime) })
  assert.equal(checked.ok, true)
  assert.equal(checked.views[0].verdict, 'Valid')
  assert.equal(requests, 0)
})

test('lookups for several organisations run in parallel', { skip }, async () => {
  const one = vector('20-organisation-backing-verified').credential
  const other = structuredClone(vector('19-object-issuer').credential)
  other.issuer.domain = 'other.example' // the signature fails, but the lookup is still asked for
  let inFlight = 0
  let most = 0
  const fetch = async () => {
    most = Math.max(most, ++inFlight)
    await new Promise(resolve => setTimeout(resolve, 20))
    inFlight--
    return Response.json({ Status: 3 })
  }
  const checked = await checkCredential(JSON.stringify([one, other]), { verifier, fetch, now: new Date('2026-06-01T00:00:00Z') })
  assert.equal(checked.ok, true)
  assert.deepEqual(checked.lookups, ['_alexandria.org.example', '_alexandria.other.example'])
  assert.equal(most, 2)
})

test('a share link, its fragment and a refused input', { skip }, async () => {
  const v = vector('bundles/01-signed-lists-clear')
  const fetch = async () => assert.fail('no lookup expected')
  const now = new Date(v.verificationTime)
  for (const input of [shareFragment(v.bundle), `https://alexandria.ifftu.dev/verify#${shareFragment(v.bundle)}`]) {
    const checked = await checkCredential(input, { verifier, fetch, now })
    assert.equal(checked.ok && checked.kind, 'share_link')
    assert.equal(checked.ok && checked.views[0].verdict, 'Valid')
  }
  const refused = await checkCredential('hello', { verifier, fetch, now })
  assert.equal(refused.ok, false)
  assert.match(refused.ok ? '' : refused.message, /not a credential, share file or share link/)
})
