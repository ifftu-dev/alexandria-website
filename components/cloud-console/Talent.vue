<script setup lang="ts">
/**
 * The console's Talent screen (web/src/views/TalentView.vue, with
 * components/BloomScale.vue and components/Chart.vue inlined). Styles shared
 * across screens live in CloudConsolePreview.vue.
 *
 * The composite search runs here, against seven invented listings, by the same
 * rule as the console's index (src/talent_index.rs): a person appears when at
 * least one requested skill clears both bars, every other requested skill is a
 * gap, most requirements met first. Skill chips, the filter box, the Bloom
 * scale, the cluster slider, saved searches, Save search and the compare
 * selection all work locally; Access, Add to candidates and Compare against a
 * role would leave the screen and are inert.
 *
 * Deliberate differences from the console:
 *  - It opens on a three-skill query with one person selected for comparison,
 *    and with two saved searches, rather than on a single skill and an empty
 *    device, so every row state (shared and published, both kinds of gap, an
 *    unnamed listing, a selected row) and the compare tray show at once.
 *  - "Searching" lasts a fixed moment instead of a network round trip, and the
 *    recent-searches table does not grow as you search (that log is server
 *    state).
 *  - Hovering a skill chip or the remove button shows the hover each rule
 *    declares; in the console the global `button:hover` outranks both and
 *    paints them solid indigo.
 *  - "organisation" is spelled "organization"; "Bloom’s" takes a curly
 *    apostrophe. No entrance stagger animation.
 */
interface SavedTalentSearch { id: string, name: string, skills: string[], minBloom: number, minClusters: number }
interface SkillEntry { skillId: string, skill: string | null, bloomLevel: number | null, bloomName?: string, level: number | null, issuerClusters?: number }
interface TalentMatch { did: string, name: string | null, hits: SkillEntry[], gaps: SkillEntry[], sharedWithYouAt?: string }
interface Query { skills: string[], minBloom: number, minClusters: number }
/** Bloom rank 0-5, score band 1-5, independent issuer clusters. */
type Held = readonly [bloom: number, level: number, clusters: number]
interface Listing { did: string, name: string | null, sharedWithYouAt?: string, skills: Record<string, Held> }

/** The taxonomy, in the order /api/taxonomy returns it. */
const TAXONOMY: [string, string][] = [
  ['skill_javascript', 'JavaScript'], ['skill_typescript', 'TypeScript'], ['skill_accessibility', 'Accessibility'],
  ['skill_react', 'React'], ['skill_python', 'Python'], ['skill_sql', 'SQL'], ['skill_rust', 'Rust'],
  ['skill_postgresql', 'PostgreSQL'], ['skill_go', 'Go'], ['skill_kubernetes', 'Kubernetes'],
  ['skill_distributed_systems', 'Distributed systems'], ['skill_applied_cryptography', 'Applied cryptography'],
  ['skill_threat_modeling', 'Threat modeling'], ['skill_statistics', 'Statistics'], ['skill_machine_learning', 'Machine learning'],
  ['skill_data_modeling', 'Data modeling'], ['skill_testing', 'Software testing'], ['skill_technical_writing', 'Technical writing'],
  ['skill_api_design', 'API design'], ['skill_observability', 'Observability'], ['skill_incident_response', 'Incident response'],
  ['skill_linux', 'Linux'], ['skill_networking', 'Networking'], ['skill_product_discovery', 'Product discovery'],
]
const SKILLS = TAXONOMY.map(([id]) => id)
const skillNames: Record<string, string> = Object.fromEntries(TAXONOMY)

