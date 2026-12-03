<script lang="ts">
// Replicates the app's src/components/skills/LearningPathView.vue: a goal's learning path,
// one row per skill (proven / next / locked), with the ★ goal badge, course pills on the
// next steps and, when an assessment plan is passed, the Assess pill or its cooldown.
//
// This block also holds the demo learner's skills and goals, shared by Home and Goals.
// The app computes paths on its backend (compute_learning_path); here a path is the goal
// skills plus their prerequisites, ordered proven → next → locked. Goals live in module
// state so a goal added or removed on Goals shows on Home too. Skill names open the
// matching credential (or the skill graph) instead of the app's /skills/:id page.
import { ref } from 'vue'
import type { AppReplicaScreen } from '~/utils/appReplica'

export type StepStatus = 'earned' | 'available' | 'locked'
export interface PathStep { id: string; name: string; status: StepStatus; isGoal: boolean; recs: { id: string; title: string }[] }
export interface LearningPath { steps: PathStep[]; total: number; earned: number }
export interface ReplicaGoal { id: string; label: string; skills: string[] }
/** Per skill: an Assess pill, or a cooldown label (the app's "in {when}"). */
export type AssessPlan = Record<string, { now: boolean; cooldown?: string }>

interface Skill { id: string; name: string; status: StepStatus; pre: string[]; recs?: { id: string; title: string }[]; cred?: string }
export const SKILLS: Skill[] = [
  { id: 'welding-safety', name: 'Welding safety', status: 'earned', pre: [], cred: 'cred-welding-safety' },
  { id: 'metallurgy', name: 'Metallurgy basics', status: 'earned', pre: [], cred: 'cred-metallurgy' },
  { id: 'weld-symbols', name: 'Weld symbol reading', status: 'earned', pre: [], cred: 'cred-weld-symbols' },
  { id: 'first-aid', name: 'Workshop first aid', status: 'earned', pre: [] },
  { id: 'bookkeeping', name: 'Bookkeeping basics', status: 'earned', pre: [], cred: 'cred-bookkeeping' },
  { id: 'pipe-6g', name: 'Pipe welding 6G position', status: 'available', pre: ['welding-safety', 'metallurgy', 'weld-symbols'], recs: [{ id: 'c-pipe', title: 'Pipe welding fundamentals' }] },
  { id: 'solar-survey', name: 'Solar site survey', status: 'available', pre: ['first-aid'], recs: [{ id: 'c-solar', title: 'Solar panel installation basics' }] },
  { id: 'english-b1', name: 'Spoken English B1', status: 'available', pre: [], recs: [{ id: 'c-english', title: 'Spoken English for the workplace' }], cred: 'cred-english' },
  { id: 'tig', name: 'TIG welding', status: 'locked', pre: ['pipe-6g'] },
  { id: 'ndt', name: 'Non-destructive testing', status: 'locked', pre: ['pipe-6g'] },
  { id: 'pressure-vessel', name: 'Pressure vessel welding', status: 'locked', pre: ['pipe-6g', 'tig', 'first-aid'] },
  { id: 'inverter', name: 'Solar inverter sizing', status: 'locked', pre: ['solar-survey'] },
  { id: 'commissioning', name: 'Solar system commissioning', status: 'locked', pre: ['inverter', 'bookkeeping', 'english-b1'] },
]
const BY_ID: Record<string, Skill> = Object.fromEntries(SKILLS.map((s) => [s.id, s]))
const RANK: Record<StepStatus, number> = { earned: 0, available: 1, locked: 2 }

export function pathFor(goalSkills: string[]): LearningPath {
  const seen = new Set<string>()
  const order: Skill[] = []
  const visit = (id: string) => {
    const s = BY_ID[id]
    if (!s || seen.has(id)) return
    seen.add(id)
    s.pre.forEach(visit)
    order.push(s)
  }
  goalSkills.forEach(visit)
  const steps = order
    .map((s, i) => ({ s, i }))
    .sort((a, b) => RANK[a.s.status] - RANK[b.s.status] || a.i - b.i)
    .map(({ s }) => ({ id: s.id, name: s.name, status: s.status, isGoal: goalSkills.includes(s.id), recs: s.status === 'available' ? (s.recs ?? []) : [] }))
  return { steps, total: steps.length, earned: steps.filter((s) => s.status === 'earned').length }
}

/** The Goals page passes this plan: two skills can be assessed now, one is cooling down. */
export const ASSESS: AssessPlan = { 'pipe-6g': { now: true }, 'english-b1': { now: true }, 'solar-survey': { now: false, cooldown: 'in 2d' } }

export const INITIAL_GOALS: ReplicaGoal[] = [
  { id: 'goal-pipe', label: 'Certified pipe welder', skills: ['pipe-6g', 'pressure-vessel'] },
  { id: 'goal-solar', label: 'Run a small solar installation business', skills: ['commissioning'] },
]
/** The learner's goals, shared by Home and Goals. Only the client changes them. */
export const replicaGoals = ref<ReplicaGoal[]>(INITIAL_GOALS.map((g) => ({ ...g })))

