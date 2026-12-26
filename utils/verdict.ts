/**
 * What /verify shows for one verification outcome of the reference verifier's
 * browser build. Pure: an outcome in, the words out.
 *
 * The wording is the verdicts table of the protocol specification, §14.12c
 * (app repository, docs/protocol-specification.md), which every surface that
 * checks someone else's credential shares. The headline comes from the
 * acceptance decision and nothing else: a pending outcome never uses the
 * wording, symbol or color of acceptance, and it names what could not be read.
 *
 * The sentences match the app's CLI (`cli/src/commands/credentials.rs`), so the
 * same credential reads the same on both.
 */

export type Decision = 'accept' | 'pending' | 'reject'

/** Who stands behind a credential: the wrapper's five provenance cases. */
export type Provenance =
  | { case: 'organisation', name: string, domain: string }
  | { case: 'organisation_key_not_listed', key: string, name: string | null, domain: string }
  | { case: 'organisation_unchecked', key: string, name: string | null, domain: string }
  | { case: 'key', key: string }
  | { case: 'self_reported' }

export type Attestation =
  | { outcome: 'not_supplied' }
  | { outcome: 'verified_credential_bound' | 'verified_session_bound', platform: string, companion?: boolean }
  | { outcome: 'unverifiable', platform: string }
  | { outcome: 'invalid', reason: string }

/** The library's `VerificationResult` (protocol specification §14.13.1). */
export interface VerificationResult {
  credentialId: string
  validSignature: boolean
  issuerResolved: boolean
  revoked: boolean
  statusValid: boolean
  expired: boolean
  subjectBound: boolean
  integrityAnchored: boolean
  suspended: boolean
  superseded: boolean
  coverageStatementMismatch?: boolean
  custodyDefects?: string[]
  verificationTime: string
  statusValidFrom?: string
  pendingReasons: string[]
  attestation: Attestation
  verifiedAssuranceLevel: string
  acceptanceDecision: Decision
}

/** One entry of `verify`'s `credentials`. */
export interface CredentialOutcome {
  index: number
  credentialId: string
  decision: Decision
  pendingReasons: string[]
  provenance: Provenance
  statusValidFrom: string | null
  result: VerificationResult
}

export type VerdictState = 'valid' | 'not-valid' | 'cannot-confirm'

export interface ProvenanceLine {
  text: string
  /** Shown in the caution color: a self-reported credential. Never changes the verdict. */
  caution: boolean
}

export interface CheckRow {
  label: string
  state: 'pass' | 'fail' | 'unknown' | 'skip'
  detail: string
}

export interface DetailsView {
  credentialId: string
  /** Who stands behind it, when the signature was checked. */
  provenance: ProvenanceLine | null
  checks: CheckRow[]
  /** Pending reasons and rejection reasons, as the verifier's codes. */
  reasonCodes: string[]
  /** Where the status came from. */
  statusSource: string
  /** That the page cannot tell who holds the credential. */
  holder: string
  notChecked: string[]
}

export interface VerdictView {
  state: VerdictState
  verdict: 'Valid' | 'Not valid' | 'Can’t confirm yet'
  symbol: '✓' | '✕' | '?'
  /** Not valid: the one reason, worst first. Can’t confirm yet: what is missing. */
  reason: string | null
  /** Can’t confirm yet only: the one thing to do. */
  nextStep: string | null
  /** Valid only: who stands behind it. */
  provenance: ProvenanceLine | null
  /** Valid only: the status date, or that it names no status list. */
  status: string | null
  details: DetailsView
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Month day, year" in UTC, the site’s date style. */
function statusDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
}

const NEW_LINK = 'Ask the holder for a new share link.'
const USE_APP = 'Check the credential with the Alexandria app.'

