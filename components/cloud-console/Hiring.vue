<script setup lang="ts">
/**
 * The console's Hiring overview (web/src/views/HiringView.vue), its home screen.
 * Styles shared across screens live in CloudConsolePreview.vue.
 */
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
</script>

<template>
  <div class="cc-main">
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
        <span class="cc-btn ghost"><CloudConsoleIcon name="search" /> Find talent</span>
        <span class="cc-btn"><CloudConsoleIcon name="hiring" /> Map a role</span>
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
          <span class="cc-work-icon"><CloudConsoleIcon :name="a.icon" /></span>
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
</template>
