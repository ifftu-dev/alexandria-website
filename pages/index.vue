<script setup lang="ts">
import { RECOGNITION_GAP, SOURCES } from '~/content/evidence'

definePageMeta({ layout: 'landing' })

useHead({
  title: 'Alexandria — Free learning, credentials you own',
  meta: [
    { name: 'description', content: 'A free, open-source learning app for macOS, Windows, Linux, iOS and Android. Study offline, earn credentials you truly own and keep your data on your own device.' },
    { property: 'og:title', content: 'Alexandria — Free learning, credentials you own' },
    { property: 'og:description', content: 'A free learning app for every device. Study offline, earn credentials that are truly yours and keep your data on your own device.' },
    { property: 'og:url', content: 'https://alexandria.ifftu.dev/' },
    { property: 'og:image', content: 'https://alexandria.ifftu.dev/og/home.jpg' },
    { name: 'twitter:image', content: 'https://alexandria.ifftu.dev/og/home.jpg' },
    { name: 'twitter:title', content: 'Alexandria — Free learning, credentials you own' },
    { name: 'twitter:description', content: 'A free learning app for every device. Study offline, earn credentials that are truly yours and keep your data on your own device.' },
  ],
  link: [{ rel: 'canonical', href: 'https://alexandria.ifftu.dev/' }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        'name': 'Alexandria',
        'applicationCategory': 'EducationalApplication',
        'operatingSystem': 'macOS, Windows, Linux, iOS, Android',
        'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' },
        'description': 'A free, open-source learning app where you study offline and earn credentials you truly own.',
        'url': 'https://alexandria.ifftu.dev',
        'downloadUrl': 'https://github.com/ifftu-dev/alexandria/releases/latest',
        'author': { '@type': 'Person', 'name': 'Pratyush Pundir', 'email': 'pratyush@alexandria.ifftu.dev', 'url': 'https://alexandria.ifftu.dev' },
      }),
    },
  ],
})

const steps = [
  { n: '01', title: 'Download & launch', body: 'Install on any device. Your account is created on the device itself — no email, no password to lose and nothing registered with a company.' },
  { n: '02', title: 'Learn & earn credentials', body: 'Take free courses, tutorials and assessments. Finish an assessment and you earn a credential for it — no waiting, no paperwork.' },
  { n: '03', title: 'Own & prove', body: 'Each credential is signed under your own identity and made tamper-proof, so anyone can check it is genuine — anywhere, even without Alexandria.' },
  // Sharing is in the app; governance by proven skill is roadmap, so that sentence carries its chip.
  { n: '04', title: 'Share & take part', body: 'Share credentials with employers, choosing exactly what to reveal.', planned: 'What you have proven gives you a say in how your community is run.' },
]

const codeTab = ref<'credential' | 'verify' | 'output'>('credential')

// The form lives in a dialog now; every trigger opens the same one.
const waitlist = useWaitlist()

</script>