/** What a pending outcome is missing and the one next step, worst first. */
function pending(reasons: string[]): { reason: string, nextStep: string } {
  const any = (...wanted: string[]) => reasons.some(r => wanted.includes(r))
  if (any('issuer_key_missing', 'issuer_key_unavailable')) {
    return { reason: 'This tool cannot identify the issuer.', nextStep: USE_APP }
  }
  if (any('status_list_unavailable', 'suspension_list_unavailable')) {
    return { reason: 'The status information supplied is not provably the issuer’s.', nextStep: NEW_LINK }
  }
  if (any('status_list_missing', 'suspension_list_missing')) {
    return { reason: 'Status information is missing.', nextStep: NEW_LINK }
  }
  if (any('supersession_state_unavailable')) {
    return { reason: 'Whether a newer credential replaces it could not be checked.', nextStep: USE_APP }
  }
  if (any('integrity_anchor_unavailable')) {
    return { reason: 'The public record it names could not be checked.', nextStep: USE_APP }
  }
  return { reason: 'The verifier did not say what is missing.', nextStep: USE_APP }
}

/** One reason a credential is not valid: the verifier's code and its sentence. */
interface Rejection {
  code: string
  sentence: string
}

const CUSTODY: Record<string, string> = {
  issuer_custody_self_issued: 'It says the issuer held the answers, but it is self-issued.',
  issuer_custody_unproven: 'It says the issuer held the answers, but names no hosted attempt.',
  hosted_attempt_self_issued: 'It names a hosted attempt, but it is self-issued.',
  hosted_attempt_invalid: 'Its hosted attempt record is invalid.',
  hosted_attempt_custody_mismatch: 'Its hosted attempt record contradicts who it says held the answers.',
}

/**
 * Every rejection reason the result shows, worst first: signature, issuer,
 * revoked, suspended, expired, then the rest.
 */
function rejections(r: VerificationResult): Rejection[] {
  const found: Rejection[] = []
  const add = (when: boolean, code: string, sentence: string) => { if (when) found.push({ code, sentence }) }
  // An issuer that could not be found means the signature was never checked:
  // report the issuer, not a signature failure that did not happen.
  add(!r.validSignature && r.issuerResolved, 'invalid_signature', 'The signature does not match the issuer’s key.')
  add(!r.issuerResolved, 'issuer_unresolved', 'The issuer could not be identified, so the signature was not checked.')
  add(r.revoked, 'revoked', 'Revoked by its issuer.')
  add(r.suspended, 'suspended', 'Suspended by its issuer, who may reinstate it.')
  add(r.expired, 'expired', 'Expired.')
  add(r.attestation.outcome === 'invalid', 'invalid_attestation', 'Its device attestation evidence is invalid.')
  add(!r.subjectBound, 'subject_not_bound', 'It is not bound to a person: its subject is not a DID.')
  add(!r.statusValid, 'invalid_status_reference', 'Its status reference is invalid.')
  add(r.superseded, 'superseded', 'A newer credential replaces it.')
  for (const defect of r.custodyDefects ?? []) add(true, defect, CUSTODY[defect] ?? 'What it says about who held the answers is invalid.')
  add(r.coverageStatementMismatch === true, 'coverage_statement_mismatch', 'Its coverage statement does not match the integrity assertion.')
  return found
}

function provenanceLine(p: Provenance): ProvenanceLine {
  switch (p.case) {
    case 'organisation':
      return { text: `Issued by ${p.name} (${p.domain})`, caution: false }
    case 'organisation_key_not_listed':
      return { text: `Signed by ${p.key}. ${p.name ?? p.domain} does not list this key, so it does not stand behind this credential.`, caution: false }
    case 'organisation_unchecked':
      return { text: `Signed by ${p.key}. It names ${p.name ?? p.domain}; that could not be checked.`, caution: false }
    case 'key':
      return { text: `Signed by ${p.key}`, caution: false }
    case 'self_reported':
      return { text: 'Self-reported. Nothing outside the holder’s device checked these figures.', caution: true }
  }
}

interface StatusRowInput {
  label: string
  /** The credential’s bit is set on this list. */
  set: boolean
  setText: string
  /** The pending-reason prefix for this list: `status` or `suspension`. */
  purpose: 'status' | 'suspension'
  reasons: string[]
  /** A signed list was read, so the status is dated. */
  dated: boolean
}

