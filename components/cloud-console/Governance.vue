<script setup lang="ts">
/**
 * The console's Governance overview (web/src/views/GovernanceView.vue), with the
 * hub grid, control list and governance layout from its styles.css.
 * Styles shared across screens live in CloudConsolePreview.vue.
 *
 * Deliberate differences from the console:
 *  - The audit chain is intact. There is one chain, and nothing else on this
 *    screen can be in an attention state, so the broken variant ("Broken", the
 *    "!" check and the tinted integrity row) is not shown.
 *  - "People with organization access" counts staff who can sign in
 *    (`settings.people`), so it is 6, not the 20 people being assessed.
 *  - Every link and button navigates in the console, so they are inert here.
 *    Their hover styles are left out with them.
 *  - The safeguards subtitle is a bare <p> in the console (`.sub` is only
 *    styled inside `.section-head`), so it keeps the browser's 1em margins and
 *    body color. The replica matches what the console renders.
 *  - American spelling ("organization", "program").
 */
const AUDIT = { intact: true, events: 17 }
const SETTINGS = { org: 'Acme Corp', residency: 'in', retentionDays: 180, people: 6, boundProviders: 2 }
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head cc-page-head-actions">
      <div>
        <p class="cc-eyebrow">Policy and accountability</p>
        <h1>Governance</h1>
        <p class="cc-lede">The controls that determine who may act, how long data is held, and whether the record can be trusted.</p>
      </div>
      <div class="cc-actions">
        <span class="cc-btn ghost">Assistant access</span>
        <span class="cc-btn ghost">Audit chain</span>
        <span class="cc-btn">Manage settings</span>
      </div>
    </header>

    <section class="cc-hub-grid" aria-label="Governance summary">
      <div class="cc-card cc-hub-stat">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="chain" /></span>
        <div><strong>{{ AUDIT.intact ? 'Intact' : 'Broken' }}</strong><span>Audit chain · {{ AUDIT.events }} events checked</span></div>
      </div>
      <div class="cc-card cc-hub-stat">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="settings" /></span>
        <div><strong class="cc-num">{{ SETTINGS.retentionDays }} days</strong><span>Organization retention period</span></div>
      </div>
      <div class="cc-card cc-hub-stat">
        <span class="cc-hub-stat-icon"><CloudConsoleIcon name="candidates" /></span>
        <div><strong class="cc-num">{{ SETTINGS.people }}</strong><span>People with organization access</span></div>
      </div>
    </section>

    <section class="cc-gov-layout">
      <div class="cc-card cc-control-list">
        <div class="cc-control-list-head">
          <div><h2>Safeguards in force</h2><p class="cc-control-list-sub">Product and organization controls currently applied.</p></div>
          <span class="cc-pill ok">Active</span>
        </div>
        <div class="cc-control-row">
          <span class="cc-control-check">✓</span>
          <div><strong>Candidate-controlled evidence release</strong><p>Reviewers can open released frames only when a case is assigned to them.</p></div>
          <span class="cc-control-kind">Product rule</span>
        </div>
        <div class="cc-control-row">
          <span class="cc-control-check">✓</span>
          <div><strong>Written review rationale</strong><p>A consequential review decision cannot be submitted without reasoning.</p></div>
          <span class="cc-control-kind">Product rule</span>
        </div>
        <div class="cc-control-row">
          <span class="cc-control-check">✓</span>
          <div>
            <strong>Tenant-bound identity</strong>
            <p>{{ SETTINGS.boundProviders }} configured identity provider{{ SETTINGS.boundProviders === 1 ? '' : 's' }} bound to this organization.</p>
          </div>
          <span class="cc-control-kind">Identity</span>
        </div>
        <div class="cc-control-row">
          <span class="cc-control-check">✓</span>
          <div><strong>Scheduled erasure</strong><p>Organization records use a {{ SETTINGS.retentionDays }}-day retention policy.</p></div>
          <span class="cc-control-kind">Retention</span>
        </div>
        <div class="cc-control-row">
          <span class="cc-control-check">✓</span>
          <div>
            <strong>Assistants read, never write</strong>
            <p>Staff may connect an AI assistant; it signs in through your identity provider and has no tool that changes anything.</p>
          </div>
          <span class="cc-control-kind"><span class="cc-text-link">Assistant access</span></span>
        </div>
        <div class="cc-control-row" :class="{ attention: !AUDIT.intact }">
          <span class="cc-control-check">{{ AUDIT.intact ? '✓' : '!' }}</span>
          <div><strong>Tamper-evident audit record</strong><p>Every event is recomputed against its predecessor when the chain is loaded.</p></div>
          <span class="cc-control-kind">Integrity</span>
        </div>
      </div>

      <aside class="cc-gov-side">
        <div class="cc-card cc-gov-card">
          <p class="cc-eyebrow">Data residency</p>
          <h2 class="cc-residency-code">{{ SETTINGS.residency.toUpperCase() }}</h2>
          <p class="cc-muted">Configured for {{ SETTINGS.org }}.</p>
          <span class="cc-text-link">Inspect configuration →</span>
        </div>
        <div class="cc-card cc-gov-card">
          <p class="cc-eyebrow">Decision consequence</p>
          <h2>Make impact visible first</h2>
          <p class="cc-muted">Role coverage and review evidence stay beside the action they inform, not in a separate report.</p>
          <span class="cc-text-link">Review program design →</span>
        </div>
      </aside>
    </section>
  </div>
