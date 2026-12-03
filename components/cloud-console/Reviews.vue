<script setup lang="ts">
/**
 * The console's Integrity screen (web/src/views/ReviewsView.vue), with its
 * EmptyState. Styles shared across screens live in CloudConsolePreview.vue;
 * the toolbar, segmented control, search, table and details are the console's
 * global styles.css rules, scoped here.
 *
 * Six cases cover every row the view can draw: four awaiting a decision (the
 * sidebar's 4) and one each decided `upheld` and `dismissed`, with released
 * evidence and without. They are the six flagged runs on the Assessments
 * screen. The status segments, evidence filter and search work over them.
 *
 * Deliberate differences from the console:
 *  - Opening a case navigates in the console, so the name and the arrow are
 *    plain text here, without the link hover.
 *  - The console saves the status and evidence filters to localStorage; this
 *    replica keeps them for the visit only and writes nothing to the
 *    visitor’s browser, though it still shows the console’s "remembered" line.
 *  - The loading and error states are left out; the filtered empty state stays,
 *    since the filters and search can reach it.
 *  - Who a case is assigned to is not part of this screen in the console
 *    (only of the case itself), so it does not appear here either.
 */
type Scope = 'open' | 'decided' | 'all'
type EvidenceFilter = 'all' | 'released' | 'none'

interface ReviewRow {
  id: string
  name: string
  role: string
  decision: 'pending' | 'upheld' | 'dismissed'
  composite: number | null
  evidenceCount: number
  opened: string
}

const ROWS: ReviewRow[] = [
  { id: 'c1', name: 'Frank Foster', role: 'Backend engineer', decision: 'pending', composite: 0.45, evidenceCount: 3, opened: '15 days ago' },
  { id: 'c2', name: 'Leila Haddad', role: 'Data analyst', decision: 'pending', composite: 0.47, evidenceCount: 1, opened: '21 days ago' },
  { id: 'c3', name: 'Daniel Mensah', role: 'Frontend engineer', decision: 'upheld', composite: 0.41, evidenceCount: 2, opened: '31 days ago' },
  { id: 'c4', name: 'Ingrid Solberg', role: 'Site reliability engineer', decision: 'dismissed', composite: 0.52, evidenceCount: 0, opened: '38 days ago' },
  { id: 'c5', name: 'Tomás Herrera', role: 'Data analyst', decision: 'pending', composite: 0.48, evidenceCount: 0, opened: '44 days ago' },
  { id: 'c6', name: 'Hana Kobayashi', role: 'Product designer', decision: 'pending', composite: 0.34, evidenceCount: 0, opened: '50 days ago' },
]

const q = ref('')
const scope = ref<Scope>('open')
const evidence = ref<EvidenceFilter>('all')

const openCount = ROWS.filter(row => row.decision === 'pending').length
const decidedCount = ROWS.length - openCount

