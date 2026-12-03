<script setup lang="ts">
// Replicates src/components/credential/ShareCredentialModal.vue with the wording of
// src/composables/useCredentialShare.ts: choose one credential, see what the person
// checking it will see (Valid / Not valid / Can’t confirm yet, who stands behind it,
// the issuer’s signed status date or its absence, the one next step), then Copy link,
// Save file, or Share… (the phone share sheet). Copy link really copies the demo link;
// Save file and Share… say() what the app does. Difference: the app shows Share… on
// phone builds; here a phone-width window stands in for one.
import { ANCHOR_BADGE, CRED_KINDS, credSummary, type DemoCred } from './Skills.vue'

const props = defineProps<{
  open: boolean
  creds: DemoCred[]
  /** From a credential’s detail view: the flow opens on its preview. */
  preselected?: string | null
  skillName?: (id: string) => string
  /** Anchor badges in the list (the Credentials page passes its anchors; the detail view does not). */
  showAnchors?: boolean
}>()
const emit = defineEmits<{ close: []; advanced: [key: string | null] }>()
const { say } = useAppReplica()

interface Row { key: string; name: string; issuer: string; cred: DemoCred }
const rows = computed<Row[]>(() => [...props.creds].sort((a, b) => b.validFrom.localeCompare(a.validFrom)).map(c => ({
  key: c.key, name: credSummary(c, props.skillName), issuer: `${c.issuerName} · ${c.validFrom.slice(0, 10)}`, cred: c,
})))
const query = ref('')
const chosen = ref<Row | null>(null)
const loading = ref(false)
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? rows.value.filter(r => `${r.name} ${r.issuer}`.toLowerCase().includes(q)) : rows.value
})
function choose(row: Row) {
  chosen.value = row
  copied.value = false
  loading.value = true
  clearTimeout(timer)
  timer = setTimeout(() => { loading.value = false }, 350)
}
function back() { clearTimeout(timer); chosen.value = null; loading.value = false }
watch(() => props.open, (open) => {
  if (!open) return
  query.value = ''
  back()
  const pre = props.preselected ? rows.value.find(r => r.key === props.preselected) : undefined
  if (pre) choose(pre)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
const canChooseAnother = computed(() => rows.value.length > 1)

const VERDICT = {
  valid: { label: 'Valid', symbol: '✓', tone: 'verdict-valid' },
  not_valid: { label: 'Not valid', symbol: '✕', tone: 'verdict-not-valid' },
  cant_confirm: { label: "Can’t confirm yet", symbol: '?', tone: 'verdict-pending' },
} as const

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(iso))
}
/** Who stands behind the credential (useCredentialShare whoStandsBehind). */
function who(c: DemoCred): { tone: string; lines: string[] } {
  const signedBy = `Signed by ${c.issuerDid}.`
  if (c.provenance?.kind === 'device_attested') return { tone: 'is-primary', lines: ['Device-attested and verified', ...(c.selfIssued ? [] : [signedBy])] }
  if (c.selfIssued) return { tone: 'is-caution', lines: ['Self-reported', "The figures come from the holder’s own device. Nothing outside that device checked them."] }
  if (c.provenance?.kind === 'organization' && c.issuerDomain) return { tone: 'is-success', lines: [`Issued by ${c.issuerName} (${c.issuerDomain})`] }
  return { tone: 'is-neutral', lines: [signedBy] }
}
const preview = computed(() => {
  const c = chosen.value?.cred
  if (!c || loading.value) return null
  const statusDate = c.check.statusValidFrom ? formatDate(c.check.statusValidFrom) : null
  return {
    verdict: c.verdict,
    reason: c.verdict === 'not_valid' && c.invalidReasons?.length ? `This credential failed verification: ${c.invalidReasons[0]}.` : '',
    who: c.verdict === 'not_valid' ? null : who(c),
    statusDate,
    namesNoStatusList: c.verdict === 'valid' && !statusDate && !c.share.namesStatusList,
    nextStep: c.verdict !== 'cant_confirm' ? null
      : c.share.issuerStatusMissing
        ? "Your device has not yet received the issuer’s status for this credential, so the person checking it will see “Can’t confirm yet”. Sharing again later will include it."
        : `Still waiting for ${c.pendingReasons?.[0] ?? "the issuer’s status list"}. Check the credential with the Alexandria app.`,
  }
})

/** The share sheet replaces copy and save on a phone; a phone-width window stands in for one. */
const root = ref<HTMLElement | null>(null)
const phone = ref(false)
let observer: ResizeObserver | undefined
onMounted(() => {
  const frame = root.value?.closest('.ar-skills') as HTMLElement | null
  if (!frame || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => { phone.value = (entry?.contentRect.width ?? 1000) < 600 })
  observer.observe(frame)
})
onBeforeUnmount(() => observer?.disconnect())

