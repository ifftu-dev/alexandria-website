<script setup lang="ts">
/**
 * Replica of the Alexandria Cloud console.
 *
 * Rebuilt from the console's own markup and stylesheet (`web/src/App.vue`,
 * `views/HiringView.vue`, `views/OverviewView.vue` and `styles.css` in the
 * Cloud repository): the same sidebar, section bar, Hiring overview and Today
 * inbox, at the same sizes, in the console's own light and dark palettes. The
 * palettes live in assets/css/main.css because they key off `.dark` on <html>,
 * so the replica follows the site's theme the way the app replica does.
 *
 * Deliberate differences from the console, all of them about data or copy:
 *  - Figures follow the development seed, except role coverage, which shows a
 *    representative spread instead of the seed's stale-taxonomy zeros.
 *  - The "candidates cannot be contacted yet" banner is left out; it only shows
 *    until an organization proves its domain.
 *  - Copy uses American spelling, where the console currently says
 *    "organisation", "Programme pulse" and "Threat modelling".
 *
 * Breakpoints are container queries on the replica rather than media queries,
 * so it lays out as the console would in a window of the same width. Wider
 * than 900px, the console is laid out at least 1180px wide (its desktop
 * layout, as on a laptop) and scaled down with stepped `zoom` to fit: pure CSS,
 * so the prerendered page does not reflow on hydration. Narrower, it is the
 * console's own mobile layout at full size.
 */
type Screen = 'hiring' | 'today'

const screen = ref<Screen>('hiring')
const navOpen = ref(false)
const note = ref('')
const body = ref<HTMLElement | null>(null)
let noteTimer: ReturnType<typeof setTimeout> | undefined

const { setTheme } = useTheme()

const ICONS: Record<string, string> = {
  inbox: 'M4 5h16v14H4zM4 14h4l2 3h4l2-3h4',
  overview: 'M3 3h7v7H3zM14 3h7v4h-7zM14 11h7v10h-7zM3 14h7v7H3z',
  hiring: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16M10 12v2h4v-2',
  runs: 'M4 6h16M4 12h16M4 18h10',
  candidates: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M18 8v6M21 11h-6',
  reviews: 'M12 3l8 4v5c0 4.4-3.4 8.2-8 9-4.6-.8-8-4.6-8-9V7z',
  audit: 'M6 4v16M6 6h5a3 3 0 0 1 0 6H6M6 14h7a3 3 0 0 1 0 6H6',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  exit: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  chain: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  help: 'M9.4 9a3 3 0 1 1 4.2 2.75c-1 .45-1.6 1-1.6 2.25M12 18h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20',
}

const NAV: { id: string, icon: string, label: string, screen?: Screen, badge?: number }[] = [
  { id: 'hiring', icon: 'hiring', label: 'Hiring', screen: 'hiring' },
  { id: 'today', icon: 'inbox', label: 'Today', screen: 'today' },
  { id: 'talent', icon: 'search', label: 'Talent' },
  { id: 'runs', icon: 'runs', label: 'Assessments' },
  { id: 'reviews', icon: 'reviews', label: 'Integrity', badge: 4 },
  { id: 'candidates', icon: 'candidates', label: 'People' },
  { id: 'governance', icon: 'audit', label: 'Governance' },
  { id: 'operations', icon: 'overview', label: 'Operations' },
]

const SECTION = ['Overview', 'Role requirements', 'Compare evidence', 'Access', 'Interviews and offers']

const METRICS = [
  { k: 'Active roles', n: '4', s: 'skill-mapped missions' },
  { k: 'Discoverable talent', n: '7', s: 'current consented listings' },
  { k: 'Evidence in motion', n: '14', s: '0 requested · 14 assessed' },
  { k: 'Integrity questions', n: '4', s: 'awaiting human rationale', attention: true },
  { k: 'Recorded hires', n: '4', s: 'reported placement outcomes' },
]

const LOOP = [
  ['Define', 'Human-set skill bars'],
  ['Discover', 'Consented graph search'],
  ['Ask', 'Holder grants access'],
  ['Assess', 'Structured demonstrations'],
  ['Review', 'Resolve Sentinel questions'],
  ['Interview', 'Signed invitations and offers'],
  ['Record', 'Report the hiring outcome'],
] as const

const ACTIONS = [
  { icon: 'reviews', title: 'Resolve integrity questions', detail: 'Review released evidence and record a rationale before using affected assessments.', count: 4, attention: true },
  { icon: 'hiring', title: 'Revisit supply-constrained criteria', detail: 'At least one requirement clears less than 15% of the discoverable pool.', count: 3, attention: true },
]

interface Requirement { name: string, bloom: string, level: number, clusters: number, coverage: number }
const MISSIONS: { code: string, title: string, ceiling: number, note: string, reqs: Requirement[], assessed: number, questions: number, hires: number }[] = [
  {
    code: 'BE-1', title: 'Backend engineer', ceiling: 1, assessed: 2, questions: 1, hires: 0,
    note: 'The standard opening. Two of these are common; the third narrows it.',
    reqs: [
      { name: 'Rust', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.43 },
      { name: 'PostgreSQL', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.57 },
      { name: 'Distributed systems', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.14 },
    ],
  },
  {
    code: 'DATA-1', title: 'Data analyst', ceiling: 5, assessed: 4, questions: 2, hires: 0,
    note: 'Deliberately broad. Coverage here should be high.',
    reqs: [
      { name: 'Python', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.71 },
      { name: 'SQL', bloom: 'apply', level: 2, clusters: 0, coverage: 0.86 },
    ],
  },
  {
    code: 'PLAT-1', title: 'Senior platform engineer', ceiling: 1, assessed: 0, questions: 0, hires: 0,
    note: 'Accepted from an extraction, after a person corrected it.',
    reqs: [
      { name: 'Distributed systems', bloom: 'evaluate', level: 4, clusters: 1, coverage: 0.14 },
      { name: 'Rust', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.43 },
      { name: 'PostgreSQL', bloom: 'apply', level: 2, clusters: 1, coverage: 0.57 },
    ],
  },
  {
    code: 'SEC-1', title: 'Security engineer', ceiling: 0, assessed: 0, questions: 0, hires: 0,
    note: 'Applied cryptography at this level is rare, and asking for it alongside Rust narrows the pool further than most people expect.',
    reqs: [
      { name: 'Rust', bloom: 'evaluate', level: 4, clusters: 2, coverage: 0.29 },
      { name: 'Applied cryptography', bloom: 'evaluate', level: 4, clusters: 2, coverage: 0.14 },
      { name: 'Threat modeling', bloom: 'analyze', level: 3, clusters: 1, coverage: 0.29 },
    ],
  },
]