/** Seven current, consented listings: what each person publishes about themselves. */
const LISTINGS: Listing[] = [
  {
    did: 'did:key:z6MkQ3DfhScEH1sw6PLmt7D7gKWyFgzxegaqeYnW7Hzszf9f', name: 'Amara Okafor', sharedWithYouAt: '3 days ago',
    skills: { skill_javascript: [3, 4, 2], skill_typescript: [4, 4, 2], skill_accessibility: [2, 3, 1], skill_react: [3, 4, 2], skill_python: [2, 3, 1], skill_sql: [2, 3, 1] },
  },
  {
    did: 'did:key:z6MkQcBMiu8i9NVM6gDQ46Fdxm96m7g6DMjDZmqqs6n4nyP6', name: 'Carol Chen',
    skills: { skill_javascript: [4, 5, 3], skill_typescript: [3, 4, 1], skill_python: [2, 3, 1], skill_rust: [3, 3, 1], skill_postgresql: [3, 4, 2], skill_sql: [3, 4, 2] },
  },
  {
    did: 'did:key:z6MkJncpFWLvogwNdS4A3QjfJvnoFPbd1kRHZJ83KRPA7V8K', name: 'Tomás Herrera',
    skills: { skill_javascript: [2, 3, 1], skill_accessibility: [1, 2, 1], skill_python: [3, 3, 1], skill_sql: [2, 3, 1], skill_testing: [3, 4, 2] },
  },
  {
    did: 'did:key:z6MkTBXNLTCoDsngMLjf6nn1NyaAW9i1gwxKvyWShduV9Fw8', name: null,
    skills: { skill_javascript: [5, 4, 2], skill_typescript: [2, 3, 0], skill_rust: [3, 3, 1], skill_postgresql: [3, 3, 1], skill_go: [3, 4, 2], skill_sql: [2, 3, 1], skill_kubernetes: [2, 2, 1] },
  },
  {
    did: 'did:key:z6MkbTC8e4crfZ8E6712Z7T3u9L7zk1SqBCvyUkcqfgMn9Ny', name: 'Priya Raman', sharedWithYouAt: '12 days ago',
    skills: { skill_rust: [4, 5, 2], skill_distributed_systems: [4, 4, 1], skill_postgresql: [3, 4, 2], skill_go: [2, 3, 1], skill_typescript: [0, 2, 1], skill_applied_cryptography: [3, 3, 1], skill_threat_modeling: [3, 4, 2], skill_sql: [3, 3, 1] },
  },
  {
    did: 'did:key:z6Mk944K3vuCFLntd5QmYCDworruAHjM2qncWmhqhF5BivP8', name: 'Sofia Lindqvist',
    skills: { skill_python: [4, 5, 3], skill_sql: [3, 4, 2], skill_statistics: [3, 4, 2], skill_machine_learning: [2, 3, 1], skill_data_modeling: [3, 3, 1], skill_postgresql: [2, 3, 1] },
  },
  {
    did: 'did:key:z6Mk8MeqoE72BVbJYzfXsv5zDCz4P25gvoj4cVCt4o92NVga', name: 'Niaj Nasser',
    skills: { skill_react: [2, 3, 1], skill_javascript: [2, 4, 2], skill_typescript: [2, 3, 1], skill_accessibility: [3, 4, 2], skill_technical_writing: [2, 3, 1], skill_sql: [1, 2, 1] },
  },
]

/** What this organization searched for before (the log records the query, not the results). */
const PAST = [
  { skill: 'skill_rust', minBloomName: 'analyze', hits: 3, at: '2 hours ago' },
  { skill: 'skill_python', minBloomName: 'apply', hits: 4, at: '5 hours ago' },
  { skill: 'skill_javascript', minBloomName: 'apply', hits: 5, at: 'yesterday' },
  { skill: 'skill_distributed_systems', minBloomName: 'evaluate', hits: 1, at: '2 days ago' },
  { skill: 'skill_applied_cryptography', minBloomName: 'evaluate', hits: 0, at: '3 days ago' },
  { skill: 'skill_postgresql', minBloomName: 'analyze', hits: 3, at: '6 days ago' },
  { skill: 'skill_accessibility', minBloomName: 'apply', hits: 2, at: '9 days ago' },
  { skill: 'skill_sql', minBloomName: 'remember', hits: 7, at: '13 days ago' },
]

const BLOOM_NAMES = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create']

/** BloomScale.vue's six levels, weakest first. Index is the rank on the wire. */
const LEVELS = [
  { name: 'remember', gloss: 'Recall facts, terms, and definitions.', example: 'Names the parts of the system.' },
  { name: 'understand', gloss: 'Explain an idea in their own words.', example: 'Describes why the system is built this way.' },
  { name: 'apply', gloss: 'Use it in a familiar situation.', example: 'Ships a feature in an established codebase.' },
  { name: 'analyze', gloss: 'Break a problem apart and find why it behaves as it does.', example: 'Debugs a production incident nobody has seen before.' },
  { name: 'evaluate', gloss: 'Judge between approaches and defend the choice.', example: 'Chooses the data store, and can say what it costs.' },
  { name: 'create', gloss: 'Design something new from the parts.', example: 'Designs the service other teams will build against.' },
]

