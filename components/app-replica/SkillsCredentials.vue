<script setup lang="ts">
// Replicates the My Credentials tab: src/pages/dashboard/Credentials.vue embedded in
// src/pages/skills/Index.vue, with its modals src/components/credential/
// SourceCredentialsModal.vue ("What backs …"), ImportCredentialsModal.vue, the Add
// credential form, ShareCredentialModal.vue (SkillsShareModal) and
// SelectiveShareModal.vue (SkillsSelectiveModal). Search, sort, the drill-down and the
// share flow work; Refresh recomputes locally; export, import and issuing would touch
// files or the network, so they say() what the app does instead.
import { SKILLS_DEMO, BLOOM_BADGE, BLOOM_LABEL, BLOOM_ORDER, CRED_KINDS, CRED_KIND_ORDER, ANCHOR_BADGE, credSummary, type CredKind, type DemoCred, type DemoDerived } from './Skills.vue'

const demo = inject(SKILLS_DEMO)!
const { go, say } = useAppReplica()
const skillLabel = (id: string) => demo.skill(id)?.name ?? id

const search = ref('')
type SortKey = 'level' | 'confidence' | 'trust' | 'evidence' | 'name' | 'recent'
const sortKey = ref<SortKey>('level')
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = demo.derived.filter(s => !q || skillLabel(s.skillId).toLowerCase().includes(q) || s.skillId.toLowerCase().includes(q))
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'level': return b.level - a.level || b.confidence - a.confidence
      case 'confidence': return b.confidence - a.confidence
      case 'trust': return b.trust - a.trust
      case 'evidence': return b.sources.length - a.sources.length
      case 'recent': return b.computedAt.localeCompare(a.computedAt)
      default: return skillLabel(a.skillId).localeCompare(skillLabel(b.skillId))
    }
  })
})
const stats = computed(() => {
  const list = demo.derived, count = list.length
  return { count, avgLevel: list.reduce((s, d) => s + d.level, 0) / count, avgConf: list.reduce((s, d) => s + d.confidence, 0) / count }
})
const sourcesOf = (s: DemoDerived): DemoCred[] => s.sources.map(key => demo.cred(key)).filter((c): c is DemoCred => !!c)
function provenBloom(s: DemoDerived): string | null {
  const ranks = sourcesOf(s).map(c => c.level ?? 0)
  return ranks.length ? BLOOM_ORDER[Math.max(...ranks)]! : null
}
const sourceKinds = (s: DemoDerived): CredKind[] => [...new Set(sourcesOf(s).map(c => c.kind))]

const recomputing = ref(false)
function recompute() {
  recomputing.value = true
  setTimeout(() => { recomputing.value = false }, 700)
}

// "What backs …" drill-down.
const active = ref<DemoDerived | null>(null)
const sourceSearch = ref('')
const sourceSort = ref<'score' | 'date' | 'type' | 'issuer'>('score')
const sourceFilter = ref<'all' | CredKind>('all')
function openSources(s: DemoDerived) {
  sourceSearch.value = ''; sourceSort.value = 'score'; sourceFilter.value = 'all'
  active.value = s
}
const activeSources = computed(() => (active.value ? sourcesOf(active.value) : []))
const presentKinds = computed(() => CRED_KIND_ORDER.filter(k => activeSources.value.some(c => c.kind === k)))
const shownSources = computed(() => {
  const q = sourceSearch.value.trim().toLowerCase()
  const list = activeSources.value.filter(c => (sourceFilter.value === 'all' || c.kind === sourceFilter.value) &&
    (!q || [credSummary(c), c.issuerDid, c.issuerName, c.id, c.kind].join(' ').toLowerCase().includes(q)))
  return [...list].sort((a, b) => {
    switch (sourceSort.value) {
      case 'date': return b.validFrom.localeCompare(a.validFrom)
      case 'type': return a.kind.localeCompare(b.kind)
      case 'issuer': return a.issuerName.localeCompare(b.issuerName)
      default: return (b.score ?? -1) - (a.score ?? -1)
    }
  })
})

// Add credential.
const issueOpen = ref(false)
const issue = reactive({ type: 'FormalCredential', subject: '', skill: '', level: '4', score: '0.85', evidence: '', expiration: '' })
function openIssue() {
  Object.assign(issue, { type: 'FormalCredential', subject: demo.learnerDid, skill: '', level: '4', score: '0.85', evidence: '', expiration: '' })
  issueOpen.value = true
}
function submitIssue() {
  issueOpen.value = false
  say('Adding a credential signs and stores it on this device in the app.')
}