function tightest(reqs: Requirement[]) {
  return reqs.reduce((low, r) => (r.coverage < low.coverage ? r : low))
}

const WORK = [
  { icon: 'reviews', title: 'Review flagged assessment sessions', detail: 'Each case needs a written, evidence-based decision.', count: 4, attention: true },
  { icon: 'runs', title: 'Check outstanding assessment invitations', detail: 'See what is still awaiting a response without inferring why.', count: 4, attention: false },
]

const PULSE = [
  { k: 'People', n: '20', s: 'in this organization' },
  { k: 'Recorded', n: '14', s: 'assessment outcomes' },
  { k: 'Awaiting', n: '4', s: 'open invitations' },
  { k: 'Erasing soon', n: '0', s: 'within 30 days' },
]

/** Twelve weeks, every one shown, quiet weeks as zero — as the console charts them. */
const WEEKS = ['08-24', '08-31', '09-07', '09-14', '09-21', '09-28', '10-05', '10-12', '10-19', '10-26', '11-02', '11-09']
const ACTIVITY = [0, 0, 0, 1, 4, 1, 2, 0, 2, 2, 2, 0]
const PEAK = Math.max(...ACTIVITY)
const CHART = { w: 400, h: 126, left: 8, right: 8, top: 6, bottom: 2 }
const barWidth = ((CHART.w - CHART.left - CHART.right) / ACTIVITY.length) * 0.62
function barX(i: number) {
  return CHART.left + ((i + 0.5) * (CHART.w - CHART.left - CHART.right)) / ACTIVITY.length
}
function barY(v: number) {
  return CHART.h - CHART.bottom - (v / PEAK) * (CHART.h - CHART.top - CHART.bottom)
}

const RECENT = [
  { name: 'Niaj Nasser', role: 'Frontend engineer', ago: '9 days ago', status: 'recorded', tone: 'ok' },
  { name: 'Bob Barker', role: 'Site reliability engineer', ago: '12 days ago', status: 'recorded', tone: 'ok' },
  { name: 'Olivia Osei', role: 'Backend engineer', ago: '14 days ago', status: 'recorded', tone: 'ok' },
  { name: 'Frank Foster', role: 'Backend engineer', ago: '15 days ago', status: 'flagged', tone: 'flag' },
  { name: 'Victor Vargas', role: 'QA engineer', ago: '17 days ago', status: 'awaiting', tone: 'wait' },
  { name: 'Ivan Ivanov', role: 'Frontend engineer', ago: '18 days ago', status: 'awaiting', tone: 'wait' },
]

function go(item: typeof NAV[number]) {
  navOpen.value = false
  if (!item.screen) { say(`${item.label} is in the console, not in this preview.`); return }
  screen.value = item.screen
  body.value?.scrollTo({ top: 0 })
}

function say(message: string) {
  note.value = message
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.value = '' }, 2600)
}

/** The console's own theme switch, wired to the site's: they are one setting here. */
function toggleTheme() {
  setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
}

onBeforeUnmount(() => clearTimeout(noteTimer))
</script>

