<script setup lang="ts">
/**
 * The console's bulk verification screen (web/src/views/VerifyView.vue), with
 * the verdict wording of web/src/lib/verdict.ts and the batch helpers of
 * web/src/lib/bulk.ts. Styles shared across screens live in
 * CloudConsolePreview.vue; the panel, field, button, table and note rules are
 * the console's global styles.css ones, scoped here.
 *
 * Every result reads as valid, not valid, or can’t confirm yet, in the words
 * every Alexandria surface uses. The demo job is chosen so each sentence the
 * verdicts table has appears: every rejection reason (custody defects and an
 * unreadable entry among them), every missing piece a pending result can
 * name, two codes on one row, and each line saying who stands behind a key
 * (issued by, not listed, could not be checked, plain "Signed by",
 * self-reported). Both groups are longer than a page, so "Show more" works.
 *
 * Deliberate differences from the console:
 *  - There is no verifier behind the preview. "Verify batch" checks that what
 *    was pasted or chosen reads as JSON, as the console does, then replays the
 *    demo job from the start, so the queued and running states can be seen.
 *    The batch itself is not checked.
 *  - The screen opens on the finished demo job rather than an empty form.
 *  - The all-valid note is left out: the demo job has rows to look at.
 *  - American spelling ("organization").
 */
type Listed = 'rejected' | 'pending'

/** A stored result's checks, as `checkedResult` reads them from `detail`. */
interface Checks {
  validSignature?: boolean
  issuerResolved?: boolean
  revoked?: boolean
  suspended?: boolean
  expired?: boolean
  subjectBound?: boolean
  statusValid?: boolean
  superseded?: boolean
  pendingReasons?: string[]
  custodyDefects?: string[]
  coverageStatementMismatch?: boolean
  attestation?: { outcome?: string }
  error?: string
}

/** What the service recorded about who stands behind the key. */
interface Organization {
  outcome: 'listed' | 'not_listed' | 'unreachable' | 'self_reported' | 'no_organization'
  key: string
  name?: string
  domain?: string
}

interface Result {
  idx: number
  credentialId: string | null
  decision: Listed
  checks: Checks
  organization?: Organization
}

const GROUPS = [
  { decision: 'rejected', symbol: '✕', heading: 'Not valid', column: 'Reason' },
  { decision: 'pending', symbol: '?', heading: 'Can’t confirm yet', column: 'What is missing' },
] as const

/** The console asks for rows a page at a time; a short page here, so paging shows. */
const PAGE = 10

const NORTHWIND = 'did:key:z6MkpTHR8VNsBxYAAWHut2Geadd9jSwuBV8xRoAnwWsdvktH'
const CONTOSO = 'did:key:z6MkjchhfUsD6mmvni8mCdXHw216Xrm9bQe2mBH1P5RDjVJG'
const FABRIKAM = 'did:key:z6MknGc3ocHs3zdPiJbnaaqDi58NGb4pk1Sp9WxWufuXSdxf'
const LONE = 'did:key:z6MkfrQREVvjjPWaZ6RiBaFWu4ttBmyS6mcTP1Xy7Hqa6xuF'
const SELF = 'did:key:z6MkGzdCxXBk33Mgo8acYAVN9fJ97qWrswCxCTJb66SAxfg4'

const ORG: Record<string, Organization> = {
  northwind: { outcome: 'listed', key: NORTHWIND, name: 'Northwind University', domain: 'northwind.edu' },
  contoso: { outcome: 'listed', key: CONTOSO, name: 'Contoso Institute of Technology', domain: 'contoso.ac' },
  notListed: { outcome: 'not_listed', key: FABRIKAM, name: 'Fabrikam Academy', domain: 'fabrikam.org' },
  unchecked: { outcome: 'unreachable', key: FABRIKAM, name: 'Fabrikam Academy', domain: 'fabrikam.org' },
  self: { outcome: 'self_reported', key: SELF },
  bare: { outcome: 'no_organization', key: LONE },
}

const ok = { validSignature: true, issuerResolved: true }

