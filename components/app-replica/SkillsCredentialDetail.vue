<script setup lang="ts">
// Replicates src/pages/dashboard/CredentialDetail.vue (route /credentials/:id): the
// credential’s id, class and acceptance decision; Provenance (what the trust view
// states, with the suspension list check); Proof (signature, issuer, subject, the
// issuer-signed revocation and suspension status lists, expiry, tamper-proof); the
// Cardano Public record with its anchor state (Recorded / Queued / Waiting for
// confirmation / Checking / Not recorded); Full details. Share opens the share flow
// on this credential. Check again re-checks locally; Revoke opens its confirmation and
// Try again and the explorer link say() what the app does. The Test integrity section
// is left out: no demo credential carries an integrity assertion.
import { SKILLS_DEMO, ANCHOR_BADGE, type DemoCred } from './Skills.vue'

const props = defineProps<{ credKey: string }>()
const demo = inject(SKILLS_DEMO)!
const { go, say } = useAppReplica()
const cred = computed(() => demo.cred(props.credKey) as DemoCred)
const decision = computed(() => ({ valid: 'accept', not_valid: 'reject', cant_confirm: 'pending' } as const)[cred.value.verdict])
const decisionVariant = computed(() => ({ accept: 'success', reject: 'error', pending: 'warning' } as const)[decision.value])

const provenanceLabel = computed((): string | null => {
  const c = cred.value, p = c.provenance
  if (!p) return null
  if (p.kind === 'organization') return `Issued by ${c.issuerName} (${c.issuerDomain})`
  return p.kind === 'device_attested' ? 'Device-attested and verified' : 'Self-reported'
})
const provenanceVariant = computed(() => {
  switch (cred.value.provenance?.kind) {
    case 'organization': return 'success'
    case 'device_attested': return 'primary'
    case 'self_reported': return 'secondary'
    default: return cred.value.verdict === 'not_valid' ? 'error' : 'warning'
  }
})
const trustLabel = computed(() => (cred.value.verdict === 'not_valid' ? 'Not valid' : cred.value.verdict === 'cant_confirm' ? 'Waiting for evidence' : 'not yet checked'))
/** What the provenance means and, as plainly, what it does not. The trust view names the signer only when it is not the subject. */
const provenanceLines = computed((): string[] => {
  const c = cred.value, p = c.provenance
  if (!p) return []
  const lines: string[] = []
  if (p.kind === 'organization') lines.push(`${c.issuerName} lists the key that signed this credential in the domain record of ${c.issuerDomain}.`)
  else if (p.kind === 'device_attested') {
    lines.push(`The ${p.platform} platform’s attestation, checked on this device, shows that a genuine copy of the app on a genuine device produced this credential’s content.`)
    lines.push('It does not show who was at the device, or that nobody else helped.')
  } else lines.push("The figures come from the holder’s own device. Nothing outside that device checked them.")
  if (!c.selfIssued && p.kind !== 'organization') lines.push(`Signed by ${c.issuerDid}.`)
  return lines
})
const trustDetail = computed(() => {
  const c = cred.value
  if (c.provenance) return ''
  if (c.verdict === 'not_valid') return `This credential failed verification: ${(c.invalidReasons ?? []).join(', ')}.`
  if (c.verdict === 'cant_confirm') return `Verification is waiting for: ${(c.pendingReasons ?? []).join(', ')}.`
  return ''
})
const SUSPENSION = {
  not_suspended: { label: 'Not suspended', variant: 'success', detail: '' },
  suspended: { label: 'Suspended', variant: 'error', detail: "Its issuer has suspended it in their published suspension list. It doesn’t count until they reinstate it." },
  unknown: { label: 'Unknown', variant: 'warning', detail: "Suspension can’t be checked yet: waiting for the issuer’s suspension list." },
  no_list: { label: 'Not published', variant: 'secondary', detail: 'This credential names no suspension list, so a suspension by its issuer would not be visible to anyone checking it.' },
} as const
const suspension = computed(() => SUSPENSION[cred.value.suspension])