/** One status purpose’s row: revoked or suspended, unknown when its list is missing or unproven. */
function statusRow({ label, set, setText, purpose, reasons, dated }: StatusRowInput): CheckRow {
  if (set) return { label, state: 'fail', detail: setText }
  if (reasons.includes(`${purpose}_list_missing`)) return { label, state: 'unknown', detail: 'No list from its issuer was supplied.' }
  if (reasons.includes(`${purpose}_list_unavailable`)) return { label, state: 'unknown', detail: 'The list supplied is not provably the issuer’s.' }
  if (dated) return { label, state: 'pass', detail: purpose === 'status' ? 'Not revoked.' : 'Not suspended.' }
  return { label, state: 'skip', detail: 'Names no list.' }
}

function checks(r: VerificationResult, reasons: string[]): CheckRow[] {
  const dated = Boolean(r.statusValidFrom)
  const rows: CheckRow[] = [
    r.issuerResolved
      ? r.validSignature
        ? { label: 'Signature', state: 'pass', detail: 'Matches the issuer’s key: nothing has changed since it was signed.' }
        : { label: 'Signature', state: 'fail', detail: 'Does not match the issuer’s key.' }
      : { label: 'Signature', state: 'unknown', detail: 'Not checked: the issuer’s key could not be found.' },
    r.issuerResolved
      ? { label: 'Issuer', state: 'pass', detail: 'Its key was found.' }
      : { label: 'Issuer', state: reasons.some(x => x.startsWith('issuer_key_')) ? 'unknown' : 'fail', detail: 'Its key could not be found.' },
    r.subjectBound
      ? { label: 'Holder', state: 'pass', detail: 'Named by a DID.' }
      : { label: 'Holder', state: 'fail', detail: 'Its subject is not a DID.' },
    r.expired
      ? { label: 'Expiry', state: 'fail', detail: 'Expired.' }
      : { label: 'Expiry', state: 'pass', detail: 'Not expired.' },
    statusRow({ label: 'Revocation', set: r.revoked, setText: 'Revoked by its issuer.', purpose: 'status', reasons, dated }),
    statusRow({ label: 'Suspension', set: r.suspended, setText: 'Suspended by its issuer.', purpose: 'suspension', reasons, dated }),
  ]
  if (!r.statusValid) rows.push({ label: 'Status reference', state: 'fail', detail: 'Malformed, or outside the list.' })
  if (r.superseded) rows.push({ label: 'Replaced', state: 'fail', detail: 'A newer credential replaces it.' })
  const a = r.attestation
  if (a.outcome === 'invalid') rows.push({ label: 'Device attestation', state: 'fail', detail: `Invalid (${a.reason}).` })
  else if (a.outcome === 'unverifiable') rows.push({ label: 'Device attestation', state: 'unknown', detail: `Present, from ${a.platform}; this page cannot check it.` })
  else if (a.outcome !== 'not_supplied') {
    rows.push({ label: 'Device attestation', state: 'pass', detail: `Verified (${a.platform}), bound to ${a.outcome === 'verified_credential_bound' ? 'this credential' : 'the session, not this credential'}.` })
  }
  if ((r.custodyDefects ?? []).length) rows.push({ label: 'Answer custody', state: 'fail', detail: 'What it says about who held the answers is invalid.' })
  if (r.coverageStatementMismatch) rows.push({ label: 'Coverage statement', state: 'fail', detail: 'Does not match the integrity assertion.' })
  return rows
}

function details(o: CredentialOutcome, rejected: Rejection[]): DetailsView {
  const r = o.result
  const missing = o.pendingReasons.some(x => /_list_missing$/.test(x))
  const notChecked = [
    'Whether it is recorded on a public blockchain: this page does not look up chain anchors.',
    ...(r.superseded ? [] : ['Whether a newer credential replaces it.']),
    'Whether its claim is true or the assessment behind it sound: these checks say who signed it and whether they still stand behind it.',
  ]
  if (r.attestation.outcome === 'unverifiable') {
    notChecked.push(`It carries device attestation evidence this page cannot check (${r.attestation.platform}), so that evidence proves nothing here.`)
  }
  return {
    credentialId: o.credentialId,
    provenance: r.validSignature && r.issuerResolved ? provenanceLine(o.provenance) : null,
    checks: checks(r, o.pendingReasons),
    reasonCodes: [...o.pendingReasons, ...(o.decision === 'reject' ? rejected.map(r => r.code) : [])],
    statusSource: o.statusValidFrom
      ? `The status was supplied with the credential by whoever shared it. It is the issuer’s status as of ${statusDate(o.statusValidFrom)}.`
      : missing
        ? 'No status was supplied with the credential.'
        : 'The credential names no status list.',
    holder: 'This page cannot tell who holds the credential. Confirm the person by your own means.',
    notChecked,
  }
}

