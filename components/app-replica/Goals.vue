<script setup lang="ts">
// Replicates the app's src/pages/goals/Index.vue (route /goals): Your Goals, the
// Per goal / Combined path switch, one card per goal (progress ring, "{earned} / {total}
// skills", "Next: …", View path / Remove), the combined path, the empty state, and the
// "Add a goal" modal (GoalsAddModal). Includes the layout's route padding
// (px-4 pt-6 pb-8 sm:px-6 lg:px-8 in src/layouts/AppLayout.vue).
// Differences: goals live in local state (GoalsPathView's replicaGoals), not the synced
// `learner.targets` setting; the first-load spinner is skipped; Assess opens a notice.
import { ASSESS, nextStep, pathFor, pct, replicaGoals, type ReplicaGoal } from './GoalsPathView.vue'

const { go, detail } = useAppReplica()

const goals = replicaGoals
const paths = computed(() => Object.fromEntries(goals.value.map((g) => [g.id, pathFor(g.skills)])))
const combined = computed(() => pathFor([...new Set(goals.value.flatMap((g) => g.skills))]))
const expanded = ref<Set<string>>(new Set())
const showCombined = ref(false)

function toggleExpand(id: string) {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}

const removedNotice = ref('')
function onRemove(goal: ReplicaGoal) {
  goals.value = goals.value.filter((g) => g.id !== goal.id)
  removedNotice.value = `Removed “${goal.label}” from your goals.`
  if (goals.value.length < 2) showCombined.value = false
}

const showAdd = ref(false)
function openAdd() {
  removedNotice.value = ''
  showAdd.value = true
}
// Home's "Add a goal" card opens this page with the dialog up, as the app's ?add=1 does.
watch(detail, (d) => { if (d === 'add') openAdd() }, { immediate: true })

const dash = 2 * Math.PI * 20
</script>

<template>
  <div class="gl-route">
    <div class="gl-head">
      <div>
        <h1 class="gl-title">Your Goals</h1>
        <p class="gl-sub">The skills you’re working toward. Alexandria maps your path from what you’ve already proven.</p>
      </div>
      <div class="gl-actions">
        <AppReplicaGoalsButton v-if="goals.length > 1" variant="outline" size="sm" @click="showCombined = !showCombined">
          {{ showCombined ? 'Per goal' : 'Combined path' }}
        </AppReplicaGoalsButton>
        <AppReplicaGoalsButton size="sm" @click="openAdd">Add a goal</AppReplicaGoalsButton>
      </div>
    </div>

    <p role="status" class="gl-notice" :class="removedNotice ? 'gl-notice--on' : 'gl-sr'">
      <span v-if="removedNotice">{{ removedNotice }}</span>
    </p>

    <div v-if="goals.length === 0" class="gl-card gl-empty">
      <div class="gl-empty-icon" aria-hidden="true">🎯</div>
      <p class="gl-empty-title">No goals yet</p>
      <p class="gl-empty-desc">Pick a set of skills to aim for — browse the skill library or a teacher’s public map and hit “Set as goal”.</p>
      <div class="gl-empty-actions">
        <AppReplicaGoalsButton @click="openAdd">Add a goal</AppReplicaGoalsButton>
        <AppReplicaGoalsButton variant="outline" @click="go('skills', 'browse')">Browse skills</AppReplicaGoalsButton>
      </div>
    </div>

    <div v-else-if="showCombined" class="gl-card gl-combined">
      <div class="gl-combined-head">
        <h2 class="gl-h2">Combined path</h2>
        <span class="gl-xs">{{ combined.earned }} / {{ combined.total }} skills across {{ goals.length }} goals</span>
      </div>
      <AppReplicaGoalsPathView :path="combined" :assess="ASSESS" />
    </div>

    <div v-else class="gl-grid">
      <div v-for="g in goals" :key="g.id" class="gl-card gl-goal">
        <div class="gl-goal-top">
          <svg width="52" height="52" viewBox="0 0 52 52" class="gl-ring">
            <circle cx="26" cy="26" r="20" fill="none" stroke="var(--app-border)" stroke-width="5" />
            <circle
              cx="26" cy="26" r="20" fill="none" stroke="var(--app-primary)" stroke-width="5" stroke-linecap="round"
              :stroke-dasharray="dash" :stroke-dashoffset="dash * (1 - pct(paths[g.id]) / 100)" transform="rotate(-90 26 26)"
            />
            <text x="26" y="26" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="600" fill="var(--app-foreground)">{{ pct(paths[g.id]) }}%</text>
          </svg>
          <div class="gl-goal-text">
            <h3 class="gl-goal-label">{{ g.label }}</h3>
            <p class="gl-goal-count">{{ paths[g.id]?.earned ?? 0 }} / {{ paths[g.id]?.total ?? g.skills.length }} skills</p>
            <p v-if="nextStep(paths[g.id])" class="gl-goal-next">Next: {{ nextStep(paths[g.id]) }}</p>
            <p v-else class="gl-goal-ready">You’re ready for every step 🎉</p>
          </div>
        </div>
        <div class="gl-goal-actions">
          <AppReplicaGoalsButton size="sm" @click="toggleExpand(g.id)">{{ expanded.has(g.id) ? 'Hide path' : 'View path' }}</AppReplicaGoalsButton>
          <button type="button" class="gl-remove" @click="onRemove(g)">Remove</button>
        </div>
        <div v-if="expanded.has(g.id) && paths[g.id]" class="gl-goal-path">
          <AppReplicaGoalsPathView :path="paths[g.id]!" :assess="ASSESS" />
        </div>
      </div>
    </div>

    <AppReplicaGoalsAddModal v-if="showAdd" @close="showAdd = false" />
  </div>
