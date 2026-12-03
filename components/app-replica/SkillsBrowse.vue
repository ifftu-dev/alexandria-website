<script setup lang="ts">
// Replicates the Browse Skills tab of src/pages/skills/Index.vue: search over name,
// description and Bloom level; the Areas, Topics and Skill Levels panels (an area
// narrows the topics and the skills, a topic the skills); the skill cards with their
// path, prerequisite and unlock counts, and the Goal button. A card opens the skill’s
// page in the app, so here it says so; Goal adds a goal and opens Goals, as the app does.
import { SKILLS_DEMO, BLOOM_ORDER, BLOOM_BADGE } from './Skills.vue'

const demo = inject(SKILLS_DEMO)!
const { go, say } = useAppReplica()
const search = ref('')
const selectedField = ref<string | null>(null)
const selectedSubject = ref<string | null>(null)

/** The atlas model orders its nodes by skill id. */
const skills = [...demo.skills].sort((a, b) => a.id.localeCompare(b.id))
const fields = demo.fields.map(f => ({ ...f, count: skills.filter(s => s.fieldId === f.id).length }))
const subjects = demo.subjects.map(s => ({ ...s, count: skills.filter(k => k.subjectId === s.id).length }))
const filteredSubjects = computed(() => (selectedField.value ? subjects.filter(s => s.fieldId === selectedField.value) : subjects))
const filteredSkills = computed(() => {
  let result = skills
  if (selectedSubject.value) result = result.filter(s => s.subjectId === selectedSubject.value)
  else if (selectedField.value) result = result.filter(s => s.fieldId === selectedField.value)
  const q = search.value.trim().toLowerCase()
  if (q) result = result.filter(s => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.bloom.includes(q))
  return result
})
function selectField(id: string | null) {
  selectedField.value = selectedField.value === id ? null : id
  selectedSubject.value = null
}
function selectSubject(id: string | null) {
  selectedSubject.value = selectedSubject.value === id ? null : id
}
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many).replace('{n}', String(n))
</script>

<template>
  <div class="br">
    <input v-model="search" class="br-search" placeholder="Search skills by name, description, or level…" aria-label="Search skills">

    <div class="br-layout">
      <div class="br-side">
        <div class="br-panel">
          <p class="br-eyebrow">Areas</p>
          <button v-if="selectedField" type="button" class="br-all" @click="selectField(null)">Show all</button>
          <div
            v-for="field in fields" :key="field.id" class="br-row" :class="{ 'is-on': selectedField === field.id }"
            role="button" tabindex="0" @click="selectField(field.id)" @keydown.enter="selectField(field.id)"
          >
            <span class="br-row-name">{{ field.name }}</span><span class="br-count">{{ field.count }}</span>
          </div>
        </div>

        <div class="br-panel">
          <p class="br-eyebrow">Topics</p>
          <button v-if="selectedSubject" type="button" class="br-all" @click="selectSubject(null)">Show all</button>
          <div
            v-for="subject in filteredSubjects" :key="subject.id" class="br-row" :class="{ 'is-on': selectedSubject === subject.id }"
            role="button" tabindex="0" @click="selectSubject(subject.id)" @keydown.enter="selectSubject(subject.id)"
          >
            <span class="br-row-name">{{ subject.name }}</span><span class="br-count">{{ subject.count }}</span>
          </div>
          <p v-if="filteredSubjects.length === 0" class="br-none">No topics in this area</p>
        </div>

        <div class="br-panel">
          <p class="br-eyebrow">Skill Levels</p>
          <div class="br-levels">
            <div v-for="level in BLOOM_ORDER" :key="level"><span class="sk-badge br-bloom is-legend" :class="`sk-badge-${BLOOM_BADGE[level]}`">{{ level }}</span></div>
          </div>
        </div>
      </div>

      <div class="br-main">
        <div v-if="filteredSkills.length === 0" class="br-panel br-empty"><p>No skills match the current filters.</p></div>
        <div v-else class="br-list">
          <p class="br-total">{{ plural(filteredSkills.length, '{n} skill', '{n} skills') }}</p>
          <div
            v-for="skill in filteredSkills" :key="skill.id" class="br-card" role="link" tabindex="0"
            @click="say(`${skill.name} opens on its own skill page in the app.`)" @keydown.enter="say(`${skill.name} opens on its own skill page in the app.`)"
          >
            <div class="br-card-body">
              <div class="br-card-head">
                <h3>{{ skill.name }}</h3>
                <span class="sk-badge br-bloom" :class="`sk-badge-${BLOOM_BADGE[skill.bloom]}`">{{ skill.bloom }}</span>
              </div>
              <p class="br-desc">{{ skill.description }}</p>
              <div class="br-meta">
                <span>{{ demo.field(skill.fieldId)?.name }} / {{ demo.subject(skill.subjectId)?.name }}</span>
                <span v-if="skill.prerequisites.length">{{ plural(skill.prerequisites.length, '{n} prerequisite', '{n} prerequisites') }}</span>
                <span v-if="skill.dependents.length">{{ plural(skill.dependents.length, 'unlocks {n} skill', 'unlocks {n} skills') }}</span>
              </div>
            </div>
            <button type="button" class="br-goal" :title="`Set ${skill.name} as a goal`" @click.stop="go('goals')">🎯 Goal</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.br { display: flex; flex-direction: column; gap: 1rem; }