/** Map one outcome to what the page shows. The headline follows `decision` alone. */
export function verdictView(o: CredentialOutcome): VerdictView {
  const rejected = rejections(o.result)
  const base = { details: details(o, rejected) }
  switch (o.decision) {
    case 'accept':
      return {
        ...base,
        state: 'valid',
        verdict: 'Valid',
        symbol: '✓',
        reason: null,
        nextStep: null,
        provenance: provenanceLine(o.provenance),
        status: o.statusValidFrom
          ? `Issuer’s status as of ${statusDate(o.statusValidFrom)}`
          : 'This credential names no status list, so it cannot be revoked.',
      }
    case 'reject':
      return {
        ...base,
        state: 'not-valid',
        verdict: 'Not valid',
        symbol: '✕',
        reason: rejected[0]?.sentence ?? 'It fails verification.',
        nextStep: null,
        provenance: null,
        status: null,
      }
    default:
      return { ...base, state: 'cannot-confirm', verdict: 'Can’t confirm yet', symbol: '?', ...pending(o.pendingReasons), provenance: null, status: null }
  }
}

/** The three counts shown above several results. No overall headline is derived. */
export function verdictCounts(views: VerdictView[]): { valid: number, cannotConfirm: number, notValid: number } {
  const count = (state: VerdictState) => views.filter(v => v.state === state).length
  return { valid: count('valid'), cannotConfirm: count('cannot-confirm'), notValid: count('not-valid') }
}

const JSON_LIMITS: Record<string, string> = {
  too_large: 'It is larger than a credential file may be.',
  too_deep: 'It is nested deeper than a credential file may be.',
  too_many_elements: 'It holds more items than a credential file may.',
  too_many_entries: 'It holds more fields than a credential file may.',
  string_too_long: 'It holds a value longer than a credential file may.',
  duplicate_key: 'It names the same field twice.',
  unsafe_number: 'It holds a number too large to read exactly.',
}

/** Plain words for an input the verifier refused (it throws JSON codes), or for any other failure. */
export function refusalMessage(thrown: unknown): string {
  let code: { error?: unknown, reason?: unknown, index?: unknown } = {}
  try {
    const parsed: unknown = typeof thrown === 'string' ? JSON.parse(thrown) : null
    if (typeof parsed === 'object' && parsed !== null) code = parsed
  }
  catch { /* not one of the verifier’s codes */ }
  const reason = typeof code.reason === 'string' ? code.reason : ''
  switch (code.error) {
    case 'unrecognised':
      return 'This is not a credential, share file or share link. Paste the whole file, including the outer braces, or the whole link.'
    case 'share_link':
      if (reason === 'no_fragment') return 'This link carries no credential: the part after # is missing. Ask the holder for the whole link.'
      if (reason === 'unsupported_version') return 'This share link was made by a version this page does not read. Check the credential with the Alexandria app.'
      return 'This share link is damaged or incomplete. Ask the holder for a new share link.'
    case 'json':
      return reason === 'invalid' || !JSON_LIMITS[reason]
        ? 'That is not valid JSON. Paste the whole file, including the outer braces.'
        : `This cannot be checked. ${JSON_LIMITS[reason]}`
    case 'unsupported_bundle_version':
      return 'This share file uses a format this page does not read. Check the credential with the Alexandria app.'
    case 'malformed_bundle':
      return 'This share file is damaged: its fields are not the shape its format defines.'
    case 'credential':
      return typeof code.index === 'number'
        ? `Item ${code.index + 1} is not a credential this page can read.`
        : 'This is not a credential this page can read.'
    default:
      return 'This page could not run the check. Reload it and try again.'
  }
}