/** Every rejection the verdicts table words, then repeats to fill the group. */
const REJECTED: [Checks, Organization?][] = [
  [{ validSignature: false, issuerResolved: true }],
  [{ validSignature: false, issuerResolved: false }],
  [{ ...ok, revoked: true }, ORG.northwind],
  [{ ...ok, suspended: true }, ORG.contoso],
  [{ ...ok, expired: true }, ORG.bare],
  [{ ...ok, attestation: { outcome: 'invalid' } }, ORG.self],
  [{ ...ok, subjectBound: false }, ORG.notListed],
  [{ ...ok, statusValid: false }, ORG.unchecked],
  [{ ...ok, superseded: true }, ORG.northwind],
  [{ ...ok, custodyDefects: ['issuer_custody_self_issued'] }, ORG.self],
  [{ ...ok, custodyDefects: ['issuer_custody_unproven'] }, ORG.contoso],
  [{ ...ok, custodyDefects: ['hosted_attempt_self_issued'] }, ORG.self],
  [{ ...ok, custodyDefects: ['hosted_attempt_invalid'] }, ORG.northwind],
  [{ ...ok, custodyDefects: ['hosted_attempt_custody_mismatch'] }, ORG.contoso],
  [{ ...ok, coverageStatementMismatch: true }, ORG.northwind],
  [{ error: 'unreadable_entry' }],
  [{ ...ok, revoked: true, expired: true }, ORG.contoso],
  [{ ...ok, revoked: true }, ORG.contoso],
  [{ ...ok, expired: true }, ORG.northwind],
  [{ validSignature: false, issuerResolved: true }],
  [{ ...ok, superseded: true }, ORG.contoso],
  [{ ...ok, suspended: true }, ORG.northwind],
  [{ ...ok, expired: true }, ORG.bare],
  [{ ...ok, revoked: true }, ORG.northwind],
  [{ validSignature: false, issuerResolved: true }],
  [{ ...ok, subjectBound: false }, ORG.bare],
  [{ validSignature: false, issuerResolved: false }],
]

/** Every missing piece a pending result can name, then repeats. */
const PENDING: [Checks, Organization?][] = [
  [{ pendingReasons: ['issuer_key_missing'] }],
  [{ ...ok, pendingReasons: ['status_list_unavailable'] }, ORG.northwind],
  [{ ...ok, pendingReasons: ['status_list_missing'] }, ORG.contoso],
  [{ ...ok, pendingReasons: ['supersession_state_unavailable'] }, ORG.bare],
  [{ ...ok, pendingReasons: ['integrity_anchor_unavailable'] }, ORG.unchecked],
  [{ ...ok, pendingReasons: [] }, ORG.northwind],
  [{ ...ok, pendingReasons: ['status_list_missing', 'suspension_list_missing'] }, ORG.self],
  [{ ...ok, pendingReasons: ['suspension_list_unavailable'] }, ORG.contoso],
  [{ ...ok, pendingReasons: ['status_list_missing'] }, ORG.northwind],
  [{ pendingReasons: ['issuer_key_unavailable'] }],
  [{ ...ok, pendingReasons: ['status_list_unavailable'] }, ORG.contoso],
  [{ ...ok, pendingReasons: ['status_list_missing'] }, ORG.bare],
]

const SUBMITTED = 1240

/** A fixed, plausible credential id for a position in the batch. */
function credentialId(idx: number) {
  let h = idx * 2654435761 >>> 0
  const hex = Array.from({ length: 8 }, () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
    return h.toString(16).padStart(8, '0')
  }).join('')
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** Spread a group's rows over the batch, in order, at fixed positions. */
function place(rows: [Checks, Organization?][], decision: Listed, offset: number): Result[] {
  const step = Math.floor(SUBMITTED / (rows.length + 1))
  return rows.map(([checks, organization], i) => {
    const idx = offset + step * (i + 1) - (i * 7) % 11
    return { idx, credentialId: checks.error ? null : credentialId(idx), decision, checks, organization }
  })
}

const RESULTS: Record<Listed, Result[]> = {
  rejected: place(REJECTED, 'rejected', 3),
  pending: place(PENDING, 'pending', 19),
}

// ── verdict.ts, as the console words a result ──

const USE_APP = 'Check the credential with the Alexandria app.'
const NEW_SHARE = 'Ask the holder for a new share file.'