.br-search { box-sizing: border-box; width: 100%; border-radius: var(--radius-lg); border: 1px solid var(--app-border); background: var(--app-background); padding: 0.625rem 1rem; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); transition: border-color 150ms; }
.br-search::placeholder { color: color-mix(in srgb, var(--app-muted-foreground) 50%, transparent); }
.br-search:focus { border-color: var(--app-primary); outline: none; box-shadow: 0 0 0 1px var(--app-primary); }
.br-layout { display: flex; flex-direction: column; gap: 1rem; }
.br-side { display: flex; flex-direction: column; gap: 0.75rem; width: 100%; }
@container ar (min-width: 768px) {
  .br-layout { flex-direction: row; }
  .br-side { width: 16rem; flex-shrink: 0; }
}
.br-panel { border-radius: var(--radius-xl); background: var(--app-card); box-shadow: var(--shadow-sm); padding: 1rem; }
.br-eyebrow { margin: 0 0 0.75rem; font-size: 10px; line-height: 1rem; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--app-muted-foreground); }
.br-all { display: block; box-sizing: border-box; width: 100%; margin-bottom: 0.25rem; border: 0; border-radius: var(--radius-lg); background: transparent; padding: 0.25rem 0.5rem; text-align: start; font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-primary); cursor: pointer; }
.br-all:hover { background: color-mix(in srgb, var(--app-primary) 10%, transparent); }
.br-row { display: flex; align-items: center; justify-content: space-between; border-radius: var(--radius-lg); padding: 0.5rem 0.625rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); cursor: pointer; transition: background-color 150ms, color 150ms; }
.br-row:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.br-row.is-on { background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); font-weight: 500; }
.br-row-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.br-count { font-size: 0.75rem; line-height: 1rem; font-variant-numeric: tabular-nums; color: var(--app-muted-foreground); font-weight: 400; }
.br-none { margin: 0; padding: 0 0.5rem; font-size: 0.75rem; line-height: 1rem; font-style: italic; color: var(--app-muted-foreground); }
.br-levels { display: flex; flex-direction: column; gap: 0.375rem; font-size: 0.75rem; }
.br-bloom { font-size: 0.6rem; flex-shrink: 0; }
.br-bloom.is-legend { min-width: 5rem; justify-content: center; }
.br-main { flex: 1; min-width: 0; }
.br-empty { padding: 2rem; text-align: center; }
.br-empty p { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.br-list { display: flex; flex-direction: column; gap: 0.5rem; }
.br-total { margin: 0 0 0.75rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.br-card { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; border-radius: var(--radius-xl); background: var(--app-card); box-shadow: var(--shadow-sm); padding: 1rem; cursor: pointer; transition: box-shadow 150ms; }
.br-card:hover { box-shadow: var(--shadow-md); }
.br-card-body { min-width: 0; flex: 1; }
.br-card-head { margin-bottom: 0.25rem; display: flex; align-items: center; gap: 0.5rem; }
.br-card-head h3 { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.br-desc { margin: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.br-meta { margin-top: 0.5rem; display: flex; align-items: center; gap: 0.75rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.br-goal { flex-shrink: 0; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--app-primary) 12%, transparent); padding: 0.25rem 0.6rem; font: inherit; font-size: 0.7rem; font-weight: 500; line-height: 1rem; color: var(--app-primary); white-space: nowrap; cursor: pointer; transition: background 150ms; }
.br-goal:hover { background: color-mix(in srgb, var(--app-primary) 22%, transparent); }
.pw-window.is-inline .br-desc, .pw-window.is-inline .br-row-name, .pw-window.is-inline .br-card-head h3 { overflow: clip; }
</style>
