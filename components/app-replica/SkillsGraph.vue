<script setup lang="ts">
// Replicates the My Graph tab of src/pages/skills/Index.vue: SkillAtlasExplorer.vue
// (src/components/skills/) with its Web, Simple and Detailed views, then
// GraphVisibilityEditor.vue. Simple ports simpleLayout.ts and simpleGeometry.ts (layers
// by longest prerequisite path, columns or rows by width, rim-to-rim curved edges,
// emphasis around a selection); Detailed ports atlasLayout.ts (field regions in slot
// cells, the field overview, the framed region camera, drag to pan, double-click and
// keyboard zoom); Web is SkillsGraphWeb. The inspector, the field chips, the search,
// the Bloom highlight, the prerequisite/dependent focus and the full-label list work
// as in the app. The wheel zooms a map only in the full view (inline it scrolls the
// page). Open skill and Find learning opportunities say() what the app opens.
// Differences: no travel animation between views; the view starts on Simple, the
// app’s default, and is not remembered.
import { SKILLS_DEMO, BLOOM_ORDER, BLOOM_LABEL, type Bloom } from './Skills.vue'

type ViewMode = 'web' | 'simple' | 'detailed'
type Neighborhood = 'none' | 'prerequisites' | 'dependents'
interface GNode {
  id: string; name: string; description: string; fieldId: string; color: string; bloom: Bloom
  earned: boolean; earnedRank: number | null; readyNext: boolean
  prerequisites: string[]; dependents: string[]; relations: Array<{ id: string; type: string }>
}
interface GField { id: string; name: string; color: string; slot: number; nodeIds: string[]; earned: number; ready: number; total: number }

const demo = inject(SKILLS_DEMO)!
const { say, full } = useAppReplica()

// ── The atlas model (src/utils/skillAtlas.ts) ──
const nodes: GNode[] = [...demo.skills].sort((a, b) => a.id.localeCompare(b.id)).map((s) => {
  const field = demo.field(s.fieldId)!
  const earnedSet = new Set(demo.skills.filter(k => k.earnedRank !== null).map(k => k.id))
  return {
    id: s.id, name: s.name, description: s.description, fieldId: s.fieldId, color: `var(--atlas-field-${field.slot})`, bloom: s.bloom,
    earned: s.earnedRank !== null, earnedRank: s.earnedRank,
    readyNext: s.earnedRank === null && s.prerequisites.length > 0 && s.prerequisites.every(p => earnedSet.has(p)),
    prerequisites: s.prerequisites, dependents: s.dependents,
    relations: demo.relations.filter(r => r.a === s.id || r.b === s.id).map(r => ({ id: r.a === s.id ? r.b : r.a, type: r.type })).sort((a, b) => a.id.localeCompare(b.id)),
  }
})
const byId = new Map(nodes.map(n => [n.id, n]))
const fields: GField[] = demo.fields.map((f) => {
  const nodeIds = nodes.filter(n => n.fieldId === f.id).map(n => n.id)
  const earned = nodeIds.filter(id => byId.get(id)!.earned).length
  return { id: f.id, name: f.name, color: `var(--atlas-field-${f.slot})`, slot: f.slot, nodeIds, earned, ready: nodeIds.length - earned, total: nodeIds.length }
})
const fieldById = new Map(fields.map(f => [f.id, f]))
const counts = { earned: nodes.filter(n => n.earned).length, ready: nodes.filter(n => !n.earned).length, total: nodes.length }
const countsText = (c: { earned: number; ready: number; total: number }) => `${c.earned} earned · ${c.ready} Ready · ${c.total} loaded skills`
const bloomLabel = (rank: number) => `${rank + 1} ${BLOOM_LABEL[BLOOM_ORDER[rank]!]}`
const state = (n: GNode) => (n.earned ? 'Earned' : n.readyNext ? 'Ready next' : 'Ready')
const status = (n: GNode) => (n.earned ? bloomLabel(n.earnedRank!) : state(n))
const accessibleName = (n: GNode) => n.earned ? `${n.name}, earned, Bloom level ${bloomLabel(n.earnedRank!)}`
  : `${n.name}, not yet earned, ${n.readyNext ? 'ready next' : 'Ready'}, learning-outcome Bloom level ${bloomLabel(BLOOM_ORDER.indexOf(n.bloom))}`
const fieldName = (id: string) => fieldById.get(id)?.name ?? ''

// ── View state (src/utils/skillAtlasView.ts) ──
const viewMode = ref<ViewMode>('simple')
const view = reactive({
  selected: null as string | null, focusedField: null as string | null, query: '', bloom: null as number | null,
  neighborhood: 'none' as Neighborhood, depth: 1, camera: null as { x: number; y: number; zoom: number } | null, inspectorCollapsed: false,
  webNames: false, webArrows: false, webRelated: true, webNarrowed: false,
})
const simple = computed(() => viewMode.value === 'simple')
const webMode = computed(() => viewMode.value === 'web')
const detailedMode = computed(() => viewMode.value === 'detailed')
const selected = computed(() => (view.selected ? byId.get(view.selected) : undefined))
const overview = computed(() => view.focusedField === null && view.camera === null)
const displayOpen = ref(false)
const web = ref<{ reset: () => void } | null>(null)
function chooseView(mode: ViewMode) { viewMode.value = mode }
function reset() {
  Object.assign(view, { selected: null, focusedField: null, query: '', bloom: null, neighborhood: 'none', depth: 1, camera: null, inspectorCollapsed: false, webNarrowed: false })
  web.value?.reset()
}

// The viewport’s width drives Simple’s layout and Detailed’s framing.
const probe = ref<HTMLElement | null>(null)
const width = ref(658)
let observer: ResizeObserver | undefined
function observe(el: HTMLElement | null) {
  observer?.disconnect()
  if (!el || typeof ResizeObserver === 'undefined') return
  width.value = Math.max(280, el.clientWidth || width.value)
  observer = new ResizeObserver(entries => { width.value = Math.max(280, entries[0]?.contentRect.width ?? 800) })
  observer.observe(el)
}
watch(probe, observe)
onBeforeUnmount(() => observer?.disconnect())

// ── Search and the full-label list ──
const query = computed(() => (simple.value ? '' : view.query.trim().toLowerCase()))
const searchText = new Map(nodes.map(n => [n.id, `${n.name} ${n.description} ${demo.subject(demo.skill(n.id)!.subjectId)?.name ?? ''} ${fieldName(n.fieldId)}`.toLowerCase()]))
const matches = computed(() => (query.value ? nodes.filter(n => searchText.get(n.id)!.includes(query.value)) : nodes))
const matchIds = computed(() => new Set(matches.value.map(n => n.id)))
const searchResults = computed(() => {
  if (!query.value) return []
  const place = (n: GNode) => { const at = n.name.toLowerCase().indexOf(query.value); return at === 0 ? 0 : at > 0 ? 1 : 2 }
  return [...matches.value].sort((a, b) => place(a) - place(b)).slice(0, 8)
})
const searchFocused = ref(false)
const activeResult = ref(0)
watch(query, () => { activeResult.value = 0 })
function searchKey(event: KeyboardEvent) {
  const results = searchResults.value
  if (event.key === 'ArrowDown' && results.length) { activeResult.value = (activeResult.value + 1) % results.length; event.preventDefault() }
  else if (event.key === 'ArrowUp' && results.length) { activeResult.value = (activeResult.value - 1 + results.length) % results.length; event.preventDefault() }
  else if (event.key === 'Enter' && results[activeResult.value]) { chooseMatch(results[activeResult.value]!.id); event.preventDefault() }
  else if (event.key === 'Escape' && view.query) { view.query = ''; event.preventDefault(); event.stopPropagation() }
}
function chooseMatch(id: string) { view.query = ''; select(id, true) }