function pending(reasons: string[]) {
  const any = (...wanted: string[]) => reasons.some(r => wanted.includes(r))
  if (any('issuer_key_missing', 'issuer_key_unavailable')) return { reason: 'This tool cannot identify the issuer.', nextStep: USE_APP }
  if (any('status_list_unavailable', 'suspension_list_unavailable')) return { reason: 'The status information supplied is not provably the issuer’s.', nextStep: NEW_SHARE }
  if (any('status_list_missing', 'suspension_list_missing')) return { reason: 'Status information is missing.', nextStep: NEW_SHARE }
  if (any('supersession_state_unavailable')) return { reason: 'Whether a newer credential replaces it could not be checked.', nextStep: USE_APP }
  if (any('integrity_anchor_unavailable')) return { reason: 'The public record it names could not be checked.', nextStep: USE_APP }
  return { reason: 'The verifier did not say what is missing.', nextStep: USE_APP }
}

const CUSTODY: Record<string, string> = {
  issuer_custody_self_issued: 'It says the issuer held the answers, but it is self-issued.',
  issuer_custody_unproven: 'It says the issuer held the answers, but names no hosted attempt.',
  hosted_attempt_self_issued: 'It names a hosted attempt, but it is self-issued.',
  hosted_attempt_invalid: 'Its hosted attempt record is invalid.',
  hosted_attempt_custody_mismatch: 'Its hosted attempt record contradicts who it says held the answers.',
}

/** Every rejection reason the result shows, worst first. */
function rejections(r: Checks) {
  if (r.error !== undefined) return [{ code: r.error, sentence: 'It is not a credential, share file or bundle this tool can read.' }]
  const found: { code: string, sentence: string }[] = []
  const add = (when: boolean, code: string, sentence: string) => { if (when) found.push({ code, sentence }) }
  add(r.validSignature === false && r.issuerResolved !== false, 'invalid_signature', 'The signature does not match the issuer’s key.')
  add(r.issuerResolved === false, 'issuer_unresolved', 'The issuer could not be identified, so the signature was not checked.')
  add(r.revoked === true, 'revoked', 'Revoked by its issuer.')
  add(r.suspended === true, 'suspended', 'Suspended by its issuer, who may reinstate it.')
  add(r.expired === true, 'expired', 'Expired.')
  add(r.attestation?.outcome === 'invalid', 'invalid_attestation', 'Its device attestation evidence is invalid.')
  add(r.subjectBound === false, 'subject_not_bound', 'It is not bound to a person: its subject is not a DID.')
  add(r.statusValid === false, 'invalid_status_reference', 'Its status reference is invalid.')
  add(r.superseded === true, 'superseded', 'A newer credential replaces it.')
  for (const defect of r.custodyDefects ?? []) add(true, defect, CUSTODY[defect] ?? 'What it says about who held the answers is invalid.')
  add(r.coverageStatementMismatch === true, 'coverage_statement_mismatch', 'Its coverage statement does not match the integrity assertion.')
  return found
}

function view(r: Result) {
  if (r.decision === 'rejected') {
    const found = rejections(r.checks)
    return { reason: found[0]?.sentence ?? 'It fails verification.', nextStep: null, codes: found.map(f => f.code) }
  }
  const reasons = r.checks.pendingReasons ?? []
  return { ...pending(reasons), codes: [...reasons] }
}

/** `organizationLine`: who stands behind the key, from the recorded check. */
function organizationLine(o: Organization | undefined) {
  if (!o) return null
  if (o.outcome === 'self_reported') return { text: 'Self-reported. Nothing outside the holder’s device checked these figures.', caution: true }
  if (o.outcome === 'no_organization') return { text: `Signed by ${o.key}`, caution: false }
  if (!o.domain) return null
  if (o.outcome === 'listed' && o.name) return { text: `Issued by ${o.name} (${o.domain})`, caution: false }
  if (o.outcome === 'not_listed') return { text: `Signed by ${o.key}. ${o.name ?? o.domain} does not list this key, so it does not stand behind this credential.`, caution: false }
  return { text: `Signed by ${o.key}. It names ${o.name ?? o.domain}; that could not be checked.`, caution: false }
}