</template>

<style scoped>
.gl-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 640px) { .gl-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .gl-route { padding-inline: 2rem; } }
p, h1, h2, h3 { margin: 0; }
h1, h2, h3 { letter-spacing: -0.015em; }
.gl-head { margin-bottom: 1.5rem; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; }
.gl-title { font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; }
.gl-sub { margin-top: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.gl-actions { display: flex; flex-shrink: 0; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.gl-notice { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.gl-notice--on { margin: -0.5rem 0 1rem; }
.gl-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0; }
.gl-card { background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg, 1rem); box-shadow: var(--shadow-sm); }
.gl-empty { padding: 2rem; text-align: center; }
.gl-empty-icon { margin-bottom: 0.75rem; font-size: 2.25rem; line-height: 1; opacity: 0.8; }
.gl-empty-title { margin-bottom: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.gl-empty-desc { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.gl-empty-actions { margin-top: 2rem; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.gl-combined { padding: 1.25rem; }
.gl-combined-head { margin-bottom: 1rem; display: flex; align-items: center; justify-content: space-between; }
.gl-h2 { font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.gl-xs { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.gl-grid { display: grid; align-items: start; gap: 1.25rem; }
@container ar (min-width: 640px) { .gl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container ar (min-width: 1280px) { .gl-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.gl-goal { display: flex; flex-direction: column; padding: 1.25rem; }
.gl-goal-top { display: flex; align-items: flex-start; gap: 1rem; }
.gl-ring { flex-shrink: 0; }
.gl-ring circle:last-of-type { transition: stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1); }
.gl-goal-text { min-width: 0; flex: 1; }
.gl-goal-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; }
.gl-goal-count { margin-top: 0.125rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.gl-goal-next { margin-top: 0.25rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-primary); }
.gl-goal-ready { margin-top: 0.25rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-success); }
.gl-goal-actions { margin-top: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.gl-remove { font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); background: none; border: 0; padding: 0; cursor: pointer; }
.gl-remove:hover { color: var(--app-destructive); }
.gl-goal-path { margin-top: 1rem; border-top: 1px solid var(--app-border); padding-top: 1rem; }
</style>
