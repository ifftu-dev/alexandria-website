<script setup lang="ts">
// Replicates the "Add a goal" dialog of the app's src/pages/goals/Index.vue, with
// src/components/goals/GoalPicker.vue (step 1), src/components/skills/SkillBootstrapPanel.vue
// (step 2) and the src/components/LearningDecisionReview.vue box both of them show.
// Differences: the curated templates and the skill matcher are local (the app asks its
// backend: list_goal_templates, resolve_goal, skill extraction); "Check with AI" and
// "Choose file" show a notice; a set goal goes into the replica's local goal list.
import { replicaGoals, SKILLS, type ReplicaGoal } from './GoalsPathView.vue'

const emit = defineEmits<{ close: [] }>()
const { say } = useAppReplica()

type Tab = 'job_role' | 'exam' | 'curriculum' | 'learning_goal' | 'jd'
const TABS: { id: Tab; label: string }[] = [
  { id: 'job_role', label: 'Job role' },
  { id: 'exam', label: 'Exam' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'learning_goal', label: 'Learning goal' },
  { id: 'jd', label: 'Job description' },
]
const TEMPLATES: { kind: Tab; key: string; label: string; skills: string[] }[] = [
  { kind: 'job_role', key: 'solar_pv_installer', label: 'Solar PV installer', skills: ['inverter'] },
  { kind: 'job_role', key: 'welding_inspector', label: 'Welding inspector', skills: ['ndt'] },
  { kind: 'job_role', key: 'pipe_welder', label: 'Certified pipe welder', skills: ['pipe-6g', 'pressure-vessel'] },
  { kind: 'exam', key: 'pipe_6g_test', label: 'Pipe welder qualification test (6G)', skills: ['pipe-6g'] },
  { kind: 'exam', key: 'english_b1', label: 'Workplace English B1 speaking test', skills: ['english-b1'] },
  { kind: 'curriculum', key: 'voc_welding_3', label: 'Vocational welding, level 3', skills: ['tig', 'ndt'] },
]
/** Words that point at each skill, for the job-description and document matchers. */
const KEYWORDS: Record<string, string[]> = {
  'pipe-6g': ['pipe', '6g'], tig: ['tig'], ndt: ['inspection', 'inspector', 'ndt', 'testing'],
  'pressure-vessel': ['pressure', 'vessel', 'boiler'], 'welding-safety': ['safety'], 'weld-symbols': ['symbol', 'drawing', 'blueprint'],
  metallurgy: ['metal', 'steel'], 'solar-survey': ['solar', 'survey', 'rooftop'], inverter: ['inverter', 'battery', 'electrical'],
  commissioning: ['commission', 'install'], bookkeeping: ['bookkeeping', 'accounts', 'invoice', 'business'],
  'english-b1': ['english', 'customer', 'communicat'], 'first-aid': ['first aid'],
}
interface Suggestion { id: string; name: string; matched: string; score: number }
function match(text: string): Suggestion[] {
  const lower = text.toLowerCase()
  const out: Suggestion[] = []
  for (const s of SKILLS) {
    const hits = (KEYWORDS[s.id] ?? []).filter((k) => lower.includes(k))
    if (hits.length) out.push({ id: s.id, name: s.name, matched: hits[0]!, score: hits.length > 1 || hits[0]!.length >= 5 ? 0.8 : 0.5 })
  }
  return out
}

const step = ref<'goal' | 'skills'>('goal')
const addedNotice = ref('')
const skillsClaimed = ref(0)

function addGoal(label: string, skills: string[]): ReplicaGoal {
  const key = [...new Set(skills)].sort().join()
  const existing = replicaGoals.value.find((g) => [...new Set(g.skills)].sort().join() === key)
  if (existing) return existing
  const goal = { id: `goal-${Date.now()}`, label, skills }
  replicaGoals.value = [...replicaGoals.value, goal]
  return goal
}
function onAdded(goal: ReplicaGoal) {
  addedNotice.value = `“${goal.label}” is now one of your goals.`
  step.value = 'skills'
}

// ── Step 1: GoalPicker ──
const tab = ref<Tab>('job_role')
const tabLabel = computed(() => TABS.find((t) => t.id === tab.value)?.label)
const templates = computed(() => TEMPLATES.filter((t) => t.kind === tab.value))
const selectedKey = ref('')
const jdMode = ref<'paste' | 'link'>('paste')
const jdText = ref('')
const jdUrl = ref('')
const suggestions = ref<Suggestion[]>([])
const chosen = ref<Set<string>>(new Set())
const error = ref('')
watch([jdText, jdUrl, jdMode, tab], () => { suggestions.value = []; chosen.value = new Set(); error.value = '' })
watch(tab, () => { selectedKey.value = '' })