</template>

<style scoped>
/* styles.css: hub grid */
.cc-hub-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem; }
.cc-hub-stat { display: flex; align-items: center; gap: 0.85rem; min-height: 6.4rem; padding: 1.1rem 1.15rem; }
.cc-hub-stat.attention { border-color: color-mix(in srgb, var(--cc-warn) 35%, var(--cc-border)); }
.cc-hub-stat-icon { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; flex: none; border-radius: var(--cc-r); background: var(--cc-accent-wash); color: var(--cc-primary); }
.cc-hub-stat-icon svg { width: 16px; height: 16px; }
.cc-hub-stat strong { display: block; font-size: 1.05rem; line-height: 1.15; }
.cc-hub-stat strong.cc-num { font-size: 1.45rem; letter-spacing: -0.01em; }
.cc-hub-stat span:last-child { display: block; margin-top: 0.22rem; color: var(--cc-muted-fg); font-size: 0.77rem; line-height: 1.35; }

/* styles.css: governance layout and control list */
.cc-gov-layout { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(15rem, 0.55fr); gap: 0.85rem; }
.cc-control-list { overflow: hidden; }
.cc-control-list-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; padding: 1.05rem 1.15rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-control-list-head h2, .cc-gov-card h2 { font-size: 1.05rem; }
.cc-control-list-sub { margin: 1em 0; }
.cc-control-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: 0.7rem; padding: 0.9rem 1.15rem; border-bottom: 1px solid var(--cc-hairline); }
.cc-control-row:last-child { border-bottom: 0; }
.cc-control-row.attention { background: color-mix(in srgb, var(--cc-warn) 7%, transparent); }
.cc-control-check {
  display: grid; place-items: center; width: 1.35rem; height: 1.35rem; border-radius: 50%;
  background: color-mix(in srgb, var(--cc-ok) 12%, transparent); color: var(--cc-ok); font-size: 0.72rem; font-weight: 700;
}
.cc-control-row strong { font-size: 0.82rem; }
.cc-control-row p { margin: 0.18rem 0 0; color: var(--cc-muted-fg); font-size: 0.74rem; }
.cc-control-kind { color: var(--cc-muted-fg); font-family: var(--font-mono); font-size: 0.65rem; letter-spacing: 0.06em; text-transform: uppercase; }
.cc-gov-side { display: grid; align-content: start; gap: 0.85rem; }
.cc-gov-card { padding: 1.05rem 1.15rem; }
.cc-gov-card p.cc-muted { margin: 0.35rem 0 0.8rem; font-size: 0.78rem; }
.cc-residency-code { font-variant-numeric: tabular-nums; letter-spacing: 0.05em; }

@container cc (max-width: 1050px) {
  .cc-hub-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cc-gov-layout { grid-template-columns: 1fr; }
}
@container cc (max-width: 680px) {
  .cc-hub-grid { grid-template-columns: 1fr; }
  .cc-control-row { grid-template-columns: auto minmax(0, 1fr); }
  .cc-control-kind { grid-column: 2; }
}
</style>
