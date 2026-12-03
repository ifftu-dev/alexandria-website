<script setup lang="ts">
/**
 * The app replica's sidebar skill graph, "Your skill web".
 *
 * Replicates src/components/layout/SidebarSkillGraph.vue with the compact
 * WebGraph inside it (src/components/skills/WebGraph*.vue): dots colored by
 * field (all tinted, a ring when Ready next, as the app's compact graph
 * draws them),
 * prerequisite lines and a dotted related line, the expand and Reset controls,
 * the counts line, and the field list that focuses a field.
 *
 * Differences: the dots sit where the app's layout puts the demo skills (read
 * off the reference build) rather than coming from its force layout, and the
 * graph is plain inline SVG with no pan, zoom or dragging, so Reset has
 * nothing to restore. A click selects a dot as in the app; Expand opens the
 * replica's Skills graph tab, Open skill says what the app would do. The app's
 * "Expand skill map" labels read "skill graph", the site's word for it
 * (tests/public-copy.test.mjs).
 */
const { go, say } = useAppReplica()

interface Field { id: string, name: string, slot: number }
interface Dot {
  id: string
  name: string
  field: string
  x: number
  y: number
  /** Earned Bloom rank (0-5), when earned. */
  rank?: number
}

/** Bloom levels, as the app labels an earned level ("3 Apply"). */
const BLOOM = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create']

/** In slot order, which is the order the app lists them. */
const FIELDS: Field[] = [
  { id: 'welding', name: 'Welding & fabrication', slot: 0 },
  { id: 'business', name: 'Business', slot: 1 },
  { id: 'energy', name: 'Renewable energy', slot: 2 },
  { id: 'languages', name: 'Languages', slot: 3 },
  { id: 'safety', name: 'Health & safety', slot: 8 },
]

/** Layout units, centered on 0,0, as the app's Web layout placed them. */
const DOTS: Dot[] = [
  { id: 'welding-safety', name: 'Welding safety', field: 'safety', x: -17.65, y: -24.64, rank: 2 },
  { id: 'first-aid', name: 'Workshop first aid', field: 'safety', x: -8.76, y: -51.17, rank: 2 },
  { id: 'metallurgy', name: 'Metallurgy basics', field: 'welding', x: -2.89, y: -0.9, rank: 1 },
  { id: 'weld-symbols', name: 'Weld symbol reading', field: 'welding', x: 54.67, y: -25.32, rank: 2 },
  { id: 'bookkeeping', name: 'Bookkeeping basics', field: 'business', x: 30.93, y: 51.17, rank: 2 },
  { id: 'pipe-6g', name: 'Pipe welding 6G position', field: 'welding', x: 24.37, y: -7.12 },
  { id: 'tig', name: 'TIG welding', field: 'welding', x: 16.25, y: 22.96 },
  { id: 'ndt', name: 'Non-destructive testing', field: 'welding', x: 25.91, y: -35.04 },
  { id: 'pressure-vessel', name: 'Pressure vessel welding', field: 'welding', x: 49.66, y: 4.8 },
  { id: 'solar-survey', name: 'Solar site survey', field: 'energy', x: -20.85, y: 20.57 },
  { id: 'inverter', name: 'Solar inverter sizing', field: 'energy', x: -54.67, y: 24.2 },
  { id: 'english-b1', name: 'Spoken English B1', field: 'languages', x: -48.65, y: -21.04 },
]

/** [prerequisite, skill]: the line runs from what a skill builds on to the skill. */
const PREREQUISITES: [string, string][] = [
  ['welding-safety', 'pipe-6g'], ['metallurgy', 'pipe-6g'], ['weld-symbols', 'pipe-6g'],
  ['pipe-6g', 'tig'], ['pipe-6g', 'ndt'], ['metallurgy', 'ndt'],
  ['tig', 'pressure-vessel'], ['ndt', 'pressure-vessel'],
  ['welding-safety', 'solar-survey'], ['solar-survey', 'inverter'],
]
const RELATED: [string, string][] = [['bookkeeping', 'solar-survey']]

const byId = new Map(DOTS.map(dot => [dot.id, dot]))
const slotOf = new Map(FIELDS.map(field => [field.id, field.slot]))

type State = 'earned' | 'ready-next' | 'ready'
function stateOf(dot: Dot): State {
  if (dot.rank !== undefined) return 'earned'
  const prerequisites = PREREQUISITES.filter(([, skill]) => skill === dot.id)
  return prerequisites.length > 0 && prerequisites.every(([p]) => byId.get(p)!.rank !== undefined) ? 'ready-next' : 'ready'
}
/** The app's bloomRadius for the compact graph: a Ready dot is 4 units, an earned one grows with its level. */
function radius(dot: Dot): number {
  return dot.rank === undefined ? 4 : [5.2, 6.32, 7.42, 8.5, 9.6, 10.7][dot.rank]!
}