const skillFilter = ref('')
const selected = ref<string[]>(['skill_javascript', 'skill_typescript', 'skill_accessibility'])
const minBloom = ref(2)
const minClusters = ref(1)
const query = ref<Query | null>({ skills: [...selected.value], minBloom: minBloom.value, minClusters: minClusters.value })
const busy = ref(false)
const saved = ref<SavedTalentSearch[]>([
  { id: 'saved-2', name: 'Rust + Distributed systems', skills: ['skill_rust', 'skill_distributed_systems'], minBloom: 3, minClusters: 1 },
  { id: 'saved-1', name: 'Python + SQL', skills: ['skill_python', 'skill_sql'], minBloom: 2, minClusters: 2 },
])
const comparing = ref<string[]>(['did:key:z6MkQ3DfhScEH1sw6PLmt7D7gKWyFgzxegaqeYnW7Hzszf9f'])
const openLevel = ref<number | null>(null)
let runTimer: ReturnType<typeof setTimeout> | undefined
let searchTimer: ReturnType<typeof setTimeout> | undefined

const visibleSkills = computed(() => [
  ...selected.value,
  ...SKILLS.filter(s => !selected.value.includes(s) && skillLabel(s).toLowerCase().includes(skillFilter.value.toLowerCase()))
    .slice(0, skillFilter.value ? 30 : 11),
])
const currentLevel = computed(() => LEVELS[minBloom.value] ?? LEVELS[2])

function skillLabel(skill: string | null): string {
  if (!skill) return 'Unknown capability'
  const named = skillNames[skill]
  if (named) return named
  return skill.replace(/^skill_/, '').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

/** The index's rule: anyone holding a requested skill, near misses kept as gaps. */
function search(q: Query): TalentMatch[] {
  const wanted = [...q.skills].sort()
  const found: TalentMatch[] = []
  for (const listing of LISTINGS) {
    const hits: SkillEntry[] = []
    const gaps: SkillEntry[] = []
    for (const id of wanted) {
      const held = listing.skills[id]
      if (!held) continue
      const [bloom, level, clusters] = held
      const entry: SkillEntry = { skillId: id, skill: skillNames[id] ?? null, bloomLevel: bloom, bloomName: LEVELS[bloom]?.name, level, issuerClusters: clusters }
      if (bloom >= q.minBloom && clusters >= q.minClusters) hits.push(entry)
      else gaps.push(entry)
    }
    if (!hits.length) continue
    for (const id of wanted) {
      if (!listing.skills[id]) gaps.push({ skillId: id, skill: null, bloomLevel: null, level: null })
    }
    found.push({ did: listing.did, name: listing.name, hits, gaps, sharedWithYouAt: listing.sharedWithYouAt })
  }
  return found.sort((a, b) => b.hits.length - a.hits.length || (a.did < b.did ? -1 : a.did > b.did ? 1 : 0))
}

const matches = computed(() => (query.value ? search(query.value) : []))

/** How deep the matched pool is at each Bloom level: every hit, not every person. */
const supply = computed(() => {
  const buckets = [0, 0, 0, 0, 0, 0]
  for (const m of matches.value) {
    for (const h of m.hits) {
      const rank = h.bloomLevel ?? 0
      if (rank >= 0 && rank < 6) buckets[rank] = (buckets[rank] ?? 0) + 1
    }
  }
  return buckets
})

/* Chart.vue, as a bar chart 96px tall. */
const CW = 600
const CH = 96
const PAD = { top: 14, right: 8, bottom: 18, left: 8 }
const chartMax = computed(() => Math.max(1, ...supply.value))
const chartTop = computed(() => Math.max(...supply.value))
const chartPeak = computed(() => Math.max(0, supply.value.indexOf(chartTop.value)))
const barWidth = Math.max(2, ((CW - PAD.left - PAD.right) / 6) * 0.62)
function chartX(i: number) {
  return PAD.left + ((CW - PAD.left - PAD.right) / 6) * (i + 0.5)
}
function chartY(v: number) {
  return PAD.top + (CH - PAD.top - PAD.bottom) * (1 - v / chartMax.value)
}
const chartZero = computed(() => chartY(0))
function matchCount(n: number) {
  return `${n} ${n === 1 ? 'match' : 'matches'}`
}

function initials(name: string | null, did: string) {
  if (!name) return did.replace('did:key:z6Mk', '').slice(0, 2).toUpperCase()
  return name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()
}

function run() {
  if (searchTimer !== undefined) clearTimeout(searchTimer)
  if (!selected.value.length) {
    query.value = null
    busy.value = false
    return
  }
  const next: Query = { skills: [...selected.value], minBloom: minBloom.value, minClusters: minClusters.value }
  busy.value = true
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    query.value = next
    busy.value = false
  }, 260)
}

function scheduleRun() {
  if (runTimer !== undefined) clearTimeout(runTimer)
  runTimer = setTimeout(() => {
    runTimer = undefined
    run()
  }, 180)
}

function toggle(skill: string) {
  const i = selected.value.indexOf(skill)
  if (i > -1) selected.value.splice(i, 1)
  else selected.value.push(skill)
  scheduleRun()
}

