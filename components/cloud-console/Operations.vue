<script setup lang="ts">
/**
 * The console's Operations overview (web/src/views/OperationsView.vue, as on
 * main after the integrations work landed), with the
 * hub grid, tool grid and activity list from its styles.css.
 * Styles shared across screens live in CloudConsolePreview.vue.
 *
 * Deliberate differences from the console:
 *  - "Refresh status" works on local data: it shows "Refreshing…" for a
 *    moment, then updates the "Last checked" time. The first time shown is
 *    fixed so the prerendered page and the browser agree.
 *  - The audit chain is intact. There is one chain, so "Needs attention" is not
 *    shown; the attention border shows on the adjudication count instead.
 *  - Recently changed lists the same six runs as Today, all named, so the
 *    "Unnamed candidate" fallback is not shown.
 *  - The Assessments and Bulk verification cards and "All runs →" open those
 *    screens, as their links do in the console. The other cards and the run
 *    rows lead to screens the preview does not have, so they are inert, and
 *    keep no hover style.
 *  - American spelling ("organization", "Randomized").
 */
const COUNTS = { awaiting: 4, toReview: 4 }
const CHAIN = { intact: true, events: 17 }

const go = inject<(screen: 'runs' | 'verify') => void>('cloud-console-go', () => {})

const TOOLS: { icon: string, title: string, detail: string, screen?: 'runs' | 'verify' }[] = [
  { icon: 'runs', title: 'Assessments', detail: 'Invitations, recordings, scores, retention, and credentials.', screen: 'runs' },
  { icon: 'audit', title: 'Bulk verification', detail: 'Verify credentials in batches and follow background progress.', screen: 'verify' },
  { icon: 'reviews', title: 'Access', detail: 'Ask people for access to the specific skills a role needs.' },
  { icon: 'reviews', title: 'Validity pilot', detail: 'Randomized screening arms, blind practical scoring, de-identified export.' },
  { icon: 'chain', title: 'Integrations', detail: 'Connect a webhook, control delivery, and investigate failures.' },
  { icon: 'settings', title: 'Plan and usage', detail: 'Usage, invoices, and placements.' },
]

/** The six most recent runs, as Today lists them; statuses are the raw ones this view shows. */
const RECENT: { name: string | null, role: string, status: string, flagged: boolean }[] = [
  { name: 'Niaj Nasser', role: 'Frontend engineer', status: 'recorded', flagged: false },
  { name: 'Bob Barker', role: 'Site reliability engineer', status: 'recorded', flagged: false },
  { name: 'Olivia Osei', role: 'Backend engineer', status: 'recorded', flagged: false },
  { name: 'Frank Foster', role: 'Backend engineer', status: 'recorded', flagged: true },
  { name: 'Victor Vargas', role: 'QA engineer', status: 'invited', flagged: false },
  { name: 'Ivan Ivanov', role: 'Frontend engineer', status: 'invited', flagged: false },
]

const loading = ref(false)
const checkedAt = ref('09:41 AM')
let timer: ReturnType<typeof setTimeout> | undefined

function refresh() {
  loading.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    checkedAt.value = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    loading.value = false
  }, 700)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head cc-page-head-actions">
      <div>
        <p class="cc-eyebrow">Operational confidence</p>
        <h1>Operations</h1>
        <p class="cc-lede">Run assessments, verify credentials, manage requests, and see whether the record is healthy.</p>
      </div>
      <button class="cc-btn ghost cc-ops-refresh" type="button" :disabled="loading" @click="refresh">
        <CloudConsoleIcon name="runs" />{{ loading ? 'Refreshing…' : 'Refresh status' }}
      </button>
    </header>

    <section class="cc-hub-grid" aria-label="Operational summary">
      <div class="cc-card cc-hub-stat">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="runs" /></span>
        <div><strong class="cc-num">{{ COUNTS.awaiting }}</strong><span>Assessments awaiting a response</span></div>
      </div>
      <div class="cc-card cc-hub-stat" :class="{ attention: COUNTS.toReview > 0 }">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="reviews" /></span>
        <div><strong class="cc-num">{{ COUNTS.toReview }}</strong><span>Runs requiring adjudication</span></div>
      </div>
      <div class="cc-card cc-hub-stat">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="chain" /></span>
        <div><strong>{{ CHAIN.intact ? 'Intact' : 'Needs attention' }}</strong><span>Audit chain · {{ CHAIN.events }} events</span></div>
      </div>
    </section>

    <p class="cc-freshness">Last checked {{ checkedAt }}</p>

    <section>
      <div class="cc-section-head"><div><h2>Operational tools</h2><p class="cc-sub">Work grouped by the outcome you are trying to produce.</p></div></div>
      <div class="cc-tool-grid">
        <component
          :is="t.screen ? 'button' : 'div'"
          v-for="t in TOOLS"
          :key="t.title"
          :type="t.screen ? 'button' : undefined"
          class="cc-card cc-tool-card"
          :class="{ 'cc-tool-link': t.screen }"
          @click="t.screen && go(t.screen)"
        >
          <span class="cc-tool-icon"><CloudConsoleIcon :name="t.icon" /></span>
          <span><strong>{{ t.title }}</strong><small>{{ t.detail }}</small></span>
          <span aria-hidden="true">→</span>
        </component>
      </div>
    </section>

    <section>
      <div class="cc-section-head">
        <div><h2>Recently changed</h2><p class="cc-sub">The latest assessment records to move state.</p></div>
        <button class="cc-text-link cc-all-runs" type="button" @click="go('runs')">All runs →</button>
      </div>
      <div class="cc-activity-list cc-card">
        <div v-for="run in RECENT" :key="`${run.name}-${run.role}`" class="cc-activity-row">
          <span><strong>{{ run.name ?? 'Unnamed candidate' }}</strong><small>{{ run.role }}</small></span>
          <span class="cc-pill" :class="run.flagged ? 'flag' : 'plain'">{{ run.flagged ? 'Review' : run.status }}</span>
          <span aria-hidden="true">→</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* styles.css: a ghost <button>. The shell's `.cloud-console button` resets font,
   so the button's own weight and line height are put back. */