<template>
  <div class="cloud-console" aria-label="Alexandria Cloud console preview">
    <div class="cc-frame">
    <div class="cc-shell">
      <aside class="cc-sidebar">
        <div class="cc-brand">
          <span class="cc-brand-chip">
            <svg class="cc-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M16 2L4 8v16l12 6 12-6V8L16 2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              <path d="M16 8v16M8 12l8 4 8-4" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
            </svg>
          </span>
          <span class="cc-brand-text">
            <span class="cc-brand-name">Alexandria <span class="cc-brand-suffix">Cloud</span></span>
            <span class="cc-brand-sub">Acme Corp</span>
          </span>
          <button
            class="cc-mobile-toggle"
            type="button"
            :aria-expanded="navOpen"
            :aria-label="navOpen ? 'Close console navigation' : 'Open console navigation'"
            @click="navOpen = !navOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS[navOpen ? 'close' : 'menu']" /></svg>
          </button>
        </div>

        <nav class="cc-nav" :class="{ open: navOpen }" aria-label="Console preview navigation">
          <button
            v-for="item in NAV"
            :key="item.id"
            type="button"
            :class="{ active: item.screen === screen }"
            :aria-current="item.screen === screen ? 'page' : undefined"
            @click="go(item)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS[item.icon]" /></svg>
            {{ item.label }}
            <span v-if="item.badge" class="cc-badge">{{ item.badge }}</span>
          </button>
        </nav>

        <div class="cc-sidebar-foot" :class="{ expanded: navOpen }">
          <button class="cc-command" type="button" aria-label="Commands" @click="say('Commands open the console’s ⌘K palette.')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.search" /></svg>
            <span>Commands</span><kbd>⌘ K</kbd>
          </button>
          <span class="cc-icon-btn" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path :d="ICONS.help" /></svg>
          </span>
          <span class="cc-icon-btn" aria-hidden="true"><span class="cc-keyboard">⌨</span></span>
          <button class="cc-icon-btn cc-theme" type="button" aria-label="Switch theme" @click="toggleTheme">
            <svg class="cc-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.moon" /></svg>
            <svg class="cc-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.sun" /></svg>
          </button>
          <span class="cc-spacer" />
          <span class="cc-icon-btn" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path :d="ICONS.exit" /></svg>
          </span>
        </div>
      </aside>

      <div ref="body" class="cc-content">
        <nav v-if="screen === 'hiring'" class="cc-section-nav" aria-label="Hiring sections">
          <span class="cc-section-label">Hiring</span>
          <span v-for="(label, i) in SECTION" :key="label" class="cc-section-link" :class="{ active: i === 0 }">{{ label }}</span>
        </nav>

        <!-- ═══ Hiring overview: the console's home screen ═══ -->
        <div v-if="screen === 'hiring'" class="cc-main">
          <header class="cc-page-head cc-page-head-actions">
            <div>
              <p class="cc-eyebrow">Hiring mission control</p>
              <h1>From role intent to evidence-backed decision</h1>
              <p class="cc-lede">
                Run every search, assessment, integrity check, and outcome from the skills the role
                actually requires—without hiding judgment inside a ranking score.
              </p>
            </div>
            <div class="cc-actions">
              <span class="cc-btn ghost"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.search" /></svg> Find talent</span>
              <span class="cc-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.hiring" /></svg> Map a role</span>
            </div>
          </header>

          <section aria-label="Hiring summary">
            <div class="cc-hiring-metrics">
              <div v-for="m in METRICS" :key="m.k" class="cc-hiring-metric" :class="{ attention: m.attention }">
                <span>{{ m.k }}</span><strong>{{ m.n }}</strong><small>{{ m.s }}</small>
              </div>
            </div>
          </section>

          <section>
            <div class="cc-section-head">
              <div><h2>The hiring loop</h2><p class="cc-sub">One role definition follows the work; each gate says who owns the judgment.</p></div>
              <span class="cc-pill plain">Human-led</span>
            </div>
            <div class="cc-hiring-flow cc-card">
              <div v-for="([title, detail], i) in LOOP" :key="title" class="cc-flow-step">
                <span class="cc-flow-index">{{ String(i + 1).padStart(2, '0') }}</span><strong>{{ title }}</strong><small>{{ detail }}</small>
              </div>
            </div>
          </section>

          <section>
            <div class="cc-section-head"><div><h2>Next best actions</h2><p class="cc-sub">Deterministic workflow cues from current state—not model-generated instructions.</p></div></div>
            <div class="cc-action-grid">
              <div v-for="a in ACTIONS" :key="a.title" class="cc-card cc-hiring-action" :class="{ attention: a.attention }">
                <span class="cc-work-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS[a.icon]" /></svg></span>
                <span><strong>{{ a.title }}</strong><small>{{ a.detail }}</small></span>
                <b class="cc-num">{{ a.count }}</b>
              </div>
            </div>
          </section>

          <section>
            <div class="cc-section-head">
              <div><h2>Role missions</h2><p class="cc-sub">Supply, evidence movement, and integrity state around each role.</p></div>
              <span class="cc-text-link">Edit criteria →</span>
            </div>
            <div class="cc-missions">
              <article v-for="m in MISSIONS" :key="m.code" class="cc-card cc-mission">
                <header class="cc-mission-head">
                  <div><span class="cc-tag">{{ m.code }}</span><h3>{{ m.title }}</h3></div>
                  <div class="cc-mission-supply"><strong>{{ m.ceiling }}</strong><span>of 7 clear every bar at most</span></div>
                </header>
                <p class="cc-mission-note">{{ m.note }}</p>
                <div class="cc-requirements">
                  <div v-for="r in m.reqs" :key="r.name" class="cc-requirement">
                    <span><strong>{{ r.name }}</strong><small>{{ r.bloom }}+ · score {{ r.level }}/5+ · {{ r.clusters }} issuer cluster{{ r.clusters === 1 ? '' : 's' }}</small></span>
                    <span class="cc-coverage"><i :class="{ scarce: r.coverage < 0.15 }" :style="{ width: `${Math.round(r.coverage * 100)}%` }" /></span>
                    <b class="cc-num">{{ Math.round(r.coverage * 100) }}%</b>
                  </div>
                </div>
                <div class="cc-pipeline">
                  <span><b>{{ m.assessed }}</b><small>assessed</small></span>
                  <span><b :class="{ warning: m.questions > 0 }">{{ m.questions }}</b><small>questions</small></span>
                  <span><b>{{ m.hires }}</b><small>hires</small></span>
                </div>
                <footer class="cc-mission-foot">
                  <span class="cc-constraint">Tightest: <b>{{ tightest(m.reqs).name }}</b> at {{ Math.round(tightest(m.reqs).coverage * 100) }}% supply</span>
                  <div class="cc-actions">
                    <span class="cc-btn ghost">See every gap</span>
                    <span class="cc-btn">Source</span>
                  </div>
                </footer>
              </article>
            </div>
          </section>

          <section class="cc-contract cc-card">
            <div>
              <p class="cc-eyebrow">Decision contract</p>
              <h2>Automate the legwork. Keep judgment attributable.</h2>
              <p class="cc-muted">Alexandria may structure, verify, count, and surface. A named person sets the criteria and owns every consequential decision.</p>
            </div>
            <div class="cc-contract-col"><span>System can</span><ul><li>Draft a closed-taxonomy role graph</li><li>Verify signatures and issuer chains</li><li>Calculate explicit evidence gaps</li><li>Surface a Sentinel review question</li></ul></div>
            <div class="cc-contract-col"><span>People must</span><ul><li>Approve role criteria before search</li><li>Interpret reputation as multiple signals</li><li>Resolve integrity cases with reasons</li><li>Make the consequential hiring decision</li></ul></div>
          </section>
        </div>

        <!-- ═══ Today: the work inbox ═══ -->
        <div v-else class="cc-main">
          <header class="cc-page-head cc-page-head-actions">
            <div>
              <p class="cc-eyebrow">Work inbox</p>
              <h1>What needs attention</h1>
              <p class="cc-lede">Decisions and exceptions first; activity and system context second.</p>
            </div>
            <span class="cc-btn ghost cc-operations-link">Open operations →</span>
          </header>

          <section>
            <div class="cc-section-head">
              <div><h2>Priority work</h2><p class="cc-sub">Items that need a person, ordered by consequence.</p></div>
              <span class="cc-pill flag">2 open</span>
            </div>
            <div class="cc-card cc-work-list">
              <div v-for="w in WORK" :key="w.title" class="cc-work-row" :class="{ attention: w.attention }">
                <span class="cc-work-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS[w.icon]" /></svg></span>
                <span class="cc-work-copy"><strong>{{ w.title }}</strong><small>{{ w.detail }}</small></span>
                <span class="cc-work-count cc-num">{{ w.count }}</span>
                <span class="cc-work-open">Open <span aria-hidden="true">→</span></span>
              </div>
            </div>
          </section>

          <section>
            <div class="cc-section-head"><div><h2>Program pulse</h2><p class="cc-sub">Current assessment and record state.</p></div></div>
            <div class="cc-metrics">
              <div v-for="p in PULSE" :key="p.k" class="cc-metric">
                <div class="k">{{ p.k }}</div><div class="n">{{ p.n }}</div><span class="cc-metric-context">{{ p.s }}</span>
              </div>
            </div>
          </section>

          <section class="cc-inbox-secondary">
            <div class="cc-panel">
              <div class="cc-panel-top"><span class="cc-dot" /><b>Recorded assessments</b><span class="cc-panel-tag">LAST 12 WEEKS</span></div>
              <div class="cc-panel-body">
                <div class="cc-chart">
                  <svg :viewBox="`0 0 ${CHART.w} ${CHART.h}`" preserveAspectRatio="none" role="img" :aria-label="`Chart, peak ${PEAK} recorded`">
                    <line :x1="CHART.left" :x2="CHART.w - CHART.right" :y1="CHART.h - CHART.bottom" :y2="CHART.h - CHART.bottom" class="cc-chart-axis" />
                    <rect
                      v-for="(v, i) in ACTIVITY"
                      :key="i"
                      :x="barX(i) - barWidth / 2"
                      :y="Math.min(barY(v), CHART.h - CHART.bottom - 1)"
                      :width="barWidth"
                      :height="Math.max(1, CHART.h - CHART.bottom - barY(v))"
                      rx="1.5"
                      class="cc-chart-bar"
                      :class="{ peak: v === PEAK }"
                    />
                  </svg>
                  <div class="cc-chart-ticks">
                    <span v-for="(w, i) in WEEKS" :key="w" :style="{ left: `${(barX(i) / CHART.w) * 100}%` }" :class="{ shown: i % 2 === 0 || i === WEEKS.length - 1 }">{{ w }}</span>
                  </div>
                  <p class="cc-peak-note">Peak {{ PEAK }} recorded</p>
                </div>
                <p class="cc-chart-note">Weeks without activity remain visible as zero, so quiet periods stay honest.</p>
              </div>
            </div>

            <div class="cc-card cc-recent">
              <div class="cc-recent-head"><div><h2>Recently changed</h2><p class="cc-sub">Latest runs to move state.</p></div><span class="cc-text-link">All runs →</span></div>
              <div v-for="r in RECENT" :key="r.name" class="cc-recent-row">
                <span><strong>{{ r.name }}</strong><small>{{ r.role }} · {{ r.ago }}</small></span>
                <span class="cc-pill" :class="r.tone">{{ r.status }}</span>
              </div>
            </div>
          </section>

          <section class="cc-record-status cc-card">
            <span class="cc-work-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS.chain" /></svg></span>
            <div><strong>Audit chain intact</strong><p>17 events recomputed and matched.</p></div>
            <span class="cc-text-link">Inspect →</span>
          </section>
        </div>
      </div>
    </div>

    <Transition name="cc-note">
      <div v-if="note" class="cc-note" role="status">{{ note }}</div>
    </Transition>
    </div>
  </div>
