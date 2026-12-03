<script setup lang="ts">
definePageMeta({ layout: 'landing' })

useHead({
  title: 'Alexandria Cloud — Evidence into decisions',
  meta: [
    { name: 'description', content: 'Alexandria Cloud gives employers and institutions one calm place to review learner-owned evidence, verify credentials and record auditable decisions.' },
    { property: 'og:title', content: 'Alexandria Cloud — Evidence into decisions' },
    { property: 'og:description', content: 'A work inbox for reviewing evidence, verifying credentials and recording decisions without taking ownership away from learners.' },
    { property: 'og:url', content: 'https://alexandria.ifftu.dev/cloud' },
    { property: 'og:image', content: 'https://alexandria.ifftu.dev/og/cloud.jpg' },
    { property: 'og:image:alt', content: 'Alexandria Cloud — evidence into decisions, without losing the evidence.' },
    { name: 'twitter:image', content: 'https://alexandria.ifftu.dev/og/cloud.jpg' },
    { name: 'twitter:image:alt', content: 'Alexandria Cloud — evidence into decisions, without losing the evidence.' },
    { name: 'twitter:title', content: 'Alexandria Cloud — Evidence into decisions' },
    { name: 'twitter:description', content: 'A calm work inbox for evidence, verification and auditable decisions.' },
  ],
  link: [{ rel: 'canonical', href: 'https://alexandria.ifftu.dev/cloud' }],
})

const benefits = [
  {
    n: '01',
    title: 'Work starts with exceptions',
    body: 'The inbox surfaces reviews, consent and verification failures that need a person. Routine progress stays in the background.',
  },
  {
    n: '02',
    title: 'Proof stays attached',
    body: 'A decision never becomes a detached status. Credentials, assessment evidence, integrity signals and consent remain inspectable together.',
  },
  {
    n: '03',
    title: 'The record survives the workflow',
    body: 'Every review and issue action leaves an auditable trail, while the learner keeps the portable credential that came out of it.',
  },
]

const workflow = [
  { n: '01', title: 'Receive', body: 'A learner or program shares only the evidence needed for this decision.' },
  { n: '02', title: 'Verify', body: 'Signatures, contents and status are checked before the work reaches a reviewer.' },
  { n: '03', title: 'Review', body: 'A person sees the evidence, its context and any integrity signals in one place.' },
  { n: '04', title: 'Record', body: 'The outcome is logged with its inputs and can issue or accept a portable credential.' },
]

const contexts = [
  {
    id: 'hiring',
    audience: 'employer' as const,
    eyebrow: 'Hiring & mobility',
    title: 'Decide on demonstrated skill, not résumé shorthand.',
    body: 'Bring one role family or internal-mobility decision. Review consented evidence, verify the credential, and keep the reasoning behind the outcome.',
    points: ['Skill-based review', 'Candidate consent', 'Auditable decisions'],
  },
  {
    id: 'learning-programs',
    audience: 'institution' as const,
    eyebrow: 'Learning programs',
    title: 'Issue proof that does not expire with the platform contract.',
    body: 'Map one program to skills, use the assessments you already trust, and issue credentials learners can hold and verify outside your systems.',
    points: ['Self-host or managed', 'Skill-mapped curriculum', 'Portable credentials'],
  },
  {
    id: 'public-programs',
    audience: 'partner' as const,
    eyebrow: 'Public programs',
    title: 'Keep learning useful where access is hardest.',
    body: 'Run offline-first, multilingual delivery for workforce, government or nonprofit programs without making the learner dependent on the deployment.',
    points: ['Intermittent connectivity', 'Multilingual delivery', 'Vendor-independent proof'],
  },
]

const pilotAudience = ref<'employer' | 'institution' | 'partner'>('employer')

const pilotShapes = {
  employer: {
    label: 'Hiring',
    scope: 'One role family or mobility decision',
    length: '6–10 weeks',
    outcome: 'Evidence of whether verified proof changed the decision or the time it took.',
    measures: ['Review time', 'Verification completion', 'Candidate consent'],
  },
  institution: {
    label: 'Learning program',
    scope: 'One program and credential pathway',
    length: '8–12 weeks',
    outcome: 'Learners holding independently verifiable credentials and a written evaluation.',
    measures: ['Activation', 'Credentials verified', 'Administrator effort'],
  },
  partner: {
    label: 'Public program',
    scope: 'One population and access constraint',
    length: 'Defined together',
    outcome: 'A measured deployment plan covering access, localization and continuity.',
    measures: ['Offline use', 'Completion', 'Deployment resilience'],
  },
} as const