export function pct(p: LearningPath | undefined): number {
  return !p || p.total === 0 ? 0 : Math.round((p.earned / p.total) * 100)
}
export function nextStep(p: LearningPath | undefined): string | null {
  return p?.steps.find((s) => s.status === 'available')?.name ?? null
}

/** Where a skill name leads in the replica: its credential, else the skill graph. */
export function skillTarget(id: string): [AppReplicaScreen, string] {
  return ['skills', BY_ID[id]?.cred ?? 'graph']
}
</script>

<script setup lang="ts">
const props = defineProps<{ path: LearningPath; assess?: AssessPlan }>()
const { go, say } = useAppReplica()

const META: Record<StepStatus, { dot: string; label: string }> = {
  earned: { dot: '✓', label: 'Proven' },
  available: { dot: '▶', label: 'Next' },
  locked: { dot: '○', label: 'Locked' },
}
</script>

<template>
  <div>
    <div v-if="props.path.steps.length === 0" class="lp-empty">
      Nothing to learn — you’ve already proven everything in this goal.
    </div>
    <ol v-else class="lp-list">
      <li v-for="step in props.path.steps" :key="step.id" class="lp-step" :class="`lp-step--${step.status}`">
        <span class="lp-dot">{{ META[step.status].dot }}</span>
        <div class="lp-main">
          <div class="lp-row">
            <button type="button" class="lp-name" @click="go(...skillTarget(step.id))">{{ step.name }}</button>
            <span v-if="step.isGoal" class="lp-goal">★ goal</span>
            <button v-if="props.assess?.[step.id]?.now" type="button" class="lp-assess" @click="say('The assessment for this skill opens here in the app.')">Assess</button>
            <span v-else-if="props.assess?.[step.id]?.cooldown" class="lp-side">{{ props.assess[step.id]!.cooldown }}</span>
            <span v-else class="lp-side lp-side--label">{{ META[step.status].label }}</span>
          </div>
          <div v-if="step.status === 'available' && step.recs.length" class="lp-recs">
            <button v-for="c in step.recs" :key="c.id" type="button" class="lp-pill" @click="say('The course player opens here in the app.')">{{ c.title }}</button>
          </div>
          <p v-else-if="step.status === 'available'" class="lp-nocourse">No course covers this yet.</p>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: start; }
.lp-empty { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.lp-list { list-style: none; margin: 0; padding: 0; }
.lp-list > * + * { margin-top: 0.375rem; }
.lp-step { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.4rem 0.5rem; border-radius: 0.5rem; }
.lp-step--available { background: color-mix(in srgb, var(--app-primary) 8%, transparent); }
.lp-step--locked { opacity: 0.6; }
.lp-dot { width: 1.1rem; text-align: center; font-size: 0.8rem; line-height: 1.4; flex-shrink: 0; }
.lp-step--earned .lp-dot { color: var(--app-success); }
.lp-step--available .lp-dot { color: var(--app-primary); }
.lp-step--locked .lp-dot { color: var(--app-muted-foreground); }
.lp-main { min-width: 0; flex: 1; }
.lp-row { display: flex; align-items: center; gap: 0.5rem; }
.lp-name {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground);
}
.lp-name:hover { color: var(--app-primary); }
.lp-goal {
  font-size: 0.6rem; line-height: 1.6; font-weight: 600; color: var(--app-accent, var(--app-primary));
  background: color-mix(in srgb, var(--app-primary) 14%, transparent);
  padding: 0.05rem 0.35rem; border-radius: 999px; flex-shrink: 0;
}
.lp-side { margin-inline-start: auto; flex-shrink: 0; font-size: 0.65rem; line-height: 1.6; color: var(--app-muted-foreground); }
.lp-side--label { text-transform: uppercase; letter-spacing: 0.025em; }
.lp-assess {
  margin-inline-start: auto; flex-shrink: 0; font-size: 0.65rem; line-height: 1.6; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.03em; padding: 0.12rem 0.55rem; border-radius: 999px;
  color: var(--app-primary-foreground, #fff); background: var(--app-primary); transition: filter 120ms;
}
.lp-assess:hover { filter: brightness(1.08); }
.lp-recs { margin-top: 0.25rem; display: flex; flex-wrap: wrap; gap: 0.375rem; }
.lp-pill {
  font-size: 0.7rem; line-height: 1.6; padding: 0.1rem 0.5rem; border-radius: 999px;
  background: var(--app-muted); color: var(--app-foreground); transition: background 120ms;
}
.lp-pill:hover { background: color-mix(in srgb, var(--app-primary) 18%, var(--app-muted)); }
.lp-nocourse { margin: 0.125rem 0 0; font-size: 0.7rem; line-height: 1.6; color: var(--app-muted-foreground); }
</style>