</template>

<style scoped>
/* Palette tokens live in assets/css/main.css; they key off `.dark` on <html>.
   Sizes are the console's own (styles.css), in the same units. */
.cloud-console {
  position: relative;
  container: ccw / inline-size;
  height: clamp(560px, 78vh, 800px);
  overflow: hidden;
  border: 1px solid var(--cc-border);
  border-radius: 18px;
  background: var(--cc-page);
  color: var(--cc-fg);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.6;
  text-align: left;
  box-shadow: 0 30px 80px -30px rgb(15 27 61 / 0.35);
  -webkit-font-smoothing: antialiased;
}
.cc-frame { position: relative; container: cc / inline-size; width: 100%; height: 100%; }
/* Each step keeps the laid-out width at or above 1180px; dividing by the zoom
   makes the rendered width exactly the window's. */
@container ccw (min-width: 900px) { .cc-frame { zoom: 0.72; width: calc(100cqw / 0.72); height: calc(100% / 0.72); } }
@container ccw (min-width: 1000px) { .cc-frame { zoom: 0.8; width: calc(100cqw / 0.8); height: calc(100% / 0.8); } }
@container ccw (min-width: 1100px) { .cc-frame { zoom: 0.87; width: calc(100cqw / 0.87); height: calc(100% / 0.87); } }
@container ccw (min-width: 1200px) { .cc-frame { zoom: 0.94; width: calc(100cqw / 0.94); height: calc(100% / 0.94); } }
@container ccw (min-width: 1300px) { .cc-frame { zoom: 1; width: 100%; height: 100%; } }
.cloud-console :where(h1, h2, h3) { font-family: var(--font-display); font-weight: 500; letter-spacing: -0.015em; margin: 0; line-height: 1.2; color: var(--cc-fg); }
.cloud-console :where(p) { margin: 0; }
.cloud-console button { font: inherit; color: inherit; cursor: pointer; }
.cc-num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 0.875em; }