const earned = DOTS.filter(dot => dot.rank !== undefined).length
const counts = { earned, ready: DOTS.length - earned, total: DOTS.length }

const selectedId = ref<string | null>(null)
const focusedField = ref<string | null>(null)
const selected = computed(() => selectedId.value ? byId.get(selectedId.value) ?? null : null)

/** The selected dot and the skills it links to, which the app lights and names. */
const neighborhood = computed<Set<string> | null>(() => {
  const id = selectedId.value
  if (!id) return null
  const ids = new Set([id])
  for (const [a, b] of [...PREREQUISITES, ...RELATED]) {
    if (a === id) ids.add(b)
    if (b === id) ids.add(a)
  }
  return ids
})
const shown = computed<Set<string> | null>(() => focusedField.value
  ? new Set(DOTS.filter(dot => dot.field === focusedField.value).map(dot => dot.id))
  : neighborhood.value)

const dots = computed(() => DOTS.map(dot => ({
  ...dot,
  r: radius(dot),
  state: stateOf(dot),
  color: `var(--atlas-field-${slotOf.get(dot.field)})`,
  faded: shown.value !== null && !shown.value.has(dot.id),
})))

function lit(a: string, b: string): boolean {
  return !focusedField.value && selectedId.value !== null && (a === selectedId.value || b === selectedId.value)
}
function emphasis(a: string, b: string): 'lit' | 'faded' | 'plain' {
  if (lit(a, b)) return 'lit'
  if (shown.value && !(shown.value.has(a) && shown.value.has(b))) return 'faded'
  return 'plain'
}
const lines = computed(() => [
  ...PREREQUISITES.map(([a, b]) => ({ key: `${a}>${b}`, a: byId.get(a)!, b: byId.get(b)!, related: false, emphasis: emphasis(a, b) })),
  ...RELATED.map(([a, b]) => ({ key: `${a}~${b}`, a: byId.get(a)!, b: byId.get(b)!, related: true, emphasis: emphasis(a, b) })),
])
/** Arrowheads at the dependent end, drawn only for lit lines as the compact graph does. */
const heads = computed(() => lines.value.filter(line => !line.related && line.emphasis === 'lit').map((line) => {
  const dx = line.b.x - line.a.x
  const dy = line.b.y - line.a.y
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const tip = radius(line.b) + 1.5
  const tx = line.b.x - ux * tip
  const ty = line.b.y - uy * tip
  const bx = tx - ux * 5
  const by = ty - uy * 5
  return { key: line.key, d: `M ${tx} ${ty} L ${bx - uy * 2.4} ${by + ux * 2.4} L ${bx + uy * 2.4} ${by - ux * 2.4} Z` }
}))

/** Names for the lit dots, each under its dot, or above, right or left when that side would overlap another name. */
const names = computed(() => {
  const ids = neighborhood.value
  if (!ids || focusedField.value) return []
  const placed: { x1: number, y1: number, x2: number, y2: number }[] = []
  const out: { id: string, text: string, x: number, y: number, anchor: string, selected: boolean }[] = []
  const order = [...ids].sort((a, b) => (a === selectedId.value ? -1 : b === selectedId.value ? 1 : 0))
  for (const id of order) {
    const dot = byId.get(id)!
    const text = dot.name.length > 21 ? `${dot.name.slice(0, 19)}…` : dot.name
    const w = text.length * 5.2
    const r = radius(dot)
    const sides = [
      { x: dot.x, y: dot.y + r + 10, anchor: 'middle', box: [dot.x - w / 2, dot.y + r + 2, dot.x + w / 2, dot.y + r + 13] },
      { x: dot.x, y: dot.y - r - 4, anchor: 'middle', box: [dot.x - w / 2, dot.y - r - 13, dot.x + w / 2, dot.y - r - 2] },
      { x: dot.x + r + 4, y: dot.y + 3.5, anchor: 'start', box: [dot.x + r + 4, dot.y - 5, dot.x + r + 4 + w, dot.y + 6] },
      { x: dot.x - r - 4, y: dot.y + 3.5, anchor: 'end', box: [dot.x - r - 4 - w, dot.y - 5, dot.x - r - 4, dot.y + 6] },
    ]
    const free = sides.find(({ box: [x1, y1, x2, y2] }) => x1! > -114 && x2! < 114
      && !placed.some(p => x1! < p.x2 && x2! > p.x1 && y1! < p.y2 && y2! > p.y1))
    if (!free) continue
    const [x1, y1, x2, y2] = free.box as [number, number, number, number]
    placed.push({ x1, y1, x2, y2 })
    out.push({ id, text, x: free.x, y: free.y, anchor: free.anchor, selected: id === selectedId.value })
  }
  return out
})