/** `bulkRows`: who signed it is only said once the signature checked out against them. */
function row(r: Result) {
  const signatureChecked = r.checks.validSignature === true && r.checks.issuerResolved !== false
  return { idx: r.idx, credentialId: r.credentialId, view: view(r), provenance: signatureChecked ? organizationLine(r.organization) : null }
}

// ── The job ──

const batchLimits = 'Up to 5,000 credentials · 35 MB'
const text = ref('')
const error = ref('')
const busy = ref(false)
const state = ref<'queued' | 'running' | 'done'>('done')
const processed = ref(SUBMITTED)
const pagesRead = ref<Record<Listed, number>>({ rejected: 1, pending: 1 })
const loading = ref<Listed | null>(null)
let tick: ReturnType<typeof setInterval> | undefined
let timer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  clearInterval(tick)
  clearTimeout(timer)
})

/** `bulkEntries`: one JSON value (an array is its entries), or one per line. */
function entries(raw: string): unknown[] {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('nothing to verify')
  try {
    const whole: unknown = JSON.parse(trimmed)
    return Array.isArray(whole) ? whole : [whole]
  }
  catch {
    // Not one value: read it a line at a time.
  }
  return trimmed.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => {
    try {
      return JSON.parse(l) as unknown
    }
    catch {
      throw new Error(`line ${i + 1} is not valid JSON`)
    }
  })
}