function setLevel(i: number) {
  minBloom.value = i
  scheduleRun()
}

function saveSearch() {
  if (!selected.value.length) return
  const item: SavedTalentSearch = {
    id: `${Date.now()}`,
    name: selected.value.map(skillLabel).join(' + '),
    skills: [...selected.value],
    minBloom: minBloom.value,
    minClusters: minClusters.value,
  }
  saved.value = [item, ...saved.value].slice(0, 6)
}

function applySaved(item: SavedTalentSearch) {
  selected.value = [...item.skills]
  minBloom.value = item.minBloom
  minClusters.value = item.minClusters
  run()
}

function removeSaved(id: string) {
  saved.value = saved.value.filter(item => item.id !== id)
}

function toggleCompare(did: string) {
  if (comparing.value.includes(did)) comparing.value = comparing.value.filter(item => item !== did)
  else if (comparing.value.length < 3) comparing.value = [...comparing.value, did]
}

onBeforeUnmount(() => {
  if (runTimer !== undefined) clearTimeout(runTimer)
  if (searchTimer !== undefined) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head cc-page-head-actions">
      <div>
        <p class="cc-eyebrow">Consented talent discovery</p>
        <h1>Talent</h1>
        <p class="cc-lede">Find people by demonstrated capability, understand why they matched, and compare evidence without turning a signature into a verdict.</p>
      </div>
      <div class="cc-actions">
        <span class="cc-btn ghost">Access</span>
        <button type="button" class="cc-btn" :disabled="!selected.length" @click="saveSearch">Save search</button>
      </div>
    </header>

    <section v-if="saved.length" aria-labelledby="cc-talent-saved-heading">
      <div class="cc-section-head"><div><h2 id="cc-talent-saved-heading">Saved searches</h2><p class="cc-sub">Reusable on this device; results are always queried fresh.</p></div></div>
      <div class="cc-talent-saved-list">
        <div v-for="item in saved" :key="item.id" class="cc-card cc-talent-saved">
          <button type="button" class="cc-talent-saved-open" @click="applySaved(item)">
            <strong>{{ item.name }}</strong><span>{{ BLOOM_NAMES[item.minBloom] }}+ · {{ item.minClusters }} issuer cluster{{ item.minClusters === 1 ? '' : 's' }}</span>
          </button>
          <button type="button" class="cc-talent-icon-btn" :aria-label="`Remove saved search ${item.name}`" @click="removeSaved(item.id)">×</button>
        </div>
      </div>
    </section>

    <section>
      <div class="cc-panel cc-talent-panel">
        <div class="cc-panel-top">
          <span class="cc-dot" />
          <b>Composite skill query</b>
          <span class="cc-panel-tag">{{ busy ? 'SEARCHING' : 'LIVE INDEX' }}</span>
        </div>

        <div class="cc-panel-body">
          <p class="cc-talent-lbl">Required skills</p>
          <input v-model="skillFilter" class="cc-talent-raw-input" aria-label="Filter skills" placeholder="Filter skills…">
          <div class="cc-talent-chips">
            <button
              v-for="s in visibleSkills"
              :key="s"
              type="button"
              class="cc-talent-chip"
              :class="{ on: selected.includes(s) }"
              :aria-pressed="selected.includes(s)"
              @click="toggle(s)"
            >
              {{ skillLabel(s) }}
            </button>
          </div>

          <div class="cc-talent-controls">
            <div>
              <p class="cc-talent-lbl">
                Minimum cognitive level
                <span class="cc-talent-axis">Bloom’s taxonomy</span>
              </p>
              <div class="cc-talent-bloom-seg">
                <button
                  v-for="(l, i) in LEVELS"
                  :key="l.name"
                  type="button"
                  :class="{ on: minBloom === i, above: i > minBloom }"
                  :aria-pressed="minBloom === i"
                  :aria-describedby="`cc-talent-bloom-${i}`"
                  @click="setLevel(i)"
                  @mouseenter="openLevel = i"
                  @mouseleave="openLevel = null"
                  @focus="openLevel = i"
                  @blur="openLevel = null"
                >
                  {{ l.name }}
                  <span v-if="openLevel === i" :id="`cc-talent-bloom-${i}`" role="tooltip" class="cc-talent-pop">
                    <b>{{ l.name }}</b>
                    <span>{{ l.gloss }}</span>
                    <em>{{ l.example }}</em>
                  </span>
                </button>
              </div>
              <p class="cc-talent-chosen"><strong>{{ currentLevel?.name }}</strong> — {{ currentLevel?.gloss }}</p>
            </div>
            <div>
              <p class="cc-talent-lbl">Minimum issuer clusters</p>
              <div class="cc-talent-range">
                <input
                  v-model.number="minClusters"
                  type="range"
                  min="0"
                  max="4"
                  step="1"
                  aria-label="Minimum issuer clusters"
                  @change="scheduleRun"
                >
                <output>{{ minClusters }}</output>
              </div>
            </div>
          </div>

          <div v-if="matches.length">
            <p class="cc-talent-lbl">Depth of the matched pool, by level</p>
            <div class="cc-chart">
              <svg :viewBox="`0 0 ${CW} ${CH}`" :style="{ height: `${CH}px` }" preserveAspectRatio="none" role="img" :aria-label="`Chart, peak ${matchCount(chartTop)}`">
                <line :x1="PAD.left" :x2="CW - PAD.right" :y1="chartZero" :y2="chartZero" class="cc-chart-axis" />
                <rect
                  v-for="(v, i) in supply"
                  :key="i"
                  :x="chartX(i) - barWidth / 2"
                  :y="Math.min(chartY(v), chartZero)"
                  :width="barWidth"
                  :height="Math.max(1, Math.abs(chartZero - chartY(v)))"
                  rx="1.5"
                  class="cc-chart-bar"
                  :class="{ peak: i === chartPeak }"
                />
              </svg>
              <div class="cc-chart-ticks">
                <span v-for="(l, i) in BLOOM_NAMES" :key="l" class="shown" :style="{ left: `${(chartX(i) / CW) * 100}%` }">{{ l }}</span>
              </div>
              <p class="cc-talent-peak">Peak {{ matchCount(chartTop) }}</p>
            </div>
          </div>

          <div class="cc-talent-count">
            <b>{{ matches.length }}</b>
            <span>{{ matches.length === 1 ? 'person matches' : 'people match' }}</span>
          </div>

          <p v-if="!selected.length" class="cc-talent-empty">Pick at least one required skill.</p>
          <p v-else-if="!matches.length" class="cc-talent-empty">
            Nobody clears that bar. Lower the level, or ask for fewer issuer clusters.
          </p>

          <div v-for="m in matches" :key="m.did" class="cc-talent-cand" :class="{ selected: comparing.includes(m.did) }">
            <span class="cc-talent-av">{{ initials(m.name, m.did) }}</span>
            <span class="cc-talent-cand-body">
              <span class="cc-talent-nm">{{ m.name ?? 'Unnamed' }}</span>
              <span class="cc-talent-why">
                Matched
                <template v-for="(h, i) in m.hits" :key="h.skillId">
                  <template v-if="i > 0"> · </template>{{ skillLabel(h.skill ?? h.skillId) }} at
                  <em>{{ h.bloomName }}</em>
                  ({{ h.issuerClusters }} cluster{{ h.issuerClusters === 1 ? '' : 's' }})
                </template>
              </span>
              <span class="cc-talent-prov">
                <template v-if="m.sharedWithYouAt">
                  <span class="cc-pill ok">shared with you</span>
                  {{ m.sharedWithYouAt }} — in answer to a request, kept for
                  you to re-check
                </template>
                <template v-else>
                  <span class="cc-pill cc-talent-gone">published by the candidate</span>
                  nothing here has been checked against an issuer
                </template>
              </span>
              <span v-if="m.gaps.length" class="cc-talent-gap">
                Gap:
                <template v-for="(g, i) in m.gaps" :key="g.skillId">
                  <template v-if="i > 0"> · </template>
                  <template v-if="g.level === null">{{ skillLabel(g.skill ?? g.skillId) }} — no credential</template>
                  <template v-else>
                    {{ skillLabel(g.skill ?? g.skillId) }} only at {{ g.bloomName }} ({{ g.issuerClusters }} cluster{{
                      g.issuerClusters === 1 ? '' : 's'
                    }})
                  </template>
                </template>
              </span>
            </span>
            <span class="cc-talent-cr">
              <span class="cc-talent-small">Add to candidates</span>
              <b>{{ m.hits.length }}/{{ selected.length }}</b>
              <span class="cc-talent-met">met</span>
              <button
                type="button"
                class="cc-talent-small ghost cc-talent-compare"
                :aria-label="`${comparing.includes(m.did) ? 'Remove' : 'Add'} ${m.name ?? 'unnamed person'} ${comparing.includes(m.did) ? 'from' : 'to'} comparison`"
                :aria-pressed="comparing.includes(m.did)"
                :disabled="!comparing.includes(m.did) && comparing.length >= 3"
                @click="toggleCompare(m.did)"
              >
                {{ comparing.includes(m.did) ? 'Selected' : 'Compare' }}
              </button>
            </span>
          </div>

          <div v-if="comparing.length" class="cc-talent-tray" aria-live="polite">
            <span><strong>{{ comparing.length }}</strong> of 3 people selected</span>
            <div class="cc-talent-tray-actions">
              <button type="button" class="cc-btn ghost" @click="comparing = []">Clear</button>
              <span class="cc-btn">Compare against a role</span>
            </div>
          </div>
        </div>
      </div>

      <div class="cc-talent-note">
        <strong>Two axes, not one.</strong> The Bloom level is <em>what kind of thinking</em>
        has been evidenced — recalling a fact and designing a system are not the same
        capability at different strengths. Issuer clusters count <em>how independently</em>
        the claim is backed: separate sources rather than one source repeating itself.
      </div>

      <div class="cc-talent-note">
        <strong>These numbers are what each candidate publishes about themselves.</strong>
        A listing is signed with their own key, so it cannot be altered or written by
        anyone else — and that is all a signature proves. Nothing on this screen has been
        checked against the issuers behind it, and a listing is a reason to ask rather than
        an answer. Request access to have someone grant you the skills you care about,
        on their terms; they can keep it in sync or take it back.
      </div>
    </section>

    <section>
      <div class="cc-section-head">
        <div>
          <h2>Your recent searches</h2>
          <p class="cc-sub">What this organization looked for.</p>
        </div>
      </div>

      <div class="cc-talent-table-wrap">
        <table class="cc-talent-table">
          <tbody>
            <tr v-for="(p, i) in PAST.slice(0, 8)" :key="i">
              <td>{{ skillLabel(p.skill) }}</td>
              <td class="cc-muted">{{ p.minBloomName }} or above</td>
              <td class="right cc-num">{{ p.hits }} matched</td>
              <td class="right cc-muted">{{ p.at }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="cc-talent-note">
        The query is recorded, not the results. Which listings came back would build a file
        on people this organization never contacted — the reason to log a search is
        accountability for the searching, not surveillance of the searched.
      </div>
    </section>
  </div>
</template>

<style scoped>
/* The console's sizes (styles.css "Panels" block, BloomScale.vue, Chart.vue),
   in its units. Buttons restate the console's `button` base because the
   shell's `.cloud-console button { font: inherit; color: inherit }` would
   otherwise flatten them. */

/* `button` / `button.ghost` / `button:disabled`, for the shell's .cc-btn on a real button. */
button.cc-btn { color: var(--cc-primary-fg); font-size: 0.875rem; font-weight: 600; line-height: 1.2; transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease; }
button.cc-btn:hover:not(:disabled) { background: var(--cc-primary-hover); border-color: transparent; }
button.cc-btn.ghost { color: var(--cc-fg); }
button.cc-btn.ghost:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent); background: var(--cc-card);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14);
}
button.cc-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }

/* ── Saved searches ── */
.cc-talent-saved-list { display: flex; flex-wrap: wrap; gap: 0.55rem; }
.cc-talent-saved { display: flex; align-items: center; gap: 0.25rem; padding: 0.2rem; }
.cc-talent-saved-open {
  display: block; padding: 0.45rem 0.65rem; border: 0; border-radius: var(--cc-r); background: transparent;
  box-shadow: none; color: var(--cc-fg); font-size: 0.875rem; font-weight: 600; line-height: 1.2; text-align: left;
}
.cc-talent-saved-open:hover { background: var(--cc-well); }
.cc-talent-saved-open strong, .cc-talent-saved-open span { display: block; }
.cc-talent-saved-open strong { max-width: 18rem; overflow: hidden; font-size: 0.76rem; text-overflow: ellipsis; white-space: nowrap; }
.cc-talent-saved-open span { margin-top: 0.1rem; color: var(--cc-muted-fg); font-size: 0.65rem; }
/* `.icon-btn` over the console's `button` base, which leaves its shadow and type. */
.cc-talent-icon-btn {
  display: grid; place-items: center; padding: 0.35rem; border: 0; border-radius: var(--cc-r-sm); background: none;
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  color: var(--cc-muted-fg); font-size: 0.875rem; font-weight: 600; line-height: 0;
}
.cc-talent-icon-btn:hover { background: color-mix(in srgb, var(--cc-fg) 6%, transparent); color: var(--cc-fg); }