// ── Selection, focus and emphasis ──
const neighborhoodIds = computed(() => {
  const ids = new Set<string>()
  if (!selected.value || view.neighborhood === 'none') return ids
  ids.add(selected.value.id)
  let frontier = [selected.value]
  for (let step = 0; step < view.depth; step++) {
    const next: GNode[] = []
    for (const n of frontier) for (const id of n[view.neighborhood]) if (!ids.has(id)) { ids.add(id); next.push(byId.get(id)!) }
    frontier = next
  }
  return ids
})
const focusSummary = computed(() => {
  if (!selected.value || view.neighborhood === 'none') return ''
  return `Showing ${view.neighborhood} of ${selected.value.name} · ${view.depth === 1 ? '1 step' : `${view.depth} steps`}`
})
/** Simple: the selection and its one-hop neighbors, or the active focus. */
const emphasis = computed(() => {
  if (neighborhoodIds.value.size) return neighborhoodIds.value
  const ids = new Set<string>()
  if (selected.value) { ids.add(selected.value.id); for (const id of [...selected.value.prerequisites, ...selected.value.dependents]) ids.add(id) }
  return ids
})
const bloomMatch = (n: GNode) => detailedMode.value && view.bloom !== null && n.earnedRank === view.bloom
const bloomMatches = computed(() => matches.value.filter(bloomMatch))
function dimmed(n: GNode): boolean {
  if (simple.value) return emphasis.value.size > 0 && !emphasis.value.has(n.id)
  if (n.id === view.selected) return false
  return (view.query !== '' && !matchIds.value.has(n.id)) || (view.bloom !== null && n.earnedRank !== view.bloom) || (neighborhoodIds.value.size > 0 && !neighborhoodIds.value.has(n.id))
}
function select(id: string, fromElsewhere = false) {
  const n = byId.get(id)
  if (!n) return
  if (simple.value || webMode.value) {
    view.selected = id; view.inspectorCollapsed = false
    if (webMode.value && view.focusedField && n.fieldId !== view.focusedField) view.focusedField = null
    return
  }
  const p = positions.get(id)!
  Object.assign(view, { selected: id, focusedField: n.fieldId, inspectorCollapsed: false, camera: { x: p.x + NODE_WIDTH / 2, y: p.y + NODE_HEIGHT / 2, zoom: camera.value.zoom } })
  void fromElsewhere
}
function focusField(id: string) {
  if (webMode.value) { view.focusedField = view.focusedField === id ? null : id; return }
  const region = regions.find(r => r.field.id === id)
  if (!region) return
  Object.assign(view, { focusedField: id, camera: regionCamera(region, width.value) })
}
function showOverview() { Object.assign(view, { focusedField: null, camera: null, neighborhood: 'none' }) }
function setNeighborhood(next: Neighborhood) { view.neighborhood = view.neighborhood === next ? 'none' : next }
const openSkill = (id: string) => say(`${byId.get(id)?.name} opens on its own skill page in the app.`)
const learnSkill = (id: string) => say(`The app searches courses and tutors that teach ${byId.get(id)?.name}.`)

// ── Simple: simpleLayout.ts and simpleGeometry.ts ──
const DISC = 46, WIDE_HEIGHT = 540, HALO = 6, RING_ROOM = 8, LABEL_BAND = 44, LABEL_MAX = 120, LABEL_GAP = 4
const MIN_DISC_PITCH = DISC + LABEL_BAND + HALO, ROW_PITCH = 156, STAGGER_ABOVE = 3, STAGGER = 36, LABEL_MIN_PITCH = 90
const ROWS_TOP = 56, ROWS_INSET = 12, MIN_ROW_SPACING = 80, WRAP_PITCH = STAGGER + DISC + LABEL_BAND + HALO, NARROW = 600
const layerOf = (() => {
  const memo = new Map<string, number>()
  const depth = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!
    const prerequisites = byId.get(id)!.prerequisites
    const d = prerequisites.length ? 1 + Math.max(...prerequisites.map(depth)) : 0
    memo.set(id, d)
    return d
  }
  nodes.forEach(n => depth(n.id))
  return memo
})()
const layers = (() => {
  const max = Math.max(...layerOf.values())
  return Array.from({ length: max + 1 }, (_, layer) => nodes.filter(n => layerOf.get(n.id) === layer)
    .sort((a, b) => fieldById.get(a.fieldId)!.slot - fieldById.get(b.fieldId)!.slot || a.name.localeCompare(b.name)).map(n => n.id))
})()
const rowCapacity = (w: number) => Math.max(1, Math.floor((w - ROWS_INSET * 2) / MIN_ROW_SPACING))
const layerPitch = (count: number, w: number, flow: 'rows' | 'columns') => flow === 'rows' ? (w - ROWS_INSET * 2) / Math.max(1, Math.min(count, rowCapacity(w))) : WIDE_HEIGHT / Math.max(1, count)
const simpleGeometry = computed(() => {
  const w = width.value
  const fullest = Math.max(...layers.map(ids => ids.length))
  const flow: 'rows' | 'columns' = w < NARROW || fullest * MIN_DISC_PITCH > WIDE_HEIGHT ? 'rows' : 'columns'
  const positions = new Map<string, { x: number; y: number }>()
  const labelWidths = new Map<string, number>()
  const place = (id: string, x: number, y: number, room: number) => { positions.set(id, { x, y }); labelWidths.set(id, Math.min(LABEL_MAX, room, 2 * Math.min(x, w - x))) }
  let height = WIDE_HEIGHT + LABEL_BAND
  if (flow === 'rows') {
    const capacity = rowCapacity(w)
    let rowTop = ROWS_TOP
    layers.forEach((ids, layer) => {
      if (layer > 0) rowTop += ROW_PITCH
      const staggered = ids.length > STAGGER_ABOVE && layerPitch(ids.length, w, flow) < LABEL_MAX + LABEL_GAP
      for (let start = 0; start < ids.length; start += capacity) {
        if (start > 0) rowTop += WRAP_PITCH
        const row = ids.slice(start, start + capacity)
        const pitch = layerPitch(row.length, w, flow)
        const room = staggered ? 2 * (pitch - DISC / 2 - HALO - LABEL_GAP) : pitch - LABEL_GAP
        row.forEach((id, index) => place(id, ROWS_INSET + pitch * (index + 0.5), rowTop + (staggered && index % 2 === 1 ? STAGGER : 0), room))
      }
    })
    height = rowTop + STAGGER + DISC / 2 + LABEL_BAND
  } else {
    const columnWidth = w / layers.length
    layers.forEach((ids, column) => {
      const pitch = layerPitch(ids.length, w, flow)
      ids.forEach((id, index) => place(id, columnWidth * (column + 0.5), pitch * (index + 0.5), columnWidth - 2 * LABEL_GAP))
    })
  }
  const dense = new Set(layers.filter(ids => ids.length > 1 && layerPitch(ids.length, w, flow) < LABEL_MIN_PITCH).flat())
  return { flow, positions, labelWidths, height, dense }
})
const simpleBoxes = computed(() => nodes.map((n) => {
  const p = simpleGeometry.value.positions.get(n.id)!, w = simpleGeometry.value.labelWidths.get(n.id) ?? LABEL_MAX
  return { node: n, x: p.x - w / 2, y: p.y - DISC / 2 - RING_ROOM, width: w, height: RING_ROOM + DISC + LABEL_BAND }
}))
const round = (v: number) => Math.round(v * 10) / 10
type Emph = 'plain' | 'active' | 'faded'
function edgeActive(skill: string, prerequisite: string) {
  return neighborhoodIds.value.size ? neighborhoodIds.value.has(prerequisite) && neighborhoodIds.value.has(skill) : prerequisite === view.selected || skill === view.selected
}
const simpleEdges = computed(() => {
  const { positions, flow } = simpleGeometry.value, rows = flow === 'rows', r = DISC / 2
  const out: Record<Emph, { path: string[]; heads: string[] }> = { plain: { path: [], heads: [] }, active: { path: [], heads: [] }, faded: { path: [], heads: [] } }
  for (const [skill, prerequisite] of demo.edges) {
    const from = positions.get(prerequisite)!, to = positions.get(skill)!
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const ux = (to.x - from.x) / length, uy = (to.y - from.y) / length
    const x1 = round(from.x + ux * r), y1 = round(from.y + uy * r), x2 = round(to.x - ux * (r + 4)), y2 = round(to.y - uy * (r + 4))
    const c1x = rows ? x1 : round((x1 + x2) / 2), c1y = rows ? round((y1 + y2) / 2) : y1, c2x = rows ? x2 : c1x, c2y = rows ? c1y : y2
    const end = Math.hypot(x2 - c2x, y2 - c2y), tx = end ? (x2 - c2x) / end : ux, ty = end ? (y2 - c2y) / end : uy
    const e = emphasis.value
    const kind: Emph = edgeActive(skill, prerequisite) ? 'active' : e.size && !(e.has(prerequisite) && e.has(skill)) ? 'faded' : 'plain'
    const L = kind === 'active' ? 14 : 10, bx = x2 - tx * L, by = y2 - ty * L, half = L / 2
    out[kind].path.push(`M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`)
    out[kind].heads.push(`M ${x2} ${y2} L ${round(bx - ty * half)} ${round(by + tx * half)} L ${round(bx + ty * half)} ${round(by - tx * half)} z`)
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { path: v.path.join(' '), heads: v.heads.join(' ') }])) as Record<Emph, { path: string; heads: string }>
})
const labelQuiet = (n: GNode) => simple.value && simpleGeometry.value.dense.has(n.id) && !n.earned && !n.readyNext && !emphasis.value.has(n.id)