/* ── Shell ── */
.cc-shell { display: grid; grid-template-columns: 16rem minmax(0, 1fr); height: 100%; }
.cc-sidebar { display: flex; flex-direction: column; min-height: 0; padding-bottom: 0.5rem; }
.cc-brand { display: flex; align-items: center; gap: 0.65rem; padding: 1.25rem 1.4rem 1.1rem; }
.cc-brand-chip { display: grid; place-items: center; width: 32px; height: 32px; flex: none; color: var(--cc-primary); }
.cc-mark { width: 26px; height: 26px; }
.cc-brand-text { min-width: 0; }
.cc-brand-name { display: block; font-family: var(--font-display); font-size: 1.02rem; font-weight: 600; letter-spacing: -0.02em; line-height: 1.15; }
.cc-brand-suffix { font-weight: 400; }
.cc-brand-sub { display: block; overflow: hidden; color: var(--cc-muted-fg); font-size: 0.72rem; text-overflow: ellipsis; white-space: nowrap; }
.cc-mobile-toggle { display: none; }

.cc-nav { display: flex; flex: 1; flex-direction: column; gap: 2px; padding: 0.35rem 0.75rem; overflow-y: auto; }
.cc-nav button {
  display: flex; align-items: center; gap: 0.65rem; width: 100%; padding: 0.36rem 0.55rem;
  border: 0; border-radius: var(--cc-r); background: none; color: var(--cc-fg);
  font-size: 0.9rem; font-weight: 450; text-align: left; transition: background 100ms ease, color 100ms ease;
}
.cc-nav button svg {
  width: 15px; height: 15px; flex: none; padding: 4px; box-sizing: content-box;
  border-radius: var(--cc-r-sm); background: var(--cc-accent-wash); color: var(--cc-primary);
}
.cc-nav button:hover { background: color-mix(in srgb, var(--cc-fg) 4%, transparent); }
.cc-nav button.active { background: var(--cc-accent-wash); color: var(--cc-primary); font-weight: 550; }
.cc-nav button.active svg { background: var(--cc-primary); color: var(--cc-primary-fg); }
.cc-badge {
  display: grid; place-items: center; min-width: 1.15rem; height: 1.15rem; margin-left: auto; padding: 0 0.3rem;
  border-radius: 999px; background: color-mix(in srgb, var(--cc-warn) 14%, transparent); color: var(--cc-warn);
  font-family: var(--font-mono); font-size: 0.7rem; font-weight: 500;
}

.cc-sidebar-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; padding: 0.7rem 0.9rem; border-top: 1px solid var(--cc-border); }
.cc-command {
  display: grid; flex: 0 0 100%; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.5rem;
  min-width: 0; padding: 0.65rem 0.6rem; border: 1px solid var(--cc-hairline); border-radius: 999px;
  background: var(--cc-card); color: var(--cc-muted-fg) !important; font-size: 0.78rem; font-weight: 500;
}
.cc-command:hover { border-color: color-mix(in srgb, var(--cc-primary) 30%, var(--cc-border)); background: var(--cc-accent-wash); color: var(--cc-primary) !important; }
.cc-command svg { width: 13px; height: 13px; }
.cc-command kbd { padding: 0.1rem 0.28rem; border: 1px solid var(--cc-border); border-radius: 0.25rem; background: var(--cc-well); font-family: var(--font-mono); font-size: 0.58rem; white-space: nowrap; }
.cc-icon-btn {
  display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 0; border-radius: 999px;
  background: var(--cc-card); color: var(--cc-muted-fg); line-height: 0;
  box-shadow: 0 1px 2px rgb(15 27 61 / 0.05), 0 3px 10px rgb(15 27 61 / 0.05);
}
.cc-icon-btn:last-child { background: none; box-shadow: none; }
button.cc-icon-btn:hover { color: var(--cc-fg); }
.cc-icon-btn svg { width: 15px; height: 15px; }
.cc-keyboard { font-size: 1.2rem; line-height: 1; }
.cc-spacer { flex: 1; }
.cc-sun { display: none; }
/* Fully global on purpose: Vue compiles `:global(.dark) .x` down to `.dark`
   alone, which would hide the whole page in dark mode. */
:global(.dark .cloud-console .cc-sun) { display: block; }
:global(.dark .cloud-console .cc-moon) { display: none; }

.cc-content { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.cc-section-nav {
  display: flex; align-items: center; gap: 0.35rem; margin: 1.1rem 2rem 0; padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--cc-hairline); overflow-x: auto; scrollbar-width: none;
}
.cc-section-label { flex: none; margin-right: 0.5rem; color: var(--cc-muted-fg); font-size: 0.7rem; }
.cc-section-link { flex: none; padding: 0.45rem 0.65rem; border-radius: var(--cc-r); color: var(--cc-muted-fg); font-size: 0.76rem; }
.cc-section-link.active { background: var(--cc-accent-wash); color: var(--cc-primary); font-weight: 600; }
.cc-main { width: 100%; max-width: 100rem; margin-inline: auto; padding: 2.5rem 2rem 5rem; }
.cc-section-nav + .cc-main { padding-top: 1.5rem; }