/* ── Panel ── */
.cc-talent-panel { container: cc-talent-panel / inline-size; }
.cc-talent-lbl { margin: 0 0 8px; color: var(--cc-muted-fg); font-size: 11px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; }
/* The console gives this box no type, so no stylesheet rule matches it: it is the browser's own field. */
.cc-talent-raw-input { all: revert; }
.cc-talent-raw-input::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-talent-raw-input:focus { border-color: var(--cc-primary); outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0; }
.cc-talent-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 16px; }
.cc-talent-chip {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 5px 11px;
  border: 1px solid var(--cc-border); border-radius: 999px; background: transparent; color: var(--cc-muted-fg);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  font-family: var(--font-mono); font-size: 11.5px; font-weight: 600; line-height: 1.2;
  transition: border-color 150ms, color 150ms, background 150ms;
}
.cc-talent-chip:hover { border-color: color-mix(in srgb, var(--cc-primary) 50%, transparent); background: transparent; color: var(--cc-fg); }
.cc-talent-chip.on { border-color: color-mix(in srgb, var(--cc-primary) 45%, transparent); background: color-mix(in srgb, var(--cc-primary) 13%, transparent); color: var(--cc-primary); }
.cc-talent-controls { display: grid; gap: 14px; margin-bottom: 16px; }
@container cc-talent-panel (min-width: 560px) {
  .cc-talent-controls { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
}

/* ── Bloom scale (BloomScale.vue) ── */
.cc-talent-axis { float: inline-end; font-weight: 500; letter-spacing: 0.04em; text-transform: none; opacity: 0.7; }
.cc-talent-bloom-seg {
  position: relative; display: flex; gap: 2px; min-width: 0; padding: 3px; overflow: visible;
  border: 1px solid var(--cc-hairline); border-radius: 11px; background: var(--cc-well);
}
.cc-talent-bloom-seg button {
  position: relative; display: grid; flex: 1; place-items: center; min-width: 0; padding: 6px 4px;
  border: 0; border-radius: 8px; background: transparent; box-shadow: none; color: var(--cc-muted-fg);
  font-size: 11.5px; font-weight: 550; line-height: 1.25; text-align: center; text-transform: capitalize;
  transition: background 130ms ease, color 130ms ease, box-shadow 130ms ease;
}
.cc-talent-bloom-seg button:hover:not(.on) { background: color-mix(in srgb, var(--cc-fg) 5%, transparent); color: var(--cc-fg); }
.cc-talent-bloom-seg button.above { background: color-mix(in srgb, var(--cc-primary) 7%, transparent); color: color-mix(in srgb, var(--cc-primary) 78%, var(--cc-muted-fg)); }
.cc-talent-bloom-seg button.on {
  background: linear-gradient(180deg, var(--cc-primary) 0%, var(--cc-primary-hover) 100%); color: var(--cc-primary-fg);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.35); font-weight: 620;
}
.cc-talent-bloom-seg button:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 2px; }
.cc-talent-pop {
  position: absolute; z-index: 20; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%);
  display: flex; flex-direction: column; gap: 0.25rem; width: 15rem; padding: 0.6rem 0.7rem;
  border: 1px solid var(--cc-border); border-radius: var(--cc-r); background: var(--cc-card); box-shadow: var(--cc-shadow);
  text-align: start; white-space: normal; pointer-events: none;
}
.cc-talent-pop b { color: var(--cc-primary); font-size: 0.78rem; text-transform: capitalize; }
.cc-talent-pop span { color: var(--cc-fg); font-size: 0.76rem; line-height: 1.45; }
.cc-talent-pop em { padding-top: 0.3rem; border-top: 1px solid var(--cc-hairline); color: var(--cc-muted-fg); font-size: 0.72rem; font-style: normal; }
.cc-talent-chosen { margin: 0.5rem 0 0; color: var(--cc-muted-fg); font-size: 0.78rem; }
.cc-talent-chosen strong { color: var(--cc-primary); text-transform: capitalize; }