/** `Rust · Level 4` → `rust-level-4-credential.json` (useCredentialShare shareFileName). */
function fileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')
  return `${slug ? `${slug}-` : ''}credential.json`
}
async function copyLink() {
  const link = chosen.value?.cred.share.link
  if (!link) return
  try { await navigator.clipboard.writeText(link); copied.value = true } catch { say('Copying needs clipboard access in this browser.') }
}
function saveFile() { say(`The share file saves as ${fileName(chosen.value?.name ?? '')} in the app.`) }
function shareSheet() { say("The phone’s share sheet opens here in the app, with the link and the file.") }
</script>

<template>
  <span ref="root" class="sh-anchor" aria-hidden="true" />
  <AppReplicaSkillsModal :open="open" title="Share a credential" max-width="36rem" @close="emit('close')">
    <div v-if="!chosen" class="sh-stack is-tight">
      <p class="sh-muted">Choose the credential to share. Only that one is sent.</p>
      <input v-model="query" class="sk-input" placeholder="Search by name or issuer" aria-label="Search by name or issuer">
      <ul v-if="filtered.length" class="sh-list">
        <li v-for="row in filtered" :key="row.key">
          <button type="button" class="sh-row" @click="choose(row)">
            <span class="sh-icon kind-dot" :class="`kind-${CRED_KINDS[row.cred.kind].tone}`">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="CRED_KINDS[row.cred.kind].icon" /></svg>
            </span>
            <span class="sh-text">
              <span class="sh-name">{{ row.name }}</span>
              <span class="sh-sub">{{ row.issuer }}</span>
            </span>
            <span class="sh-badges">
              <span v-if="showAnchors && row.cred.anchor" class="sk-badge" :class="`sk-badge-${ANCHOR_BADGE[row.cred.anchor.status].variant}`">{{ ANCHOR_BADGE[row.cred.anchor.status].label }}</span>
              <span class="sh-pill kind-badge" :class="`kind-${CRED_KINDS[row.cred.kind].tone}`">{{ CRED_KINDS[row.cred.kind].short }}</span>
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="sh-none">{{ rows.length ? 'No credentials match your search.' : 'You have no credentials to share yet.' }}</p>
    </div>

    <div v-else class="sh-stack">
      <div class="sh-chosen">
        <div class="sh-text">
          <p class="sh-chosen-name" :title="chosen.name">{{ chosen.name }}</p>
          <p class="sh-sub">{{ chosen.issuer }}</p>
        </div>
        <button v-if="canChooseAnother" type="button" class="sh-link" @click="back">Choose another</button>
      </div>

      <div v-if="!preview" class="sh-spinner-row" role="status">
        <svg class="sh-spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke-width="2.5" class="sh-track" /><circle cx="12" cy="12" r="9.5" stroke-width="2.5" stroke-linecap="round" class="sh-arc" /></svg>
        <span>Preparing the share…</span>
      </div>

      <template v-else>
        <p class="sh-xs">This is what the person checking it will see.</p>
        <section class="sh-verdict" :class="VERDICT[preview.verdict].tone">
          <p class="sh-verdict-head"><span class="sh-symbol" aria-hidden="true">{{ VERDICT[preview.verdict].symbol }}</span><span>{{ VERDICT[preview.verdict].label }}</span></p>
          <div class="sh-verdict-body">
            <p v-if="preview.reason" class="is-fg">{{ preview.reason }}</p>
            <template v-if="preview.who">
              <p v-for="(line, i) in preview.who.lines" :key="line" class="sh-who" :class="i === 0 ? ['is-lead', preview.who.tone] : 'is-muted'">{{ line }}</p>
            </template>
            <p v-if="preview.statusDate" class="is-muted">Issuer’s status as of {{ preview.statusDate }}</p>
            <p v-else-if="preview.namesNoStatusList" class="is-muted">This credential names no status list, so it cannot be revoked.</p>
            <p v-if="preview.nextStep" class="is-fg">{{ preview.nextStep }}</p>
          </div>
        </section>
        <div class="sk-alert sk-alert-info">
          <span>{{ preview.statusDate
            ? `Anyone with the link or file can read this credential. It can’t be recalled once sent, and it shows the status as of ${preview.statusDate}.`
            : "Anyone with the link or file can read this credential, and it can’t be recalled once sent." }}</span>
        </div>
        <div class="sh-stack is-send">
          <p v-if="!phone && !chosen.cred.share.link" class="sh-withheld">{{ chosen.cred.share.withheld === 'too_long'
            ? 'This credential is too large for a link; send the file instead.'
            : "Links aren’t available on this network yet; send the file instead." }}</p>
          <div class="sh-actions">
            <button v-if="phone" type="button" class="sk-btn sk-btn-primary sh-action" @click="shareSheet">Share…</button>
            <template v-else>
              <button v-if="chosen.cred.share.link" type="button" class="sk-btn sk-btn-primary sh-action" @click="copyLink">{{ copied ? 'Link copied' : 'Copy link' }}</button>
              <button type="button" class="sk-btn sh-action" :class="chosen.cred.share.link ? 'sk-btn-outline' : 'sk-btn-primary'" @click="saveFile">Save file</button>
            </template>
          </div>
        </div>
      </template>
    </div>

    <template #footer>
      <div class="sh-foot">
        <button type="button" class="sk-btn sk-btn-ghost sk-btn-sm" @click="emit('advanced', chosen?.key ?? null)">Advanced: share selected details</button>
        <button type="button" class="sk-btn sk-btn-outline" @click="emit('close')">Close</button>
      </div>
    </template>
  </AppReplicaSkillsModal>