const shown = computed(() => {
  const needle = q.value.trim().toLowerCase()
  return ROWS.filter((row) => {
    if (scope.value === 'open' && row.decision !== 'pending') return false
    if (scope.value === 'decided' && row.decision === 'pending') return false
    if (evidence.value === 'released' && row.evidenceCount === 0) return false
    if (evidence.value === 'none' && row.evidenceCount > 0) return false
    if (!needle) return true
    return row.name.toLowerCase().includes(needle) || row.role.toLowerCase().includes(needle)
  })
})
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head cc-page-head-actions">
      <div>
        <p class="cc-eyebrow">Adjudication workspace</p>
        <h1>Integrity reviews</h1>
        <p class="cc-lede">A flag is a question. Work from the evidence, record the reasoning, and keep the action neutral until a decision is ready.</p>
      </div>
      <span class="cc-queue-summary"><strong class="cc-num">{{ openCount }}</strong><span>awaiting a decision</span></span>
    </header>

    <section>
      <div class="cc-review-toolbar" aria-label="Review filters">
        <div class="cc-segmented" aria-label="Decision status">
          <button type="button" :class="{ on: scope === 'open' }" :aria-pressed="scope === 'open'" @click="scope = 'open'">Open <span class="cc-mono">{{ openCount }}</span></button>
          <button type="button" :class="{ on: scope === 'decided' }" :aria-pressed="scope === 'decided'" @click="scope = 'decided'">Decided <span class="cc-mono">{{ decidedCount }}</span></button>
          <button type="button" :class="{ on: scope === 'all' }" :aria-pressed="scope === 'all'" @click="scope = 'all'">All</button>
        </div>
        <label class="cc-search"><span class="cc-sr-only">Search reviews</span><CloudConsoleIcon name="search" /><input v-model="q" type="text" placeholder="Candidate or role"></label>
        <label class="cc-compact-field"><span>Evidence</span><select v-model="evidence"><option value="all">Any</option><option value="released">Released</option><option value="none">None</option></select></label>
      </div>

      <p class="cc-view-memory"><CloudConsoleIcon name="settings" /> This view is remembered on this device.</p>

      <div v-if="!shown.length" class="cc-table-wrap">
        <div class="cc-empty">
          <h3>No matching reviews</h3>
          <p>Try another status, evidence filter, or search.</p>
        </div>
      </div>

      <div v-else class="cc-table-wrap">
        <table class="cc-table">
          <thead><tr><th>Candidate</th><th>Role</th><th>Status</th><th class="right">Composite</th><th>Evidence</th><th class="right">Opened</th><th><span class="cc-sr-only">Open case</span></th></tr></thead>
          <tbody>
            <tr v-for="row in shown" :key="row.id">
              <td><span class="cc-row-primary-link">{{ row.name }}</span></td>
              <td class="cc-muted">{{ row.role }}</td>
              <td><span class="cc-pill" :class="row.decision === 'pending' ? 'flag' : 'plain'">{{ row.decision === 'pending' ? 'Awaiting decision' : row.decision }}</span></td>
              <td class="right cc-num">{{ row.composite?.toFixed(2) ?? '—' }}</td>
              <td><span v-if="row.evidenceCount" class="cc-pill plain">{{ row.evidenceCount }} released</span><span v-else class="cc-absent">none</span></td>
              <td class="right cc-muted">{{ row.opened }}</td>
              <td class="right"><span class="cc-row-open" aria-hidden="true">→</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <details class="cc-why-details">
        <summary>Why the queue shows only one score</summary>
        <p>The signal breakdown belongs inside the case. Showing five numbers here would encourage deciding from a row before opening the evidence and context.</p>
      </details>
    </section>
  </div>
</template>

<style scoped>
/* The console's global rules for these pieces (styles.css), under `cc-` names. */
.cc-mono { font-family: var(--font-mono); font-size: 0.875em; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }

/* .queue-summary */
.cc-queue-summary {
  display: flex; align-items: baseline; gap: 0.5rem; padding: 0.65rem 0.85rem;
  border: 1px solid color-mix(in srgb, var(--cc-warn) 28%, var(--cc-border)); border-radius: var(--cc-r-lg);
  background: color-mix(in srgb, var(--cc-warn) 7%, var(--cc-card));
}
.cc-queue-summary strong { color: var(--cc-warn); font-size: 1.35rem; }
.cc-queue-summary span { color: var(--cc-muted-fg); font-size: 0.75rem; }

/* .review-toolbar */
.cc-review-toolbar { display: flex; flex-wrap: wrap; align-items: end; gap: 0.65rem; }

/* .segmented, over the global button rule it inherits from */
.cc-segmented { display: inline-flex; overflow: hidden; border: 1px solid var(--cc-border); border-radius: var(--cc-r); background: var(--cc-card); }
.cc-segmented button {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem;
  padding: 0.32rem 0.75rem; border: 0; border-radius: 0; background: transparent;
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  color: var(--cc-muted-fg); font-size: 0.82rem; font-weight: 500; line-height: 1.2;
  transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease;
}
.cc-segmented button + button { border-left: 1px solid var(--cc-border); }
.cc-segmented button:hover:not(.on) { background: var(--cc-well); color: var(--cc-fg); }
.cc-segmented button.on { background: color-mix(in srgb, var(--cc-primary) 10%, transparent); color: var(--cc-primary); font-weight: 600; }
.cc-segmented button:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }

/* .search, and the console's text input and select rules */
.cc-search { position: relative; flex: 1; max-width: 17rem; margin-left: auto; }
.cc-search svg {
  position: absolute; top: 50%; left: 0.6rem; width: 14px; height: 14px;
  color: var(--cc-muted-fg); transform: translateY(-50%); pointer-events: none;
}
.cc-search input, .cc-compact-field select {
  width: 100%; padding: 0.5rem 0.7rem; border: 1px solid var(--cc-border); border-radius: var(--cc-r);
  background: var(--cc-card); color: var(--cc-fg); font: inherit; font-size: 0.88rem;
}
.cc-search input { padding-left: 2rem; }
.cc-search input::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-search input:focus, .cc-compact-field select:focus {
  border-color: var(--cc-primary);
  outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0;
}

/* .compact-field */
.cc-compact-field {
  display: grid; gap: 0.2rem; min-width: 8.5rem;
  color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
}
.cc-compact-field select { min-height: 2.25rem; padding-block: 0.35rem; letter-spacing: normal; text-transform: none; }

/* .view-memory */
.cc-view-memory { display: flex; align-items: center; gap: 0.35rem; margin: 0.55rem 0 0.85rem !important; color: var(--cc-muted-fg); font-size: 0.7rem; }
.cc-view-memory svg { width: 12px; height: 12px; }

/* .table-wrap and table */
.cc-table-wrap { overflow-x: auto; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-table { width: 100%; border-collapse: collapse; }
.cc-table thead th {
  padding: 0.68rem 1rem; border-bottom: 1px solid var(--cc-border); background: var(--cc-well);
  color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.08em;
  text-align: left; text-transform: uppercase; white-space: nowrap;
}
.cc-table tbody td { padding: 0.78rem 1rem; border-bottom: 1px solid var(--cc-hairline); line-height: 1.45; vertical-align: middle; }
.cc-table tbody tr:last-child td { border-bottom: 0; }
.cc-table th.right, .cc-table td.right { text-align: right; }
.cc-absent { color: var(--cc-muted-fg); font-style: italic; opacity: 0.75; }
.cc-row-primary-link { color: var(--cc-fg); font-weight: 600; }
.cc-row-open { display: inline-grid; place-items: center; min-width: 2rem; min-height: 2rem; border-radius: var(--cc-r-sm); color: var(--cc-primary); font-weight: 600; }
.cc-sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

/* EmptyState */
.cc-empty { padding: 3rem 1.5rem; color: var(--cc-muted-fg); text-align: center; }
.cc-empty h3 { margin-bottom: 0.3rem; font-family: var(--font-display); font-size: 1.05rem; color: var(--cc-fg); }
.cc-empty p { margin: 0; font-size: 0.88rem; }

/* .why-details */
.cc-why-details { max-width: 44rem; margin-top: 0.8rem; color: var(--cc-muted-fg); font-size: 0.78rem; }
.cc-why-details summary { color: var(--cc-primary); font-weight: 600; cursor: pointer; }
.cc-why-details p { margin: 0.45rem 0 0 !important; }

/* styles.css @media (max-width: 900px): `td a` gets a finger-sized target
   (which also turns .row-open from a grid into a flex box, as there). */
@container cc (max-width: 900px) {
  .cc-row-primary-link, .cc-row-open { display: inline-flex; align-items: center; min-height: 34px; }
  .cc-table tbody td { padding-top: 0.7rem; padding-bottom: 0.7rem; }
}

/* styles.css @media (max-width: 680px): the toolbar stacks, full width. */
@container cc (max-width: 680px) {
  .cc-review-toolbar, .cc-search, .cc-compact-field { width: 100%; max-width: none; margin-left: 0; }
  .cc-review-toolbar .cc-segmented { width: 100%; }
  .cc-review-toolbar .cc-segmented button { flex: 1; justify-content: center; }
}
</style>