const anchorBody = computed(() => {
  const a = cred.value.anchor
  if (!a) return 'No public record of this credential is known on this device.'
  switch (a.status) {
    case 'confirmed': return `A fingerprint of this credential was recorded on Cardano at ${a.confirmedAt}. Anyone can check that it existed by then without asking Alexandria.`
    case 'pending': return a.lastError ? `Waiting for the next batch. The last attempt failed: ${a.lastError}` : "Waiting for the next batch. This device records its credentials on Cardano together, a few times a day, while you’re online and your account is unlocked."
    case 'failed': return `Recording on Cardano failed: ${a.lastError ?? ''}`
    default: return 'Sent to Cardano in a batch. Waiting for it to be confirmed in a block.'
  }
})

const verifying = ref(false)
const retrying = ref(false)
function reverify() {
  verifying.value = true
  setTimeout(() => { verifying.value = false }, 700)
}
function retryAnchor() {
  retrying.value = true
  setTimeout(() => { retrying.value = false; say('Recording needs a tADA balance in your wallet; the app retries with the next batch.') }, 700)
}
const showRevoke = ref(false)
const revokeReason = ref('')
function revoke() {
  showRevoke.value = false
  say('Revoking marks the credential not valid and publishes the issuer status list, in the app.')
}
function closeRevoke(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault(); event.stopPropagation(); showRevoke.value = false
}
const revokeCard = ref<HTMLElement | null>(null)
watch(showRevoke, (open) => { if (open) void nextTick(() => revokeCard.value?.querySelector('input')?.focus()) })

const shareOpen = ref(false)
const selectiveOpen = ref(false)
function openAdvanced() { shareOpen.value = false; selectiveOpen.value = true }

/** The credential as stored, for Full details. */
const payload = computed(() => {
  const c = cred.value
  const issuer = c.issuerDomain ? { id: c.issuerDid, name: c.issuerName, domain: c.issuerDomain } : c.issuerDid
  const subject = c.skillId ? { id: demo.learnerDid, skillId: c.skillId, level: c.level, score: c.score } : { id: demo.learnerDid, role: c.role, scope: c.scope }
  const status = c.share.namesStatusList ? ['revocation', 'suspension'].map((purpose, i) => ({
    id: `${c.issuerDid}/status/${i + 1}#4${demo.creds.indexOf(c)}`, type: 'BitstringStatusListEntry', statusPurpose: purpose,
    statusListIndex: `4${demo.creds.indexOf(c)}`, statusListCredential: `${c.issuerDid}/status/${i + 1}`,
  })) : undefined
  return JSON.stringify({
    '@context': ['https://www.w3.org/ns/credentials/v2'], id: c.id, type: ['VerifiableCredential', c.kind], issuer, validFrom: c.validFrom,
    credentialSubject: subject, ...(status ? { credentialStatus: status } : {}),
    proof: { type: 'DataIntegrityProof', cryptosuite: 'eddsa-rdfc-2022', created: c.validFrom, verificationMethod: `${c.issuerDid}#key-1`, proofPurpose: 'assertionMethod', proofValue: 'z3FXQjecWufY46yg5abdVZsXqLhxhueuSoZgNSARiKBk9czhSePTFehP8c3PGfb6a22gkfUKKiZR' },
  }, null, 2)
})
const yesNo = (value: boolean, bad: string, good: string) => ({ variant: value ? bad : good, label: value ? 'Yes' : 'No' })
const proof = computed(() => {
  const v = cred.value.check
  return [
    { label: 'Signed by issuer', variant: v.validSignature ? 'success' : 'error', value: v.validSignature ? 'Signed' : 'Not signed' },
    { label: 'Issuer verified', ...pick(yesNo(!v.issuerResolved, 'error', 'success'), v.issuerResolved) },
    { label: 'Belongs to you', ...pick(yesNo(!v.subjectBound, 'error', 'success'), v.subjectBound) },
    v.statusPending && !v.revoked ? { label: 'Revoked', variant: 'warning', value: 'Not yet' } : { label: 'Revoked', ...flat(yesNo(v.revoked, 'error', 'success')) },
    v.suspensionPending && !v.suspended ? { label: 'Suspended', variant: 'warning', value: 'Not yet' } : { label: 'Suspended', ...flat(yesNo(v.suspended, 'error', 'success')) },
    { label: 'Expired', ...flat(yesNo(v.expired, 'warning', 'success')) },
    { label: 'Tamper-proof', variant: v.integrityAnchored ? 'success' : 'secondary', value: v.integrityAnchored ? 'Yes' : 'Not yet' },
  ]
})
function flat(x: { variant: string; label: string }) { return { variant: x.variant, value: x.label } }
/** "Issuer verified" and "Belongs to you" read Yes when true. */
function pick(x: { variant: string }, truth: boolean) { return { variant: x.variant, value: truth ? 'Yes' : 'No' } }
</script>