.cc-ops-refresh { font-weight: 600; line-height: 1.2; transition: border-color 110ms ease, box-shadow 110ms ease, opacity 110ms ease; }
.cc-ops-refresh:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14);
}
.cc-ops-refresh:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-ops-refresh:disabled { box-shadow: none; cursor: not-allowed; opacity: 0.45; }

/* styles.css: hub grid */
.cc-hub-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem; }
.cc-hub-stat { display: flex; align-items: center; gap: 0.85rem; min-height: 6.4rem; padding: 1.1rem 1.15rem; }
.cc-hub-stat.attention { border-color: color-mix(in srgb, var(--cc-warn) 35%, var(--cc-border)); }
.cc-hub-stat-icon, .cc-tool-icon { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; flex: none; border-radius: var(--cc-r); background: var(--cc-accent-wash); color: var(--cc-primary); }
.cc-hub-stat-icon svg, .cc-tool-icon svg { width: 16px; height: 16px; }
.cc-hub-stat strong { display: block; font-size: 1.05rem; line-height: 1.15; }
.cc-hub-stat strong.cc-num { font-size: 1.45rem; letter-spacing: -0.01em; }
.cc-hub-stat span:last-child { display: block; margin-top: 0.22rem; color: var(--cc-muted-fg); font-size: 0.77rem; line-height: 1.35; }

.cc-freshness { margin: 0.65rem 0 0; color: var(--cc-muted-fg); font-size: 0.72rem; text-align: right; }

/* styles.css: tool grid */
.cc-tool-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
.cc-tool-card { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.9rem; padding: 1.05rem 1.1rem; }
.cc-tool-card strong, .cc-tool-card small { display: block; }
.cc-tool-card small { margin-top: 0.2rem; color: var(--cc-muted-fg); font-size: 0.75rem; }
/* A card that opens a screen: a link in the console, a button here. */
.cc-tool-link { width: 100%; color: var(--cc-fg); font-weight: inherit; text-align: left; transition: border-color 120ms ease, transform 120ms ease; }
.cc-tool-link:hover { border-color: color-mix(in srgb, var(--cc-primary) 35%, var(--cc-border)); transform: translateY(-1px); }
.cc-tool-link:focus-visible, .cc-all-runs:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-all-runs { padding: 0; border: 0; background: none; color: var(--cc-primary); }

/* styles.css: activity list */
.cc-activity-list { overflow: hidden; }
.cc-activity-row {
  display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 0.8rem;
  min-height: 4rem; padding: 0.78rem 1.1rem; border-bottom: 1px solid var(--cc-hairline);
}
.cc-activity-row:last-child { border-bottom: 0; }
.cc-activity-row strong, .cc-activity-row small { display: block; }
.cc-activity-row small { margin-top: 0.15rem; color: var(--cc-muted-fg); font-size: 0.74rem; }

@container cc (max-width: 1050px) {
  .cc-hub-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container cc (max-width: 680px) {
  .cc-hub-grid, .cc-tool-grid { grid-template-columns: 1fr; }
  .cc-page-head-actions > .cc-ops-refresh { width: 100%; }
}
</style>
