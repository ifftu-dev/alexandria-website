<script lang="ts">
// Replicates the app’s Skills & Credentials destination: src/pages/skills/Index.vue
// (route /skills: page head, Earned / Ready / All Skills stats, the three tabs) and
// src/pages/dashboard/CredentialDetail.vue (route /credentials/:id), over the demo
// welder’s skills and credentials. The tabs live in SkillsCredentials, SkillsGraph and
// SkillsBrowse; the detail in SkillsCredentialDetail. The demo data is here and reaches
// them by provide/inject. Differences: the page padding of the app’s <main> is part of
// this screen; skeletons and load errors are left out (the data is local).
import type { InjectionKey } from 'vue'

export type Bloom = 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create'
export const BLOOM_ORDER: Bloom[] = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create']
export const BLOOM_LABEL: Record<Bloom, string> = { remember: 'Remember', understand: 'Understand', apply: 'Apply', analyze: 'Analyze', evaluate: 'Evaluate', create: 'Create' }
/** AppBadge variant per Bloom level (src/utils/bloom.ts). */
export const BLOOM_BADGE: Record<Bloom, string> = { remember: 'secondary', understand: 'primary', apply: 'accent', analyze: 'warning', evaluate: 'success', create: 'governance' }

export interface DemoField { id: string; name: string; slot: number }
export interface DemoSubject { id: string; name: string; fieldId: string }
export interface DemoSkill {
  id: string; name: string; description: string; subjectId: string; fieldId: string; bloom: Bloom
  /** The Bloom rank an active credential proves, or null when not earned. */
  earnedRank: number | null
  prerequisites: string[]; dependents: string[]
}
export type CredKind = 'FormalCredential' | 'AssessmentCredential' | 'AttestationCredential' | 'RoleCredential' | 'DerivedCredential' | 'SelfAssertion'
export type Verdict = 'valid' | 'not_valid' | 'cant_confirm'
export type AnchorStatus = 'pending' | 'outcome_unknown' | 'submitted' | 'confirmed' | 'failed'
export interface DemoCred {
  /** The replica’s navigation id (`go('skills', key)`). */
  key: string
  id: string
  kind: CredKind
  issuerDid: string; issuerName: string; issuerDomain?: string
  validFrom: string
  skillId?: string; level?: number; score?: number
  role?: string; scope?: string
  /** The holder signed it (self-issued). */
  selfIssued: boolean
  verdict: Verdict
  check: { validSignature: boolean; issuerResolved: boolean; subjectBound: boolean; revoked: boolean; suspended: boolean; expired: boolean; integrityAnchored: boolean; statusPending: boolean; suspensionPending: boolean; statusValidFrom: string | null }
  /** What the trust view states (src/types CredentialTrustView), reduced to the cases the demo has. */
  provenance: { kind: 'organization' } | { kind: 'device_attested'; platform: 'Android' | 'Apple' } | { kind: 'self_reported' } | null
  /** Invalid reasons or pending reasons, as their sentence fragments. */
  invalidReasons?: string[]; pendingReasons?: string[]
  suspension: 'not_suspended' | 'suspended' | 'unknown' | 'no_list'
  anchor?: { status: AnchorStatus; tx?: string; confirmedAt?: string; lastError?: string; needsFunds?: boolean }
  share: { link: string | null; withheld?: 'too_long' | 'no_verify_page'; issuerStatusMissing?: boolean; namesStatusList: boolean }
}
export interface DemoDerived { skillId: string; level: number; confidence: number; trust: number; clusters: number; sources: string[]; computedAt: string }

export interface SkillsDemo {
  learnerDid: string
  fields: DemoField[]
  subjects: DemoSubject[]
  skills: DemoSkill[]
  /** [skill, prerequisite] */
  edges: Array<[string, string]>
  relations: Array<{ a: string; b: string; type: 'related' | 'complementary' | 'alternative' }>
  creds: DemoCred[]
  derived: DemoDerived[]
  skill: (id: string) => DemoSkill | undefined
  field: (id: string) => DemoField | undefined
  subject: (id: string) => DemoSubject | undefined
  cred: (key: string) => DemoCred | undefined
}
export const SKILLS_DEMO: InjectionKey<SkillsDemo> = Symbol('skills-demo')