</template>

<style scoped>
.sh-anchor { display: none; }
.sh-stack { display: flex; flex-direction: column; gap: 1rem; }
.sh-stack.is-tight { gap: 0.75rem; }
.sh-stack.is-send { gap: 0.5rem; }
.sh-stack p { margin: 0; }
.sh-muted { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.sh-list { margin: 0; padding: 0; list-style: none; border: 1px solid var(--app-border); border-radius: var(--radius-lg); }
.sh-list li + li { border-top: 1px solid var(--app-border); }
.sh-row { display: flex; width: 100%; align-items: center; gap: 0.75rem; padding: 0.75rem; border: 0; background: transparent; font: inherit; color: inherit; text-align: start; cursor: pointer; transition: background-color var(--transition-fast, 120ms); }
.sh-list li:first-child .sh-row { border-radius: var(--radius-lg) var(--radius-lg) 0 0; }
.sh-list li:last-child .sh-row { border-radius: 0 0 var(--radius-lg) var(--radius-lg); }
.sh-row:hover { background: color-mix(in srgb, var(--app-muted) 40%, transparent); }
.sh-icon { display: flex; width: 2rem; height: 2rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: var(--radius-lg); color: #fff; }
.sh-icon svg { width: 1rem; height: 1rem; }
.sh-text { min-width: 0; flex: 1; }
.sh-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.sh-sub { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.sh-badges { display: flex; flex-shrink: 0; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.25rem; }
.sh-pill { border-radius: 9999px; padding: 0.125rem 0.5rem; font-size: 10px; line-height: 15px; font-weight: 600; }
.sh-none { border: 1px dashed var(--app-border); border-radius: var(--radius-lg); padding: 1.5rem; text-align: center; font-size: 0.875rem; color: var(--app-muted-foreground); }
.sh-chosen { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; }
.sh-chosen-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; }
.sh-link { flex-shrink: 0; border: 0; background: transparent; padding: 0; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-primary); cursor: pointer; }
.sh-link:hover { text-decoration: underline; }
.sh-spinner-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; color: var(--app-muted-foreground); }
.sh-spinner { width: 1.5rem; height: 1.5rem; color: var(--app-primary); animation: sh-rot 1.4s linear infinite; }
.sh-track { stroke: currentColor; opacity: 0.18; }
.sh-arc { stroke: currentColor; stroke-dasharray: 30 60; }
@keyframes sh-rot { to { transform: rotate(360deg); } }
.sh-xs { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.sh-verdict { border: 1px solid color-mix(in srgb, var(--verdict) 30%, transparent); border-radius: var(--radius-lg); padding: 1rem; background: color-mix(in srgb, var(--verdict) 8%, transparent); color: var(--verdict-text); }
.sh-verdict-head { display: flex; align-items: center; gap: 0.5rem; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.sh-symbol { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 9999px; font-size: 0.875rem; line-height: 1; color: var(--verdict-on); background: var(--verdict); }
.sh-verdict-body { margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; }
.sh-verdict-body .is-fg { color: var(--app-foreground); }
.sh-verdict-body .is-muted { color: var(--app-muted-foreground); }
.sh-who { overflow-wrap: break-word; }
.sh-who.is-lead { font-weight: 500; }
.sh-who.is-success { color: var(--app-success); }
.sh-who.is-primary { color: var(--app-primary); }
.sh-who.is-caution { color: var(--app-warning); }
.sh-who.is-neutral { color: var(--app-foreground); }
.verdict-valid { --verdict: var(--app-success); --verdict-on: var(--app-success-foreground); --verdict-text: var(--app-success); }
.verdict-not-valid { --verdict: var(--app-error); --verdict-on: var(--app-error-foreground); --verdict-text: var(--app-error); }
.verdict-pending { --verdict: var(--app-warning); --verdict-on: var(--app-warning-foreground); --verdict-text: var(--app-warning); }
.dark .verdict-pending { --verdict-text: rgb(253 224 71); }
.dark .verdict-valid { --verdict-text: rgb(134 239 172); }
.dark .verdict-not-valid { --verdict-text: rgb(252 165 165); }
.sh-withheld { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.sh-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
@container ar (max-width: 480px) { .sh-action { flex: 1 1 100%; } }
.sh-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
</style>