function addTemplateGoal() {
  const tpl = templates.value.find((t) => t.key === selectedKey.value)
  if (tpl) onAdded(addGoal(tpl.label, tpl.skills))
}
function findSkills() {
  if (tab.value === 'jd' && jdMode.value === 'link') {
    say('Reading a job posting from a link needs the network; paste the text here instead.')
    return
  }
  suggestions.value = match(jdText.value)
  chosen.value = new Set(suggestions.value.filter((s) => s.score >= 0.6).map((s) => s.id))
  if (!suggestions.value.length) error.value = 'No matching skills found — try a different description.'
}
function toggle(which: 'goal' | 'doc', id: string) {
  const set = which === 'goal' ? chosen : docChosen
  const next = new Set(set.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  set.value = next
}
function addJdGoal() {
  const ids = suggestions.value.filter((s) => chosen.value.has(s.id)).map((s) => s.id)
  if (!ids.length) return
  const text = jdText.value.trim()
  const label = (text.split(/[.\n]/)[0] ?? text).slice(0, 80)
  suggestions.value = []
  jdText.value = ''
  onAdded(addGoal(label, ids))
}

// ── Step 2: SkillBootstrapPanel ──
const DOC_TYPES = [
  { id: 'resume', label: 'Resume / CV', hint: 'Self-made — lower confidence' },
  { id: 'transcript', label: 'Academic transcript', hint: 'Accredited — higher confidence' },
  { id: 'accredited_credential', label: 'Institution credential', hint: 'Accredited — higher confidence' },
]
const docType = ref('resume')
const docText = ref('')
const docSuggestions = ref<Suggestion[]>([])
const docChosen = ref<Set<string>>(new Set())
const docError = ref('')
watch(docText, () => { docSuggestions.value = []; docChosen.value = new Set() })
function findDocSkills() {
  docError.value = ''
  docSuggestions.value = match(docText.value)
  docChosen.value = new Set(docSuggestions.value.filter((s) => s.score >= 0.6).map((s) => s.id))
  if (!docSuggestions.value.length) docError.value = 'No matching skills found — try adding more detail.'
}
function claim() {
  const n = docSuggestions.value.filter((s) => docChosen.value.has(s.id)).length
  if (!n) return
  docSuggestions.value = []
  docText.value = ''
  skillsClaimed.value += n
}
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many).replace('{count}', String(n))
</script>