function caption(dot: Dot): string {
  const state = stateOf(dot)
  if (state === 'earned') return `Earned · ${dot.rank! + 1} ${BLOOM[dot.rank!]}`
  return state === 'ready-next' ? 'Ready next' : 'Ready'
}
function accessibleName(dot: Dot): string {
  const state = stateOf(dot)
  const words = state === 'earned' ? `earned, level ${dot.rank! + 1} ${BLOOM[dot.rank!]}` : state === 'ready-next' ? 'not earned yet, Ready next' : 'not earned yet'
  return `${dot.name}, ${words}`
}

function select(id: string | null) {
  selectedId.value = id === selectedId.value ? null : id
}
function toggleField(id: string) {
  focusedField.value = focusedField.value === id ? null : id
}
function fieldEarned(id: string) {
  const all = DOTS.filter(dot => dot.field === id)
  return `${all.filter(dot => dot.rank !== undefined).length}/${all.length} earned`
}
function expand() {
  go('skills', 'graph')
}
function openSkill(dot: Dot) {
  say(`${dot.name} opens on its own skill page in the app.`)
}
</script>

<template>
  <section class="sg" aria-label="Skill atlas">
    <div class="sg-web">
      <button class="sg-float sg-expand" type="button" aria-label="Expand skill graph" title="Expand skill graph" @click="expand">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" /></svg>
      </button>
      <svg
        class="sg-graph"
        viewBox="-116.3 -94.7 232.6 189.5"
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Your skill web"
        @click.self="select(null)"
        @dblclick="expand"
      >
        <g class="sg-lines" aria-hidden="true">
          <line
            v-for="line in lines"
            :key="line.key"
            :class="[line.related ? 'sg-related' : 'sg-line', `is-${line.emphasis}`]"
            :x1="line.a.x" :y1="line.a.y" :x2="line.b.x" :y2="line.b.y"
          />
          <path v-for="head in heads" :key="head.key" class="sg-head" :d="head.d" />
        </g>
        <g
          v-for="dot in dots"
          :key="dot.id"
          class="sg-dot"
          :class="[`is-${dot.state}`, { 'is-faded': dot.faded, 'is-selected': dot.id === selectedId }]"
          :style="{ '--field': dot.color }"
        >
          <template v-if="dot.id === selectedId">
            <circle class="sg-ring" :cx="dot.x" :cy="dot.y" :r="dot.r" />
            <circle class="sg-gap" :cx="dot.x" :cy="dot.y" :r="dot.r" />
          </template>
          <circle class="sg-disc" :cx="dot.x" :cy="dot.y" :r="dot.r" />
          <circle
            class="sg-hit"
            :cx="dot.x" :cy="dot.y" r="9"
            role="button"
            tabindex="0"
            :aria-label="accessibleName(dot)"
            :aria-pressed="dot.id === selectedId"
            @click.stop="select(dot.id)"
            @keydown.enter.prevent="select(dot.id)"
            @keydown.space.prevent="select(dot.id)"
          />
        </g>
        <text
          v-for="name in names"
          :key="name.id"
          class="sg-name"
          :class="{ 'is-selected': name.selected }"
          :x="name.x" :y="name.y" :text-anchor="name.anchor"
          aria-hidden="true"
        >{{ name.text }}</text>
      </svg>
      <button class="sg-float sg-reset" type="button" aria-label="Reset zoom and moved dots">Reset</button>
    </div>
    <div class="sg-caption">
      <template v-if="selected">
        <p class="sg-caption-skill"><span class="sg-caption-name">{{ selected.name }}</span> <span>{{ caption(selected) }}</span></p>
        <div class="sg-caption-actions">
          <button type="button" :aria-label="`Open skill ${selected.name}`" @click="openSkill(selected)">Open skill</button>
          <button type="button" :aria-label="`Expand ${selected.name} in the skill graph`" @click="expand">Expand <span aria-hidden="true">↗</span></button>
        </div>
      </template>
      <p v-else>{{ counts.earned }} earned · {{ counts.ready }} Ready · {{ counts.total }} loaded skills</p>
    </div>
    <ul class="sg-fields">
      <li v-for="field in FIELDS" :key="field.id" :style="{ '--field': `var(--atlas-field-${field.slot})` }">
        <button class="sg-field" type="button" :aria-pressed="focusedField === field.id" @click="toggleField(field.id)">
          <i class="sg-field-dot" aria-hidden="true" /><span>{{ field.name }}</span>
          <small>{{ fieldEarned(field.id) }}</small>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* Sizes from SidebarSkillGraph.vue and WebGraphDots/Lines/Names.vue. */