// ── Detailed: atlasLayout.ts ──
const NODE_WIDTH = 224, NODE_HEIGHT = 116, NODE_COLUMNS = 3, REGION_COLUMNS = 3, NODE_GAP_X = 32, NODE_GAP_Y = 40
const REGION_INSET = 32, REGION_HEADING_HEIGHT = 100, REGION_GAP_X = 40, REGION_GAP_Y = 48, MAP_HEIGHT = 520
const NODE_PITCH_X = NODE_WIDTH + NODE_GAP_X, NODE_PITCH_Y = NODE_HEIGHT + NODE_GAP_Y
const REGION_WIDTH = REGION_INSET * 2 + NODE_COLUMNS * NODE_PITCH_X - NODE_GAP_X
const regionHeight = (f: GField) => REGION_HEADING_HEIGHT + Math.ceil(f.total / NODE_COLUMNS) * NODE_PITCH_Y + REGION_INSET
const positions = new Map<string, { x: number; y: number }>()
const regions = (() => {
  const rowHeights = new Map<number, number>()
  for (const f of fields) { const row = Math.floor(f.slot / REGION_COLUMNS); rowHeights.set(row, Math.max(rowHeights.get(row) ?? 0, regionHeight(f))) }
  const rowY = new Map<number, number>()
  let y = 0
  for (const row of [...rowHeights.keys()].sort((a, b) => a - b)) { rowY.set(row, y); y += rowHeights.get(row)! + REGION_GAP_Y }
  return fields.map((field) => {
    const x = (field.slot % REGION_COLUMNS) * (REGION_WIDTH + REGION_GAP_X), top = rowY.get(Math.floor(field.slot / REGION_COLUMNS)) ?? 0
    field.nodeIds.forEach((id, i) => positions.set(id, { x: x + REGION_INSET + (i % NODE_COLUMNS) * NODE_PITCH_X, y: top + REGION_HEADING_HEIGHT + Math.floor(i / NODE_COLUMNS) * NODE_PITCH_Y }))
    return { field, x, y: top, width: REGION_WIDTH, height: regionHeight(field) }
  })
})()
const world = { w: Math.max(REGION_WIDTH, ...regions.map(r => r.x + r.width)), h: Math.max(MAP_HEIGHT, ...regions.map(r => r.y + r.height)) }
function regionCamera(region: { x: number; y: number }, viewportWidth: number) {
  return { x: region.x + (viewportWidth < NARROW ? REGION_INSET + NODE_WIDTH / 2 : REGION_WIDTH / 2), y: region.y + MAP_HEIGHT / 2 + 30, zoom: 1 }
}
const camera = computed(() => view.camera ?? regionCamera(regions.find(r => r.field.id === view.focusedField) ?? { x: 0, y: 0 }, width.value))
const worldTransform = computed(() => {
  const c = camera.value, left = c.x - width.value / 2 / c.zoom, top = c.y - MAP_HEIGHT / 2 / c.zoom
  return `translate(${-left * c.zoom}px, ${-top * c.zoom}px) scale(${c.zoom})`
})
const detailedEdges = computed(() => {
  const out: Record<'plain' | 'active', { path: string[]; heads: string[] }> = { plain: { path: [], heads: [] }, active: { path: [], heads: [] } }
  for (const [skill, prerequisite] of demo.edges) {
    const from = positions.get(prerequisite)!, to = positions.get(skill)!
    const x1 = from.x + NODE_WIDTH, y1 = from.y + NODE_HEIGHT / 2, x2 = to.x, y2 = to.y + NODE_HEIGHT / 2
    const bend = Math.max(42, Math.min(160, Math.abs(x2 - x1) / 2))
    const kind = edgeActive(skill, prerequisite) ? 'active' : 'plain', L = kind === 'active' ? 14 : 10
    out[kind].path.push(`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`)
    out[kind].heads.push(`M ${x2} ${y2} l ${-L} ${-L / 2} l 0 ${L} z`)
  }
  return { plain: { path: out.plain.path.join(' '), heads: out.plain.heads.join(' ') }, active: { path: out.active.path.join(' '), heads: out.active.heads.join(' ') } }
})
const fieldConnections = new Map(fields.map((f) => {
  const linked = new Set<string>()
  for (const [skill, prerequisite] of demo.edges) {
    const a = byId.get(skill)!.fieldId, b = byId.get(prerequisite)!.fieldId
    if (a === b) continue
    if (a === f.id) linked.add(b)
    if (b === f.id) linked.add(a)
  }
  return [f.id, fields.filter(o => linked.has(o.id))]
}))
const earnedPreview = (f: GField) => f.nodeIds.map(id => byId.get(id)!).filter(n => n.earned).sort((a, b) => Number(bloomMatch(b)) - Number(bloomMatch(a))).slice(0, 2)

const clampZoom = (z: number) => Math.min(1.8, Math.max(1, z))
const clampCamera = (c: { x: number; y: number; zoom: number }) => ({ x: Math.min(world.w, Math.max(0, c.x)), y: Math.min(world.h, Math.max(0, c.y)), zoom: c.zoom })
const mapElement = ref<HTMLElement | null>(null)
function scaleOf(): number {
  const el = mapElement.value
  return el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
}
function zoomDetailed(factor: number, event?: MouseEvent) {
  const at = camera.value, zoom = clampZoom(at.zoom * factor)
  if (zoom === at.zoom) return
  const rect = event && mapElement.value?.getBoundingClientRect(), scale = scaleOf()
  const x = event && rect ? (event.clientX - rect.left) / scale - width.value / 2 : 0, y = event && rect ? (event.clientY - rect.top) / scale - MAP_HEIGHT / 2 : 0
  const q = { x: at.x + x / at.zoom, y: at.y + y / at.zoom }
  view.camera = clampCamera({ x: q.x - x / zoom, y: q.y - y / zoom, zoom })
}
function wheel(event: WheelEvent) {
  if (!detailedMode.value) return
  event.preventDefault()
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? MAP_HEIGHT : 1)
  zoomDetailed(Math.exp(-pixels * 0.002 * (event.ctrlKey ? 10 : 1)), event)
}
const wheelListeners = computed(() => (full.value && detailedMode.value ? { wheel } : {}))
function doubleClick(event: MouseEvent) {
  const id = (event.target as Element).closest<HTMLElement>('[data-skill]')?.dataset.skill
  if (id) openSkill(id)
  else if (detailedMode.value) zoomDetailed(1.3, event)
}
let drag: { x: number; y: number; start: { x: number; y: number; zoom: number }; moved: boolean; pointer: number } | null = null
let suppressClick = false
function pointerDown(event: PointerEvent) {
  if (!detailedMode.value || event.button !== 0) return
  drag = { x: event.clientX, y: event.clientY, start: { ...camera.value }, moved: false, pointer: event.pointerId }
}
function pointerMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointer) return
  const scale = scaleOf(), dx = (event.clientX - drag.x) / scale, dy = (event.clientY - drag.y) / scale
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  if (!drag.moved) { drag.moved = true; mapElement.value?.setPointerCapture(event.pointerId) }
  view.camera = clampCamera({ x: drag.start.x - dx / drag.start.zoom, y: drag.start.y - dy / drag.start.zoom, zoom: drag.start.zoom })
}
function pointerEnd() { if (drag?.moved) suppressClick = true; drag = null }
function mapClick(event: MouseEvent) { if (suppressClick) { suppressClick = false; event.stopPropagation(); event.preventDefault() } }
function keyPan(event: KeyboardEvent) {
  if (!detailedMode.value || event.target !== mapElement.value) return
  const step = 180 / camera.value.zoom, c = camera.value
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
  if (moves[event.key]) view.camera = clampCamera({ x: c.x + moves[event.key]![0], y: c.y + moves[event.key]![1], zoom: c.zoom })
  else if (event.key === '+' || event.key === '=') zoomDetailed(1.2)
  else if (event.key === '-') zoomDetailed(1 / 1.2)
  else return
  event.preventDefault()
}
const webNodes = computed(() => nodes.map(n => ({ id: n.id, name: n.name, label: accessibleName(n), color: n.color, fieldId: n.fieldId, state: (n.earned ? 'earned' : n.readyNext ? 'ready-next' : 'ready') as 'earned' | 'ready-next' | 'ready', earnedRank: n.earnedRank })))
</script>