<template>
  <div>
    <button type="button" class="cd-back" @click="go('skills')">← Back to credentials</button>

    <div class="cd-head">
      <div class="cd-head-text">
        <h1 class="cd-title" :title="cred.id">{{ cred.id }}</h1>
        <div class="cd-badges">
          <span class="sk-badge sk-badge-primary">{{ cred.kind }}</span>
          <span class="sk-badge" :class="`sk-badge-${decisionVariant}`">{{ decision }}</span>
        </div>
      </div>
      <div class="cd-actions">
        <button type="button" class="sk-btn sk-btn-primary" @click="shareOpen = true">Share</button>
        <button type="button" class="sk-btn sk-btn-outline cd-loading" :disabled="verifying" @click="reverify">
          <span v-if="verifying" class="cd-spinner" aria-hidden="true" /><span :class="{ 'cd-hidden': verifying }">Check again</span>
        </button>
        <button type="button" class="sk-btn sk-btn-danger" @click="showRevoke = true">Revoke</button>
      </div>
    </div>

    <section class="cd-section">
      <div class="cd-section-head">
        <h2>Provenance</h2>
        <span class="sk-badge" :class="`sk-badge-${provenanceVariant}`">{{ provenanceLabel ?? trustLabel }}</span>
      </div>
      <p v-for="line in provenanceLines" :key="line" class="cd-line">{{ line }}</p>
      <p v-if="trustDetail" class="cd-detail">{{ trustDetail }}</p>
      <div class="cd-row">
        <span class="cd-muted">Suspension</span>
        <span class="sk-badge" :class="`sk-badge-${suspension.variant}`">{{ suspension.label }}</span>
      </div>
      <p v-if="suspension.detail" class="cd-xs cd-mt1">{{ suspension.detail }}</p>
      <p class="cd-xs cd-mt3">Provenance describes who stands behind this credential. It does not grant any privilege by itself.</p>
    </section>

    <section class="cd-section">
      <h2 class="cd-mb3">Proof</h2>
      <dl class="cd-proof">
        <div v-for="item in proof" :key="item.label">
          <dt>{{ item.label }}</dt>
          <dd><span class="sk-badge" :class="`sk-badge-${item.variant}`">{{ item.value }}</span></dd>
        </div>
      </dl>
      <p class="cd-xs cd-mt3">Checked 2026-12-03T09:12:44Z</p>
      <p class="cd-xs cd-mt1">This check uses the issuer status information stored on this device. It can’t show a revocation the issuer published after this device last received their status list.</p>
    </section>

    <section class="cd-section">
      <div class="cd-section-head">
        <h2>Public record</h2>
        <span v-if="cred.anchor" class="sk-badge" :class="`sk-badge-${ANCHOR_BADGE[cred.anchor.status].variant}`">{{ ANCHOR_BADGE[cred.anchor.status].label }}</span>
      </div>
      <p class="cd-line is-first">{{ anchorBody }}</p>
      <p v-if="cred.anchor?.needsFunds" class="cd-hint">Recording needs a small tADA balance in your wallet, used as collateral or to pay the fee. Add some, then try again.</p>
      <div v-if="cred.anchor?.tx || cred.anchor?.status === 'failed'" class="cd-tx">
        <a v-if="cred.anchor?.tx" href="#" class="cd-link" @click.prevent="say('The public record opens in a Cardano explorer.')">View public record ↗</a>
        <span v-if="cred.anchor?.tx" class="cd-hash" :title="cred.anchor.tx">{{ cred.anchor.tx }}</span>
        <button v-if="cred.anchor?.status === 'failed'" type="button" class="sk-btn sk-btn-outline sk-btn-sm cd-loading" :disabled="retrying" @click="retryAnchor">
          <span v-if="retrying" class="cd-spinner" aria-hidden="true" /><span :class="{ 'cd-hidden': retrying }">Try again</span>
        </button>
      </div>
      <p class="cd-xs cd-mt3">Only a fingerprint is recorded, never what the credential says.</p>
    </section>

    <section class="cd-section is-last">
      <details>
        <summary class="cd-summary">Full details</summary>
        <pre class="cd-pre">{{ payload }}</pre>
      </details>
    </section>

    <AppReplicaSkillsShareModal :open="shareOpen" :creds="[cred]" :preselected="cred.key" @close="shareOpen = false" @advanced="openAdvanced" />
    <AppReplicaSkillsSelectiveModal :open="selectiveOpen" :cred-key="cred.key" @close="selectiveOpen = false" />

    <div v-if="showRevoke" class="cd-revoke" @click.self="showRevoke = false" @keydown="closeRevoke">
      <div ref="revokeCard" class="sk-card cd-revoke-card" role="dialog" aria-modal="true" aria-label="Revoke credential">
        <h2 class="cd-revoke-title">Revoke credential</h2>
        <p class="cd-revoke-body">This marks the credential as no longer valid. A verifier sees the revocation once it has your current status. A copy shared earlier keeps showing the status it was shared with.</p>
        <input v-model="revokeReason" class="sk-input cd-mb4" placeholder="Reason (optional)" aria-label="Reason (optional)">
        <div class="cd-revoke-actions">
          <button type="button" class="sk-btn sk-btn-ghost" @click="showRevoke = false">Cancel</button>
          <button type="button" class="sk-btn sk-btn-danger" @click="revoke">Revoke</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cd-back { margin-bottom: 1rem; border: 0; background: transparent; padding: 0; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); cursor: pointer; }