// Import.
const importOpen = ref(false)
const pasted = ref('')
function closeImport() { importOpen.value = false; pasted.value = '' }

// Share.
const shareOpen = ref(false)
const selectiveOpen = ref(false)
const selectiveKey = ref<string | null>(null)
function openAdvanced(key: string | null) {
  shareOpen.value = false
  selectiveKey.value = key
  selectiveOpen.value = true
}
</script>

<template>
  <div>
    <div class="cr-head">
      <div>
        <h1 class="cr-title">Your credentials</h1>
        <p class="cr-intro">Your skills, backed by proof. Each one is built from the evidence behind it — tests, endorsements, and official certificates — and updates automatically as you earn more. Open any skill to see what backs it up.</p>
      </div>
      <div class="cr-actions">
        <button type="button" class="sk-btn sk-btn-outline cr-loading-btn" :disabled="recomputing" :aria-busy="recomputing || undefined" @click="recompute">
          <span v-if="recomputing" class="cr-spinner" aria-hidden="true" /><span :class="{ 'cr-hidden': recomputing }">Refresh</span>
        </button>
        <button type="button" class="sk-btn sk-btn-outline" @click="say('Export all downloads alexandria-credentials-2026-12-03.json in the app.')">Export all</button>
        <button type="button" class="sk-btn sk-btn-outline" @click="importOpen = true">Import</button>
        <button type="button" class="sk-btn sk-btn-outline" @click="shareOpen = true">Share</button>
        <button type="button" class="sk-btn sk-btn-primary" @click="openIssue">Add credential</button>
      </div>
    </div>

    <div class="cr-stats">
      <div class="cr-stat"><p class="cr-stat-label">Skills</p><p class="cr-stat-value">{{ stats.count }}</p></div>
      <div class="cr-stat"><p class="cr-stat-label">Average score</p><p class="cr-stat-value is-primary">{{ stats.avgLevel.toFixed(1) }}<span>/5</span></p></div>
      <div class="cr-stat"><p class="cr-stat-label">Average confidence</p><p class="cr-stat-value">{{ (stats.avgConf * 100).toFixed(0) }}<span>%</span></p></div>
    </div>

    <div class="cr-controls">
      <div class="cr-search"><input v-model="search" class="sk-input" placeholder="Search your skills…" aria-label="Search your skills"></div>
      <select v-model="sortKey" class="sk-input" aria-label="Sort">
        <option value="level">Sort: score</option>
        <option value="confidence">Sort: confidence</option>
        <option value="trust">Sort: trust</option>
        <option value="evidence">Sort: evidence count</option>
        <option value="recent">Sort: recently updated</option>
        <option value="name">Sort: name (A–Z)</option>
      </select>
    </div>

    <div v-if="filtered.length === 0" class="sk-card cr-empty">
      <p class="cr-empty-title">No credentials yet</p>
      <p class="cr-empty-body">No skills match your search.</p>
      <div class="cr-empty-action"><button type="button" class="sk-btn sk-btn-primary" @click="openIssue">Add credential</button></div>
    </div>

    <div v-else class="cr-grid">
      <article v-for="s in filtered" :key="s.skillId" class="cr-card" tabindex="0" @click="openSources(s)" @keydown.enter="openSources(s)">
        <div class="cr-card-top">
          <span class="cr-kind kind-violet kind-badge"><span class="cr-kind-dot kind-dot" />Summary</span>
          <span v-if="provenBloom(s)" class="sk-badge" :class="`sk-badge-${BLOOM_BADGE[provenBloom(s) as keyof typeof BLOOM_BADGE]}`">{{ BLOOM_LABEL[provenBloom(s) as keyof typeof BLOOM_LABEL] }}</span>
        </div>
        <p class="cr-card-name" :title="skillLabel(s.skillId)">{{ skillLabel(s.skillId) }}</p>
        <p class="cr-card-score">Score {{ s.level }}/5</p>
        <div class="cr-conf">
          <div class="cr-conf-row"><span>Confidence</span><span>{{ (s.confidence * 100).toFixed(0) }}%</span></div>
          <div class="cr-bar"><div class="cr-bar-fill" :style="{ width: `${Math.round(s.confidence * 100)}%` }" /></div>
        </div>
        <dl class="cr-dl">
          <div><dt>Trust</dt><dd>{{ (s.trust * 100).toFixed(0) }}%</dd></div>
          <div><dt>Independent issuers</dt><dd>{{ s.clusters }}</dd></div>
        </dl>
        <div class="cr-card-foot">
          <div class="cr-icons">
            <span v-for="k in sourceKinds(s)" :key="k" class="cr-icon kind-dot" :class="`kind-${CRED_KINDS[k].tone}`" :title="CRED_KINDS[k].label">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path :d="CRED_KINDS[k].icon" /></svg>
            </span>
          </div>
          <span class="cr-evidence">{{ s.sources.length }} evidence →</span>
        </div>
      </article>
    </div>

    <!-- What backs a skill -->
    <AppReplicaSkillsModal :open="active !== null" :title="`What backs ${active ? skillLabel(active.skillId) : ''}`" max-width="44rem" @close="active = null">
      <div class="cr-stack">
        <p class="cr-small-muted">Built from {{ active?.sources.length }} credential{{ active?.sources.length === 1 ? '' : 's' }}</p>
        <div class="cr-controls is-tight">
          <div class="cr-search is-narrow"><input v-model="sourceSearch" class="sk-input" placeholder="Search by source, skill…" aria-label="Search by source, skill"></div>
          <select v-model="sourceSort" class="sk-input" aria-label="Sort">
            <option value="score">Sort: score</option>
            <option value="date">Sort: newest</option>
            <option value="type">Sort: type</option>
            <option value="issuer">Sort: source</option>
          </select>
        </div>
        <div v-if="presentKinds.length > 1" class="cr-chips">
          <button type="button" class="cr-chip" :class="{ 'is-on': sourceFilter === 'all' }" @click="sourceFilter = 'all'">All</button>
          <button v-for="k in presentKinds" :key="k" type="button" class="cr-chip" :class="[{ 'is-on': sourceFilter === k }, `kind-${CRED_KINDS[k].tone}`, { 'kind-badge': sourceFilter === k }]" @click="sourceFilter = k">
            <span class="cr-kind-dot kind-dot" />{{ CRED_KINDS[k].label }}
          </button>
        </div>
        <ul v-if="shownSources.length" class="cr-list">
          <li v-for="c in shownSources" :key="c.key" class="cr-row" tabindex="0" @click="go('skills', c.key)" @keydown.enter="go('skills', c.key)">
            <span class="cr-row-icon kind-dot" :class="`kind-${CRED_KINDS[c.kind].tone}`">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="CRED_KINDS[c.kind].icon" /></svg>
            </span>
            <div class="cr-row-text">
              <p class="cr-row-name" :title="credSummary(c)">{{ credSummary(c) }}</p>
              <p class="cr-row-sub">{{ c.issuerName }} · {{ c.validFrom.slice(0, 10) }}</p>
            </div>
            <span v-if="c.anchor" class="sk-badge cr-shrink" :class="`sk-badge-${ANCHOR_BADGE[c.anchor.status].variant}`">{{ ANCHOR_BADGE[c.anchor.status].label }}</span>
            <span class="cr-pill kind-badge cr-shrink" :class="`kind-${CRED_KINDS[c.kind].tone}`">{{ CRED_KINDS[c.kind].short }}</span>
          </li>
        </ul>
        <p v-else class="cr-none">No matching credentials.</p>
      </div>
      <template #footer>
        <div class="cr-foot-end"><button type="button" class="sk-btn" @click="active = null">Close</button></div>
      </template>
    </AppReplicaSkillsModal>

    <!-- Add credential -->
    <AppReplicaSkillsModal :open="issueOpen" title="Add credential" max-width="32rem" @close="issueOpen = false">
      <form class="cr-form" @submit.prevent="submitIssue">
        <div>
          <label class="sk-label" for="cr-issue-type">Type</label>
          <select id="cr-issue-type" v-model="issue.type" class="sk-input">
            <option value="FormalCredential">Official certificate</option>
            <option value="AssessmentCredential">Test result</option>
            <option value="AttestationCredential">Endorsement</option>
            <option value="RoleCredential">Role</option>
            <option value="SelfAssertion">Self-claimed</option>
          </select>
        </div>
        <div><label class="sk-label" for="cr-issue-subject">Who it’s about (public ID)</label><input id="cr-issue-subject" v-model="issue.subject" class="sk-input" placeholder="did:key:z…"></div>
        <div><label class="sk-label" for="cr-issue-skill">Skill</label><input id="cr-issue-skill" v-model="issue.skill" class="sk-input" placeholder="skill_x"></div>
        <div class="cr-two">
          <div><label class="sk-label" for="cr-issue-level">Level (1–5)</label><input id="cr-issue-level" v-model="issue.level" class="sk-input" type="number"></div>
          <div><label class="sk-label" for="cr-issue-score">Score (0–1)</label><input id="cr-issue-score" v-model="issue.score" class="sk-input" type="number"></div>
        </div>
        <div><label class="sk-label" for="cr-issue-evidence">Evidence links (comma-separated)</label><input id="cr-issue-evidence" v-model="issue.evidence" class="sk-input" placeholder="urn:uuid:e1, urn:uuid:e2"></div>
        <div><label class="sk-label" for="cr-issue-exp">Expires (optional)</label><input id="cr-issue-exp" v-model="issue.expiration" class="sk-input" placeholder="2028-04-13T00:00:00Z"></div>
      </form>
      <template #footer>
        <div class="cr-foot-end is-gap">
          <button type="button" class="sk-btn sk-btn-ghost" @click="issueOpen = false">Cancel</button>
          <button type="button" class="sk-btn sk-btn-primary" @click="submitIssue">Add</button>
        </div>
      </template>
    </AppReplicaSkillsModal>

    <!-- Import credentials -->
    <AppReplicaSkillsModal :open="importOpen" title="Import credentials" max-width="34rem" @close="closeImport">
      <div class="cr-stack">
        <p class="cr-text-muted">Add a credential someone issued to you, or restore from a file you exported. Every credential is checked before it is stored.</p>
        <div><button type="button" class="cr-file" @click="say('Choosing a file opens your files in the app.')">Choose a file</button></div>
        <div class="cr-stack is-tight">
          <label class="cr-paste-label" for="cr-import-paste">Or paste the credential</label>
          <textarea id="cr-import-paste" v-model="pasted" rows="5" class="sk-input cr-textarea" placeholder="Paste the credential JSON here" />
          <button type="button" class="sk-btn sk-btn-primary" :disabled="!pasted.trim()" @click="say('Importing checks every credential on this device before it is stored, in the app.')">Import</button>
        </div>
        <p class="cr-note">Issuer keys and revocation lists in an exported file are ignored on purpose — accepting those from a file would let it change which issuers you trust.</p>
      </div>
    </AppReplicaSkillsModal>

    <AppReplicaSkillsShareModal :open="shareOpen" :creds="demo.creds" :skill-name="skillLabel" show-anchors @close="shareOpen = false" @advanced="openAdvanced" />
    <AppReplicaSkillsSelectiveModal :open="selectiveOpen" :cred-key="selectiveKey" @close="selectiveOpen = false" />
  </div>