<template>
  <div>
    <!-- ═══ HERO ═══ -->
    <section class="hero">
      <MeshGradient />
      <div class="hero-scrim" />
      <div class="pad hero-inner hero-centered">
        <p class="eyebrow hero-eyebrow">Alpha · waiting list open</p>
        <!-- Both dashes are bound: the first to the word before it, the second to
             the phrase after it. Left loose, either can wrap alone onto a line,
             and an em dash starting a line reads as a typo. The second is not
             also bound backwards — "recognition — free, forever." as one
             unbreakable run is wider than a 390px viewport. -->
        <h1>An honest attempt to make education&nbsp;— and its recognition —&nbsp;<em>free, forever.</em></h1>
        <p class="hero-lede">
          Learning became free. Recognition did not. Alexandria is a free, open-source learning app
          for every device, and the credentials you earn with it are yours outright — verifiable by
          anyone, anywhere, without us.
        </p>
        <div id="early-access" class="hero-cta">
          <button type="button" class="btn btn-lg plausible-event-name=EarlyAccess" @click="waitlist.open()">
            Join the waiting list
          </button>
          <NuxtLink :to="VERIFY_PATH" external no-prefetch class="plausible-event-name=Nav-Verify btn-ghost">Verify a credential</NuxtLink>
        </div>
      </div>
    </section>

    <!-- ═══ APP WINDOW, straddling the fold ═══ -->
    <div class="pad shelf">
      <div class="shelf-window">
        <LazyAppReplica hydrate-on-idle />
      </div>
      <p class="shelf-cap">
        <StatusChip state="sample" label="Replica · invented data" />
        The app’s screens, rebuilt from its own code. Open the full view to scroll and use
        them, or press <b>/</b> inside it to search. The people, courses and credentials are
        invented, and the verification checks in it are a depiction.
        <NuxtLink :to="VERIFY_PATH" external no-prefetch class="plausible-event-name=Nav-Verify">Check a real one instead ›</NuxtLink>
      </p>
    </div>

    <!-- ═══ THE GAP — the thesis, with its evidence attached ═══ -->
    <section class="gap">
      <div class="pad">
        <div class="gap-figs">
          <div v-for="f in RECOGNITION_GAP" :key="f.id" class="gap-fig">
            <p class="gap-n">{{ f.value }}</p>
            <p class="gap-l">{{ f.label }}</p>
          </div>
        </div>
        <div class="gap-foot">
          <p class="gap-src">{{ SOURCES.bgi2024!.line }} {{ SOURCES.census2022!.line }}</p>
          <NuxtLink to="/why-recognition" class="plausible-event-name=Nav-Recognition chev">
            Read the evidence in full <i>›</i>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- ═══ PROOF ═══ -->
    <section class="proof">
      <div class="pad proof-grid">
        <div>
          <p class="eyebrow">Verify it yourself</p>
          <h2>Don’t trust us. Check the credential.</h2>
          <p class="p-sub">
            Alexandria uses W3C Verifiable Credentials with Ed25519 signatures checked against the
            issuer’s key. Signatures can be checked independently; revocation and optional chain
            anchors need separate checks. A valid signature does not establish the truth of a claim.
          </p>
          <div class="proof-metrics">
            <div><div class="n">Offline</div><div class="l">Signature checks need no network</div></div>
            <div><div class="n">0</div><div class="l">Calls to Alexandria required</div></div>
            <div><div class="n">AGPL</div><div class="l">Core license, forever</div></div>
          </div>
          <p style="margin-top: 24px">
            <a
              href="https://github.com/ifftu-dev/alexandria"
              target="_blank"
              rel="noopener noreferrer"
              class="plausible-event-name=CTA-GitHub chev"
            >Read the credential spec <i>›</i></a>
          </p>
        </div>

        <div class="code">
          <div class="code-tabs" role="tablist">
            <button role="tab" :aria-selected="codeTab === 'credential'" @click="codeTab = 'credential'">credential.json</button>
            <button role="tab" :aria-selected="codeTab === 'verify'" @click="codeTab = 'verify'">verify.sh</button>
            <button role="tab" :aria-selected="codeTab === 'output'" @click="codeTab = 'output'">output</button>
          </div>
          <pre v-if="codeTab === 'credential'"><span class="c">// issued on device, no server involved</span>
{
  <span class="k">"@context"</span>: [<span class="s">"https://www.w3.org/ns/credentials/v2"</span>],
  <span class="k">"type"</span>: [<span class="s">"VerifiableCredential"</span>, <span class="s">"SkillCredential"</span>],
  <span class="k">"issuer"</span>: <span class="s">"did:key:z6MkhaXgBZD…QYtP"</span>,
  <span class="k">"credentialSubject"</span>: {
    <span class="k">"skill"</span>: <span class="s">"welding.pipe.6g"</span>,
    <span class="k">"level"</span>: <span class="s">"apply"</span>,
    <span class="k">"evidence"</span>: <span class="s">"blake3:9f2c…e17a"</span>
  },
  <span class="k">"proof"</span>: { <span class="k">"type"</span>: <span class="s">"DataIntegrityProof"</span>, <span class="k">"cryptosuite"</span>: <span class="s">"eddsa-jcs-2022"</span>,
    <span class="k">"anchor"</span>: <span class="s">"cardano:tx/8a41…c92f"</span> }
}</pre>
          <pre v-else-if="codeTab === 'verify'"><span class="c"># works with the network unplugged</span>