<template>
  <AppReplicaGoalsModal :title="step === 'goal' ? 'Add a goal' : 'Add or change your skills'" max-width="34rem" @close="emit('close')">
    <div v-if="step === 'goal'">
      <p class="am-intro">Set a new learning goal — pick a curated role, exam or curriculum, or paste a job description.</p>
      <div class="am-stack">
        <div class="am-tabs">
          <button
            v-for="t in TABS" :key="t.id" type="button" class="am-tab" :class="{ 'am-tab--on': tab === t.id }"
            :aria-pressed="tab === t.id" @click="tab = t.id"
          >{{ t.label }}</button>
        </div>

        <div v-if="tab !== 'jd' && tab !== 'learning_goal'" class="am-stack-3">
          <p v-if="!templates.length" role="status" class="am-muted">No goal options are available in this category. Try another category or describe a learning goal.</p>
          <select v-else v-model="selectedKey" class="am-field am-select" :aria-label="`Select a ${tabLabel}…`">
            <option value="" disabled hidden>Select a {{ tabLabel }}…</option>
            <option v-for="tpl in templates" :key="tpl.key" :value="tpl.key">{{ tpl.label }}</option>
          </select>
          <div><AppReplicaGoalsButton :disabled="!selectedKey" @click="addTemplateGoal">Set as goal</AppReplicaGoalsButton></div>
        </div>

        <div v-else class="am-stack-3">
          <div v-if="tab === 'jd'" class="am-modes">
            <button type="button" class="am-mode" :class="{ 'am-mode--on': jdMode === 'paste' }" @click="jdMode = 'paste'">Paste text</button>
            <button type="button" class="am-mode" :class="{ 'am-mode--on': jdMode === 'link' }" @click="jdMode = 'link'">From link</button>
          </div>
          <label v-if="tab === 'jd' && jdMode === 'link'" class="am-label-wrap">
            <span class="am-label">Job posting URL</span>
            <input v-model="jdUrl" class="am-field am-input" placeholder="https://…">
          </label>
          <textarea
            v-else v-model="jdText" rows="6" class="am-field am-textarea"
            :placeholder="tab === 'learning_goal' ? 'Describe what you want to learn…' : 'Paste the job description here…'"
          />
          <div>
            <AppReplicaGoalsButton variant="outline" :disabled="tab === 'jd' && jdMode === 'link' ? !jdUrl.trim() : !jdText.trim()" @click="findSkills">Find skills</AppReplicaGoalsButton>
          </div>
          <section v-if="tab === 'learning_goal' || jdMode === 'paste'" class="am-review">
            <p class="am-xs">When AI checks are on, the text you select is sent to your AI provider, including checks that only run in the background for comparison. Results are suggestions and never prove a skill.</p>
            <div><AppReplicaGoalsButton variant="secondary" :disabled="!jdText.trim()" @click="say('AI checks are off in this preview.')">Check with AI</AppReplicaGoalsButton></div>
          </section>
          <div v-if="suggestions.length" class="am-stack-2">
            <p class="am-muted">Found these skills — confirm which to add to your goal:</p>
            <label v-for="s in suggestions" :key="s.id" class="am-sugg">
              <input type="checkbox" :checked="chosen.has(s.id)" @change="toggle('goal', s.id)">
              <span class="am-sugg-name">{{ s.name }}</span>
              <span v-if="s.score >= 0.6" class="am-badge">strong</span>
              <span class="am-xs">matched “{{ s.matched }}”</span>
            </label>
            <div>
              <AppReplicaGoalsButton :disabled="!chosen.size" @click="addJdGoal">{{ plural(chosen.size, 'Add {count} skill as goal', 'Add {count} skills as goal') }}</AppReplicaGoalsButton>
            </div>
          </div>
        </div>
        <p v-if="error" class="am-error">{{ error }}</p>
      </div>
    </div>

    <div v-else>
      <p role="status" class="am-added">{{ addedNotice }}</p>
      <p class="am-muted am-mb1">Want to add or change any skills you already have?</p>
      <p class="am-xs am-faint">These are recorded as self-made claims unless we already have on-platform evidence for them.</p>
      <div class="am-stack-4">
        <div class="am-docs">
          <button v-for="d in DOC_TYPES" :key="d.id" type="button" class="am-doc" :class="{ 'am-doc--on': docType === d.id }" @click="docType = d.id">
            <div class="am-doc-label">{{ d.label }}</div>
            <div class="am-doc-hint">{{ d.hint }}</div>
          </button>
        </div>
        <div class="am-file">
          <AppReplicaGoalsButton variant="outline" @click="say('Choosing a file opens your file picker in the app.')">Choose file</AppReplicaGoalsButton>
          <span class="am-file-hint">PDF, image, or text — stored as evidence</span>
        </div>
        <textarea v-model="docText" rows="6" class="am-field am-textarea am-textarea--sm" placeholder="Paste the document text here (required for PDFs / images)…" />
        <div><AppReplicaGoalsButton variant="outline" :disabled="!docText.trim()" @click="findDocSkills">Find skills</AppReplicaGoalsButton></div>
        <section class="am-review">
          <p class="am-xs">When AI checks are on, the text you select is sent to your AI provider, including checks that only run in the background for comparison. Results are suggestions and never prove a skill.</p>
          <div><AppReplicaGoalsButton variant="secondary" :disabled="!docText.trim()" @click="say('AI checks are off in this preview.')">Check with AI</AppReplicaGoalsButton></div>
        </section>
        <div v-if="docSuggestions.length" class="am-stack-2">
          <p class="am-muted">Confirm which skills to claim:</p>
          <label v-for="s in docSuggestions" :key="s.id" class="am-sugg">
            <input type="checkbox" :checked="docChosen.has(s.id)" @change="toggle('doc', s.id)">
            <span class="am-sugg-name">{{ s.name }}</span>
            <span v-if="s.score >= 0.6" class="am-badge">strong</span>
            <span class="am-xs">“{{ s.matched }}”</span>
          </label>
          <div><AppReplicaGoalsButton :disabled="!docChosen.size" @click="claim">{{ plural(docChosen.size, 'Claim {count} skill', 'Claim {count} skills') }}</AppReplicaGoalsButton></div>
        </div>
        <p v-if="docError" class="am-error">{{ docError }}</p>
      </div>
      <p v-if="skillsClaimed > 0" class="am-claimed">{{ plural(skillsClaimed, 'Added {count} skill', 'Added {count} skills') }}</p>
      <div class="am-done"><AppReplicaGoalsButton @click="emit('close')">Done</AppReplicaGoalsButton></div>
    </div>
  </AppReplicaGoalsModal>
