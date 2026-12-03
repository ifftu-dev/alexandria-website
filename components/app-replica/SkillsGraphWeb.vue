<script setup lang="ts">
// Replicates the Web view of src/components/skills/SkillAtlasExplorer.vue, drawn as
// useWebGraph.ts, WebGraphDots.vue, WebGraphLines.vue and WebGraphNames.vue draw it:
// every skill a dot colored by field (filled earned, ringed Ready next, pale Ready,
// sized by the Bloom level earned), straight prerequisite lines, dotted related lines,
// names beside the dots, and the "Scroll to zoom · Drag to pan" map. Dragging the
// background pans and dragging a dot moves it; the wheel zooms about the pointer only
// in the full view (inline the wheel scrolls the page, so there is no wheel handler).
// Differences: the dots start where the app’s force layout settles them for this demo
// (taken from the app at 1280px) instead of running the simulation, and the names
// keep the sides the app picked there instead of re-placing them on every zoom.

export interface WebNode { id: string; name: string; label: string; color: string; fieldId: string; state: 'earned' | 'ready-next' | 'ready'; earnedRank: number | null }

const props = defineProps<{
  nodes: WebNode[]
  /** [skill, prerequisite] */
  edges: Array<[string, string]>
  relations: Array<{ a: string; b: string }>
  selected: string | null
  fieldFocus: string | null
  names: boolean
  arrows: boolean
  related: boolean
  narrowed: boolean
  depth: number
  full: boolean
}>()
const emit = defineEmits<{ select: [id: string]; open: [id: string] }>()

/** Where the app’s layout settles each dot, in its layout units, and the side it names it on. */
const SETTLED: Record<string, { x: number; y: number; side: 'below' | 'above' | 'left' | 'right'; named: boolean }> = {
  skill_bookkeeping: { x: -57.7, y: 9.1, side: 'below', named: true },
  skill_english_b1: { x: -49.3, y: -36.3, side: 'above', named: true },
  skill_first_aid: { x: -22.1, y: -1.4, side: 'below', named: true },
  skill_inverter: { x: -32.9, y: 36.3, side: 'left', named: true },
  skill_metallurgy: { x: 21.9, y: 12.7, side: 'below', named: true },
  skill_ndt: { x: 4.2, y: -10.8, side: 'left', named: false },
  skill_pipe_6g: { x: 22.6, y: -32.4, side: 'right', named: false },
  skill_pressure_vessel: { x: 39.6, y: -10.2, side: 'right', named: false },
  skill_solar_survey: { x: 1.7, y: 34.8, side: 'below', named: true },
  skill_tig: { x: 51.7, y: 15.1, side: 'above', named: true },
  skill_weld_symbols: { x: 57.7, y: -31.5, side: 'below', named: true },
  skill_welding_safety: { x: -17.1, y: -33.6, side: 'below', named: true },
}
/** Dot radius in layout units: Ready dots are smallest, earned ones grow with the Bloom level. */
const RADIUS = [5.1, 6.3, 7.4, 8.4, 9.3, 10.2]
const radius = (n: WebNode) => (n.earnedRank === null ? 4 : RADIUS[n.earnedRank] ?? 4)
const FIT_PADDING = 36, MIN_FIT_EXTENT = 160, MIN_ZOOM = 0.2, MAX_ZOOM = 6, WHEEL_RATE = 0.002

const positions = reactive(new Map<string, { x: number; y: number }>())
function settle() { for (const n of props.nodes) positions.set(n.id, { x: SETTLED[n.id]?.x ?? 0, y: SETTLED[n.id]?.y ?? 0 }) }
settle()