<span class="g">$</span> alexandria credentials verify bundle.json

<span class="c"># or without Alexandria at all</span>
<span class="g">$</span> npm i -g @digitalbazaar/vc
<span class="g">$</span> vc verify --input credential.json \
     --did-resolver did-key</pre>
          <pre v-else><span class="g">✓</span> signature valid        <span class="c">ed25519 · did:key, self-resolving</span>
<span class="g">✓</span> contents unchanged     <span class="c">JCS canonicalization, RFC 8785</span>
<span class="g">✓</span> checked offline        <span class="c">0 network calls</span>
<span class="c">·</span> revocation unknown     <span class="c">no status list supplied</span>

<span class="y">GENUINE</span> — issued by the holder, unaltered</pre>
        </div>
      </div>
    </section>

    <!-- ═══ HOW IT WORKS ═══ -->
    <section class="section section-wash">
      <div class="pad">
        <p class="eyebrow">How it works</p>
        <h2 class="h-sec">From download to credentials you own, in four steps.</h2>
        <p class="p-sub">Nothing in this sequence registers you with anyone — the first step creates your account on the device itself.</p>

        <ol class="flow">
          <li v-for="step in steps" :key="step.n">
            <span class="flow-n">{{ step.n }}</span>
            <h3>{{ step.title }}</h3>
            <p>
              {{ step.body }}
              <template v-if="step.planned">
                {{ step.planned }} <StatusChip state="planned" />
              </template>
            </p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══ AUDIENCES ═══ -->
    <section class="section pad">
      <p class="eyebrow">Beyond learners</p>
      <h2 class="h-sec">Proof that travels to the people who need it.</h2>
      <p class="p-sub">The same credential a learner earns is the one a recruiter checks and an institution issues.</p>

      <div class="aud">
        <article class="aud-card">
          <div class="aud-rule aud-rule-r" />
          <div class="aud-body">
            <p class="aud-tag" style="color: rgb(var(--color-recruiter))">For employers</p>
            <h3>Hire verified talent, not resumes.</h3>
            <p>Discover candidates through credentials you can verify yourself and a transparent record of how they learned.</p>
            <div class="aud-pills">
              <span>Skill-based discovery</span>
              <span>Full record behind each credential</span>
              <span>Candidate consent required</span>
            </div>
            <NuxtLink to="/cloud#hiring" class="plausible-event-name=Nav-Recruiter chev" style="color: rgb(var(--color-recruiter))">
              See the hiring workflow <i>›</i>
            </NuxtLink>
          </div>
        </article>

        <article class="aud-card">
          <div class="aud-rule aud-rule-i" />
          <div class="aud-body">
            <p class="aud-tag" style="color: rgb(var(--color-institution))">For institutions</p>
            <h3>Your LMS, their credentials.</h3>
            <p>An open-source LMS where students own credentials they can prove anywhere, and institutions keep full control.</p>
            <div class="aud-pills">
              <span>Free self-hosted tier</span>
              <span>Skill-mapped curriculum</span>
              <span>Zero vendor lock-in</span>
            </div>
            <NuxtLink to="/cloud#learning-programs" class="plausible-event-name=Nav-Institutions chev" style="color: rgb(var(--color-institution))">
              See the program workflow <i>›</i>
            </NuxtLink>
          </div>
        </article>
      </div>

      <NuxtLink to="/cloud" class="cloud-bridge plausible-event-name=Nav-Cloud">
        <span class="cloud-bridge-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M9 29.5V11.25L20 6l11 5.25V29.5L20 35 9 29.5Z" stroke="currentColor" stroke-width="2.2" />
            <path d="M14.5 26.5V14.75L20 12l5.5 2.75V26.5L20 29.25 14.5 26.5Z" stroke="currentColor" stroke-width="2.2" />
          </svg>
        </span>
        <span class="cloud-bridge-copy">
          <b>Alexandria Cloud</b>
          <span>Turn learner-owned evidence into review, verification and auditable decisions.</span>
        </span>
        <span class="cloud-bridge-action">See the console <i>→</i></span>
      </NuxtLink>
    </section>

    <section class="section section-wash structure-section">
      <div class="pad structure-grid">
        <div>
          <p class="eyebrow">Free by structure</p>
          <h2 class="h-sec">Free cannot be a promise. It has to be a structure.</h2>
          <p class="p-sub">
            Learners do not pay to learn, hold a credential or prove it. Organizations fund the
            coordination around those rights — review queues, integrations, managed programs and support.
          </p>
          <NuxtLink to="/cloud" class="plausible-event-name=Nav-Cloud chev">See how Alexandria Cloud funds the core <i>›</i></NuxtLink>
        </div>
        <div class="structure-facts">
          <article><b>Learners pay nothing</b><span>Learning, assessment and portable credentials stay in the free app.</span></article>
          <article><b>The core stays open</b><span>AGPL licensing and independent verification make the promise inspectable.</span></article>
          <article><b>Organizations fund operations</b><span>They pay for workflow and service, never custody of a learner’s proof.</span></article>
        </div>
      </div>
      <div class="pad status-row">
        <div><StatusChip state="alpha" label="Alpha" /></div>
        <p><b>Built and shipped; still unproven.</b> The app runs today. No institution is operating it in production, and no employer has hired through an Alexandria credential yet.</p>
        <NuxtLink to="/trust" class="chev">Read the current claims <i>›</i></NuxtLink>
      </div>
    </section>


    <!-- ═══ TRUST ═══ -->
    <section class="section pad">
      <p class="eyebrow">Check for yourself</p>
      <h2 class="h-sec">Nothing here asks to be taken on faith.</h2>
      <div class="trust-strip">
        <NuxtLink :to="VERIFY_PATH" external no-prefetch class="trust-item plausible-event-name=Nav-Verify">
          <b>Verify a credential</b><span>Checked in your browser, no account</span>
        </NuxtLink>
        <NuxtLink to="/technology" class="plausible-event-name=Nav-Technology trust-item">
          <b>Read the format</b><span>The stack and credential scheme, named</span>
        </NuxtLink>
        <NuxtLink to="/trust" class="trust-item">
          <b>What we can claim</b><span>Security and compliance, dated</span>
        </NuxtLink>
        <a href="https://github.com/ifftu-dev/alexandria" target="_blank" rel="noopener noreferrer" class="trust-item plausible-event-name=CTA-GitHub">
          <b>Read the source</b><span>The app is AGPL-licensed and public</span>
        </a>
      </div>
    </section>

    <!-- ═══ CTA ═══ -->
    <section class="cta">
      <MeshGradient />
      <div class="hero-scrim" />
      <div class="pad cta-inner">
        <h2>Get in the queue.</h2>
        <p>Individuals join the waiting list and we write to them when it is their turn. Organizations run a pilot: one program or one role family, with success measures agreed before anyone starts.</p>
        <div class="cta-row">
          <button type="button" class="btn btn-lg plausible-event-name=EarlyAccess" @click="waitlist.open()">
            Join the waiting list
          </button>
          <NuxtLink to="/cloud#pilot" class="plausible-event-name=Nav-Pilots btn-ghost">Run a pilot</NuxtLink>
        </div>
        <p class="cta-alt">
          Prefer to read the code first?
          <a
            href="https://github.com/ifftu-dev/alexandria"
            target="_blank"
            rel="noopener noreferrer"
            class="plausible-event-name=CTA-GitHub"
          >It’s all on GitHub</a>.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cloud-bridge {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
  margin-top: 18px;
  padding: 18px 20px;
  border: 1px solid rgb(var(--color-primary) / 0.24);
  border-radius: 16px;
  background: linear-gradient(110deg, rgb(var(--color-primary) / 0.07), rgb(var(--color-card)) 45%);
  color: rgb(var(--color-foreground));
  text-decoration: none;
  transition: border-color 150ms ease, transform 150ms ease, box-shadow 150ms ease;
}
.cloud-bridge:hover {
  border-color: rgb(var(--color-primary) / 0.52);
  box-shadow: 0 12px 32px rgb(var(--color-primary) / 0.08);
  transform: translateY(-2px);
}
.cloud-bridge-mark { width: 36px; height: 36px; color: rgb(var(--color-primary)); }
.cloud-bridge-mark svg { display: block; width: 100%; height: 100%; }
.cloud-bridge-copy { display: grid; gap: 3px; min-width: 0; }
.cloud-bridge-copy b { font-size: 15px; }
.cloud-bridge-copy span { color: rgb(var(--color-muted-foreground)); font-size: 13.5px; line-height: 1.5; }
.cloud-bridge-action { color: rgb(var(--color-primary)); font-size: 13.5px; font-weight: 650; white-space: nowrap; }
.cloud-bridge-action i { font-style: normal; }
@media (max-width: 640px) {
  .cloud-bridge { grid-template-columns: auto minmax(0, 1fr); padding: 16px; }
  .cloud-bridge-action { grid-column: 2; }
}

