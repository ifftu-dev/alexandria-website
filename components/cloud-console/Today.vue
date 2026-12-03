<script setup lang="ts">
/**
 * The console's Today inbox (web/src/views/OverviewView.vue).
 * Styles shared across screens live in CloudConsolePreview.vue.
 */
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
</script>

<template>
  <div class="cc-main">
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
          <span class="cc-work-icon"><CloudConsoleIcon :name="w.icon" /></span>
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
      <span class="cc-work-icon"><CloudConsoleIcon name="chain" /></span>
      <div><strong>Audit chain intact</strong><p>17 events recomputed and matched.</p></div>
      <span class="cc-text-link">Inspect →</span>
    </section>
  </div>
</template>