/* ── Shared pieces ── */
.cc-page-head { margin-bottom: 2rem; }
.cc-page-head h1 { font-size: clamp(1.9rem, 2vw, 2.15rem); font-weight: 400; text-wrap: balance; }
.cc-lede { max-width: 46rem; margin-top: 0.55rem !important; color: var(--cc-muted-fg); font-size: 0.95rem; line-height: 1.62; text-wrap: pretty; }
.cc-page-head-actions { display: flex; align-items: flex-start; justify-content: space-between; gap: 1.5rem; }
.cc-page-head-actions > div:first-child { min-width: 0; }
.cc-actions { display: flex; flex: none; flex-wrap: nowrap; gap: 0.6rem; }
.cc-page-head-actions .cc-btn { min-height: 2.5rem; white-space: nowrap; }
.cc-eyebrow { margin: 0 0 0.4rem !important; color: var(--cc-primary); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.11em; text-transform: uppercase; }
.cc-main section + section { margin-top: 2.25rem; }
.cc-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: 0.9rem; }
.cc-section-head h2 { font-size: 1.12rem; font-weight: 450; line-height: 1.25; }
.cc-sub { margin-top: 0.2rem !important; color: var(--cc-muted-fg); font-size: 0.82rem; line-height: 1.5; }
.cc-muted { color: var(--cc-muted-fg); }
.cc-card { border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-text-link { display: inline-flex; align-items: center; color: var(--cc-primary); font-size: 0.82rem; font-weight: 600; line-height: 1.35; white-space: nowrap; }
.cc-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0.52rem 1.15rem;
  border: 1px solid transparent; border-radius: 999px;
  background: linear-gradient(180deg, var(--cc-primary) 0%, var(--cc-primary-hover) 100%); color: var(--cc-primary-fg);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  font-size: 0.875rem; font-weight: 600; line-height: 1.2;
}
.cc-btn svg { width: 1rem; height: 1rem; flex: none; }
.cc-btn.ghost { border-color: var(--cc-hairline); background: var(--cc-card); color: var(--cc-fg); box-shadow: 0 1px 2px rgb(15 27 61 / 0.05), 0 3px 10px rgb(15 27 61 / 0.05); }
.cc-pill {
  display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.12rem 0.5rem 0.14rem;
  border: 1px solid transparent; border-radius: 999px; font-size: 0.73rem; font-weight: 550; white-space: nowrap;
}
.cc-pill::before { content: ''; width: 5px; height: 5px; flex: none; border-radius: 50%; background: currentColor; }
.cc-pill.ok { border-color: color-mix(in srgb, var(--cc-ok) 24%, transparent); background: color-mix(in srgb, var(--cc-ok) 11%, transparent); color: var(--cc-ok); }
.cc-pill.flag { border-color: color-mix(in srgb, var(--cc-warn) 26%, transparent); background: color-mix(in srgb, var(--cc-warn) 11%, transparent); color: var(--cc-warn); }
.cc-pill.wait { border-color: var(--cc-border); background: color-mix(in srgb, var(--cc-muted-fg) 10%, transparent); color: var(--cc-muted-fg); }
.cc-pill.plain { border-color: var(--cc-border); color: var(--cc-muted-fg); }
.cc-pill.plain::before { display: none; }
.cc-work-icon { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; flex: none; border-radius: var(--cc-r); background: var(--cc-accent-wash); color: var(--cc-primary); }
.cc-work-icon svg { width: 16px; height: 16px; }