.cd-back:hover { color: var(--app-foreground); }
.cd-head { margin-bottom: 1.5rem; display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.cd-head-text { min-width: 0; }
.cd-title { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.5rem; line-height: 2rem; font-weight: 700; }
.cd-badges { margin-top: 0.5rem; display: flex; align-items: center; gap: 0.5rem; }
.cd-actions { display: flex; flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; }
.cd-loading { position: relative; }
.cd-hidden { opacity: 0; }
.cd-spinner { position: absolute; width: 1em; height: 1em; border: 1.5px solid var(--app-border); border-top-color: var(--app-primary); border-radius: 50%; animation: cd-spin 0.75s linear infinite; }
@keyframes cd-spin { to { transform: rotate(360deg); } }
.cd-section { margin-bottom: 1.5rem; border-radius: var(--radius-xl); background: var(--app-card); box-shadow: var(--shadow-sm); padding: 1.5rem; }
.cd-section.is-last { margin-bottom: 0; }
.cd-section h2 { margin: 0; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.cd-section p { margin: 0; }
.cd-section-head { margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
.cd-mb3 { margin-bottom: 0.75rem !important; }
.cd-mb4 { margin-bottom: 1rem; }
.cd-line { margin-top: 0.25rem !important; overflow-wrap: break-word; font-size: 0.875rem; line-height: 1.25rem; }
.cd-line.is-first { margin-top: 0 !important; }
.cd-detail { word-break: break-all; font-size: 0.875rem; line-height: 1.25rem; }
.cd-row { margin-top: 1rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; }
.cd-muted { color: var(--app-muted-foreground); }
.cd-xs { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cd-mt1 { margin-top: 0.25rem !important; }
.cd-mt3 { margin-top: 0.75rem !important; }
.cd-proof { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; }
@container ar (min-width: 640px) { .cd-proof { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.cd-proof dt { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cd-proof dd { margin: 0; }
.cd-hint { margin-top: 0.5rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cd-tx { margin-top: 0.75rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; }
.cd-link { color: var(--app-primary); text-decoration: none; }
.cd-link:hover { text-decoration: underline; }
.cd-hash { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cd-summary { cursor: pointer; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.cd-pre { margin: 0.75rem 0 0; max-height: 24rem; overflow: auto; border-radius: 0.375rem; background: color-mix(in srgb, var(--app-muted) 30%, transparent); padding: 0.75rem; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; }
.pw-window.is-inline .cd-pre, .pw-window.is-inline .cd-title, .pw-window.is-inline .cd-hash { overflow: clip; }
.cd-revoke { position: absolute; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgb(0 0 0 / 50%); }
.cd-revoke-card { box-sizing: border-box; width: 100%; max-width: 28rem; padding: 1.5rem; }
.cd-revoke-title { margin: 0 0 0.5rem; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.cd-revoke-body { margin: 0 0 1rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cd-revoke-actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
</style>