const pilotShape = computed(() => pilotShapes[pilotAudience.value])

function choosePilot(audience: 'employer' | 'institution' | 'partner') {
  pilotAudience.value = audience
}
</script>

<template>
  <div class="page-cloud">
    <section class="hero cloud-hero">
      <MeshGradient :blobs="['79,70,229', '129,140,248', '34,211,238', '45,212,191', '99,102,241']" base="#101633" />
      <div class="hero-scrim" />
      <div class="pad hero-inner hero-centered">
        <p class="eyebrow hero-eyebrow">For organizations</p>
        <h1>Evidence into decisions, without losing the evidence.</h1>
        <p class="hero-lede">
          Alexandria Cloud is the organizational layer for the Alexandria network: one calm place
          to review learner-owned evidence, verify credentials and record decisions people can audit.
        </p>
        <div class="hero-cta">
          <a href="#pilot" class="btn btn-lg plausible-event-name=Nav-Pilots">Run a pilot</a>
          <a href="#contexts" class="btn-ghost">Find your use case</a>
        </div>
        <p class="cloud-prenote">Pre-launch · the workflow is built for local evaluation and is not yet operating for a customer.</p>
      </div>
    </section>

    <div class="pad cloud-shelf">
      <CloudConsolePreview />
      <p class="cloud-caption">
        <StatusChip state="sample" label="Console preview · demo data" />
        Every screen in the console’s sidebar, rebuilt from its own code. Open the full view to
        scroll and use each one. The organization and people are invented, chosen so each screen
        shows every state it can be in.
      </p>
    </div>

    <section class="section pad">
      <p class="eyebrow">Designed around the decision</p>
      <h2 class="h-sec">A work surface, not another dashboard to monitor.</h2>
      <p class="p-sub">The product opens on what needs attention, explains why, and keeps the source material one step away.</p>
      <div class="cloud-benefits">
        <article v-for="benefit in benefits" :key="benefit.n">
          <span>{{ benefit.n }}</span>
          <h3>{{ benefit.title }}</h3>
          <p>{{ benefit.body }}</p>
        </article>
      </div>
    </section>

    <section id="contexts" class="section pad cloud-contexts">
      <p class="eyebrow">Three contexts, one product</p>
      <h2 class="h-sec">The decision changes. The evidence layer does not.</h2>
      <p class="p-sub">Start with the work your team already does. Alexandria Cloud adds verifiable evidence and a defensible record around it.</p>
      <div class="context-grid">
        <article v-for="context in contexts" :id="context.id" :key="context.id" class="context-card">
          <p class="context-eyebrow">{{ context.eyebrow }}</p>
          <h3>{{ context.title }}</h3>
          <p>{{ context.body }}</p>
          <ul>
            <li v-for="point in context.points" :key="point">{{ point }}</li>
          </ul>
          <a href="#pilot" class="chev" @click="choosePilot(context.audience)">Shape this pilot <i>›</i></a>
        </article>
      </div>
    </section>

    <section id="cloud-workflow" class="section section-wash">
      <div class="pad">
        <p class="eyebrow">The workflow</p>
        <h2 class="h-sec">From a share to a defensible outcome.</h2>
        <ol class="cloud-flow">
          <li v-for="step in workflow" :key="step.n">
            <span>{{ step.n }}</span>
            <div><h3>{{ step.title }}</h3><p>{{ step.body }}</p></div>
          </li>
        </ol>
      </div>
    </section>

    <section class="section pad cloud-boundary">
      <div>
        <p class="eyebrow">The boundary matters</p>
        <h2 class="h-sec">Organizations pay for coordination. Learners keep their rights.</h2>
      </div>
      <div class="boundary-copy">
        <p>
          Alexandria Cloud is a paid organizational service, and it is proprietary: it is not part
          of the AGPL-licensed app. The learning app, credential format and offline verification
          stay open source. A learner does not need a Cloud subscription to hold, inspect or prove
          what they earned.
        </p>
        <p>
          Institutions can also self-host the platform. Employers and managed programs pay for the
          review queues, team controls, integrations and operational support around it — not for
          custody of somebody else’s credential.
        </p>
        <div class="boundary-links">
          <NuxtLink to="/technology" class="chev plausible-event-name=Nav-Technology">Read the architecture <i>›</i></NuxtLink>
          <NuxtLink to="/trust" class="chev">Review our claims <i>›</i></NuxtLink>
        </div>
      </div>
    </section>

    <section id="pilot" class="section section-wash">
      <div class="pad pilot-grid">
        <div>
          <p class="eyebrow">Pilot Alexandria Cloud</p>
          <h2 class="h-sec">Bring one real workflow.</h2>
          <p class="p-sub">A narrow pilot with agreed measures is more useful than a wide one built to produce enthusiasm.</p>
          <div class="pilot-tabs" role="group" aria-label="Pilot context">
            <button
              v-for="(shape, key) in pilotShapes"
              :key="key"
              type="button"
              :class="{ on: pilotAudience === key }"
              :aria-pressed="pilotAudience === key"
              @click="choosePilot(key)"
            >
              {{ shape.label }}
            </button>
          </div>
          <dl class="pilot-facts">
            <div><dt>Scope</dt><dd>{{ pilotShape.scope }}</dd></div>
            <div><dt>Length</dt><dd>{{ pilotShape.length }}</dd></div>
            <div><dt>You leave with</dt><dd>{{ pilotShape.outcome }}</dd></div>
            <div><dt>Measured on</dt><dd>{{ pilotShape.measures.join(' · ') }}</dd></div>
          </dl>
          <p class="pilot-honesty">
            <StatusChip state="planned" label="Pilot program forming" />
            Alexandria is an alpha. Nobody outside the project is running it in production yet.
          </p>
        </div>
        <div class="pilot-form">
          <h3>Start the conversation</h3>
          <p>This reaches a person. If the fit is not there yet, we will say so.</p>
          <EnquiryForm :key="pilotAudience" :audience="pilotAudience" />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-cloud section { content-visibility: visible; contain-intrinsic-size: none; }