/* ── Hiring ── */
.cc-hiring-metrics { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); overflow: hidden; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-hiring-metric { min-width: 0; padding: 1rem 1.05rem; }
.cc-hiring-metric + .cc-hiring-metric { border-left: 1px solid var(--cc-hairline); }
.cc-hiring-metric span, .cc-hiring-metric strong, .cc-hiring-metric small { display: block; }
.cc-hiring-metric span { color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.cc-hiring-metric strong { margin-top: 0.18rem; font-family: var(--font-mono); font-size: 1.45rem; }
.cc-hiring-metric small { margin-top: 0.08rem; color: var(--cc-muted-fg); font-size: 0.66rem; }
.cc-hiring-metric.attention strong { color: var(--cc-warn); }
.cc-hiring-flow { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); overflow: hidden; }
.cc-flow-step { position: relative; display: grid; align-content: end; min-height: 6.2rem; padding: 0.95rem 1rem; }
.cc-flow-step + .cc-flow-step { border-left: 1px solid var(--cc-hairline); }
.cc-flow-step:not(:last-child)::after {
  content: '→'; position: absolute; z-index: 1; top: 1rem; right: -0.55rem; display: grid; place-items: center;
  width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--cc-card); color: var(--cc-muted-fg); font-size: 0.7rem;
}
.cc-flow-index { position: absolute; top: 0.75rem; left: 1rem; color: var(--cc-primary); font-family: var(--font-mono); font-size: 0.64rem; }
.cc-flow-step strong, .cc-flow-step small { display: block; }
.cc-flow-step strong { font-size: 0.86rem; }
.cc-flow-step small { margin-top: 0.15rem; color: var(--cc-muted-fg); font-size: 0.68rem; }
.cc-action-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
.cc-hiring-action { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.8rem; padding: 0.9rem 1rem; }
.cc-hiring-action.attention { box-shadow: inset 2px 0 0 var(--cc-warn), var(--cc-shadow); }
.cc-hiring-action strong, .cc-hiring-action small { display: block; }
.cc-hiring-action strong { font-size: 0.8rem; }
.cc-hiring-action small { margin-top: 0.16rem; color: var(--cc-muted-fg); font-size: 0.7rem; line-height: 1.4; }
.cc-hiring-action > b { color: var(--cc-primary); }
.cc-missions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
.cc-mission { min-width: 0; padding: 1.1rem; }
.cc-mission-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.cc-tag { color: var(--cc-primary); font-family: var(--font-mono); font-size: 0.63rem; }
.cc-mission-head h3 { margin-top: 0.12rem; font-size: 1.05rem; }
.cc-mission-supply { max-width: 8rem; text-align: right; }
.cc-mission-supply strong, .cc-mission-supply span { display: block; }
.cc-mission-supply strong { color: var(--cc-primary); font-family: var(--font-mono); font-size: 1.25rem; }
.cc-mission-supply span { color: var(--cc-muted-fg); font-size: 0.62rem; line-height: 1.3; }
.cc-mission-note { margin-top: 0.55rem !important; color: var(--cc-muted-fg); font-size: 0.72rem; }
.cc-requirements { margin-top: 0.8rem; border-block: 1px solid var(--cc-hairline); }
.cc-requirement { display: grid; grid-template-columns: minmax(8rem, 1fr) minmax(4rem, 0.7fr) 2.7rem; align-items: center; gap: 0.65rem; padding: 0.52rem 0; }
.cc-requirement + .cc-requirement { border-top: 1px solid var(--cc-hairline); }
.cc-requirement strong, .cc-requirement small { display: block; }
.cc-requirement strong { font-size: 0.72rem; }
.cc-requirement small { margin-top: 0.08rem; color: var(--cc-muted-fg); font-size: 0.6rem; }
.cc-requirement > b { font-size: 0.7rem; text-align: right; }
.cc-coverage { height: 0.4rem; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--cc-fg) 7%, transparent); }
.cc-coverage i { display: block; height: 100%; border-radius: inherit; background: var(--cc-primary); }
.cc-coverage i.scarce { background: var(--cc-warn); }
.cc-pipeline { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); padding: 0.75rem 0; }
.cc-pipeline span { min-width: 0; text-align: center; }
.cc-pipeline span + span { border-left: 1px solid var(--cc-hairline); }
.cc-pipeline b, .cc-pipeline small { display: block; }
.cc-pipeline b { font-family: var(--font-mono); font-size: 0.85rem; }
.cc-pipeline b.warning { color: var(--cc-warn); }
.cc-pipeline small { color: var(--cc-muted-fg); font-size: 0.6rem; }
.cc-mission-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; padding-top: 0.75rem; }
.cc-constraint { color: var(--cc-muted-fg); font-size: 0.65rem; }
.cc-mission-foot .cc-btn { padding: 0.34rem 0.65rem; font-size: 0.7rem; }
.cc-contract { display: grid; grid-template-columns: minmax(15rem, 1.2fr) repeat(2, minmax(12rem, 0.8fr)); gap: 1.5rem; padding: 1.25rem; border-color: color-mix(in srgb, var(--cc-primary) 24%, var(--cc-border)); }
.cc-contract h2 { font-size: 1.08rem; }
.cc-contract p:last-child { margin-top: 0.4rem; font-size: 0.75rem; }
.cc-contract-col > span { color: var(--cc-primary); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; }
.cc-contract-col ul { margin: 0.5rem 0 0; padding-left: 1rem; color: var(--cc-muted-fg); font-size: 0.72rem; line-height: 1.65; }