const ME = 'did:key:z6MkpPriyaWeldsPipe7Qx3vLmN2aRtYb8cKdE4fGhJ'
const KALINGA = 'did:web:kalinga-tech.example'
const RAVI = 'did:key:z6MkrRaviKumarMentor9wXcV2bN4mQ8sT1uY6pLkJ'

const FIELDS: DemoField[] = [
  { id: 'f-welding', name: 'Welding & fabrication', slot: 0 },
  { id: 'f-energy', name: 'Renewable energy', slot: 1 },
  { id: 'f-business', name: 'Business', slot: 2 },
  { id: 'f-languages', name: 'Languages', slot: 3 },
  { id: 'f-safety', name: 'Health & safety', slot: 4 },
]
const SUBJECTS: DemoSubject[] = [
  { id: 'sub-processes', name: 'Welding processes', fieldId: 'f-welding' },
  { id: 'sub-materials', name: 'Materials & inspection', fieldId: 'f-welding' },
  { id: 'sub-drawings', name: 'Drawings & symbols', fieldId: 'f-welding' },
  { id: 'sub-solar', name: 'Solar installation', fieldId: 'f-energy' },
  { id: 'sub-workshop-business', name: 'Running a workshop', fieldId: 'f-business' },
  { id: 'sub-english', name: 'Workplace English', fieldId: 'f-languages' },
  { id: 'sub-workshop-safety', name: 'Workshop safety', fieldId: 'f-safety' },
]
const RAW_SKILLS: Array<[string, string, string, Bloom, number | null, string]> = [
  ['skill_welding_safety', 'Welding safety', 'sub-workshop-safety', 'apply', 2, 'Protect yourself and others from arc light, fumes, fire and electric shock in a welding bay.'],
  ['skill_metallurgy', 'Metallurgy basics', 'sub-materials', 'understand', 1, 'How carbon steel, stainless and aluminum behave when heated, and why filler and preheat matter.'],
  ['skill_weld_symbols', 'Weld symbol reading', 'sub-drawings', 'understand', 1, 'Read the arrow, reference line and tail of a weld symbol and turn a drawing into a weld.'],
  ['skill_bookkeeping', 'Bookkeeping basics', 'sub-workshop-business', 'apply', 2, 'Keep a simple cash book, track jobs and expenses, and know what a small workshop earns.'],
  ['skill_first_aid', 'Workshop first aid', 'sub-workshop-safety', 'apply', 2, 'Treat burns, eye injuries and cuts on the shop floor and know when to call for help.'],
  ['skill_pipe_6g', 'Pipe welding 6G position', 'sub-processes', 'apply', null, 'Weld a fixed pipe at 45 degrees, root to cap, to the standard a pipe welding test asks for.'],
  ['skill_solar_survey', 'Solar site survey', 'sub-solar', 'analyze', null, 'Assess a roof or plot for shade, orientation, structure and cable runs before quoting a system.'],
  ['skill_english_b1', 'Spoken English B1', 'sub-english', 'apply', null, 'Explain a job, ask about a drawing and talk with a client in everyday workplace English.'],
  ['skill_tig', 'TIG welding', 'sub-processes', 'apply', null, 'Gas tungsten arc welding of thin steel and stainless with clean, controlled beads.'],
  ['skill_ndt', 'Non-destructive testing', 'sub-materials', 'analyze', null, 'Find cracks and porosity with visual, dye-penetrant and ultrasonic checks without cutting the weld.'],
  ['skill_inverter', 'Solar inverter sizing', 'sub-solar', 'apply', null, 'Match an inverter and battery to a household load and a panel array.'],
  ['skill_pressure_vessel', 'Pressure vessel welding', 'sub-processes', 'evaluate', null, 'Weld and judge joints on tanks and boilers that must hold pressure safely.'],
]
const EDGES: Array<[string, string]> = [
  ['skill_pipe_6g', 'skill_welding_safety'], ['skill_pipe_6g', 'skill_metallurgy'], ['skill_pipe_6g', 'skill_weld_symbols'],
  ['skill_solar_survey', 'skill_first_aid'],
  ['skill_tig', 'skill_metallurgy'], ['skill_tig', 'skill_pipe_6g'],
  ['skill_ndt', 'skill_metallurgy'], ['skill_ndt', 'skill_pipe_6g'],
  ['skill_inverter', 'skill_solar_survey'],
  ['skill_pressure_vessel', 'skill_tig'], ['skill_pressure_vessel', 'skill_ndt'],
]
const SKILLS: DemoSkill[] = RAW_SKILLS.map(([id, name, subjectId, bloom, earnedRank, description]) => ({
  id, name, description, subjectId, fieldId: SUBJECTS.find(s => s.id === subjectId)!.fieldId, bloom, earnedRank,
  prerequisites: EDGES.filter(([s]) => s === id).map(([, p]) => p).sort(),
  dependents: EDGES.filter(([, p]) => p === id).map(([s]) => s).sort(),
}))