.sg { min-width: 0; color: var(--app-foreground); font-size: 12px; line-height: 1.5; }
.sg button {
  margin: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer;
  text-align: start; min-height: 36px; width: 100%; border-radius: 6px; padding: 6px; overflow-wrap: anywhere;
}
.sg button:hover { background: var(--app-muted); }
.sg p { color: var(--app-muted-foreground); font-size: 11px; margin: 4px 6px; }
.sg-web { position: relative; border: 1px solid var(--app-border); border-radius: 8px; overflow: clip; background: var(--app-background); }
.sg-graph { display: block; width: 100%; height: 180px; cursor: grab; user-select: none; }
.sg .sg-float {
  position: absolute; z-index: 1; width: auto;
  border: 1px solid color-mix(in srgb, var(--app-border) 70%, transparent);
  background: color-mix(in srgb, var(--app-background) 62%, transparent); color: var(--app-muted-foreground);
  -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); opacity: 0.78;
  transition: opacity 120ms cubic-bezier(0.22, 1, 0.36, 1), background-color 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms cubic-bezier(0.22, 1, 0.36, 1);
}
.sg .sg-float:hover, .sg .sg-float:focus-visible { background: var(--app-background); color: var(--app-foreground); opacity: 1; }
.sg .sg-expand { top: 4px; inset-inline-end: 4px; display: grid; place-items: center; width: 28px; min-height: 28px; padding: 0; border-radius: 8px; }
.sg-expand svg { width: 14px; height: 14px; }
.sg .sg-reset { bottom: 4px; inset-inline-end: 4px; min-height: 24px; padding: 2px 8px; border-radius: 999px; font-size: 11px; line-height: 1.2; }

/* Lines: thin and light at rest, so the dots carry the small graph. */
.sg-line, .sg-related { fill: none; stroke: var(--app-muted-foreground); stroke-width: 0.8; opacity: 0.24; vector-effect: non-scaling-stroke; transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.sg-related { stroke-dasharray: 2 3; stroke-linecap: round; }
.sg-line.is-lit, .sg-related.is-lit { stroke: var(--app-foreground); stroke-width: 1.2; opacity: 0.8; }
.sg-line.is-faded, .sg-related.is-faded { opacity: 0.08; }
.sg-head { fill: var(--app-foreground); opacity: 0.8; }

/* Dots, as the app's cascade resolves them in the compact graph: the
   compact tint outranks the earned and Ready-next fills in both themes, so
   every disc is the strong tint (size tells earned apart) and Ready next adds
   its ring. */
.sg-dot { transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.sg-dot.is-faded { opacity: 0.3; }
.sg-disc { fill: color-mix(in srgb, var(--field) 48%, var(--app-background)); }
.dark .sg-disc { fill: color-mix(in srgb, var(--field) 58%, var(--app-background)); }
.sg-dot.is-ready-next .sg-disc { stroke: var(--field); stroke-width: 2px; vector-effect: non-scaling-stroke; }
.sg-ring, .sg-gap { fill: none; vector-effect: non-scaling-stroke; }
.sg-ring { stroke: var(--app-primary); stroke-width: 8px; }
.sg-gap { stroke: var(--app-background); stroke-width: 4px; }
.sg-hit { fill: transparent; cursor: pointer; outline: none; }
.sg-hit:focus-visible { stroke: var(--app-ring); stroke-width: 2px; vector-effect: non-scaling-stroke; }
.sg-name {
  font-size: 10.5px; font-weight: 550; fill: var(--app-foreground);
  paint-order: stroke; stroke: var(--app-background); stroke-width: 3px; stroke-linejoin: round; pointer-events: none;
}
.sg-name.is-selected { fill: var(--app-primary); font-weight: 650; }

.sg-caption { margin-block: 4px; }
.sg-caption .sg-caption-skill { display: flex; flex-wrap: wrap; column-gap: 6px; }
.sg-caption-name { min-width: 0; color: var(--app-foreground); font-weight: 600; font-size: 12px; overflow-wrap: anywhere; }
.sg-caption-actions { display: flex; gap: 4px; margin: 2px 6px 0; }
.sg .sg-caption-actions button { width: auto; min-height: 28px; padding: 3px 10px; border: 1px solid var(--app-border); font-weight: 600; }

.sg-fields { list-style: none; margin: 2px 0 0; padding: 0; max-height: 7.75rem; overflow-y: auto; }
.pw-window.is-inline .sg-fields { overflow: clip; overscroll-behavior: auto; }
.sg .sg-field { display: flex; align-items: center; gap: 6px; min-height: 28px; padding: 3px 6px; }
.sg-field > span { flex: 1; min-width: 0; font-weight: 600; }
.sg-field small { color: var(--app-muted-foreground); font-size: 11px; white-space: nowrap; }
.sg .sg-field[aria-pressed='true'] { background: color-mix(in srgb, var(--field) 16%, transparent); box-shadow: inset 2px 0 0 var(--field); }
.sg-field-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--field); }
</style>