/* ── Today ── */
.cc-work-list, .cc-recent { overflow: hidden; }
.cc-work-row, .cc-recent-row { display: grid; align-items: center; gap: 0.8rem; padding: 0.78rem 1.1rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-work-row:last-child, .cc-recent-row:last-child { border-bottom: 0; }
.cc-work-row { grid-template-columns: auto minmax(0, 1fr) auto auto; min-height: 4.25rem; }
.cc-work-row.attention { box-shadow: inset 2px 0 0 var(--cc-warn); }
.cc-work-row.attention .cc-work-icon { background: color-mix(in srgb, var(--cc-warn) 10%, transparent); color: var(--cc-warn); }
.cc-work-copy strong, .cc-work-copy small, .cc-recent-row strong, .cc-recent-row small { display: block; }
.cc-work-copy small, .cc-recent-row small { margin-top: 0.15rem; color: var(--cc-muted-fg); font-size: 0.74rem; }
.cc-work-count { min-width: 1.9rem; color: var(--cc-muted-fg); text-align: center; }
.cc-work-open { color: var(--cc-primary); font-size: 0.77rem; font-weight: 600; white-space: nowrap; }
.cc-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: 0.75rem; }
.cc-metric { min-height: 6.4rem; padding: 1.05rem 1.15rem; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-metric .k { color: var(--cc-muted-fg); font-size: 0.72rem; font-weight: 500; letter-spacing: 0.07em; text-transform: uppercase; }
.cc-metric .n { margin-top: 0.25rem; font-family: var(--font-mono); font-size: 1.75rem; font-variant-numeric: tabular-nums; font-weight: 500; letter-spacing: -0.03em; line-height: 1.15; }
.cc-metric-context { display: block; margin-top: 0.28rem; color: var(--cc-muted-fg); font-size: 0.7rem; }
.cc-inbox-secondary { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(18rem, 0.9fr); align-items: start; gap: 1rem; }
.cc-panel { overflow: hidden; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-panel-top { display: flex; align-items: center; gap: 0.6rem; padding: 0.85rem 1.05rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-panel-top b { font-size: 12.5px; font-weight: 700; letter-spacing: -0.01em; }
.cc-panel-tag { margin-inline-start: auto; color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0.04em; }
.cc-dot { display: block; width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--cc-primary); }
.cc-panel-body { padding: 1.05rem; }
.cc-chart { position: relative; }
.cc-chart svg { display: block; width: 100%; height: 126px; overflow: visible; }
.cc-chart-axis { stroke: var(--cc-border); stroke-width: 1; vector-effect: non-scaling-stroke; }
.cc-chart-bar { fill: color-mix(in srgb, var(--cc-primary) 55%, transparent); }
.cc-chart-bar.peak { fill: var(--cc-primary); }
.cc-chart-ticks { position: relative; height: 1.1rem; margin-top: 0.15rem; }
.cc-chart-ticks span { position: absolute; transform: translateX(-50%); color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 0.62rem; white-space: nowrap; opacity: 0; }
.cc-chart-ticks span.shown { opacity: 1; }
.cc-peak-note { margin-top: 0.3rem !important; color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 0.62rem; letter-spacing: 0.04em; text-transform: uppercase; }
.cc-chart-note { margin-top: 0.75rem !important; font-size: 0.82rem; }
.cc-recent-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; padding: 1rem 1.1rem 0.8rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-recent-head h2 { font-size: 1rem; font-weight: 450; }
.cc-recent-head .cc-sub { margin-top: 0.15rem !important; }
.cc-recent-row { grid-template-columns: minmax(0, 1fr) auto; min-height: 4rem; }
.cc-record-status { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.85rem; padding: 1rem 1.1rem; }
.cc-record-status p { margin-top: 0.12rem !important; color: var(--cc-muted-fg); font-size: 0.75rem; }

.cc-note {
  position: absolute; z-index: 5; bottom: 16px; left: 50%; transform: translateX(-50%);
  max-width: calc(100% - 32px); padding: 9px 14px; border: 1px solid var(--cc-border); border-radius: var(--cc-r-lg);
  background: var(--cc-card); box-shadow: var(--cc-shadow); color: var(--cc-fg); font-size: 12.5px; text-align: center;
}
.cc-note-enter-active, .cc-note-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.cc-note-enter-from, .cc-note-leave-to { opacity: 0; transform: translate(-50%, 6px); }

/* ── The console's breakpoints, against the replica's own width ── */
@container cc (max-width: 1180px) {
  .cc-shell { grid-template-columns: 13.5rem minmax(0, 1fr); }
  .cc-main { padding-inline: 1.25rem; }
  .cc-section-nav { margin-inline: 1.25rem; }
  .cc-brand { padding: 1.1rem 1rem 0.9rem; }
  .cc-nav { padding: 0.35rem 0.5rem; }
  .cc-nav button { font-size: 0.86rem; }
}
@container cc (max-width: 1120px) {
  .cc-hiring-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .cc-hiring-metric:nth-child(4) { border-left: 0; }
  .cc-hiring-metric:nth-child(n + 4) { border-top: 1px solid var(--cc-hairline); }
  .cc-contract { grid-template-columns: 1fr 1fr; }
  .cc-contract > div:first-child { grid-column: 1 / -1; }
}
@container cc (max-width: 1050px) {
  .cc-inbox-secondary { grid-template-columns: 1fr; }
}
@container cc (max-width: 900px) {
  .cc-shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .cc-sidebar { position: relative; padding-bottom: 0; border-bottom: 1px solid var(--cc-border); }
  .cc-nav { display: none; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.25rem; padding: 0 0.75rem 0.75rem; overflow: visible; }
  .cc-nav.open { display: grid; }
  .cc-mobile-toggle {
    display: grid; flex: none; place-items: center; width: 2.5rem; height: 2.5rem; margin-left: auto; padding: 0;
    border: 1px solid var(--cc-border); border-radius: var(--cc-r); background: var(--cc-card); box-shadow: var(--cc-shadow-sm);
  }
  .cc-mobile-toggle svg { width: 17px; height: 17px; }
  .cc-sidebar-foot { position: static; padding: 0; border: 0; }
  .cc-sidebar-foot.expanded { padding: 0.4rem 0.9rem 0.8rem; }
  .cc-sidebar-foot:not(.expanded) .cc-icon-btn, .cc-sidebar-foot:not(.expanded) .cc-spacer { display: none; }
  .cc-command { position: absolute; top: 0.9rem; right: 4.1rem; grid-template-columns: 1fr; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; }
  .cc-command span, .cc-command kbd { display: none; }
  .cc-brand-text { max-width: calc(100% - 8rem); }
  .cc-section-nav { margin: 0.8rem 1rem 0; }
  .cc-section-label { display: none; }
  .cc-sidebar-foot .cc-icon-btn { width: 2.5rem; height: 2.5rem; }
  .cc-main { padding: 1.25rem 1rem 4rem; }
}
@container cc (max-width: 820px) {
  .cc-missions, .cc-action-grid { grid-template-columns: 1fr; }
  .cc-hiring-flow { grid-template-columns: 1fr; }
  .cc-flow-step { min-height: 4.2rem; padding-left: 3.2rem; }
  .cc-flow-step + .cc-flow-step { border-top: 1px solid var(--cc-hairline); border-left: 0; }
  .cc-flow-step:not(:last-child)::after { content: '↓'; top: auto; right: 1rem; bottom: -0.55rem; }
  .cc-flow-index { top: 1.45rem; }
}
@container cc (max-width: 680px) {
  .cc-page-head-actions { flex-direction: column; align-items: stretch; }
  .cc-page-head-actions > .cc-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
  .cc-page-head-actions > .cc-actions .cc-btn { width: 100%; }
  .cc-page-head-actions > .cc-operations-link { align-self: flex-start; min-height: 2.125rem; padding: 0; border: 0; background: none; box-shadow: none; color: var(--cc-primary); }
  .cc-recent-row:nth-child(n + 5) { display: none; }
  .cc-work-row { grid-template-columns: auto minmax(0, 1fr) auto; }
  .cc-work-open { display: none; }
  .cc-record-status { grid-template-columns: auto minmax(0, 1fr); }
  .cc-record-status .cc-text-link { grid-column: 2; }
}
@container cc (max-width: 620px) {
  .cc-hiring-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cc-hiring-metric:nth-child(n) { border-top: 1px solid var(--cc-hairline); border-left: 0; }
  .cc-hiring-metric:nth-child(even) { border-left: 1px solid var(--cc-hairline); }
  .cc-hiring-metric:nth-child(-n + 2) { border-top: 0; }
  .cc-mission-foot { display: grid; align-items: stretch; }
  .cc-contract { grid-template-columns: 1fr; }
  .cc-contract > div:first-child { grid-column: auto; }
}
</style>