/* ── Issuer clusters ── */
.cc-talent-range { display: flex; align-items: center; gap: 10px; }
.cc-talent-range input { all: revert; flex: 1; width: auto; padding: 0; border: 0; background: transparent; accent-color: var(--cc-primary); }
.cc-talent-range output { min-width: 3.2ch; font-family: var(--font-mono); font-size: 12px; font-weight: 600; }

/* ── Supply chart (Chart.vue) ── */
.cc-talent-peak { margin: 0.35rem 0 0; color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 0.66rem; letter-spacing: 0.05em; text-transform: uppercase; }

/* ── Count and results ── */
.cc-talent-count { display: flex; align-items: baseline; gap: 8px; margin-bottom: 12px; padding-top: 14px; border-top: 1px solid var(--cc-border); }
.cc-talent-count b { color: var(--cc-primary); font-family: var(--font-mono); font-size: 22px; font-variant-numeric: tabular-nums; font-weight: 700; letter-spacing: -0.03em; }
.cc-talent-count span { color: var(--cc-muted-fg); font-size: 12.5px; }
.cc-talent-empty { margin: 0; padding: 20px 0; color: var(--cc-muted-fg); font-size: 13px; text-align: center; }
.cc-talent-cand { display: flex; gap: 11px; padding: 11px 0; border-top: 1px solid var(--cc-border); }
.cc-talent-cand.selected { margin-inline: -0.45rem; padding-inline: 0.45rem; border-radius: var(--cc-r); background: var(--cc-accent-wash); }
.cc-talent-av {
  display: grid; place-items: center; width: 32px; height: 32px; flex: none; border-radius: 8px;
  background: color-mix(in srgb, var(--cc-primary) 14%, transparent); color: var(--cc-primary); font-size: 11.5px; font-weight: 700;
}
.cc-talent-cand-body { min-width: 0; flex: 1; }
.cc-talent-nm { display: block; font-size: 13.5px; font-weight: 600; letter-spacing: -0.01em; }
.cc-talent-why { display: block; margin-top: 2px; color: var(--cc-muted-fg); font-size: 11.5px; line-height: 1.45; }
.cc-talent-why em { color: var(--cc-primary); font-family: var(--font-mono); font-style: normal; font-weight: 600; }
.cc-talent-prov { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; color: var(--cc-muted-fg); font-size: 11px; line-height: 1.45; }
.cc-pill.cc-talent-gone { border-color: var(--cc-border); background: var(--cc-muted); color: var(--cc-muted-fg); }
.cc-talent-gap { display: block; margin-top: 3px; color: var(--cc-warn); font-size: 11px; line-height: 1.45; }
.cc-talent-cr { flex: none; margin-inline-start: auto; text-align: end; }
.cc-talent-cr b { display: block; font-family: var(--font-mono); font-size: 12.5px; font-weight: 700; }
.cc-talent-met { color: var(--cc-muted-fg); font-size: 10px; letter-spacing: 0.07em; text-transform: uppercase; }
/* `button.small`, and `button.ghost.small` for Compare. */
.cc-talent-small {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; margin-inline-start: 0.4rem;
  padding: 0.16rem 0.6rem; border: 1px solid transparent; border-radius: 999px;
  background: linear-gradient(180deg, var(--cc-primary) 0%, var(--cc-primary-hover) 100%); color: var(--cc-primary-fg);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  font-size: 0.73rem; font-weight: 600; line-height: 1.2; vertical-align: baseline;
  transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease;
}
.cc-talent-small.ghost { border-color: var(--cc-hairline); background: var(--cc-card); color: var(--cc-fg); box-shadow: 0 1px 2px rgb(15 27 61 / 0.05), 0 3px 10px rgb(15 27 61 / 0.05); }
.cc-talent-small.ghost:hover:not(:disabled) { border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent); box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14); }
.cc-talent-small:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
.cc-talent-compare { margin: 0.45rem 0 0; }
.cc-talent-compare[aria-pressed='true'] { border-color: color-mix(in srgb, var(--cc-primary) 40%, var(--cc-border)); color: var(--cc-primary); }
.cc-talent-tray {
  position: sticky; z-index: 5; bottom: 0.8rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem;
  margin-top: 0.75rem; padding: 0.7rem 0.85rem; border: 1px solid color-mix(in srgb, var(--cc-primary) 35%, var(--cc-border));
  border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); font-size: 0.78rem;
}
.cc-talent-tray-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; }

