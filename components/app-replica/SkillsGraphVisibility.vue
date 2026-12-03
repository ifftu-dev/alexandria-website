<script setup lang="ts">
// Replicates src/components/skills/GraphVisibilityEditor.vue ("Visibility & teaching",
// under the graph): the earned skills grouped by subject, each with its Bloom badge, a
// Public/Private toggle and a Teach toggle (only while public), and Show all / Hide all.
// The toggles work on local state; the app saves them to the learner’s graph preferences.
import { SKILLS_DEMO, BLOOM_BADGE } from './Skills.vue'

const demo = inject(SKILLS_DEMO)!
const nodes = demo.skills.filter(s => s.earnedRank !== null)
const prefs = reactive(Object.fromEntries(nodes.map(n => [n.id, { public: true, teaching: false }])) as Record<string, { public: boolean; teaching: boolean }>)
const grouped = computed(() => {
  const groups = new Map<string, typeof nodes>()
  for (const n of nodes) {
    const subject = demo.subject(n.subjectId)?.name ?? ''
    groups.set(subject, [...(groups.get(subject) ?? []), n])
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([subject, items]) => [subject, items.sort((a, b) => a.name.localeCompare(b.name))] as const)
})
const publicCount = computed(() => nodes.filter(n => prefs[n.id]!.public).length)
function setAll(value: boolean) { for (const n of nodes) { prefs[n.id]!.public = value; if (!value) prefs[n.id]!.teaching = false } }
function setPublic(id: string, value: boolean) { prefs[id]!.public = value; if (!value) prefs[id]!.teaching = false }
</script>

<template>
  <div class="sk-card vis">
    <div class="vis-head">
      <div>
        <h3>Visibility &amp; teaching</h3>
        <p>Choose which earned skills are public, and mark the ones you teach.</p>
      </div>
      <div class="vis-actions">
        <span>{{ publicCount }} / {{ nodes.length }} public</span>
        <button type="button" class="sk-btn sk-btn-ghost sk-btn-xs" @click="setAll(true)">Show all</button>
        <button type="button" class="sk-btn sk-btn-ghost sk-btn-xs" @click="setAll(false)">Hide all</button>
      </div>
    </div>
    <div class="vis-groups">
      <div v-for="[subject, items] in grouped" :key="subject">
        <p class="vis-subject">{{ subject }}</p>
        <ul class="vis-list">
          <li v-for="n in items" :key="n.id" :class="{ 'is-private': !prefs[n.id]!.public }">
            <span class="vis-name">{{ n.name }}</span>
            <span class="sk-badge" :class="`sk-badge-${BLOOM_BADGE[n.bloom]}`">{{ n.bloom }}</span>
            <button
              type="button" class="vis-toggle" :class="{ 'is-on': prefs[n.id]!.public }"
              :title="prefs[n.id]!.public ? 'Public — click to hide' : 'Private — click to publish'" @click="setPublic(n.id, !prefs[n.id]!.public)"
            >{{ prefs[n.id]!.public ? '👁 Public' : '🔒 Private' }}</button>
            <button
              type="button" class="vis-toggle" :class="{ 'is-teach': prefs[n.id]!.teaching }" :disabled="!prefs[n.id]!.public"
              :title="prefs[n.id]!.teaching ? 'You teach this' : 'Mark as taught'" @click="prefs[n.id]!.teaching = !prefs[n.id]!.teaching"
            >{{ prefs[n.id]!.teaching ? '★ Teaching' : '☆ Teach' }}</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.vis { padding: 1.25rem; }
.vis-head { margin-bottom: 1rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
.vis-head h3 { margin: 0; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.vis-head p { margin: 0.125rem 0 0; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.vis-actions { display: flex; align-items: center; gap: 0.5rem; }
.vis-actions > span { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.vis-groups { display: flex; flex-direction: column; gap: 1.25rem; }
.vis-subject { margin: 0 0 0.5rem; font-size: 0.75rem; line-height: 1rem; font-weight: 600; letter-spacing: 0.025em; text-transform: uppercase; color: var(--app-muted-foreground); }
.vis-list { margin: 0; padding: 0; list-style: none; border: 1px solid var(--app-border); border-radius: var(--radius-lg); }
.vis-list li { display: flex; align-items: center; gap: 0.75rem; padding: 0.5rem 0.75rem; }
.vis-list li + li { border-top: 1px solid var(--app-border); }
.vis-list li.is-private { opacity: 0.55; }
.vis-name { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; }
.pw-window.is-inline .vis-name { overflow: clip; }
.vis-toggle { border: 0; font: inherit; font-size: 0.7rem; font-weight: 500; line-height: 1rem; padding: 0.2rem 0.55rem; border-radius: 999px; background: var(--app-muted); color: var(--app-muted-foreground); white-space: nowrap; cursor: pointer; transition: background 150ms, color 150ms; }
.vis-toggle:disabled { opacity: 0.4; cursor: not-allowed; }
.vis-toggle.is-on { background: color-mix(in srgb, var(--app-success) 18%, transparent); color: var(--app-success); }
.vis-toggle.is-teach { background: color-mix(in srgb, var(--app-primary) 85%, black); color: white; }
</style>