</template>

<style scoped>
p { margin: 0; }
button { font-family: inherit; }
.am-intro { margin-bottom: 1rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.am-stack > * + * { margin-top: 1.25rem; }
.am-stack-4 > * + * { margin-top: 1rem; }
.am-stack-3 > * + * { margin-top: 0.75rem; }
.am-stack-2 > * + * { margin-top: 0.5rem; }
.am-tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.am-tab {
  min-height: 2.75rem; padding: 0.375rem 0.75rem; border-radius: 9999px; border: 1px solid var(--app-border);
  background: none; color: var(--app-muted-foreground); font-size: 0.875rem; line-height: 1.25rem; cursor: pointer;
  transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), border-color 120ms, background-color 120ms;
}
.am-tab:hover { border-color: color-mix(in srgb, var(--app-primary) 40%, transparent); }
.am-tab:active { scale: 0.97; }
.am-tab--on, .am-tab--on:hover { border-color: var(--app-primary); background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); }
.am-muted { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.am-mb1 { margin-bottom: 0.25rem; }
.am-xs { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.am-faint { margin-bottom: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 80%, transparent); }
.am-field {
  display: block; width: 100%; box-sizing: border-box; border-radius: var(--radius-lg, 1rem); border: 1px solid var(--app-border);
  background: var(--app-background); padding: 0.5rem 0.75rem; color: var(--app-foreground);
  font-family: inherit; font-size: 1rem; line-height: 1.5rem;
}
@container ar (min-width: 640px) { .am-field { font-size: 0.875rem; line-height: 1.25rem; } }
.am-select { min-height: 2.75rem; }
.am-textarea { display: inline-block; vertical-align: baseline; resize: vertical; }
.am-textarea--sm { font-size: 0.875rem; line-height: 1.25rem; }
.am-input { border-radius: var(--radius, 0.5rem); padding: 0.625rem 0.875rem; }
.am-label-wrap { display: block; }
.am-label { display: block; margin-bottom: 0.375rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.am-modes { display: flex; gap: 0.5rem; font-size: 0.875rem; line-height: 1.25rem; }
.am-mode { border-radius: 0.25rem; padding: 0.25rem 0.5rem; background: none; border: 0; cursor: pointer; color: var(--app-muted-foreground); font-size: inherit; line-height: inherit; }
.am-mode--on { color: var(--app-primary); }
.am-review { border-radius: var(--radius-lg, 1rem); border: 1px solid var(--app-border); padding: 0.75rem; }
.am-review > * + * { margin-top: 0.75rem; }
.am-sugg { display: flex; align-items: center; gap: 0.75rem; border-radius: var(--radius-lg, 1rem); border: 1px solid var(--app-border); padding: 0.625rem; font-size: 0.875rem; line-height: 1.25rem; }
.am-sugg-name { flex: 1; }
.am-badge {
  display: inline-flex; align-items: center; padding: 0.125rem 0.5rem; font-size: 0.75rem; line-height: 1.6; font-weight: 500; border-radius: 9999px;
  background: color-mix(in srgb, var(--app-success) 15%, transparent); color: var(--app-success);
}
.am-error { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-error); }
.am-added { margin-bottom: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-success); }
.am-docs { display: grid; gap: 0.5rem; }
@container ar (min-width: 640px) { .am-docs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.am-doc { border-radius: var(--radius-xl, 1.25rem); border: 1px solid var(--app-border); padding: 0.75rem; text-align: start; background: none; color: inherit; cursor: pointer; transition: border-color 150ms, background-color 150ms; }
.am-doc:hover { border-color: color-mix(in srgb, var(--app-primary) 40%, transparent); }
.am-doc--on, .am-doc--on:hover { border-color: var(--app-primary); background: color-mix(in srgb, var(--app-primary) 5%, transparent); }
.am-doc-label { font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; }
.am-doc-hint { margin-top: 0.125rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.am-file { display: flex; align-items: center; gap: 0.75rem; border-radius: var(--radius-lg, 1rem); border: 1px dashed var(--app-border); padding: 1rem; font-size: 0.875rem; line-height: 1.25rem; }
.am-file-hint { color: var(--app-muted-foreground); }
.am-claimed { margin-top: 0.75rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-success); }
.am-done { margin-top: 1.25rem; display: flex; justify-content: flex-end; }
</style>