.structure-section { padding-bottom: 0; }
.structure-grid { display: grid; gap: 30px; align-items: start; }
@media (min-width: 900px) { .structure-grid { grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 72px; } }
.structure-grid .chev { display: inline-flex; align-items: center; min-height: 44px; margin-top: 14px; color: rgb(var(--color-primary)); }
.structure-grid i, .status-row i { font-style: normal; }
.structure-facts { display: grid; gap: 0; border-top: 1px solid rgb(var(--color-border)); }
.structure-facts article { display: grid; gap: 5px; padding: 16px 0; border-bottom: 1px solid rgb(var(--color-border)); }
.structure-facts b { font-size: 14px; }
.structure-facts span { color: rgb(var(--color-muted-foreground)); font-size: 13.5px; line-height: 1.55; }
.status-row {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 18px; align-items: center;
  margin-top: 42px; padding-block: 20px; border-top: 1px solid rgb(var(--color-border));
}
.status-row p { margin: 0; color: rgb(var(--color-muted-foreground)); font-size: 13px; line-height: 1.6; }
.status-row p b { color: rgb(var(--color-foreground)); }
.status-row .chev { display: inline-flex; align-items: center; min-height: 44px; color: rgb(var(--color-primary)); font-size: 13px; white-space: nowrap; }
@media (max-width: 700px) {
  .status-row { grid-template-columns: 1fr; gap: 10px; }
  .status-row .chev { white-space: normal; }
}

.trust-strip { display: grid; gap: 12px; margin-top: 22px; }
@media (min-width: 700px) { .trust-strip { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 1040px) { .trust-strip { grid-template-columns: repeat(4, 1fr); } }
.trust-item {
  display: block; padding: 16px 18px; border-radius: 14px; text-decoration: none;
  border: 1px solid rgb(var(--color-border)); background: rgb(var(--color-card));
  transition: border-color 150ms ease, transform 150ms ease;
}
.trust-item:hover { border-color: rgb(var(--color-primary) / 0.5); transform: translateY(-2px); }
.trust-item b { display: block; font-size: 14px; color: rgb(var(--color-foreground)); }
.trust-item span { display: block; margin-top: 4px; font-size: 12.5px; line-height: 1.5; color: rgb(var(--color-muted-foreground)); }

</style>