<template>
  <div class="sg">
    <section class="atlas" :class="{ 'is-web': webMode }" aria-label="Skill atlas">
      <header class="atlas-heading">
        <div><p class="atlas-eyebrow">Skill atlas</p><h2>{{ countsText(counts) }}</h2></div>
        <div class="atlas-heading-actions">
          <div class="atlas-view-switch" role="toolbar" aria-label="Graph view">
            <button type="button" :aria-pressed="viewMode === 'web'" @click="chooseView('web')"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="3" cy="4" r="1.6" /><circle cx="12.5" cy="3" r="1.6" /><circle cx="8" cy="8.5" r="1.9" /><circle cx="3.5" cy="13" r="1.6" /><circle cx="13" cy="12.5" r="1.6" /><path d="M4.3 5l2.4 2.3M11.3 4l-2.2 3.2M6.7 9.8l-2 2M9.5 9.5l2.3 2" /></svg>Web</button>
            <button type="button" :aria-pressed="viewMode === 'simple'" @click="chooseView('simple')"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="3.5" cy="8" r="2.2" /><circle cx="12.5" cy="3.5" r="2.2" /><circle cx="12.5" cy="12.5" r="2.2" /><path d="M5.5 7l5-2.5M5.5 9l5 2.5" /></svg>Simple</button>
            <button type="button" :aria-pressed="viewMode === 'detailed'" @click="chooseView('detailed')"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.5" y="2" width="6" height="5" rx="1.2" /><rect x="8.5" y="2" width="6" height="5" rx="1.2" /><rect x="1.5" y="9" width="6" height="5" rx="1.2" /><rect x="8.5" y="9" width="6" height="5" rx="1.2" /></svg>Detailed</button>
          </div>
          <button class="atlas-reset" type="button" aria-label="Reset exploration" title="Reset exploration" @click="reset">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" /></svg>
            <span>Reset exploration</span>
          </button>
        </div>
      </header>

      <div v-if="!simple" class="atlas-toolbar" :class="{ 'is-web': webMode, 'display-open': displayOpen }">
        <div class="atlas-search">
          <label for="sg-search" :class="{ 'sk-sr': webMode }">Search all skills</label>
          <div class="search-field">
            <svg class="search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" stroke-linecap="round" /></svg>
            <input
              id="sg-search" v-model="view.query" type="search" role="combobox" autocomplete="off" spellcheck="false" :placeholder="webMode ? 'Search all skills' : undefined"
              aria-autocomplete="list" :aria-expanded="searchFocused && !!query" aria-controls="sg-search-list" @keydown="searchKey" @focus="searchFocused = true" @blur="searchFocused = false"
            >
            <kbd v-if="!view.query" class="search-key" aria-hidden="true">/</kbd>
          </div>
          <div v-show="searchFocused && query" class="search-popup">
            <ul id="sg-search-list" role="listbox" aria-label="Search all skills">
              <li
                v-for="(result, index) in searchResults" :key="result.id" role="option" :aria-selected="index === activeResult" :class="{ 'is-active': index === activeResult }"
                :style="{ '--field': result.color }" @pointerdown.prevent @pointermove="activeResult = index" @click="chooseMatch(result.id)"
              ><i class="field-dot" aria-hidden="true" /><span class="result-name">{{ result.name }}</span><small>{{ fieldName(result.fieldId) }} · {{ state(result) }}</small></li>
            </ul>
            <p v-if="!searchResults.length" class="search-note">No matching skills. Try another search.</p>
          </div>
        </div>
        <button v-if="view.query" type="button" @click="view.query = ''">Clear search</button>
        <button class="display-toggle" type="button" :aria-expanded="displayOpen" @click="displayOpen = !displayOpen">Display <span aria-hidden="true">{{ displayOpen ? '▴' : '▾' }}</span></button>
        <div class="display-options">
          <label v-if="detailedMode"><span>Highlight current earned Bloom</span>
            <select :value="view.bloom ?? ''" @change="view.bloom = ($event.target as HTMLSelectElement).value === '' ? null : Number(($event.target as HTMLSelectElement).value)">
              <option value="">All earned levels</option>
              <option v-for="(level, rank) in BLOOM_ORDER" :key="level" :value="rank">{{ bloomLabel(rank) }}</option>
            </select>
          </label>
          <div v-if="webMode" class="web-tools" role="toolbar" aria-label="Display">
            <div class="web-tool-group is-segmented" role="group" aria-label="Show">
              <button type="button" :aria-pressed="!view.webNarrowed" @click="view.webNarrowed = false">Whole graph</button>
              <button type="button" :aria-pressed="view.webNarrowed" :disabled="!selected" @click="view.webNarrowed = true">Around selection</button>
            </div>
            <label v-if="view.webNarrowed" class="web-depth"><span class="sk-sr">Connection depth</span>
              <select v-model.number="view.depth"><option :value="1">1 step</option><option :value="2">2 steps</option><option :value="3">3 steps</option></select>
            </label>
            <div class="web-tool-group" role="group" aria-label="Display">
              <button type="button" :aria-pressed="view.webNames" @click="view.webNames = !view.webNames">Names</button>
              <button type="button" :aria-pressed="view.webArrows" @click="view.webArrows = !view.webArrows">Arrows</button>
              <button type="button" :aria-pressed="view.webRelated" @click="view.webRelated = !view.webRelated">Related</button>
            </div>
          </div>
        </div>
      </div>
      <p v-if="detailedMode" class="atlas-legend" :class="{ 'display-open': displayOpen }">Field color identifies membership. ✓ marks earned skills; numbers and names show current earned Bloom. Every other skill is Ready; ◎ Ready next marks those whose prerequisites you have all earned.</p>

      <p v-if="simple" class="atlas-fields">
        <span v-for="field in fields" :key="field.id" class="field-chip" :style="{ '--field': field.color }"><i class="field-dot" aria-hidden="true" />{{ field.name }} <small>{{ field.earned }}/{{ field.total }} earned</small></span>
      </p>
      <nav v-else class="atlas-fields" :class="{ 'is-web': webMode }" aria-label="Field overview">
        <button v-if="webMode" type="button" :aria-pressed="!view.focusedField" @click="view.focusedField = null">All fields</button>
        <button v-else type="button" :aria-pressed="overview" @click="showOverview">Field overview</button>
        <button v-for="field in fields" :key="field.id" type="button" :style="{ '--field': field.color }" :aria-pressed="field.id === view.focusedField" @click="focusField(field.id)">
          <i class="field-dot" aria-hidden="true" />{{ field.name }}
          <small v-if="webMode" :title="`${field.earned}/${field.total} earned`"><span aria-hidden="true">{{ field.earned }}/{{ field.total }}</span><span class="sk-sr">{{ field.earned }}/{{ field.total }} earned</span></small>
          <small v-else>{{ field.earned }}/{{ field.total }} earned</small>
        </button>
      </nav>

      <div class="atlas-workspace">
        <div class="atlas-main">
          <p v-if="detailedMode && view.bloom !== null" class="bloom-summary" role="status">Emphasizing {{ bloomLabel(view.bloom) }} · Matches in the list: {{ bloomMatches.length }}. Other skills remain available.</p>
          <div class="atlas-viewport">
            <div ref="probe" class="atlas-width-probe" aria-hidden="true" />
            <div v-if="overview && detailedMode" class="atlas-overview">
              <p class="atlas-overview-hint">Choose a field to explore its skills and connections.</p>
              <article v-for="region in regions" :key="region.field.id" class="field-card" :style="{ '--field': region.field.color }">
                <button class="field-title" type="button" :aria-label="`Explore ${region.field.name}`" @click="focusField(region.field.id)"><span>{{ region.field.name }}</span><span aria-hidden="true">↗</span></button>
                <p>{{ countsText(region.field) }}</p>
                <div class="field-progress" aria-hidden="true"><span :style="{ width: `${region.field.earned / region.field.total * 100}%` }" /></div>
                <button v-for="node in earnedPreview(region.field)" :key="node.id" class="field-earned" :class="{ 'is-bloom-match': bloomMatch(node) }" type="button" :aria-label="accessibleName(node)" @click="select(node.id)">
                  <span class="skill-name">{{ node.name }}</span><span><span aria-hidden="true">✓ </span>{{ status(node) }}</span>
                </button>
                <p v-if="region.field.earned > 2" class="atlas-muted">{{ region.field.earned - 2 }} more earned skills</p>
                <div v-if="fieldConnections.get(region.field.id)!.length" class="field-connections">
                  <span>Connected fields</span>
                  <button v-for="other in fieldConnections.get(region.field.id)" :key="other.id" type="button" @click="focusField(other.id)">{{ other.name }} <span aria-hidden="true">↗</span></button>
                </div>
              </article>
            </div>
            <template v-else>
              <div class="map-focus" :class="{ 'is-active': focusSummary }">
                <p role="status">{{ focusSummary }}</p>
                <button v-if="focusSummary" type="button" @click="view.neighborhood = 'none'">Clear focus</button>
              </div>

              <AppReplicaSkillsGraphWeb
                v-if="webMode" ref="web" :nodes="webNodes" :edges="demo.edges" :relations="demo.relations" :selected="view.selected" :field-focus="view.focusedField"
                :names="view.webNames" :arrows="view.webArrows" :related="view.webRelated" :narrowed="view.webNarrowed && !!selected" :depth="view.depth" :full="full"
                @select="select" @open="openSkill"
              />

              <div v-else-if="simple" class="atlas-stage">
                <div class="atlas-map is-simple" :style="{ height: `${simpleGeometry.height}px` }" role="group" aria-label="Skill graph" @dblclick="doubleClick">
                  <svg class="atlas-canvas" :viewBox="`0 0 ${width} ${simpleGeometry.height}`" :width="width" :height="simpleGeometry.height" aria-hidden="true">
                    <path class="map-edge map-edge-faded" :d="simpleEdges.faded.path" /><path class="map-edge-head map-edge-faded" :d="simpleEdges.faded.heads" />
                    <path class="map-edge" :d="simpleEdges.plain.path" /><path class="map-edge-head" :d="simpleEdges.plain.heads" />
                    <path class="map-edge map-edge-active" :d="simpleEdges.active.path" /><path class="map-edge-head map-edge-active" :d="simpleEdges.active.heads" />
                  </svg>
                  <div
                    v-for="box in simpleBoxes" :key="box.node.id" class="map-node-box" :data-skill="box.node.id"
                    :style="{ left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, '--field': box.node.color }"
                  >
                    <button
                      class="map-node" type="button" :aria-label="accessibleName(box.node)" :aria-pressed="box.node.id === view.selected"
                      :class="{ 'is-selected': box.node.id === view.selected, 'is-earned': box.node.earned, 'is-ready-next': box.node.readyNext, 'is-dimmed': dimmed(box.node) }"
                      @click="select(box.node.id)"
                    >
                      <span class="node-disc" aria-hidden="true">{{ box.node.earned ? box.node.earnedRank! + 1 : '' }}</span>
                      <span class="node-label" :class="{ 'is-label-quiet': labelQuiet(box.node) }">{{ box.node.name }}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div v-else class="atlas-stage">
                <div
                  ref="mapElement" class="atlas-map is-detailed" :style="{ height: `${MAP_HEIGHT}px` }" tabindex="0" role="group" aria-label="Skill graph" aria-describedby="sg-map-help"
                  @keydown="keyPan" @dblclick="doubleClick" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerEnd" @pointercancel="pointerEnd"
                  @lostpointercapture="pointerEnd" @click.capture="mapClick" v-on="wheelListeners"
                >
                  <div class="atlas-world" :style="{ width: `${world.w}px`, height: `${world.h}px`, transform: worldTransform }">
                    <svg class="atlas-world-svg" :width="world.w" :height="world.h" :viewBox="`0 0 ${world.w} ${world.h}`" aria-hidden="true">
                      <rect v-for="region in regions" :key="region.field.id" :x="region.x" :y="region.y" :width="region.width" :height="region.height" rx="24" class="map-region" :style="{ '--field': region.field.color }" />
                      <path class="map-edge" :d="detailedEdges.plain.path" /><path class="map-edge-head" :d="detailedEdges.plain.heads" />
                      <path class="map-edge map-edge-active" :d="detailedEdges.active.path" /><path class="map-edge-head map-edge-active" :d="detailedEdges.active.heads" />
                    </svg>
                    <div
                      v-for="region in regions" :key="`h-${region.field.id}`" class="region-heading"
                      :style="{ left: `${region.x + REGION_INSET}px`, top: `${region.y + 18}px`, width: `${REGION_WIDTH - REGION_INSET * 2}px`, '--field': region.field.color }"
                    ><strong>{{ region.field.name }}</strong><span>{{ countsText(region.field) }}</span></div>
                    <div
                      v-for="node in nodes" :key="node.id" class="map-node-box" :data-skill="node.id"
                      :style="{ left: `${positions.get(node.id)!.x}px`, top: `${positions.get(node.id)!.y}px`, width: `${NODE_WIDTH}px`, height: `${NODE_HEIGHT}px`, '--field': node.color }"
                    >
                      <button
                        class="map-node" type="button" :aria-label="accessibleName(node)" :aria-pressed="node.id === view.selected"
                        :class="{ 'is-selected': node.id === view.selected, 'is-earned': node.earned, 'is-ready-next': node.readyNext, 'is-bloom-match': bloomMatch(node), 'is-dimmed': dimmed(node) }"
                        @click="select(node.id)"
                      >
                        <span class="skill-name">{{ node.name }}</span>
                        <span class="node-evidence"><span aria-hidden="true">{{ node.earned ? '✓' : node.readyNext ? '◎' : '○' }}</span><span>{{ status(node) }}</span></span>
                      </button>
                    </div>
                  </div>
                </div>
                <p class="map-hint" aria-hidden="true">Scroll to zoom · Drag to pan · / to search</p>
              </div>

              <p v-if="simple" class="simple-legend">
                <span><i class="legend-key is-earned" aria-hidden="true" />Filled: earned, the number is your Bloom level</span>
                <span><i class="legend-key is-ready-next" aria-hidden="true" />Ringed: Ready next</span>
                <span><i class="legend-key" aria-hidden="true" />Hollow: Ready</span>
                <span class="legend-field">Color means field</span>
              </p>
              <p v-if="webMode" class="simple-legend web-legend">
                <span><i class="legend-key is-earned" aria-hidden="true" />Filled: earned</span>
                <span><i class="legend-key is-ring" aria-hidden="true" />Ringed: Ready next</span>
                <span><i class="legend-key is-pale" aria-hidden="true" />Pale: Ready</span>
                <span><i class="legend-key is-small" aria-hidden="true" /><i class="legend-key is-large" aria-hidden="true" />Size: the Bloom level you have earned</span>
                <span><svg class="legend-line" viewBox="0 0 22 6" aria-hidden="true"><path d="M 2 3 L 20 3" /></svg>Dotted line: related skills</span>
                <span class="legend-field">Color means field</span>
              </p>
              <p v-if="detailedMode" id="sg-map-help" class="map-help">Arrows lead from prerequisites to dependent skills. Drag to pan. On touchscreens, pinch to zoom and swipe outside the map to scroll the page.</p>
            </template>
          </div>
        </div>

        <aside class="atlas-inspector" :class="{ 'is-collapsed': view.inspectorCollapsed, 'has-selection': selected }" aria-label="Skill inspector">
          <header><span>Skill inspector</span><button type="button" :aria-expanded="!view.inspectorCollapsed" @click="view.inspectorCollapsed = !view.inspectorCollapsed">{{ view.inspectorCollapsed ? 'Expand inspector' : 'Collapse inspector' }}</button></header>
          <div v-show="!view.inspectorCollapsed" class="inspector-content">
            <template v-if="selected">
              <p class="inspector-field" :style="{ '--field': selected.color }"><i class="field-dot" aria-hidden="true" />{{ fieldName(selected.fieldId) }}</p>
              <h2 tabindex="-1">{{ selected.name }}</h2>
              <p class="inspector-status"><span v-if="selected.earned" aria-hidden="true">✓ </span><span v-else-if="selected.readyNext" aria-hidden="true">◎ </span>{{ state(selected) }}</p>
              <p>{{ selected.description }}</p>
              <dl>
                <template v-if="selected.earned"><dt>Current earned Bloom</dt><dd>{{ status(selected) }}</dd></template>
                <dt>Learning-outcome Bloom</dt><dd>{{ BLOOM_LABEL[selected.bloom] }}</dd>
              </dl>
              <div class="inspector-actions">
                <button class="atlas-primary" type="button" @click="openSkill(selected.id)">Open skill <span aria-hidden="true">↗</span></button>
                <button type="button" @click="learnSkill(selected.id)">Find learning opportunities</button>
              </div>
              <p v-if="!selected.prerequisites.length" class="atlas-muted">No prerequisites</p>
              <p v-else-if="selected.prerequisites.every(id => byId.get(id)!.earned)" class="atlas-muted">Prerequisite evidence available</p>
              <div class="neighborhood-controls">
                <button type="button" :aria-pressed="view.neighborhood === 'prerequisites'" @click="setNeighborhood('prerequisites')">Focus prerequisites</button>
                <button type="button" :aria-pressed="view.neighborhood === 'dependents'" @click="setNeighborhood('dependents')">Focus dependents</button>
                <button v-if="view.neighborhood !== 'none'" type="button" @click="view.neighborhood = 'none'">Show all connections</button>
                <label v-if="view.neighborhood !== 'none'"><span>Connection depth</span>
                  <select v-model.number="view.depth"><option :value="1">1 step</option><option :value="2">2 steps</option><option :value="3">3 steps</option></select>
                </label>
              </div>
              <section v-for="direction in (['prerequisites', 'dependents'] as const)" :key="direction" class="inspector-relations">
                <h3>{{ direction === 'prerequisites' ? 'Prerequisites' : 'Dependents' }} <span>{{ selected[direction].length }}</span></h3>
                <ul>
                  <li v-for="id in selected[direction]" :key="id">
                    <button type="button" @click="select(id, true)"><strong>{{ byId.get(id)!.name }}</strong><small>{{ fieldName(byId.get(id)!.fieldId) }} · {{ state(byId.get(id)!) }}</small></button>
                  </li>
                </ul>
                <p v-if="!selected[direction].length" class="atlas-muted">No known connections</p>
              </section>
              <section class="inspector-relations">
                <h3>Related skills <span>{{ selected.relations.length }}</span></h3>
                <ul>
                  <li v-for="relation in selected.relations" :key="relation.id">
                    <button type="button" @click="select(relation.id, true)">
                      <strong>{{ byId.get(relation.id)!.name }}</strong>
                      <small>{{ fieldName(byId.get(relation.id)!.fieldId) }} · {{ state(byId.get(relation.id)!) }} · {{ relation.type === 'complementary' ? 'goes well with this' : relation.type === 'alternative' ? 'an alternative to this' : 'related' }}</small>
                    </button>
                  </li>
                </ul>
                <p v-if="!selected.relations.length" class="atlas-muted">No known connections</p>
              </section>
            </template>
            <p v-else class="inspector-prompt">Select a skill to explore its evidence and connections.</p>
          </div>
        </aside>

        <details class="atlas-list" open>
          <summary>Full-label skill list <span>{{ matches.length }} matching skills</span></summary>
          <ul aria-label="Full-label skill list">
            <li v-for="node in matches" :key="node.id">
              <button :class="{ 'is-bloom-match': bloomMatch(node), 'is-ready-next': node.readyNext }" type="button" :style="{ '--field': node.color }" :aria-label="accessibleName(node)" :aria-pressed="node.id === view.selected" @click="select(node.id, true)">
                <i class="field-dot" aria-hidden="true" /><span><strong>{{ node.name }}</strong><small>{{ fieldName(node.fieldId) }}</small></span>
                <span class="list-evidence"><span v-if="node.earned" aria-hidden="true">✓ </span><span v-else-if="node.readyNext" aria-hidden="true">◎ </span>{{ status(node) }}</span>
              </button>
            </li>
          </ul>
          <p v-if="!matches.length" class="list-none">No matching skills. Try another search.</p>
        </details>
      </div>
    </section>

    <AppReplicaSkillsGraphVisibility />
  </div>