async function onFiles(e: Event) {
  const files = Array.from((e.target as HTMLInputElement).files ?? [])
  if (!files.length) return
  error.value = ''
  try {
    const all: unknown[] = []
    for (const file of files) {
      try {
        all.push(...entries(await file.text()))
      }
      catch (err) {
        throw new Error(`${file.name}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
    text.value = all.map(entry => JSON.stringify(entry)).join('\n')
  }
  catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  }
}

/** Replays the demo job: queued, then running until every entry is checked. */
function submit() {
  error.value = ''
  try {
    entries(text.value)
  }
  catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
    return
  }
  busy.value = true
  clearInterval(tick)
  clearTimeout(timer)
  timer = setTimeout(() => {
    busy.value = false
    state.value = 'queued'
    processed.value = 0
    pagesRead.value = { rejected: 1, pending: 1 }
    timer = setTimeout(() => {
      state.value = 'running'
      tick = setInterval(() => {
        processed.value = Math.min(SUBMITTED, processed.value + 53)
        if (processed.value === SUBMITTED) {
          state.value = 'done'
          clearInterval(tick)
        }
      }, 120)
    }, 700)
  }, 450)
}

/** The rows the job has stored so far, by group. */
const stored = computed(() => ({
  rejected: RESULTS.rejected.filter(r => r.idx <= processed.value),
  pending: RESULTS.pending.filter(r => r.idx <= processed.value),
}))

const counts = computed(() => {
  const notValid = stored.value.rejected.length
  const cannotConfirm = stored.value.pending.length
  return { valid: processed.value - notValid - cannotConfirm, notValid, cannotConfirm }
})
const counted = computed(() => processed.value > 0)
const progress = computed(() => Math.round((processed.value / SUBMITTED) * 100))
const figure = (n: number) => n.toLocaleString('en-US')

const tally = computed(() => [
  { tone: 'ok', symbol: '✓', count: counts.value.valid, label: 'valid' },
  { tone: 'flag', symbol: '✕', count: counts.value.notValid, label: 'not valid' },
  { tone: 'wait', symbol: '?', count: counts.value.cannotConfirm, label: 'can’t confirm yet' },
])

const groups = computed(() => GROUPS.map((group) => {
  const all = stored.value[group.decision]
  const rows = all.slice(0, pagesRead.value[group.decision] * PAGE).map(row)
  return { ...group, total: all.length, rows, more: rows.length < all.length }
}).filter(group => group.total > 0))

function more(decision: Listed) {
  if (loading.value) return
  loading.value = decision
  timer = setTimeout(() => {
    pagesRead.value = { ...pagesRead.value, [decision]: pagesRead.value[decision] + 1 }
    loading.value = null
  }, 350)
}
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head">
      <p class="cc-eyebrow">Verification</p>
      <h1>Bulk verification</h1>
      <p class="cc-lede">
        Check a batch of credentials at once. Signatures, expiry and revocation — the same
        checks the offline library does, run here so the result is recorded against your
        organization. Share files a candidate sent carry their issuer’s signed status, so
        they can be confirmed; a bare credential that names a status list cannot.
      </p>
    </header>

    <section>
      <div class="cc-vpanel">
        <div class="cc-vpanel-top">
          <span class="cc-vdot" />
          <b>Submit a batch</b>
          <span class="cc-vtag cc-vlimits">{{ batchLimits.toUpperCase() }}</span>
        </div>

        <div class="cc-vpanel-body">
          <label class="cc-vfield">
            <span class="cc-vl">Credentials or share files — one, a JSON array, or one per line</span>
            <textarea
              v-model="text"
              rows="8"
              spellcheck="false"
              placeholder="{&quot;@context&quot;:[&quot;https://www.w3.org/ns/credentials/v2&quot;],&quot;type&quot;:[&quot;VerifiableCredential&quot;],…}"
            />
          </label>

          <div class="cc-vactions">
            <label class="cc-file-btn">
              <input type="file" multiple accept=".json,.jsonl,.ndjson,application/json" @change="onFiles">
              Choose files
            </label>
            <button class="cc-vbtn" type="button" :disabled="busy || !text.trim()" @click="submit">
              {{ busy ? 'Submitting…' : 'Verify batch' }}
            </button>
          </div>

          <p v-if="error" class="cc-verr" role="alert">{{ error }}</p>
        </div>
      </div>

      <div class="cc-vnote">
        <strong>Offline verification is free and always will be.</strong> What is metered
        here is doing it at volume on our infrastructure, with the result recorded. Anyone
        can check an Alexandria credential without us, and the library that does it is
        permissively licensed so they can.
      </div>
    </section>

    <section>
      <div class="cc-vpanel">
        <div class="cc-vpanel-top">
          <span class="cc-vdot" />
          <b>Job 4b1e9c07</b>
          <span class="cc-vtag">{{ state.toUpperCase() }}</span>
        </div>

        <div class="cc-vpanel-body">
          <div class="cc-vcount">
            <b>{{ figure(processed) }}</b>
            <span>of {{ figure(SUBMITTED) }} checked</span>
          </div>
          <div
            class="cc-vbar"
            role="progressbar"
            aria-label="Credentials checked"
            aria-valuemin="0"
            :aria-valuemax="SUBMITTED"
            :aria-valuenow="processed"
          >
            <i :style="{ width: `${progress}%` }" />
          </div>

          <div v-if="counted" class="cc-tally">
            <span v-for="t in tally" :key="t.label" class="cc-pill" :class="t.tone">
              <span aria-hidden="true">{{ t.symbol }}</span> {{ figure(t.count) }} {{ t.label }}
            </span>
          </div>
        </div>
      </div>

      <div v-for="group in groups" :key="group.decision" class="cc-vgroup">
        <div class="cc-section-head">
          <h2><span aria-hidden="true">{{ group.symbol }}</span> {{ group.heading }}</h2>
        </div>
        <div class="cc-vtable-wrap">
          <table role="table" :aria-label="group.heading">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" class="idx">#</th>
                <th role="columnheader" class="credential">Credential</th>
                <th role="columnheader">{{ group.column }}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              <tr v-for="r in group.rows" :key="r.idx" role="row">
                <td role="cell" class="idx cc-vmono cc-muted">{{ r.idx }}</td>
                <td role="cell" class="credential cc-vmono cc-vprimary">{{ r.credentialId ?? 'no id' }}</td>
                <td role="cell" class="reason">
                  {{ r.view.reason }} <strong v-if="r.view.nextStep">{{ r.view.nextStep }}</strong>
                  <div v-if="r.provenance" class="cc-provenance" :class="{ caution: r.provenance.caution }">{{ r.provenance.text }}</div>
                  <details v-if="r.view.codes.length" class="cc-codes">
                    <summary>Codes</summary>
                    <code>{{ r.view.codes.join(', ') }}</code>
                  </details>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="group.rows.length < group.total" class="cc-muted cc-shown">
            Showing {{ figure(group.rows.length) }} of {{ figure(group.total) }}.
            <button
              v-if="group.more"
              class="cc-vbtn ghost small"
              type="button"
              :aria-disabled="loading !== null"
              @click="more(group.decision)"
            >
              {{ loading === group.decision ? 'Loading…' : 'Show more' }}
            </button>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* The console's global rules for these pieces (styles.css), under `cc-` names,
   then VerifyView's own scoped rules. */
.cc-vmono { font-family: var(--font-mono); font-size: 0.875em; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }

/* .panel */
.cc-vpanel { overflow: hidden; container-type: inline-size; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-vpanel-top { display: flex; align-items: center; gap: 0.6rem; padding: 0.85rem 1.05rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-vpanel-top b { font-size: 12.5px; font-weight: 700; letter-spacing: -0.01em; }
.cc-vtag { margin-inline-start: auto; color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0.04em; }
.cc-vdot { display: block; width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--cc-primary); }
.cc-vpanel-body { padding: 1.05rem; }
@container (max-width: 26rem) {
  .cc-vpanel-top:has(.cc-vlimits) { flex-wrap: wrap; row-gap: 0.15rem; }
  .cc-vpanel-top .cc-vlimits { flex-basis: 100%; margin-inline-start: calc(7px + 0.6rem); }
}

/* label.field and textarea */
.cc-vfield { display: block; margin-bottom: 0.85rem; }
.cc-vl { display: block; margin-bottom: 0.3rem; color: var(--cc-muted-fg); font-size: 0.74rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.cc-vfield textarea {
  box-sizing: border-box; width: 100%; padding: 0.5rem 0.7rem; border: 1px solid var(--cc-border); border-radius: var(--cc-r);
  background: var(--cc-card); color: var(--cc-fg); font-family: var(--font-mono); font-size: 0.78rem; line-height: 1.5; resize: vertical;
}
.cc-vfield textarea::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-vfield textarea:focus { border-color: var(--cc-primary); outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0; }

/* .actions, button, button.ghost, button.small */
.cc-vactions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; margin-top: 0.9rem; }
.cc-vbtn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0.52rem 1.15rem;
  border: 1px solid transparent; border-radius: 999px;
  background: linear-gradient(180deg, var(--cc-primary) 0%, var(--cc-primary-hover) 100%); color: var(--cc-primary-fg) !important;
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  font-size: 0.875rem; font-weight: 600; line-height: 1.2; transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease;
}
.cc-vbtn:hover:not(:disabled) { background: var(--cc-primary-hover); }
.cc-vbtn:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-vbtn:disabled { box-shadow: none; cursor: not-allowed; opacity: 0.45; }
.cc-vbtn.ghost { border-color: var(--cc-hairline); background: var(--cc-card); color: var(--cc-fg) !important; box-shadow: 0 1px 2px rgb(15 27 61 / 0.05), 0 3px 10px rgb(15 27 61 / 0.05); }
.cc-vbtn.ghost:hover:not(:disabled) { border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent); box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14); }
.cc-vbtn.small { margin-inline-start: 0.4rem; padding: 0.16rem 0.6rem; font-size: 0.73rem; vertical-align: baseline; }
.cc-vbtn[aria-disabled='true'] { cursor: progress; opacity: 0.6; }

.cc-file-btn {
  position: relative; display: inline-flex; align-items: center; padding: 0.52rem 1.15rem;
  border: 1px solid var(--cc-hairline); border-radius: 999px; background: var(--cc-card); color: var(--cc-fg);
  box-shadow: 0 1px 2px rgb(15 27 61 / 0.05), 0 3px 10px rgb(15 27 61 / 0.05);
  font-size: 0.875rem; font-weight: 600; line-height: 1.2; cursor: pointer;
}
.cc-file-btn:hover { border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent); box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14); }
.cc-file-btn:has(input:focus-visible) { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-file-btn input { position: absolute; inset: 0; width: 100%; border-radius: inherit; cursor: pointer; opacity: 0; }

.cc-verr { margin: 0.8rem 0 0; color: var(--cc-warn); font-size: 0.82rem; overflow-wrap: anywhere; }

/* .note */
.cc-vnote {
  max-width: 44rem; margin: 1.15rem 0 0; padding: 0.7rem 1rem;
  border-left: 2px solid color-mix(in srgb, var(--cc-primary) 45%, transparent); border-radius: 0 var(--cc-r) var(--cc-r) 0;
  background: color-mix(in srgb, var(--cc-primary) 4%, transparent);
  color: var(--cc-muted-fg); font-size: 0.87rem; line-height: 1.6;
}
.cc-vnote strong { color: var(--cc-fg); font-weight: 600; }

/* .count and .bar; the count opens this panel's body, so it has no rule above it */
.cc-vcount { display: flex; align-items: baseline; gap: 8px; margin-bottom: 12px; }
.cc-vcount b { color: var(--cc-primary); font-family: var(--font-mono); font-size: 22px; font-variant-numeric: tabular-nums; font-weight: 700; letter-spacing: -0.03em; }
.cc-vcount span { color: var(--cc-muted-fg); font-size: 12.5px; }
.cc-vbar { height: 4px; margin-top: 5px; overflow: hidden; border-radius: 99px; background: var(--cc-border); }
.cc-vbar i { display: block; height: 100%; border-radius: 99px; background: var(--cc-primary); transition: width 500ms cubic-bezier(0.22, 1, 0.36, 1); }

.cc-tally { display: flex; flex-wrap: wrap; gap: 0.5rem 0.6rem; margin-top: 0.9rem; }
.cc-tally .cc-pill { font-variant-numeric: tabular-nums; }
.cc-tally .cc-pill::before { display: none; }

.cc-vgroup { margin-top: 1.75rem; }
.cc-vgroup .cc-section-head { margin-bottom: 0.7rem; }

/* .table-wrap and table, with VerifyView's fixed columns */
.cc-vtable-wrap { overflow-x: auto; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-vtable-wrap table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.cc-vtable-wrap thead th {
  padding: 0.68rem 1rem; border-bottom: 1px solid var(--cc-border); background: var(--cc-well);
  color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.08em;
  text-align: left; text-transform: uppercase; white-space: nowrap;
}
.cc-vtable-wrap th.idx { width: 4.25rem; }
.cc-vtable-wrap th.credential { width: 38%; }
.cc-vtable-wrap tbody td { padding: 0.78rem 1rem; border-bottom: 1px solid var(--cc-hairline); line-height: 1.45; vertical-align: top; }
.cc-vtable-wrap tbody tr:last-child td { border-bottom: 0; }
.cc-vtable-wrap td.credential, .cc-vtable-wrap td.reason { overflow-wrap: anywhere; }
.cc-vprimary { font-weight: 550; }
.reason strong { font-weight: 600; }

.cc-shown { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0; padding: 0.7rem 1rem; border-top: 1px solid var(--cc-hairline); font-size: 0.8rem; }

.cc-provenance { margin-top: 0.3rem; color: var(--cc-muted-fg); font-size: 0.8rem; }
.cc-provenance.caution { color: var(--cc-warn); }

.cc-codes { margin-top: 0.3rem; font-size: 0.75rem; }
.cc-codes summary { width: fit-content; border-radius: var(--cc-r-sm); color: var(--cc-muted-fg); cursor: pointer; }
.cc-codes summary:hover { color: var(--cc-fg); }
.cc-codes summary:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-codes code { display: block; margin-top: 0.2rem; color: var(--cc-muted-fg); }

/* VerifyView @media (max-width: 680px): each row becomes a block. */
@container cc (max-width: 680px) {
  .cc-vtable-wrap table, .cc-vtable-wrap tbody, .cc-vtable-wrap td { display: block; }
  .cc-vtable-wrap thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .cc-vtable-wrap tbody tr { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.35rem 0.6rem; padding: 0.8rem 1rem; border-bottom: 1px solid var(--cc-hairline); }
  .cc-vtable-wrap tbody tr:last-child { border-bottom: 0; }
  .cc-vtable-wrap tbody td { padding: 0; border-bottom: 0; }
  .cc-vtable-wrap td.idx { min-width: 5ch; }
  .cc-vtable-wrap td.idx::before { content: '#'; }
  .cc-vtable-wrap td.reason { grid-column: 1 / -1; }
}
</style>