</template>

<style scoped>
.cr-head { margin-bottom: 2rem; display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.cr-title { margin: 0; font-size: 1.875rem; line-height: 2.25rem; font-weight: 700; }
.cr-intro { margin: 0.5rem 0 0; max-width: 42rem; color: var(--app-muted-foreground); }
.cr-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.cr-loading-btn { position: relative; }
.cr-hidden { opacity: 0; }
.cr-spinner { position: absolute; width: 1em; height: 1em; border: 1.5px solid var(--app-border); border-top-color: var(--app-primary); border-radius: 50%; animation: cr-spin 0.75s linear infinite; }
@keyframes cr-spin { to { transform: rotate(360deg); } }
.cr-stats { margin-bottom: 1.5rem; display: grid; gap: 1rem; }
@container ar (min-width: 640px) { .cr-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.cr-stat { border-radius: var(--radius-xl); background: var(--app-card); box-shadow: var(--shadow-sm); padding: 1.5rem; }
.cr-stat p { margin: 0; }
.cr-stat-label { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cr-stat-value { margin-top: 0.5rem !important; font-size: 1.875rem; line-height: 2.25rem; font-weight: 700; color: var(--app-foreground); }
.cr-stat-value.is-primary { color: var(--app-primary); }
.cr-stat-value span { font-size: 1rem; line-height: 1.5rem; color: var(--app-muted-foreground); }
.cr-controls { margin-bottom: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.cr-controls.is-tight { margin-bottom: 0; }
.cr-search { min-width: 14rem; flex: 1; }
.cr-search.is-narrow { min-width: 12rem; }
.cr-empty { padding: 2rem; text-align: center; }
.cr-empty p { margin: 0; }
.cr-empty-title { font-size: 0.875rem; font-weight: 500; margin-bottom: 0.25rem !important; }
.cr-empty-body { font-size: 0.75rem; color: var(--app-muted-foreground); }
.cr-empty-action { margin-top: 1rem; }
.cr-grid { display: grid; gap: 1rem; }
@container ar (min-width: 640px) { .cr-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container ar (min-width: 1024px) { .cr-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.cr-card { min-width: 0; border-radius: var(--radius-xl); background: var(--app-card); box-shadow: var(--shadow-sm); padding: 1.25rem; cursor: pointer; transition: box-shadow var(--transition-fast, 120ms); }
.cr-card:hover { box-shadow: var(--shadow-md); }
.cr-card p { margin: 0; }
.cr-card-top { margin-bottom: 0.75rem; display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; }
.cr-kind { display: inline-flex; align-items: center; gap: 0.375rem; border-radius: 9999px; padding: 0.125rem 0.5rem; font-size: 10px; line-height: 15px; font-weight: 600; }
.cr-kind-dot { display: inline-block; width: 0.375rem; height: 0.375rem; border-radius: 9999px; }
.cr-card-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; }
.cr-card-score { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-conf { margin-top: 0.75rem; }
.cr-conf-row { margin-bottom: 0.25rem; display: flex; justify-content: space-between; font-size: 11px; line-height: 16.5px; color: var(--app-muted-foreground); }
.cr-bar { height: 0.375rem; width: 100%; overflow: hidden; border-radius: 9999px; background: var(--app-muted); }
.pw-window.is-inline .cr-bar { overflow: clip; }
.cr-bar-fill { height: 100%; border-radius: 9999px; background: oklch(60.6% 0.25 292.717); }
.cr-dl { margin: 0.75rem 0 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 0.75rem; row-gap: 0.25rem; font-size: 11px; line-height: 16.5px; }
.cr-dl div { display: flex; justify-content: space-between; }
.cr-dl dt { color: var(--app-muted-foreground); }
.cr-dl dd { margin: 0; font-weight: 500; }
.cr-card-foot { margin-top: 1rem; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--app-border); padding-top: 0.75rem; }
.cr-icons { display: flex; align-items: center; gap: 0.25rem; }
.cr-icon { display: flex; width: 1.25rem; height: 1.25rem; align-items: center; justify-content: center; border-radius: 0.25rem; color: #fff; }
.cr-icon svg { width: 0.75rem; height: 0.75rem; }
.cr-evidence { font-size: 11px; line-height: 16.5px; color: var(--app-primary); opacity: 0; transition: opacity var(--transition-fast, 120ms); }
.cr-card:hover .cr-evidence, .cr-card:focus-visible .cr-evidence { opacity: 1; }

.cr-stack { display: flex; flex-direction: column; gap: 1rem; }
.cr-stack.is-tight { gap: 0.5rem; align-items: flex-start; }
.cr-stack.is-tight > textarea { align-self: stretch; }
.cr-stack p { margin: 0; }
.cr-small-muted { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-chips { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.cr-chip { display: inline-flex; align-items: center; gap: 0.375rem; border: 0; border-radius: 9999px; padding: 0.25rem 0.625rem; font: inherit; font-size: 0.75rem; line-height: 1rem; font-weight: 500; background: var(--app-muted); color: var(--app-muted-foreground); cursor: pointer; }
.cr-chip:first-child.is-on { background: var(--app-foreground); color: var(--app-background); }
.cr-list { margin: 0; padding: 0; list-style: none; border: 1px solid var(--app-border); border-radius: var(--radius-lg); }
.cr-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; cursor: pointer; transition: background-color var(--transition-fast, 120ms); }
.cr-row + .cr-row { border-top: 1px solid var(--app-border); }
.cr-row:hover { background: color-mix(in srgb, var(--app-muted) 40%, transparent); }
.cr-row-icon { display: flex; width: 2rem; height: 2rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: var(--radius-lg); color: #fff; }
.cr-row-icon svg { width: 1rem; height: 1rem; }
.cr-row-text { min-width: 0; flex: 1; }
.cr-row-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.cr-row-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-shrink { flex-shrink: 0; }
.cr-pill { border-radius: 9999px; padding: 0.125rem 0.5rem; font-size: 10px; line-height: 15px; font-weight: 600; }
.cr-none { border: 1px dashed var(--app-border); border-radius: var(--radius-lg); padding: 1.5rem; text-align: center; font-size: 0.875rem; color: var(--app-muted-foreground); }
.cr-foot-end { display: flex; justify-content: flex-end; }
.cr-foot-end.is-gap { gap: 0.5rem; }
.cr-form { display: flex; flex-direction: column; gap: 1rem; }
.cr-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
.cr-text-muted { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cr-file { display: inline-flex; align-items: center; border: 1px solid var(--app-border); border-radius: var(--radius-lg); background: color-mix(in srgb, var(--app-muted) 30%, transparent); padding: 0.5rem 0.75rem; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); cursor: pointer; }
.cr-file:hover { background: color-mix(in srgb, var(--app-muted) 60%, transparent); }
.cr-paste-label { display: block; font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-muted-foreground); }
.cr-textarea { resize: none; font-family: var(--font-app-mono); }
.cr-note { border-top: 1px solid var(--app-border); padding-top: 0.75rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
</style>