.cloud-hero h1 { max-width: 7.93em; }
.cloud-prenote { margin: 20px 0 0; color: rgb(255 255 255 / 0.7); font-size: 12.5px; }
.cloud-shelf { position: relative; z-index: 2; margin-top: clamp(-72px, -6vw, -46px); }
.cloud-caption { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 13px 2px 0; color: rgb(var(--color-muted-foreground)); font-size: 12px; line-height: 1.5; }
.cloud-benefits { display: grid; gap: 14px; margin-top: 30px; }
@media (min-width: 800px) { .cloud-benefits { grid-template-columns: repeat(3, 1fr); } }
.cloud-benefits article { padding: 22px; border: 1px solid rgb(var(--color-border)); border-radius: 14px; background: rgb(var(--color-card)); }
.cloud-benefits article > span { color: rgb(var(--color-primary)); font-family: var(--font-mono); font-size: 11px; }
.cloud-benefits h3 { margin: 17px 0 8px; font-size: 16px; letter-spacing: -0.015em; }
.cloud-benefits p { margin: 0; color: rgb(var(--color-muted-foreground)); font-size: 14px; line-height: 1.7; }
.cloud-contexts { scroll-margin-top: 76px; }
.context-grid { display: grid; gap: 14px; margin-top: 30px; }
@media (min-width: 860px) { .context-grid { grid-template-columns: repeat(3, 1fr); } }
.context-card {
  display: flex; flex-direction: column; min-width: 0; scroll-margin-top: 82px;
  padding: 24px; border: 1px solid rgb(var(--color-border)); border-radius: 16px;
  background: rgb(var(--color-card));
}
.context-eyebrow { margin: 0; color: rgb(var(--color-primary)); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.context-card h3 { margin: 14px 0 9px; font-size: 19px; line-height: 1.25; letter-spacing: -0.025em; }
.context-card > p:not(.context-eyebrow) { margin: 0; color: rgb(var(--color-muted-foreground)); font-size: 14px; line-height: 1.68; }
.context-card ul { display: grid; gap: 7px; margin: 20px 0; padding: 16px 0 0; list-style: none; border-top: 1px solid rgb(var(--color-border)); }
.context-card li { color: rgb(var(--color-muted-foreground)); font-size: 12.5px; }
.context-card li::before { content: '\2192'; margin-inline-end: 8px; color: rgb(var(--color-primary)); }
.context-card .chev { display: inline-flex; align-items: center; min-height: 44px; margin-top: auto; color: rgb(var(--color-primary)); font-size: 13.5px; }
.context-card i { font-style: normal; }
.cloud-flow { display: grid; margin: 30px 0 0; padding: 0; list-style: none; border-top: 1px solid rgb(var(--color-border)); }
.cloud-flow li { display: grid; grid-template-columns: 54px minmax(0, 1fr); gap: 15px; padding: 22px 0; border-bottom: 1px solid rgb(var(--color-border)); }
.cloud-flow li > span { color: rgb(var(--color-primary)); font-family: var(--font-mono); font-size: 11px; }
.cloud-flow h3 { margin: 0 0 5px; font-size: 16px; }
.cloud-flow p { margin: 0; color: rgb(var(--color-muted-foreground)); font-size: 14px; line-height: 1.65; }
@media (min-width: 820px) {
  .cloud-flow { grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid rgb(var(--color-border)); }
  .cloud-flow li { display: block; padding: 22px 24px; border-bottom: 0; border-inline-end: 1px solid rgb(var(--color-border)); }
  .cloud-flow li:first-child { padding-inline-start: 0; }
  .cloud-flow li:last-child { padding-inline-end: 0; border: 0; }
  .cloud-flow h3 { margin-top: 22px; }
}
.cloud-boundary { display: grid; gap: 28px; align-items: start; }
@media (min-width: 900px) { .cloud-boundary { grid-template-columns: 0.9fr 1.1fr; gap: 72px; } }
.boundary-copy { display: grid; gap: 14px; max-width: 64ch; }
.boundary-copy p { margin: 0; color: rgb(var(--color-muted-foreground)); font-size: 15px; line-height: 1.75; }
.boundary-links { display: flex; flex-wrap: wrap; gap: 14px 24px; margin-top: 7px; }
.boundary-links a { display: inline-flex; align-items: center; min-height: 44px; color: rgb(var(--color-primary)); }
.boundary-links i { font-style: normal; }
#pilot { scroll-margin-top: 62px; }
.pilot-grid { display: grid; gap: 34px; align-items: start; }
@media (min-width: 940px) { .pilot-grid { grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.06fr); gap: 56px; } }
.pilot-tabs { display: inline-flex; flex-wrap: wrap; gap: 4px; margin: 24px 0; padding: 4px; border: 1px solid rgb(var(--color-border)); border-radius: 14px; background: rgb(var(--color-card)); }
.pilot-tabs button {
  min-height: 40px; padding: 9px 14px; border: 0; border-radius: 10px; cursor: pointer;
  background: transparent; color: rgb(var(--color-muted-foreground)); font-family: inherit; font-size: 13px; font-weight: 650;
}
.pilot-tabs button.on { background: rgb(var(--color-primary)); color: rgb(var(--color-primary-foreground)); }
.pilot-facts { display: grid; gap: 0; margin: 0; border-top: 1px solid rgb(var(--color-border)); }
.pilot-facts > div { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 16px; padding: 13px 0; border-bottom: 1px solid rgb(var(--color-border)); }
.pilot-facts dt { color: rgb(var(--color-muted-foreground)); font-size: 11px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.pilot-facts dd { margin: 0; font-size: 13.5px; line-height: 1.55; }
.pilot-honesty { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 18px 0 0; color: rgb(var(--color-muted-foreground)); font-size: 12.5px; line-height: 1.55; }
.pilot-form { padding: 24px; border: 1px solid rgb(var(--color-border)); border-radius: 18px; background: rgb(var(--color-card)); box-shadow: 0 18px 50px rgb(15 23 42 / 0.06); }
.pilot-form h3 { margin: 0; font-size: 19px; letter-spacing: -0.02em; }
.pilot-form > p { margin: 7px 0 20px; color: rgb(var(--color-muted-foreground)); font-size: 13.5px; line-height: 1.6; }
@media (max-width: 600px) {
  .cloud-shelf { margin-top: -34px; }
  .cloud-caption { margin-inline: 0; }
  .pilot-facts > div { grid-template-columns: 1fr; gap: 5px; }
  .pilot-form { padding: 18px; }
}
</style>