/* ── Notes and the search log ── */
.cc-talent-note {
  max-width: 44rem; margin: 1.15rem 0 0; padding: 0.7rem 1rem;
  border-left: 2px solid color-mix(in srgb, var(--cc-primary) 45%, transparent); border-radius: 0 var(--cc-r) var(--cc-r) 0;
  background: color-mix(in srgb, var(--cc-primary) 4%, transparent); color: var(--cc-muted-fg); font-size: 0.87rem; line-height: 1.6;
}
.cc-talent-note strong { color: var(--cc-fg); font-weight: 600; }
.cc-talent-table-wrap { overflow-x: auto; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-talent-table { width: 100%; border-collapse: collapse; }
.cc-talent-table td { padding: 0.78rem 1rem; border-bottom: 1px solid var(--cc-hairline); line-height: 1.45; text-align: left; vertical-align: middle; }
.cc-talent-table tr:last-child td { border-bottom: 0; }
.cc-talent-table td.right { text-align: right; }

/* ── The console's breakpoints ── */
@container cc (max-width: 900px) {
  .cc-talent-table td { padding-top: 0.7rem; padding-bottom: 0.7rem; }
}
@container cc (max-width: 680px) {
  .cc-talent-tray { flex-direction: column; align-items: stretch; }
}
</style>