const ok = { validSignature: true, issuerResolved: true, subjectBound: true, revoked: false, suspended: false, expired: false, integrityAnchored: false, statusPending: false, suspensionPending: false, statusValidFrom: '2026-12-02T06:00:00Z' }
const CREDS: DemoCred[] = [
  { key: 'cred-english', id: 'urn:uuid:6d8f0a2c-4e1b-4c3d-9f7a-1b3d5f7a9c63', kind: 'SelfAssertion', issuerDid: ME, issuerName: 'Priya', validFrom: '2026-12-01T19:05:00Z',
    skillId: 'skill_english_b1', level: 2, score: 0.6, selfIssued: true, verdict: 'cant_confirm',
    check: { ...ok, statusPending: true, suspensionPending: true, statusValidFrom: null }, provenance: null,
    pendingReasons: ["the issuer’s status list", "the issuer’s suspension list"], suspension: 'unknown',
    anchor: { status: 'failed', lastError: 'the wallet has too little tADA to pay the fee', needsFunds: true },
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6NmQ4ZjBhMmMtNGUxYi00YzNkLTlmN2EtMWIzZDVm', issuerStatusMissing: true, namesStatusList: true } },
  { key: 'cred-bookkeeping', id: 'urn:uuid:f1e3d5c7-9b2a-4d6f-b0e8-5a7c9e1b3d58', kind: 'DerivedCredential', issuerDid: ME, issuerName: 'Priya', validFrom: '2026-11-26T17:40:00Z',
    skillId: 'skill_bookkeeping', level: 2, score: 0.76, selfIssued: true, verdict: 'valid',
    check: { ...ok, statusValidFrom: '2026-12-03T08:00:00Z' }, provenance: { kind: 'self_reported' }, suspension: 'not_suspended',
    anchor: { status: 'outcome_unknown' },
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6ZjFlM2Q1YzctOWIyYS00ZDZmLWIwZTgtNWE3Yzll', namesStatusList: true } },
  { key: 'cred-safety-lead', id: 'urn:uuid:2a4c6e8f-0b1d-4f3a-8e5c-7d9b1f3a5c47', kind: 'RoleCredential', issuerDid: 'did:web:mahanadi-fab.example', issuerName: 'Mahanadi Fabrication Works', issuerDomain: 'mahanadi-fab.example',
    validFrom: '2026-11-18T08:00:00Z', role: 'Workshop safety lead', scope: 'Mahanadi Fabrication Works', selfIssued: false, verdict: 'valid',
    check: ok, provenance: { kind: 'organization' }, suspension: 'not_suspended',
    anchor: { status: 'submitted', tx: 'a3c5e7f9b1d2e4f6a8c0b2d4e6f8a1c3e5b7d9f0a2c4e6b8d1f3e5a7c9b0d2e4' },
    share: { link: null, withheld: 'too_long', namesStatusList: true } },
  { key: 'cred-weld-symbols', id: 'urn:uuid:c7d9e1f3-5a2b-4c8d-a6e0-3f1b5d7c9e22', kind: 'AttestationCredential', issuerDid: RAVI, issuerName: 'Ravi Kumar', validFrom: '2026-10-30T11:15:00Z',
    skillId: 'skill_weld_symbols', level: 1, score: 0.8, selfIssued: false, verdict: 'valid',
    check: { ...ok, statusValidFrom: '2026-11-29T12:00:00Z' }, provenance: { kind: 'self_reported' }, suspension: 'not_suspended',
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6YzdkOWUxZjMtNWEyYi00YzhkLWE2ZTAtM2YxYjVk', namesStatusList: true } },
  { key: 'cred-metallurgy', id: 'urn:uuid:8e2a4d6c-1f3b-4a7e-9c5d-0b8f2e4a6c19', kind: 'AssessmentCredential', issuerDid: ME, issuerName: 'Priya', validFrom: '2026-09-22T14:30:00Z',
    skillId: 'skill_metallurgy', level: 1, score: 0.84, selfIssued: true, verdict: 'valid',
    check: { ...ok, statusValidFrom: '2026-12-03T08:00:00Z' }, provenance: { kind: 'device_attested', platform: 'Android' }, suspension: 'not_suspended',
    anchor: { status: 'pending' },
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6OGUyYTRkNmMtMWYzYi00YTdlLTljNWQtMGI4ZjJl', namesStatusList: true } },
  { key: 'cred-first-aid', id: 'urn:uuid:9c1e3a5b-7d2f-4e8a-b4c6-8e0a2c4e6a71', kind: 'FormalCredential', issuerDid: 'did:web:dhtc.example', issuerName: 'District Health Training Center', issuerDomain: 'dhtc.example',
    validFrom: '2026-06-08T10:00:00Z', skillId: 'skill_first_aid', level: 2, score: 0.88, selfIssued: false, verdict: 'valid',
    check: { ...ok, statusValidFrom: null }, provenance: { kind: 'organization' }, suspension: 'no_list',
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6OWMxZTNhNWItN2QyZi00ZThhLWI0YzYtOGUwYTJj', namesStatusList: false } },
  { key: 'cred-welding-safety', id: 'urn:uuid:4b1f7c2e-9a3d-4e61-b8f0-2c5d7e9a1b34', kind: 'FormalCredential', issuerDid: KALINGA, issuerName: 'Kalinga Technical Institute', issuerDomain: 'kalinga-tech.example',
    validFrom: '2026-03-14T09:00:00Z', skillId: 'skill_welding_safety', level: 2, score: 0.92, selfIssued: false, verdict: 'valid',
    check: { ...ok, integrityAnchored: true }, provenance: { kind: 'organization' }, suspension: 'not_suspended',
    anchor: { status: 'confirmed', tx: '9f2c4e6a8b0d1f3e5a7c9b1d3f5e7a9c0b2d4f6e8a1c3e5b7d9f0a2c4e6b8d1f', confirmedAt: '2026-03-15T08:42:10Z' },
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6NGIxZjdjMmUtOWEzZC00ZTYxLWI4ZjAtMmM1ZDdl', namesStatusList: true } },
  { key: 'cred-welding-safety-2023', id: 'urn:uuid:3b5d7f9a-1c2e-4a6b-8d0f-4c6e8a0b2d85', kind: 'FormalCredential', issuerDid: KALINGA, issuerName: 'Kalinga Technical Institute', issuerDomain: 'kalinga-tech.example',
    validFrom: '2023-03-10T09:00:00Z', skillId: 'skill_welding_safety', level: 1, score: 0.81, selfIssued: false, verdict: 'not_valid',
    check: ok, provenance: null, invalidReasons: ['a newer credential replaces it'], suspension: 'not_suspended',
    share: { link: 'https://verify.alexandria.example/#dXJuOnV1aWQ6M2I1ZDdmOWEtMWMyZS00YTZiLThkMGYtNGM2ZThh', namesStatusList: true } },
]
const DERIVED: DemoDerived[] = [
  { skillId: 'skill_welding_safety', level: 4, confidence: 0.86, trust: 0.92, clusters: 1, sources: ['cred-welding-safety'], computedAt: '2026-12-03T09:10:00Z' },
  { skillId: 'skill_metallurgy', level: 4, confidence: 0.71, trust: 0.64, clusters: 1, sources: ['cred-metallurgy'], computedAt: '2026-12-03T09:10:00Z' },
  { skillId: 'skill_first_aid', level: 3, confidence: 0.74, trust: 0.88, clusters: 1, sources: ['cred-first-aid'], computedAt: '2026-12-03T09:10:00Z' },
  { skillId: 'skill_weld_symbols', level: 3, confidence: 0.62, trust: 0.7, clusters: 1, sources: ['cred-weld-symbols'], computedAt: '2026-12-03T09:10:00Z' },
  { skillId: 'skill_bookkeeping', level: 3, confidence: 0.58, trust: 0.45, clusters: 1, sources: ['cred-bookkeeping'], computedAt: '2026-12-03T09:10:00Z' },
  { skillId: 'skill_english_b1', level: 2, confidence: 0.18, trust: 0.1, clusters: 1, sources: ['cred-english'], computedAt: '2026-12-03T09:10:00Z' },
]

export function createSkillsDemo(): SkillsDemo {
  return {
    learnerDid: ME, fields: FIELDS, subjects: SUBJECTS, skills: SKILLS, edges: EDGES,
    relations: [{ a: 'skill_weld_symbols', b: 'skill_ndt', type: 'complementary' }, { a: 'skill_bookkeeping', b: 'skill_solar_survey', type: 'related' }],
    creds: CREDS, derived: DERIVED,
    skill: id => SKILLS.find(s => s.id === id),
    field: id => FIELDS.find(f => f.id === id),
    subject: id => SUBJECTS.find(s => s.id === id),
    cred: key => CREDS.find(c => c.key === key),
  }
}

/** The skill/role summary the credentials views name a credential by (src/components/credential/credentialSummary.ts). */
export function credSummary(c: DemoCred, skillName: (id: string) => string = id => id): string {
  if (c.skillId) return `${skillName(c.skillId)} · L${c.level} · ${Math.round((c.score ?? 0) * 100)}%`
  if (c.role) return c.role + (c.scope ? ` · ${c.scope}` : '')
  return 'custom claim'
}

/** Anchor badge tone and label (src/components/credential/anchorStatus.ts). */
export const ANCHOR_BADGE: Record<AnchorStatus, { variant: string; label: string }> = {
  confirmed: { variant: 'success', label: 'Recorded' },
  pending: { variant: 'secondary', label: 'Queued' },
  submitted: { variant: 'warning', label: 'Waiting for confirmation' },
  outcome_unknown: { variant: 'warning', label: 'Checking' },
  failed: { variant: 'error', label: 'Not recorded' },
}

/** The six credential classes (src/components/credential/credentialKind.ts): label, short label, tone, icon path. */
export const CRED_KINDS: Record<CredKind, { label: string; short: string; tone: string; icon: string }> = {
  FormalCredential: { label: 'Official certificate', short: 'Official', tone: 'indigo', icon: 'M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.42M12 14v7m-6-9.5V17a6 3 0 0012 0v-5.5' },
  AssessmentCredential: { label: 'Test result', short: 'Test', tone: 'amber', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7l2 2 4-4' },
  AttestationCredential: { label: 'Endorsement', short: 'Endorsement', tone: 'emerald', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
  RoleCredential: { label: 'Role', short: 'Role', tone: 'sky', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  DerivedCredential: { label: 'Skill summary', short: 'Summary', tone: 'violet', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
  SelfAssertion: { label: 'Self-claimed', short: 'Self', tone: 'slate', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
}
export const CRED_KIND_ORDER: CredKind[] = ['FormalCredential', 'AssessmentCredential', 'AttestationCredential', 'RoleCredential', 'DerivedCredential', 'SelfAssertion']
</script>

<script setup lang="ts">
const { go, detail, say } = useAppReplica()
const demo = createSkillsDemo()
provide(SKILLS_DEMO, demo)

type Tab = 'credentials' | 'graph' | 'browse'
const tab = ref<Tab>('credentials')
/** A credential’s detail page, when `detail` names one. */
const credKey = computed(() => (detail.value && demo.cred(detail.value) ? detail.value : null))
watch(detail, (value) => {
  if (value === 'graph' || value === 'browse') tab.value = value
  else if (!value) tab.value = 'credentials'
}, { immediate: true })
function choose(next: string) {
  tab.value = next as Tab
  if (detail.value) go('skills', next === 'credentials' ? undefined : next)
}
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'credentials', label: 'My Credentials' },
  { key: 'graph', label: 'My Graph' },
  { key: 'browse', label: 'Browse Skills' },
]
const earned = demo.skills.filter(s => s.earnedRank !== null).length
const stats = [
  { count: earned, label: 'Earned' },
  { count: demo.skills.length - earned, label: 'Ready' },
  { count: demo.skills.length, label: 'All Skills' },
]
const tabList = ref<HTMLElement | null>(null)
/** WAI-ARIA tabs with automatic activation, as AppTabs. */
function tabKey(event: KeyboardEvent, index: number) {
  const step = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[event.key]
  let next: number
  if (step !== undefined) next = (index + step + TABS.length) % TABS.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = TABS.length - 1
  else return
  event.preventDefault()
  choose(TABS[next]!.key)
  void nextTick(() => tabList.value?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus())
}
</script>

<template>
  <div class="ar-screen ar-skills">
    <AppReplicaSkillsCredentialDetail v-if="credKey" :key="credKey" :cred-key="credKey" />
    <div v-else>
      <div class="sk-head">
        <div>
          <h1 class="sk-title">My Skill Graph</h1>
          <p class="sk-subtitle">Your personal map of skills — built from what you’ve earned, what you can start next, and what each skill builds on.</p>
        </div>
        <button type="button" class="sk-resume" @click="say('Adding skills from a resume opens here in the app.')">+ From resume</button>
      </div>

      <div v-if="tab !== 'graph'" class="sk-stats">
        <div v-for="stat in stats" :key="stat.label" class="sk-stat">
          <p class="sk-stat-count">{{ stat.count }}</p><p class="sk-stat-label">{{ stat.label }}</p>
        </div>
      </div>

      <div ref="tabList" class="sk-tabs" role="tablist">
        <button
          v-for="(t, index) in TABS" :key="t.key" type="button" role="tab" class="sk-tab"
          :class="{ 'is-active': tab === t.key }" :aria-selected="tab === t.key" :tabindex="tab === t.key ? 0 : -1"
          @click="choose(t.key)" @keydown="tabKey($event, index)"
        >{{ t.label }}</button>
      </div>

      <AppReplicaSkillsBrowse v-if="tab === 'browse'" />
      <AppReplicaSkillsGraph v-else-if="tab === 'graph'" />
      <AppReplicaSkillsCredentials v-else />
    </div>
  </div>
</template>

<style scoped>
/* The app’s <main> padding: px-4 pt-6 pb-8, sm:px-6, lg:px-8. */
.ar-skills { padding: 1.5rem 1rem 2rem; color: var(--app-foreground); font-family: var(--font-app); font-size: 1rem; line-height: 1.6; }
@container ar (min-width: 640px) { .ar-skills { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .ar-skills { padding-inline: 2rem; } }

.sk-head { margin-bottom: 2rem; display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.sk-title { font-size: 1.875rem; line-height: 2.25rem; font-weight: 700; color: var(--app-foreground); margin: 0; }
.sk-subtitle { margin: 0.5rem 0 0; color: var(--app-muted-foreground); }
.sk-resume { flex-shrink: 0; border-radius: 0.375rem; border: 1px solid var(--app-border); padding: 0.5rem 0.75rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); background: transparent; cursor: pointer; transition: border-color var(--transition-fast, 120ms); }
.sk-resume:hover { border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.sk-stats { margin-bottom: 1.5rem; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.sk-stat { border-radius: var(--radius-xl); background: var(--app-card); padding: 1rem; text-align: center; }
.sk-stat p { margin: 0; }
.sk-stat-count { font-family: var(--font-app-mono); font-size: 1.5rem; line-height: 2rem; font-weight: 700; }
.sk-stat-label { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.sk-tabs { display: flex; background: var(--app-muted); border-radius: var(--radius); padding: 0.25rem; margin-bottom: 1.5rem; }
.sk-tab { flex: 1; padding: 0.625rem 1rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; text-align: center; color: var(--app-muted-foreground); background: transparent; border: none; border-radius: var(--radius-sm); cursor: pointer; font-family: inherit; transition: all var(--transition-fast, 120ms); }
.sk-tab:hover { color: var(--app-foreground); }
.sk-tab.is-active { background: var(--app-background); color: var(--app-foreground); box-shadow: var(--shadow-sm); }
.dark .sk-tab.is-active { background: color-mix(in srgb, var(--app-primary) 20%, transparent); color: var(--app-primary); }

/* ── The app’s shared component classes (main.css), for every Skills* child ── */
.ar-skills :deep(.sk-btn) { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.625rem 1.25rem; font-family: inherit; font-size: 0.875rem; font-weight: 500; line-height: 1.25rem; border-radius: var(--radius); border: none; cursor: pointer; text-decoration: none; transition: background-color var(--transition-fast, 120ms), color var(--transition-fast, 120ms), box-shadow var(--transition-fast, 120ms), transform var(--transition-fast, 120ms); }
.ar-skills :deep(.sk-btn:disabled) { opacity: 0.5; cursor: not-allowed; }
.ar-skills :deep(.sk-btn:active:not(:disabled)) { transform: translateY(1px) scale(0.98); }
.ar-skills :deep(.sk-btn-primary) { background: var(--app-primary); color: var(--app-primary-foreground); }
.ar-skills :deep(.sk-btn-primary:hover:not(:disabled)) { background: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
.ar-skills :deep(.sk-btn-outline) { background: transparent; border: 1px solid var(--app-border); color: var(--app-foreground); }
.ar-skills :deep(.sk-btn-outline:hover:not(:disabled)) { background: var(--app-muted); border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.ar-skills :deep(.sk-btn-ghost) { background: transparent; color: var(--app-foreground); }
.ar-skills :deep(.sk-btn-ghost:hover:not(:disabled)) { background: var(--app-muted); }
.ar-skills :deep(.sk-btn-danger) { background: var(--app-error); color: var(--app-error-foreground); }
.ar-skills :deep(.sk-btn-danger:hover:not(:disabled)) { background: color-mix(in srgb, var(--app-error) 85%, transparent); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-error) 25%, transparent); }
.ar-skills :deep(.sk-btn-sm) { padding: 0.375rem 0.875rem; font-size: 0.8125rem; }
.ar-skills :deep(.sk-btn-xs) { padding: 0.25rem 0.625rem; font-size: 0.75rem; }
.ar-skills :deep(.sk-badge) { display: inline-flex; align-items: center; padding: 0.125rem 0.5rem; font-size: 0.75rem; font-weight: 500; border-radius: 9999px; }
.ar-skills :deep(.sk-badge-primary) { background: color-mix(in srgb, var(--app-primary) 15%, transparent); color: var(--app-primary); }
.ar-skills :deep(.sk-badge-secondary) { background: var(--app-secondary); color: var(--app-secondary-foreground); }
.ar-skills :deep(.sk-badge-success) { background: color-mix(in srgb, var(--app-success) 15%, transparent); color: var(--app-success); }
.ar-skills :deep(.sk-badge-warning) { background: color-mix(in srgb, var(--app-warning) 15%, transparent); color: rgb(234 179 8); }
.ar-skills :deep(.sk-badge-error) { background: color-mix(in srgb, var(--app-error) 15%, transparent); color: var(--app-error); }
.ar-skills :deep(.sk-badge-accent) { background: color-mix(in srgb, var(--app-accent) 15%, transparent); color: var(--app-accent); }
.ar-skills :deep(.sk-badge-governance) { background: color-mix(in srgb, var(--app-governance) 15%, transparent); color: var(--app-governance); }
.dark .ar-skills :deep(.sk-badge-warning) { color: rgb(253 224 71); }
.ar-skills :deep(.sk-card) { background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); }
.ar-skills :deep(.sk-input) { display: block; box-sizing: border-box; width: 100%; padding: 0.625rem 0.875rem; font-family: inherit; font-size: 1rem; line-height: 1.5; background: var(--app-background); border: 1px solid var(--app-input); border-radius: var(--radius); color: var(--app-foreground); transition: border-color var(--transition-fast, 120ms), box-shadow var(--transition-fast, 120ms); }
.ar-skills :deep(.sk-input::placeholder) { color: var(--app-muted-foreground); }
.ar-skills :deep(.sk-input:focus) { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); outline: none; }
.ar-skills :deep(select.sk-input) { appearance: none; padding-right: 2.5rem; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e"); background-position: right 0.5rem center; background-repeat: no-repeat; background-size: 1.5em 1.5em; }
.ar-skills :deep(.sk-label) { display: block; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); margin-bottom: 0.375rem; }
.ar-skills :deep(.sk-alert) { display: flex; gap: 0.75rem; padding: 1rem; border-radius: var(--radius); font-size: 0.875rem; line-height: 1.25rem; }
.ar-skills :deep(.sk-alert-info) { background: color-mix(in srgb, var(--app-primary) 10%, transparent); border: 1px solid color-mix(in srgb, var(--app-primary) 20%, transparent); color: var(--app-primary); }
.ar-skills :deep(.sk-alert-success) { background: color-mix(in srgb, var(--app-success) 10%, transparent); border: 1px solid color-mix(in srgb, var(--app-success) 20%, transparent); color: var(--app-success); }
.dark .ar-skills :deep(.sk-alert-info) { color: rgb(165 180 252); }
.dark .ar-skills :deep(.sk-alert-success) { color: rgb(134 239 172); }
.ar-skills :deep(.sk-sr) { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
/* The credential kinds' Tailwind palette (credentialKind.ts). */
.ar-skills :deep(.kind-indigo) { --k-bg: oklch(93% 0.034 272.788); --k-fg: oklch(45.7% 0.24 277.023); --k-ring: oklch(87% 0.065 274.039); --k-dot: oklch(58.5% 0.233 277.117); }
.ar-skills :deep(.kind-amber) { --k-bg: oklch(96.2% 0.059 95.617); --k-fg: oklch(55.5% 0.163 48.998); --k-ring: oklch(92.4% 0.12 95.746); --k-dot: oklch(76.9% 0.188 70.08); }
.ar-skills :deep(.kind-emerald) { --k-bg: oklch(95% 0.052 163.051); --k-fg: oklch(50.8% 0.118 165.612); --k-ring: oklch(90.5% 0.093 164.15); --k-dot: oklch(69.6% 0.17 162.48); }
.ar-skills :deep(.kind-sky) { --k-bg: oklch(95.1% 0.026 236.824); --k-fg: oklch(50% 0.134 242.749); --k-ring: oklch(90.1% 0.058 230.902); --k-dot: oklch(68.5% 0.169 237.323); }
.ar-skills :deep(.kind-violet) { --k-bg: oklch(94.3% 0.029 294.588); --k-fg: oklch(49.1% 0.27 292.581); --k-ring: oklch(89.4% 0.057 293.283); --k-dot: oklch(60.6% 0.25 292.717); }
.ar-skills :deep(.kind-slate) { --k-bg: oklch(96.8% 0.007 247.896); --k-fg: oklch(37.2% 0.044 257.287); --k-ring: oklch(92.9% 0.013 255.508); --k-dot: oklch(55.4% 0.046 257.417); }
.dark .ar-skills :deep(.kind-indigo) { --k-bg: color-mix(in oklab, oklch(35.9% 0.144 278.697) 30%, transparent); --k-fg: oklch(78.5% 0.115 274.713); --k-ring: oklch(39.8% 0.195 277.366); }
.dark .ar-skills :deep(.kind-amber) { --k-bg: color-mix(in oklab, oklch(41.4% 0.112 45.904) 30%, transparent); --k-fg: oklch(87.9% 0.169 91.605); --k-ring: oklch(47.3% 0.137 46.201); }
.dark .ar-skills :deep(.kind-emerald) { --k-bg: color-mix(in oklab, oklch(37.8% 0.077 168.94) 30%, transparent); --k-fg: oklch(84.5% 0.143 164.978); --k-ring: oklch(43.2% 0.095 166.913); }
.dark .ar-skills :deep(.kind-sky) { --k-bg: color-mix(in oklab, oklch(39.1% 0.09 240.876) 30%, transparent); --k-fg: oklch(82.8% 0.111 230.318); --k-ring: oklch(44.3% 0.11 240.79); }
.dark .ar-skills :deep(.kind-violet) { --k-bg: color-mix(in oklab, oklch(38% 0.189 293.745) 30%, transparent); --k-fg: oklch(81.1% 0.111 293.571); --k-ring: oklch(43.2% 0.232 292.759); }
.dark .ar-skills :deep(.kind-slate) { --k-bg: color-mix(in oklab, oklch(27.9% 0.041 260.031) 60%, transparent); --k-fg: oklch(86.9% 0.022 252.894); --k-ring: oklch(37.2% 0.044 257.287); }
.ar-skills :deep(.kind-badge) { background: var(--k-bg); color: var(--k-fg); box-shadow: 0 0 0 1px var(--k-ring); }
.ar-skills :deep(.kind-dot) { background: var(--k-dot); }
</style>