const map = ref<HTMLElement | null>(null)
const size = reactive({ w: 974, h: 380 })
const camera = reactive({ x: 0, y: 0, zoom: 1.925 })
let observer: ResizeObserver | undefined
onMounted(() => {
  if (!map.value) return
  const measure = () => { if (map.value) { size.w = map.value.clientWidth || size.w; size.h = map.value.clientHeight || size.h } }
  measure(); fit()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => { const before = size.w; measure(); if (size.w !== before) fit() })
    observer.observe(map.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())

const byId = computed(() => new Map(props.nodes.map(n => [n.id, n])))
const neighbors = (id: string) => [...props.edges.filter(([s]) => s === id).map(([, p]) => p), ...props.edges.filter(([, p]) => p === id).map(([s]) => s)]
/** Around selection: the selected skill and what is within the chosen number of steps. */
const visible = computed(() => {
  if (!props.narrowed || !props.selected) return new Set(props.nodes.map(n => n.id))
  const ids = new Set([props.selected])
  let frontier = [props.selected]
  for (let step = 0; step < props.depth; step++) {
    const next: string[] = []
    for (const id of frontier) for (const other of neighbors(id)) if (!ids.has(other)) { ids.add(other); next.push(other) }
    frontier = next
  }
  return ids
})
/** Fits the shown dots, or a focused field’s, in the map. */
function fit() {
  const ids = [...visible.value].filter(id => !props.fieldFocus || props.narrowed || byId.value.get(id)?.fieldId === props.fieldFocus)
  const points = ids.map(id => positions.get(id)!).filter(Boolean)
  if (!points.length) return
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  camera.zoom = clamp(Math.min((size.w - 2 * FIT_PADDING) / Math.max(maxX - minX, MIN_FIT_EXTENT), (size.h - 2 * FIT_PADDING) / Math.max(maxY - minY, MIN_FIT_EXTENT)))
  camera.x = (minX + maxX) / 2
  camera.y = (minY + maxY) / 2
}
const clamp = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
watch(() => [props.narrowed, props.depth, props.fieldFocus, props.narrowed && props.selected], () => fit())
function reset() { settle(); fit() }
defineExpose({ reset })

const screen = (id: string) => {
  const p = positions.get(id) ?? { x: 0, y: 0 }
  return { x: size.w / 2 + (p.x - camera.x) * camera.zoom, y: size.h / 2 + (p.y - camera.y) * camera.zoom }
}
const faded = (n: WebNode | undefined) => !!n && !!props.fieldFocus && !props.narrowed && n.fieldId !== props.fieldFocus
const lit = (a: string, b: string) => !!props.selected && (a === props.selected || b === props.selected)

const dots = computed(() => props.nodes.filter(n => visible.value.has(n.id)).map((n) => {
  const s = screen(n.id)
  return { ...n, ...s, r: Math.max(2, radius(n) * camera.zoom), faded: faded(n), isSelected: n.id === props.selected }
}))
const lines = computed(() => {
  const out: Array<{ key: string; d: string; head: string; kind: 'line' | 'relation'; emphasis: 'lit' | 'faded' | 'plain' }> = []
  const emphasis = (a: string, b: string) => (lit(a, b) ? 'lit' : faded(byId.value.get(a)) || faded(byId.value.get(b)) ? 'faded' : 'plain')
  for (const [skill, prerequisite] of props.edges) {
    if (!visible.value.has(skill) || !visible.value.has(prerequisite)) continue
    const from = screen(prerequisite), to = screen(skill)
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
    const ux = (to.x - from.x) / length, uy = (to.y - from.y) / length
    const end = props.arrows ? Math.max(2, radius(byId.value.get(skill)!) * camera.zoom) + 2 : 0
    const x2 = to.x - ux * end, y2 = to.y - uy * end
    const L = 7, bx = x2 - ux * L, by = y2 - uy * L
    out.push({ key: `${skill}<${prerequisite}`, kind: 'line', emphasis: emphasis(skill, prerequisite),
      d: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      head: props.arrows ? `M ${x2.toFixed(1)} ${y2.toFixed(1)} L ${(bx - uy * L / 2).toFixed(1)} ${(by + ux * L / 2).toFixed(1)} L ${(bx + uy * L / 2).toFixed(1)} ${(by - ux * L / 2).toFixed(1)} z` : '' })
  }
  if (props.related) for (const { a, b } of props.relations) {
    if (!visible.value.has(a) || !visible.value.has(b)) continue
    const p = screen(a), q = screen(b)
    out.push({ key: `${a}~${b}`, kind: 'relation', emphasis: emphasis(a, b), d: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${q.x.toFixed(1)} ${q.y.toFixed(1)}`, head: '' })
  }
  return out
})
const names = computed(() => {
  const lights = new Set(props.selected ? [props.selected, ...neighbors(props.selected)] : [])
  return dots.value.filter(d => props.names || SETTLED[d.id]?.named || lights.has(d.id)).map(d => ({
    id: d.id, name: d.name, left: d.x, top: d.y, dot: d.r * 2, side: SETTLED[d.id]?.side ?? 'below',
    faded: d.faded, selected: d.isSelected, quiet: !lights.has(d.id),
  }))
})

// Pointer: a drag on the background pans, a drag on a dot moves the dot.
let drag: { id: string | null; x: number; y: number; moved: boolean; pointer: number } | null = null
let suppressClick = false
function pointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  const id = (event.target as Element).closest<HTMLElement>('[data-skill]')?.dataset.skill ?? null
  drag = { id, x: event.clientX, y: event.clientY, moved: false, pointer: event.pointerId }
}
function pointerMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointer) return
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  if (!drag.moved) { drag.moved = true; map.value?.setPointerCapture(event.pointerId) }
  const scale = scaleOf()
  drag.x = event.clientX; drag.y = event.clientY
  if (drag.id) {
    const p = positions.get(drag.id)
    if (p) positions.set(drag.id, { x: p.x + dx / scale / camera.zoom, y: p.y + dy / scale / camera.zoom })
  } else {
    camera.x -= dx / scale / camera.zoom
    camera.y -= dy / scale / camera.zoom
  }
}
function pointerEnd() {
  if (drag?.moved) suppressClick = true
  drag = null
}
/** The inline window is drawn scaled down: pointer travel is in page pixels. */
function scaleOf(): number {
  const el = map.value
  return el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
}
function clickCapture(event: MouseEvent) {
  if (!suppressClick) return
  suppressClick = false
  event.stopPropagation(); event.preventDefault()
}
function zoomAt(factor: number, event?: MouseEvent) {
  const zoom = clamp(camera.zoom * factor)
  const rect = map.value?.getBoundingClientRect(), scale = scaleOf()
  const sx = event && rect ? (event.clientX - rect.left) / scale - size.w / 2 : 0
  const sy = event && rect ? (event.clientY - rect.top) / scale - size.h / 2 : 0
  const qx = camera.x + sx / camera.zoom, qy = camera.y + sy / camera.zoom
  camera.zoom = zoom
  camera.x = qx - sx / zoom
  camera.y = qy - sy / zoom
}
function wheel(event: WheelEvent) {
  event.preventDefault()
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.h : 1)
  zoomAt(Math.exp(-pixels * WHEEL_RATE * (event.ctrlKey ? 10 : 1)), event)
}
const wheelListeners = computed(() => (props.full ? { wheel } : {}))
function doubleClick(event: MouseEvent) {
  const id = (event.target as Element).closest<HTMLElement>('[data-skill]')?.dataset.skill
  if (id) emit('open', id)
  else zoomAt(1.3, event)
}
function key(event: KeyboardEvent) {
  if (event.key === '+' || event.key === '=') zoomAt(1.2)
  else if (event.key === '-') zoomAt(1 / 1.2)
  else if (event.key === '0') fit()
  else return
  event.preventDefault()
}
</script>

<template>
  <div class="wg-stage">
    <div
      ref="map" class="wg-map" role="group" aria-label="Skill graph" tabindex="-1"
      @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerEnd" @pointercancel="pointerEnd" @lostpointercapture="pointerEnd"
      @click.capture="clickCapture" @dblclick="doubleClick" @keydown="key" v-on="wheelListeners"
    >
      <svg class="wg-canvas" :width="size.w" :height="size.h" :viewBox="`0 0 ${size.w} ${size.h}`" aria-hidden="true">
        <g class="wg-lines">
          <template v-for="line in lines" :key="line.key">
            <path :class="[line.kind === 'line' ? 'wg-line' : 'wg-relation', `is-${line.emphasis}`]" :d="line.d" />
            <path v-if="line.head" class="wg-head" :class="`is-${line.emphasis}`" :d="line.head" />
          </template>
        </g>
        <g class="wg-dots">
          <g v-for="dot in dots" :key="dot.id" class="wg-dot" :class="[`is-${dot.state}`, { 'is-faded': dot.faded }]" :style="{ '--field': dot.color }">
            <template v-if="dot.isSelected">
              <circle :cx="dot.x" :cy="dot.y" :r="dot.r + 3" class="wg-ring" />
            </template>
            <circle :cx="dot.x" :cy="dot.y" :r="dot.state === 'ready-next' ? dot.r - 1 : dot.r" class="wg-disc" />
          </g>
        </g>
      </svg>
      <button
        v-for="dot in dots" :key="dot.id" type="button" class="wg-hit" :data-skill="dot.id"
        :style="{ left: `${dot.x}px`, top: `${dot.y}px`, width: `${Math.max(24, dot.r * 2 + 10)}px`, height: `${Math.max(24, dot.r * 2 + 10)}px` }"
        :aria-label="dot.label" :aria-pressed="dot.isSelected" @click="emit('select', dot.id)"
      />
      <div class="wg-names" aria-hidden="true">
        <span
          v-for="name in names" :key="name.id" class="wg-name-box" :class="{ 'is-faded': name.faded, 'is-selected': name.selected, 'is-quiet': name.quiet }"
          :style="{ transform: `translate(${name.left - name.dot / 2}px, ${name.top - name.dot / 2}px)`, '--dot': `${name.dot}px` }"
        ><span class="wg-name" :class="`is-${name.side}`">{{ name.name }}</span></span>
      </div>
    </div>
    <p class="wg-hint" aria-hidden="true">Scroll to zoom · Drag to pan · / to search</p>
  </div>
</template>

<style scoped>
.wg-stage { position: relative; }
.wg-map { position: relative; height: var(--web-map-height, 380px); overflow: clip; cursor: grab; touch-action: none; user-select: none; outline: none; }
.wg-map:focus-visible { outline: 3px solid var(--app-ring); outline-offset: 2px; }
@container ar (max-width: 700px) { .wg-map { height: 440px; } }
.wg-canvas { position: absolute; top: 0; left: 0; display: block; overflow: visible; pointer-events: none; }
.wg-line, .wg-relation { fill: none; stroke: var(--app-muted-foreground); stroke-width: 1; opacity: 0.45; transition: opacity 200ms; }
.wg-relation { stroke-dasharray: 2 3; stroke-linecap: round; }
.wg-head { fill: var(--app-muted-foreground); opacity: 0.45; }
.wg-line.is-lit, .wg-relation.is-lit { stroke: var(--app-foreground); stroke-width: 1.5; opacity: 0.8; }
.wg-head.is-lit { fill: var(--app-foreground); opacity: 0.8; }
.wg-lines .is-faded { opacity: 0.1; }
.wg-dot { transition: opacity 200ms; }
.wg-dot.is-faded { opacity: 0.3; }
.wg-disc { fill: color-mix(in srgb, var(--field) 30%, var(--app-background)); }
.dark .wg-disc { fill: color-mix(in srgb, var(--field) 46%, var(--app-background)); }
.wg-dot.is-earned .wg-disc { fill: var(--field); }
.wg-dot.is-ready-next .wg-disc { fill: var(--app-background); stroke: var(--field); stroke-width: 2px; }
.wg-ring { fill: var(--app-background); stroke: var(--app-primary); stroke-width: 2px; }
.wg-hit { position: absolute; translate: -50% -50%; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; }
.wg-hit:focus-visible { outline: 3px solid var(--app-ring); outline-offset: 2px; }
.wg-names { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; }
.wg-name-box { position: absolute; top: 0; left: 0; width: var(--dot); height: var(--dot); transition: opacity 200ms; }
.wg-name-box.is-faded { opacity: 0.24; }
.wg-name { position: absolute; top: calc(100% + 3px); left: 50%; translate: -50% 0; max-width: 160px; overflow-x: clip; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 550; line-height: 18px; color: var(--app-foreground);
  text-shadow: 0 0 2px var(--app-background), 0 0 2px var(--app-background), 0 0 3px var(--app-background), 1px 1px 0 var(--app-background), -1px -1px 0 var(--app-background), 1px -1px 0 var(--app-background), -1px 1px 0 var(--app-background); }
.wg-name.is-above { top: auto; bottom: calc(100% + 3px); }
.wg-name.is-right { top: 50%; left: calc(100% + 4px); translate: 0 -50%; }
.wg-name.is-left { top: 50%; left: auto; right: calc(100% + 4px); translate: 0 -50%; }
.wg-name-box.is-selected .wg-name { color: var(--app-primary); font-weight: 650; }
.wg-name-box.is-quiet .wg-name { color: var(--app-muted-foreground); font-weight: 500; }
.wg-hint { position: absolute; inset-block-end: 8px; inset-inline-start: 10px; margin: 0; padding: 2px 9px; border-radius: 999px; background: color-mix(in srgb, var(--app-background) 82%, transparent); color: var(--app-muted-foreground); font-size: 11px; line-height: 1.5; pointer-events: none; }
</style>