</template>

<style scoped>
.sg { display: flex; flex-direction: column; gap: 1.5rem; }
.atlas { color: var(--app-foreground); font-size: 14px; line-height: 1.5; min-width: 0; container: atlas / inline-size; }
.atlas :where(p, h2, h3, dl, dd, ul) { margin: 0; }
.atlas button, .atlas input, .atlas select { font: inherit; color: inherit; }
.atlas button { cursor: pointer; min-height: 44px; padding: 8px 12px; border: 1px solid var(--app-border); border-radius: 9px; background: var(--app-card); text-align: start; overflow-wrap: anywhere; }
.atlas button:hover { background: var(--app-muted); }
.atlas button:focus-visible, .atlas input:focus-visible, .atlas select:focus-visible, .atlas summary:focus-visible, .atlas-map:focus-visible { outline: 3px solid var(--app-ring); outline-offset: 2px; }
.atlas button:disabled { opacity: .45; cursor: default; }
.atlas button[aria-pressed=true] { border-color: var(--app-primary); box-shadow: inset 0 0 0 1px var(--app-primary); }
.atlas-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-block-end: 20px; }
.atlas-heading-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.atlas-view-switch { display: flex; gap: 3px; padding: 3px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-card); }
.atlas .atlas-view-switch button { display: flex; align-items: center; justify-content: center; gap: 8px; border: 0; border-radius: 9px; background: transparent; color: var(--app-muted-foreground); font-size: 13px; font-weight: 550; padding: 8px 13px; transition: background-color 120ms, color 120ms; }
.atlas .atlas-view-switch button:not([aria-pressed=true]):hover { background: var(--app-muted); color: var(--app-foreground); }
.atlas .atlas-view-switch button[aria-pressed=true] { background: var(--app-primary); color: var(--app-primary-foreground); box-shadow: none; }
.atlas-view-switch svg { width: 16px; height: 16px; flex-shrink: 0; }
.atlas-eyebrow { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: var(--app-muted-foreground); margin-block-end: 4px !important; }
.atlas-heading h2 { font-size: 22px; line-height: 1.5; font-weight: 650; letter-spacing: -.025em; }
.atlas-reset svg, .atlas .display-toggle { display: none; }
.display-options { display: contents; }
.atlas-toolbar { position: relative; z-index: 3; display: flex; flex-wrap: wrap; gap: 14px; }
.atlas label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--app-muted-foreground); }
.atlas input, .atlas select { box-sizing: border-box; min-height: 44px; border: 1px solid var(--app-input); background: var(--app-card); border-radius: 9px; padding: 8px 12px; font-size: 14px; color: var(--app-foreground); min-width: 0; }
.atlas select { appearance: none; padding-right: 2.25rem; background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e"); background-position: right 0.5rem center; background-repeat: no-repeat; background-size: 1.5em 1.5em; }
.atlas-search { flex: 1; min-width: 200px; position: relative; display: flex; flex-direction: column; gap: 6px; }
.atlas-search label { font-size: 12px; color: var(--app-muted-foreground); }
.search-field { position: relative; display: flex; align-items: center; }
.search-icon { position: absolute; inset-inline-start: 11px; width: 15px; height: 15px; color: var(--app-muted-foreground); pointer-events: none; }
.atlas .search-field input { width: 100%; padding: 8px 36px; -webkit-appearance: none; }
.search-field input::-webkit-search-cancel-button { display: none; }
.search-key { position: absolute; inset-inline-end: 9px; min-width: 20px; padding: 1px 6px; box-sizing: border-box; border: 1px solid var(--app-border); border-radius: 5px; background: var(--app-muted); color: var(--app-muted-foreground); font: inherit; font-size: 11px; line-height: 1.5; text-align: center; pointer-events: none; }
.search-popup { position: absolute; z-index: 5; inset-block-start: calc(100% + 6px); inset-inline: 0; max-height: min(60vh, 420px); overflow: auto; padding: 4px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-card); box-shadow: 0 10px 28px color-mix(in srgb, var(--app-foreground) 14%, transparent); }
.atlas .search-popup ul { list-style: none; margin: 0; padding: 0; max-height: none; }
.search-popup li { display: flex; align-items: center; gap: 9px; min-height: 40px; padding: 6px 10px; border-radius: 8px; cursor: pointer; color: var(--app-foreground); }
.search-popup li.is-active { background: var(--app-muted); box-shadow: inset 0 0 0 1px var(--app-primary); }
.result-name { min-width: 0; font-size: 13px; font-weight: 550; overflow-wrap: anywhere; }
.search-popup small { margin-inline-start: auto; flex-shrink: 0; max-width: 45%; color: var(--app-muted-foreground); font-size: 11px; text-align: end; }
.search-note { padding: 8px 10px; color: var(--app-muted-foreground); font-size: 12px; }
.atlas-legend { color: var(--app-muted-foreground); font-size: 12px; margin-block: 12px 18px !important; max-width: 85ch; }
.atlas-workspace { display: grid; grid-template-columns: minmax(0, 1fr) 300px; grid-template-areas: "main side" "list side"; gap: 0 18px; align-items: start; }
.atlas-main { grid-area: main; min-width: 0; }
.atlas-inspector { grid-area: side; }
.atlas-list { grid-area: list; min-width: 0; }
.atlas-fields { display: flex; flex-wrap: wrap; gap: 6px; margin-block-end: 12px !important; }
.atlas-fields button { position: relative; font-size: 12px; display: flex; align-items: center; gap: 7px; }
.atlas-fields small { font-size: 11px; color: var(--app-muted-foreground); }
.field-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; box-sizing: border-box; padding: 4px 11px 4px 9px; border: 1px solid var(--app-border); border-radius: 999px; background: var(--app-card); font-size: 12px; }
.field-dot { display: inline-block; width: 9px; height: 9px; background: var(--field); border-radius: 50%; flex-shrink: 0; }
.atlas-viewport { border: 1px solid var(--app-border); border-radius: 18px; overflow: hidden; background: var(--app-background); }
.atlas-width-probe { height: 0; }
.atlas-overview { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; padding: 20px; max-height: 680px; overflow: auto; box-sizing: border-box; }
.atlas-overview-hint { grid-column: 1 / -1; color: var(--app-muted-foreground); font-size: 13px; }
.field-card { background: var(--app-card); border: 1px solid var(--app-border); border-block-start: 3px solid var(--field); border-radius: 12px; padding: 14px; min-width: 0; }
.atlas .field-title { border: 0; padding: 0; display: flex; justify-content: space-between; align-items: start; gap: 8px; width: 100%; color: var(--field); font-weight: 650; font-size: 18px; background: transparent; }
.field-card > p { font-size: 12px; color: var(--app-muted-foreground); margin-block: 6px !important; }
.field-progress { height: 3px; background: var(--app-muted); border-radius: 4px; margin-block: 14px; overflow: hidden; }
.field-progress span { display: block; height: 100%; background: var(--field); }
.atlas .field-earned { display: flex; flex-direction: column; gap: 5px; width: 100%; padding: 9px 0; border: 0; border-radius: 4px; background: transparent; }
.field-earned > span:last-child { color: var(--field); font-size: 12px; font-weight: 600; }
.skill-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; font-weight: 600; }
.field-connections { display: flex; flex-wrap: wrap; gap: 4px; margin-block-start: 10px; border-block-start: 1px solid var(--app-border); padding-block-start: 8px; }
.field-connections > span { width: 100%; font-size: 11px; color: var(--app-muted-foreground); }
.atlas .field-connections button { font-size: 11px; padding: 4px 7px; border: 0; }
.map-focus.is-active { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px 6px 14px; border-block-end: 1px solid var(--app-border); border-inline-start: 3px solid var(--app-primary); background: var(--app-muted); font-size: 13px; }
.map-focus p { min-width: 0; overflow-wrap: anywhere; }
.map-focus button { font-size: 12px; }
.atlas-stage { position: relative; }
.atlas-map { position: relative; touch-action: none; cursor: grab; user-select: none; overflow: clip; background-image: radial-gradient(var(--app-border) .7px, transparent .7px); background-size: 18px 18px; }
.atlas-canvas { position: absolute; top: 0; left: 0; display: block; overflow: visible; }
.atlas-world { position: absolute; top: 0; left: 0; transform-origin: 0 0; }
.atlas-world-svg { position: absolute; top: 0; left: 0; overflow: visible; pointer-events: none; }
.map-region { fill: color-mix(in srgb, var(--field) 5%, var(--app-background)); stroke: color-mix(in srgb, var(--field) 40%, var(--app-border)); stroke-width: 1; }
.region-heading { position: absolute; display: flex; flex-direction: column; gap: 4px; color: var(--field); pointer-events: none; }
.region-heading strong { font-size: 22px; line-height: 1.5; font-weight: 650; }
.region-heading span { font-size: 12px; color: var(--app-muted-foreground); }
.map-edge { fill: none; stroke: var(--app-muted-foreground); stroke-width: 1.5; opacity: .28; }
.map-edge.map-edge-active { stroke: var(--app-primary); stroke-width: 2.5; opacity: .9; }
.map-edge-head { fill: var(--app-muted-foreground); opacity: .28; }
.map-edge-head.map-edge-active { fill: var(--app-primary); opacity: .9; }
.map-edge.map-edge-faded, .map-edge-head.map-edge-faded { opacity: .07; }
.map-node-box { position: absolute; }
.atlas .map-node { box-sizing: border-box; margin: 4px; width: calc(100% - 8px); height: calc(100% - 8px); border-inline-start: 4px solid var(--field); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; padding: 10px 12px; background: var(--app-card); font-size: 14px; line-height: 1.35; }
.node-evidence { display: flex; gap: 6px; color: var(--field); font-size: 13px; font-weight: 650; }
.map-node.is-dimmed .skill-name { color: var(--app-muted-foreground); font-weight: 400; }
.atlas .map-node.is-ready-next { border-color: var(--field); border-inline-start-width: 7px; background: color-mix(in srgb, var(--field) 10%, var(--app-card)); }
.atlas .map-node.is-selected { border-color: var(--app-primary); box-shadow: inset 0 0 0 2px var(--app-primary); }
.map-help { padding: 10px 14px; color: var(--app-muted-foreground); font-size: 12px; border-block-start: 1px solid var(--app-border); }
/* Simple: the node elements wear a disc skin on a still canvas. */
.atlas-map.is-simple { cursor: default; touch-action: auto; user-select: auto; background-size: 22px 22px; }
.atlas-map.is-simple .map-node-box { pointer-events: none; overflow: visible; }
.atlas .atlas-map.is-simple .map-node { pointer-events: auto; box-sizing: border-box; margin: 0 auto; width: auto; max-width: 100%; height: auto; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 6px; padding: 8px 4px 2px; border: 0; border-radius: 10px; background: transparent; box-shadow: none; text-align: center; transition: opacity 200ms; }
.atlas .atlas-map.is-simple .map-node:focus-visible { outline: 3px solid var(--app-ring); outline-offset: 2px; }
.atlas-map.is-simple .map-node.is-dimmed { opacity: .32; }
.node-disc { position: relative; box-sizing: border-box; display: grid; place-items: center; flex-shrink: 0; width: 46px; height: 46px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--app-muted-foreground) 55%, transparent); background: var(--app-card); color: var(--app-muted-foreground); font-size: 15px; font-weight: 650; transition: transform 120ms, box-shadow 120ms; }
.map-node.is-earned .node-disc { background: var(--field); border-color: var(--field); color: var(--app-card); }
.map-node.is-ready-next .node-disc { border: 2px solid var(--field); color: var(--field); }
.map-node.is-ready-next .node-disc::after { content: ""; position: absolute; inset: -6px; border-radius: 50%; border: 1.5px dashed color-mix(in srgb, var(--field) 70%, transparent); }
.map-node:hover .node-disc { transform: scale(1.06); }
.map-node.is-selected .node-disc { box-shadow: 0 0 0 3px var(--app-background), 0 0 0 5.5px var(--app-primary); }
.node-label { max-width: 100%; box-sizing: border-box; padding: 1px 4px; border-radius: 4px; background: color-mix(in srgb, var(--app-background) 88%, transparent); font-size: 12px; font-weight: 550; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.map-node.is-selected .node-label { color: var(--app-primary); font-weight: 650; }
.node-label.is-label-quiet { opacity: 0; }
.map-node:hover .node-label, .map-node:focus-visible .node-label { opacity: 1; }
.map-hint { position: absolute; inset-block-end: 8px; inset-inline-start: 10px; margin: 0; padding: 2px 9px; border-radius: 999px; background: color-mix(in srgb, var(--app-background) 82%, transparent); color: var(--app-muted-foreground); font-size: 11px; pointer-events: none; }
/* Web chrome: compact rows, so the graph starts high. */
.atlas.is-web .atlas-heading { margin-block-end: 12px; }
.atlas-toolbar.is-web { align-items: center; gap: 8px 12px; margin-block-end: 10px; }
.atlas-toolbar.is-web .atlas-search { flex: 1 1 220px; min-width: 180px; }
.atlas .atlas-toolbar.is-web > button { min-height: 36px; padding: 5px 10px; font-size: 13px; }
.atlas .atlas-toolbar.is-web .search-field input { min-height: 36px; padding-block: 5px; font-size: 13px; }
.web-tools { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; }
.web-tool-group { display: flex; flex-wrap: nowrap; align-items: center; gap: 4px; }
.atlas .web-tool-group button { min-height: 36px; padding: 5px 10px; font-size: 13px; white-space: nowrap; }
.web-tool-group.is-segmented { gap: 0; }
.atlas .web-tool-group.is-segmented button:first-child { border-start-end-radius: 0; border-end-end-radius: 0; }
.atlas .web-tool-group.is-segmented button:last-child { border-start-start-radius: 0; border-end-start-radius: 0; margin-inline-start: -1px; }
.atlas .web-tool-group.is-segmented button[aria-pressed=true] { position: relative; background: color-mix(in srgb, var(--app-primary) 10%, var(--app-card)); }
.atlas .web-depth select { min-height: 36px; padding: 5px 2rem 5px 8px; font-size: 13px; }
.atlas-fields.is-web { margin-block-end: 8px !important; }
.atlas .atlas-fields.is-web button { flex-shrink: 0; min-height: 30px; padding: 2px 10px; border-radius: 999px; white-space: nowrap; }
.legend-key { display: inline-block; box-sizing: border-box; width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--app-muted-foreground); }
.legend-key.is-earned { background: var(--app-muted-foreground); }
.legend-key.is-ready-next { border-style: dashed; }
.legend-key.is-ring { border: 2px solid var(--app-muted-foreground); }
.legend-key.is-pale { border: 0; background: color-mix(in srgb, var(--app-muted-foreground) 30%, var(--app-background)); }
.legend-key.is-small, .legend-key.is-large { border: 0; background: var(--app-muted-foreground); }
.legend-key.is-small { width: 7px; height: 7px; }
.legend-key.is-large { width: 13px; height: 13px; }
.legend-line { width: 22px; height: 6px; flex-shrink: 0; }
.legend-line path { fill: none; stroke: var(--app-muted-foreground); stroke-width: 1.5; stroke-dasharray: 2 3; stroke-linecap: round; }
.simple-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 10px 14px; border-block-start: 1px solid var(--app-border); color: var(--app-muted-foreground); font-size: 12px; }
.simple-legend span { display: inline-flex; align-items: center; gap: 6px; }
.simple-legend .legend-field { margin-inline-start: auto; }
.atlas-list { margin-block-start: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-card); }
.atlas-list summary { cursor: pointer; padding: 14px; font-weight: 600; }
.atlas-list summary span { display: inline-block; margin-inline-start: 10px; font-size: 12px; font-weight: 400; color: var(--app-muted-foreground); }
.atlas ul { list-style: none; padding: 0; }
.atlas-list ul { max-height: 330px; overflow: auto; padding: 0 8px 8px; }
.atlas .atlas-list li button { width: 100%; display: flex; align-items: center; gap: 12px; border: 0; border-block-start: 1px solid var(--app-border); border-radius: 0; }
.atlas-list strong, .atlas-list small { display: block; }
.atlas-list strong { font-size: 13px; font-weight: 550; }
.atlas-list small { color: var(--app-muted-foreground); font-size: 11px; }
.atlas .atlas-list li button.is-ready-next { background: color-mix(in srgb, var(--field) 8%, var(--app-card)); }
.is-ready-next .list-evidence { font-weight: 650; }
.list-evidence { margin-inline-start: auto; font-size: 12px; flex-shrink: 0; max-width: 42%; color: var(--field); }
.list-none { padding: 0 14px 14px; }
.bloom-summary { margin-block-end: 12px !important; padding: 10px 12px; border-inline-start: 3px solid var(--app-primary); background: var(--app-muted); border-radius: 8px; font-size: 13px; }
.atlas button.is-bloom-match { background: var(--app-muted); outline: 2px solid var(--app-primary); outline-offset: -2px; }
.atlas .field-earned.is-bloom-match { padding-inline: 8px; }
.atlas-inspector { background: var(--app-card); border: 1px solid var(--app-border); border-radius: 16px; position: sticky; top: 12px; overflow: hidden; }
.atlas-inspector > header { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; border-block-end: 1px solid var(--app-border); font-size: 11px; color: var(--app-muted-foreground); }
.atlas .atlas-inspector > header button { font-size: 11px; padding: 5px 7px; }
.inspector-content { padding: 20px; max-height: 760px; overflow: auto; overflow-wrap: anywhere; }
.inspector-field { color: var(--field); display: flex; align-items: center; gap: 7px; font-size: 12px; }
.inspector-content h2 { font-size: 24px; line-height: 1.2; letter-spacing: -.03em; font-weight: 650; margin-block: 14px 10px !important; }
.inspector-content h2:focus { outline: none; }
.inspector-status { font-weight: 650; margin-block-end: 10px !important; }
.inspector-content > p { font-size: 13px; }
.inspector-content dl { background: var(--app-background); border-radius: 10px; padding: 12px; margin-block: 18px !important; }
.inspector-content dt { color: var(--app-muted-foreground); font-size: 11px; }
.inspector-content dd { font-size: 15px; font-weight: 600; margin-block: 4px 10px !important; }
.inspector-content dd:last-child { margin-block-end: 0 !important; }
.inspector-actions, .neighborhood-controls { display: flex; flex-direction: column; gap: 8px; margin-block: 14px; }
.atlas .atlas-primary { background: var(--app-primary); color: var(--app-primary-foreground); border-color: var(--app-primary); display: flex; justify-content: space-between; }
.atlas .atlas-primary:hover { background: var(--app-primary-hover); }
.neighborhood-controls button { font-size: 12px; }
.inspector-relations { border-block-start: 1px solid var(--app-border); padding-block-start: 14px; margin-block-start: 16px; }
.inspector-relations h3 { display: flex; justify-content: space-between; font-size: 13px; font-weight: 650; }
.atlas .inspector-relations button { width: 100%; border: 0; padding: 10px 0; }
.inspector-relations strong, .inspector-relations small { display: block; }
.inspector-relations strong { font-size: 13px; font-weight: 550; }
.inspector-relations small, .atlas-muted, .inspector-prompt { color: var(--app-muted-foreground); font-size: 12px; }
/* Inline the replica never scrolls inside: what would scroll is clipped. */
.pw-window.is-inline .atlas-overview, .pw-window.is-inline .atlas-list ul, .pw-window.is-inline .inspector-content,
.pw-window.is-inline .atlas-viewport, .pw-window.is-inline .atlas-inspector, .pw-window.is-inline .search-popup,
.pw-window.is-inline .skill-name, .pw-window.is-inline .node-label, .pw-window.is-inline .field-progress, .pw-window.is-inline .atlas-fields { overflow: clip; }
/* Web with room to spare: the graph takes the whole width and the inspector floats over its end only while a skill is selected. */
@container atlas (min-width: 860px) {
  .atlas.is-web .atlas-workspace { grid-template-columns: minmax(0, 1fr); grid-template-areas: "main" "list"; }
  .atlas.is-web .atlas-inspector { grid-area: main; justify-self: end; align-self: start; display: flex; flex-direction: column; width: 300px; max-height: calc(380px - 24px); margin: 12px; position: relative; top: auto; z-index: 2; box-shadow: 0 8px 28px color-mix(in srgb, var(--app-foreground) 16%, transparent); }
  .atlas.is-web .atlas-inspector:not(.has-selection) { display: none; }
  .atlas.is-web .inspector-content { flex: 1; min-height: 0; max-height: none; }
}
/* The app’s max-width media queries, on the replica’s window. */
@container ar (max-width: 1000px) { .atlas-workspace { grid-template-columns: minmax(0, 1fr) 270px; column-gap: 12px; } .atlas-overview { grid-template-columns: 1fr; padding: 14px; } }
@container ar (max-width: 700px) {
  .atlas-workspace { display: flex; flex-direction: column; }
  .atlas-main, .atlas-inspector, .atlas-list { width: 100%; box-sizing: border-box; }
  .atlas-inspector { order: 1; }
  .atlas-heading { flex-direction: column; align-items: stretch; gap: 12px; margin-block-end: 16px; }
  .atlas-heading h2 { font-size: 17px; }
  .atlas-heading-actions { display: grid; grid-template-columns: minmax(0, 1fr) 44px; gap: 8px; }
  .atlas-view-switch { min-width: 0; }
  .atlas .atlas-view-switch button { flex: 1; min-width: 0; padding-inline: 4px; gap: 4px; }
  .atlas .atlas-reset { display: grid; place-items: center; padding: 0; }
  .atlas-reset svg { display: block; width: 18px; height: 18px; }
  .atlas-reset span { display: none; }
  .atlas .atlas-toolbar { display: flex; gap: 8px; align-items: end; margin-block-end: 14px; }
  .atlas-toolbar .atlas-search, .atlas-toolbar.is-web .atlas-search { flex: 1 1 10rem; min-width: 0; }
  .atlas .display-toggle { display: inline-flex; align-items: center; gap: 6px; }
  .atlas-toolbar .display-options, .atlas-legend { display: none; }
  .atlas-toolbar.display-open .display-options { display: grid; width: 100%; gap: 12px; padding: 12px; background: var(--app-muted); border-radius: 12px; }
  .atlas-legend.display-open { display: block; }
  .web-tools, .web-tool-group { flex-wrap: wrap; gap: 8px; }
  .atlas .web-tool-group button, .atlas .web-depth select, .atlas .atlas-fields.is-web button { min-height: 44px; }
  .atlas .atlas-toolbar.is-web .search-field input { min-height: 44px; }
  .atlas-fields { flex-wrap: nowrap; overflow-x: auto; padding-block: 3px 6px; gap: 8px; }
  .atlas-fields button, .field-chip { flex-shrink: 0; }
  .atlas-fields button { max-width: 230px; }
  .atlas-overview { padding: 16px; gap: 18px; max-height: none; }
  .atlas-inspector:not(.has-selection) { display: none; }
  .atlas-inspector { position: sticky; top: auto; bottom: 0; z-index: 2; border-radius: 16px; box-shadow: 0 -4px 22px color-mix(in srgb, var(--app-foreground) 16%, transparent); }
  .atlas-inspector > header { padding-block: 4px; }
  .inspector-content { max-height: 32vh; padding: 16px; }
}
</style>
