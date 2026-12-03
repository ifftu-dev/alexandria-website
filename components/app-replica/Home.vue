<script setup lang="ts">
// Replicates the app's src/pages/Home.vue (route /home) in its populated state, with the
// pieces it uses: InfoTip (HomeInfoTip), CourseCard (HomeCourseCard), AppModal with
// LearningPathView (GoalsModal, GoalsPathView) and AppButton (GoalsButton). Includes the
// layout's route padding (px-4 pt-6 pb-8 sm:px-6 lg:px-8 in src/layouts/AppLayout.vue).
// Order: greeting, resume hero, stats, Your goals, Your skill graph, Continue learning,
// Quick tutorials, Recommended for you.
// Differences: the data is the demo learner's; the greeting renders "Good afternoon" on the
// server and switches to the visitor's time of day on mount; the list entrance animations
// are left out; course, profile and reputation links show a notice. The app's other
// branches (loading skeletons, the username-conflict banner, the new-learner hero "Get
// started / Set your first learning goal / Browse skills", the empty course list) are not
// shown, since the demo learner never reaches them.
import { nextStep, pathFor, pct, replicaGoals, skillTarget, type ReplicaGoal } from './GoalsPathView.vue'
import type { HomeCourse } from './HomeCourseCard.vue'

const { go, say, learner } = useAppReplica()

const greeting = ref('Good afternoon')
onMounted(() => {
  const hour = new Date().getHours()
  greeting.value = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
})

// ── Stats (learner role: three cards) ──
const STATS = [
  { key: 'learning', label: 'Learning impact', value: '42', tipLabel: 'What is learning impact?', tip: 'The credit you’ve earned as a learner — the weighted value of credentials you’ve claimed by finishing courses.', icon: 'M12 6.5C10.5 5.5 8.5 5 6.5 5 5.5 5 4.7 5.1 4 5.3v12.4c.7-.2 1.5-.3 2.5-.3 2 0 4 .5 5.5 1.5m0-13.4c1.5-1 3.5-1.5 5.5-1.5 1 0 1.8.1 2.5.3v12.4c-.7-.2-1.5-.3-2.5-.3-2 0-4 .5-5.5 1.5m0-13.4V19.9', to: 'reputation' },
  { key: 'skills', label: 'Skills proven', value: '5', tipLabel: 'What does skills proven mean?', tip: 'Distinct skills backed by at least one credential in your profile.', icon: 'M9 12.5l2 2 4-4.5M12 3l2.09 1.26 2.43-.1.99 2.22 1.99 1.4-.55 2.37.55 2.37-1.99 1.4-.99 2.22-2.43-.1L12 21l-2.09-1.26-2.43.1-.99-2.22-1.99-1.4.55-2.37L4.5 10l1.99-1.4.99-2.22 2.43.1L12 3z', to: 'skills' },
  { key: 'confidence', label: 'Confidence', value: '70%', tipLabel: 'What is confidence?', tip: 'How well your skills are backed, averaged across them. It rises with more credentials from more independent issuers; tests you issue yourself can’t raise it on their own.', icon: 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3zM9.5 12l1.8 1.8 3.2-3.6', to: 'reputation' },
] as const
function openStat(to: string) {
  if (to === 'skills') go('skills')
  else say('Your reputation breakdown opens here in the app.')
}

// ── Goals rail ──
const goals = replicaGoals
const paths = computed(() => Object.fromEntries(goals.value.map((g) => [g.id, pathFor(g.skills)])))
const ringDash = 2 * Math.PI * 18
const selectedGoal = ref<ReplicaGoal | null>(null)

// ── Skill graph ──
const graphExpanded = ref(false)
const BLOOM: Record<string, string> = { remember: '#94a3b8', understand: '#6366f1', apply: '#a855f7', analyze: '#f59e0b', evaluate: '#10b981', create: '#e11d48' }
const GRAPH = [
  { id: 'welding-safety', name: 'Welding safety', bloom: 'apply', teaching: true, public: true },
  { id: 'metallurgy', name: 'Metallurgy basics', bloom: 'understand', teaching: false, public: true },
  { id: 'weld-symbols', name: 'Weld symbol reading', bloom: 'analyze', teaching: false, public: true },
  { id: 'bookkeeping', name: 'Bookkeeping basics', bloom: 'apply', teaching: false, public: true },
  { id: 'first-aid', name: 'Workshop first aid', bloom: 'remember', teaching: false, public: false },
]

// ── Courses ──
const ICON = {
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.6 2 3 0-3 .5-5.5.5-8z',
  symbol: 'M3 15h12l3-6M15 15l-3-6M3 15V9M18 9h3',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  ledger: 'M6 3h10l3 3v15H6zM9 9h7M9 13h7M9 17h4',
  chat: 'M4 5h16v10H9l-5 4zM8 9h8M8 12h5',
  music: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  shield: 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9.5 12l1.8 1.8 3.2-3.6',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01',
  joint: 'M3 14h7l2-4 2 4h7M12 10V5M9 7l3-2 3 2',
  meter: 'M5 4h14v16H5zM8 8h8v4H8zM9 16h.01M15 16h.01',
  quote: 'M7 3h7l4 4v14H7zM10 11h5M10 15h5M10 7h2',
}
/** Enrolled courses, newest activity first, as list_enrollments returns them. */
const ENROLLED = [
  { id: 'c-pipe', title: 'Pipe welding fundamentals', enrolled: '9/15/2026', from: '#b45309', to: '#7c2d12', icon: ICON.flame },
  { id: 'c-symbols', title: 'Reading weld symbols', enrolled: '9/20/2026', from: '#475569', to: '#1e293b', icon: ICON.symbol },
  { id: 'c-solar', title: 'Solar panel installation basics', enrolled: '10/3/2026', from: '#d97706', to: '#0f766e', icon: ICON.sun },
  { id: 'c-books', title: 'Bookkeeping for small workshops', enrolled: '8/11/2026', from: '#047857', to: '#064e3b', icon: ICON.ledger },
  { id: 'c-english', title: 'Spoken English for the workplace', enrolled: '11/2/2026', from: '#4f46e5', to: '#312e81', icon: ICON.chat },
  { id: 'c-guitar', title: 'Guitar: fretboard theory', enrolled: '11/18/2026', from: '#be185d', to: '#581c87', icon: ICON.music },
]
const TUTORIALS = [
  { id: 't-tack', title: 'Tacking a butt joint in 5 minutes', description: 'Fit-up, gap and four even tacks before the root pass.', author: 'Ravi Kumar', from: '#ea580c', to: '#9a3412', icon: ICON.joint },
  { id: 't-meter', title: 'Testing a solar panel with a multimeter', description: 'Open-circuit voltage and short-circuit current, step by step.', author: 'Wei Chen', from: '#ca8a04', to: '#a16207', icon: ICON.meter },
  { id: 't-quote', title: 'Writing a simple job quote', description: 'Materials, labor and a clear total your customer can trust.', author: 'Amara Okafor', from: '#059669', to: '#065f46', icon: ICON.quote },
]
const RECOMMENDED: HomeCourse[] = [
  { id: 'c-arc', title: 'Arc welding safety', description: 'Protective gear, fume control, fire watch and safe setups for stick and MIG welding.', author: 'Thabo Nkosi', tags: ['Welding', 'Safety', 'Beginner', 'Workshop'], from: '#dc2626', to: '#7f1d1d', icon: ICON.shield },
  { id: 'c-wiring', title: 'Electrical wiring basics', description: 'Circuits, cable sizing, earthing and safe connections for homes and small shops.', author: 'María López', tags: ['Electrical', 'Beginner'], from: '#0369a1', to: '#1e3a8a', icon: ICON.bolt },
  { id: 'c-service', title: 'Customer service essentials', description: 'Greeting, listening, quoting and following up so customers come back.', author: 'Yuki Tanaka', tags: ['Business', 'Communication'], from: '#0d9488', to: '#134e4a', icon: ICON.smile },
]
const PLAYER = 'The course player opens here in the app.'
const PROFILE = 'The instructor’s profile opens here in the app.'
const BOOK = 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253'
</script>

<template>
  <div class="hm-route">
    <div class="hm-greet">
      <h1 class="hm-greeting">{{ greeting }}, {{ learner }}</h1>
      <p class="hm-status">You’re connected and ready to learn.</p>
    </div>

    <!-- Hero: resume the current course -->
    <button type="button" class="hm-hero" @click="say(PLAYER)">
      <div class="hm-hero-text">
        <p class="hm-hero-eyebrow">Pick up where you left off</p>
        <p class="hm-hero-title">Pipe welding fundamentals</p>
      </div>
      <span class="hm-hero-cta">
        Resume course
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m0 0l-6-6m6 6l-6 6" /></svg>
      </span>
    </button>

    <!-- Reputation stat band -->
    <section class="hm-mb6">
      <div class="hm-stats">
        <div v-for="s in STATS" :key="s.key" class="hm-stat-wrap">
          <button type="button" class="hm-stat" @click="openStat(s.to)">
            <span class="hm-stat-head">
              <span class="hm-stat-icon" :class="`hm-stat-icon--${s.key}`">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" :d="s.icon" /></svg>
              </span>
              <span class="hm-stat-label">{{ s.label }}</span>
            </span>
            <span class="hm-stat-value">{{ s.value }}</span>
          </button>
          <AppReplicaHomeInfoTip class="hm-stat-tip" :label="s.tipLabel" :text="s.tip" />
        </div>
      </div>
    </section>

    <!-- Goals rail -->
    <section class="hm-mb8">
      <div class="hm-sec-head hm-mb3">
        <div class="hm-sec-title">
          <h2 class="hm-h2">Your goals</h2>
          <span v-if="goals.length" class="hm-xs">{{ goals.length }}</span>
        </div>
        <button type="button" class="hm-view-all" @click="go('goals')">View all</button>
      </div>
      <div class="hm-rail hm-rail--goals">
        <button v-for="g in goals" :key="g.id" type="button" class="hm-goal" @click="selectedGoal = g">
          <svg width="46" height="46" viewBox="0 0 46 46" class="hm-ring">
            <circle cx="23" cy="23" r="18" fill="none" stroke="var(--app-border)" stroke-width="4" />
            <circle
              cx="23" cy="23" r="18" fill="none" stroke="var(--app-primary)" stroke-width="4" stroke-linecap="round"
              :stroke-dasharray="ringDash" :stroke-dashoffset="ringDash * (1 - pct(paths[g.id]) / 100)" transform="rotate(-90 23 23)"
            />
            <text x="23" y="23" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="600" fill="var(--app-foreground)">{{ pct(paths[g.id]) }}%</text>
          </svg>
          <div class="hm-goal-text">
            <p class="hm-goal-label">{{ g.label }}</p>
            <p v-if="nextStep(paths[g.id])" class="hm-goal-next">Next: {{ nextStep(paths[g.id]) }}</p>
            <p v-else-if="paths[g.id] && paths[g.id]!.total > 0 && paths[g.id]!.earned === paths[g.id]!.total" class="hm-goal-ready">You’re ready 🎉</p>
          </div>
        </button>
        <button type="button" class="hm-goal hm-goal--add" @click="go('goals', 'add')">
          <span class="hm-goal-plus">+</span>
          <span class="hm-goal-add">Add a goal</span>
        </button>
        <div class="hm-rail-gap" aria-hidden="true" />
      </div>
    </section>

    <!-- Skill graph summary -->
    <section class="hm-mb8">
      <div class="hm-card hm-graph">
        <button type="button" class="hm-graph-toggle" @click="graphExpanded = !graphExpanded">
          <span class="hm-h2">Your skill graph</span>
          <span class="hm-xs">{{ graphExpanded ? 'Hide ▴' : 'Expand ▾' }}</span>
        </button>
        <div v-if="graphExpanded" class="hm-graph-body">
          <div class="hm-chips">
            <button
              v-for="n in GRAPH" :key="n.id" type="button" class="hm-chip"
              :class="{ 'hm-chip--teaching': n.teaching, 'hm-chip--private': !n.public }"
              :title="`Skill level: ${n.bloom}`" @click="go(...skillTarget(n.id))"
            >
              <span class="hm-chip-dot" :style="{ background: BLOOM[n.bloom] }" />
              {{ n.name }}
            </button>
          </div>
          <div class="hm-mt4">
            <AppReplicaGoalsButton variant="outline" size="sm" @click="go('skills')">Manage visibility &amp; teaching</AppReplicaGoalsButton>
          </div>
        </div>
      </div>
    </section>

    <!-- Continue learning -->
    <section class="hm-mb10">
      <div class="hm-sec-head hm-mb4"><h2 class="hm-h2">Continue learning</h2></div>
      <div class="hm-rail hm-rail--courses">
        <a v-for="c in ENROLLED" :key="c.id" href="#" class="hm-enrolled" @click.prevent="say(PLAYER)">
          <div class="hm-card hm-lift">
            <div class="hm-enrolled-thumb">
              <div class="hm-fill"><AppReplicaHomeThumb :from="c.from" :to="c.to" :icon="c.icon" /></div>
              <div class="hm-pill-at">
                <span class="hm-pill hm-pill--course">
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" :d="BOOK" /></svg>
                  Course
                </span>
              </div>
              <div class="hm-progress"><div class="hm-progress-bar" /></div>
            </div>
            <div class="hm-enrolled-body">
              <h3 class="hm-card-title">{{ c.title }}</h3>
              <div class="hm-enrolled-meta">
                <span class="hm-badge">active</span>
                <span class="hm-xs">Enrolled {{ c.enrolled }}</span>
              </div>
            </div>
          </div>
        </a>
        <div class="hm-rail-gap" aria-hidden="true" />
      </div>
    </section>

    <!-- Quick tutorials -->
    <section class="hm-mb10">
      <div class="hm-sec-head hm-mb4">
        <div class="hm-sec-title">
          <svg class="hm-tut-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 class="hm-h2">Quick tutorials</h2>
        </div>
        <span class="hm-xs">{{ TUTORIALS.length }} tutorials</span>
      </div>
      <div class="hm-rail hm-rail--courses hm-rail--pad">
        <a v-for="t in TUTORIALS" :key="t.id" href="#" class="hm-tutorial" @click.prevent="say(PLAYER)">
          <div class="hm-card hm-lift">
            <div class="hm-tutorial-thumb">
              <div class="hm-fill"><AppReplicaHomeThumb :from="t.from" :to="t.to" :icon="t.icon" /></div>
              <div class="hm-pill-at hm-pill hm-pill--tutorial">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                Tutorial
              </div>
            </div>
            <div class="hm-tutorial-body">
              <h3 class="hm-card-title">{{ t.title }}</h3>
              <p class="hm-tutorial-desc">{{ t.description }}</p>
              <button type="button" class="hm-tutorial-author" @click.stop.prevent="say(PROFILE)">{{ t.author }}</button>
            </div>
          </div>
        </a>
        <div class="hm-rail-gap" aria-hidden="true" />
      </div>
    </section>

    <!-- Recommended courses -->
    <section>
      <div class="hm-sec-head hm-mb4">
        <h2 class="hm-h2">Recommended for you</h2>
        <span class="hm-xs">{{ RECOMMENDED.length }} courses</span>
      </div>
      <div class="hm-grid">
        <AppReplicaHomeCourseCard v-for="c in RECOMMENDED" :key="c.id" :course="c" />
      </div>
    </section>

    <!-- Goal detail (a goal card opens its path in place) -->
    <AppReplicaGoalsModal v-if="selectedGoal" :title="selectedGoal.label" max-width="40rem" @close="selectedGoal = null">
      <AppReplicaGoalsPathView :path="pathFor(selectedGoal.skills)" />
      <div class="hm-modal-actions">
        <AppReplicaGoalsButton variant="outline" size="sm" @click="selectedGoal = null">Close</AppReplicaGoalsButton>
        <AppReplicaGoalsButton size="sm" @click="go('goals')">View all</AppReplicaGoalsButton>
      </div>
    </AppReplicaGoalsModal>
  </div>
</template>

<style scoped>
.hm-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); text-align: start; }
@container ar (min-width: 640px) { .hm-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .hm-route { padding-inline: 2rem; } }
p, h1, h2, h3 { margin: 0; }
h1, h2, h3 { letter-spacing: -0.015em; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: start; }
a { color: inherit; text-decoration: none; }
.hm-mb3 { margin-bottom: 0.75rem; }
.hm-mb4 { margin-bottom: 1rem; }
.hm-mb6 { margin-bottom: 1.5rem; }
.hm-mb8 { margin-bottom: 2rem; }
.hm-mb10 { margin-bottom: 2.5rem; }
.hm-mt4 { margin-top: 1rem; }
.hm-h2 { font-size: 1rem; line-height: 1.5rem; font-weight: 600; color: var(--app-foreground); letter-spacing: -0.015em; }
.hm-xs { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.hm-card { background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg, 1rem); box-shadow: var(--shadow-sm); overflow: hidden; }
.hm-sec-head { display: flex; align-items: center; justify-content: space-between; }
.hm-sec-title { display: flex; align-items: center; gap: 0.5rem; }

/* Greeting */
.hm-greet { margin-bottom: 1.5rem; }
.hm-greeting { font-family: var(--font-app-greeting, 'Libre Baskerville', 'DM Serif Display', Georgia, serif); font-size: 1.5rem; font-weight: 400; line-height: 1.3; letter-spacing: -0.01em; color: var(--app-foreground); }
@container ar (min-width: 640px) { .hm-greeting { font-size: 1.75rem; } }
.hm-status { margin-top: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }

/* Hero */
.hm-hero {
  display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%; margin-bottom: 1.5rem;
  padding: 1.1rem 1.25rem; border-radius: 1rem; text-align: left; color: #fff;
  background:
    radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--app-accent) 65%, transparent), transparent 60%),
    linear-gradient(120deg, color-mix(in srgb, var(--app-primary) 92%, black), color-mix(in srgb, var(--app-primary) 70%, black));
  box-shadow: 0 8px 24px -10px color-mix(in srgb, var(--app-primary) 60%, transparent);
  transition-property: scale, box-shadow, transform; transition-duration: 120ms; transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.hm-hero:hover { transform: translateY(-1px); box-shadow: 0 12px 30px -10px color-mix(in srgb, var(--app-primary) 70%, transparent); }
.hm-hero:active { scale: 0.99; }
.dark .hm-hero {
  background:
    radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--app-accent) 20%, transparent), transparent 60%),
    linear-gradient(120deg, color-mix(in srgb, var(--app-primary) 55%, black), color-mix(in srgb, var(--app-primary) 45%, black));
}
.hm-hero-text { min-width: 0; text-align: start; }
.hm-hero-eyebrow { font-size: 0.7rem; line-height: 1.6; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.hm-hero-title { margin-top: 0.15rem; font-size: 1.1rem; font-weight: 600; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hm-hero-cta {
  display: inline-flex; align-items: center; gap: 0.4rem; flex-shrink: 0; padding: 0.5rem 0.9rem; border-radius: 0.625rem;
  font-size: 0.85rem; line-height: 1.6; font-weight: 600; background: rgb(255 255 255 / 0.16);
}
.hm-hero-cta svg { width: 1rem; height: 1rem; transition: transform 150ms; }
.hm-hero:hover .hm-hero-cta svg { transform: translateX(0.125rem); }
@container ar (max-width: 639px) {
  .hm-hero { flex-direction: column; align-items: stretch; }
  .hm-hero-title { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .hm-hero-cta { justify-content: center; }
}

/* Stats */
.hm-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
@container ar (min-width: 640px) { .hm-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.hm-stat-wrap { position: relative; }
.hm-stat {
  display: flex; flex-direction: column; justify-content: space-between; width: 100%; height: 100%; gap: 0.4rem;
  padding: 0.75rem 0.9rem; border-radius: 0.75rem; background: var(--app-card); box-shadow: 0 1px 2px rgb(0 0 0 / 5%); text-align: left;
  transition-property: scale, box-shadow, transform; transition-duration: 120ms; transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.hm-stat:hover { box-shadow: 0 4px 12px rgb(0 0 0 / 8%); transform: translateY(-1px); }
.hm-stat:active { scale: 0.98; }
.hm-stat-head { display: flex; align-items: center; gap: 0.45rem; }
.hm-stat-icon { display: inline-flex; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; flex-shrink: 0; border-radius: 0.5rem; }
.hm-stat-icon svg { width: 0.9rem; height: 0.9rem; }
.hm-stat-icon--learning { background: color-mix(in srgb, var(--app-accent) 15%, transparent); color: var(--app-accent); }
.hm-stat-icon--skills { background: color-mix(in srgb, var(--app-success) 15%, transparent); color: var(--app-success); }
.hm-stat-icon--confidence { background: color-mix(in srgb, var(--app-governance) 15%, transparent); color: var(--app-governance); }
.hm-stat-label { font-size: 0.7rem; line-height: 1.6; color: var(--app-muted-foreground); }
.hm-stat-value { font-size: 1.35rem; font-weight: 600; line-height: 1.1; color: var(--app-foreground); }
.hm-stat-tip { position: absolute; inset-inline-end: 0.5rem; top: 0.5rem; }

/* Rails (horizontal scrollers) */
.hm-rail { display: flex; overflow-x: auto; margin-inline: -1rem; padding: 0 1rem 0.5rem; scrollbar-width: thin; scrollbar-color: var(--app-border) transparent; }
.hm-rail--goals { gap: 1rem; }
.hm-rail--courses { gap: 1.25rem; scroll-snap-type: x mandatory; }
.hm-rail--pad { scroll-padding-inline-start: 1rem; }
.hm-rail-gap { width: 1rem; flex-shrink: 0; }
@container ar (min-width: 640px) {
  .hm-rail { margin-inline: 0; padding-inline: 0; }
  .hm-rail--pad { scroll-padding-inline-start: 0; }
  .hm-rail-gap { display: none; }
}
.pw-window.is-inline .hm-rail, .pw-window.is-inline .hm-card,
.pw-window.is-inline .hm-enrolled-thumb, .pw-window.is-inline .hm-tutorial-thumb,
.pw-window.is-inline .hm-hero-title, .pw-window.is-inline .hm-goal-label, .pw-window.is-inline .hm-goal-next,
.pw-window.is-inline .hm-card-title, .pw-window.is-inline .hm-tutorial-desc, .pw-window.is-inline .hm-tutorial-author { overflow: clip; }

/* Goals rail */
.hm-sec-head .hm-view-all { font-size: 0.75rem; line-height: 1rem; color: var(--app-primary); }
.hm-view-all:hover { text-decoration: underline; }
.hm-goal {
  display: flex; align-items: center; gap: 0.75rem; width: 16rem; flex-shrink: 0; padding: 0.85rem; border-radius: 0.85rem;
  background: var(--app-card); box-shadow: 0 1px 2px rgb(0 0 0 / 5%);
  transition-property: scale, box-shadow, transform; transition-duration: 120ms; transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.hm-goal > * { pointer-events: none; }
.hm-goal:hover { box-shadow: 0 4px 12px rgb(0 0 0 / 8%); transform: translateY(-1px); }
.hm-goal:active { scale: 0.98; }
.hm-goal--add { justify-content: center; border: 1px dashed var(--app-border); background: transparent; box-shadow: none; }
.hm-goal--add:hover { box-shadow: 0 4px 12px rgb(0 0 0 / 8%); }
.hm-ring { flex-shrink: 0; }
.hm-ring circle:last-of-type { transition: stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1); }
.hm-goal-text { min-width: 0; text-align: start; }
.hm-goal-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.hm-goal:hover .hm-goal-label { color: var(--app-primary); }
.hm-goal-next, .hm-goal-ready { margin-top: 0.125rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.hm-goal-ready { color: var(--app-success); }
.hm-goal-plus { font-size: 1.5rem; line-height: 1; color: var(--app-muted-foreground); }
.hm-goal-add { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-muted-foreground); }

/* Skill graph */
.hm-graph-toggle { display: flex; width: 100%; align-items: center; justify-content: space-between; padding: 1rem; text-align: start; }
.hm-graph-body { border-top: 1px solid var(--app-border); padding: 1rem; }
.hm-chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.hm-chip {
  display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.75rem; line-height: 1.6; padding: 0.2rem 0.6rem;
  border-radius: 999px; background: var(--app-muted); color: var(--app-foreground);
  transition-property: scale, background-color; transition-duration: 120ms;
}
.hm-chip:hover { background: color-mix(in srgb, var(--app-primary) 16%, var(--app-muted)); }
.hm-chip:active { scale: 0.97; }
.hm-chip--teaching, .hm-chip--teaching:hover { background: color-mix(in srgb, var(--app-primary) 85%, black); color: #fff; }
.hm-chip--private { opacity: 0.55; border: 1px dashed var(--app-border); }
.hm-chip-dot { width: 0.5rem; height: 0.5rem; border-radius: 9999px; flex-shrink: 0; }

/* Course rails */
.hm-enrolled, .hm-tutorial { flex-shrink: 0; scroll-snap-align: start; transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1); }
.hm-enrolled { width: 16rem; }
.hm-tutorial { width: 18rem; }
.hm-enrolled:active, .hm-tutorial:active { scale: 0.985; }
.hm-lift { transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms cubic-bezier(0.22, 1, 0.36, 1); }
.hm-lift:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
.hm-enrolled-thumb { position: relative; aspect-ratio: 16 / 9; overflow: hidden; }
.hm-tutorial-thumb {
  position: relative; aspect-ratio: 2 / 1; overflow: hidden;
  background: linear-gradient(to bottom right, color-mix(in srgb, var(--app-primary) 20%, transparent), color-mix(in srgb, var(--app-accent) 10%, transparent), color-mix(in srgb, var(--app-primary) 5%, transparent));
}
.hm-fill { width: 100%; height: 100%; }
.hm-fill svg { display: block; }
.hm-pill-at { position: absolute; top: 0.5rem; inset-inline-start: 0.5rem; }
.hm-pill {
  display: inline-flex; align-items: center; gap: 0.25rem; border-radius: 9999px; padding: 0.125rem 0.5rem;
  font-size: 10px; line-height: 1.6; font-weight: 600; color: #fff;
  box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
}
.hm-pill svg { width: 0.75rem; height: 0.75rem; }
.hm-pill--course { background: color-mix(in srgb, var(--app-success) 80%, black); }
.hm-pill--tutorial { background: color-mix(in srgb, var(--app-primary) 90%, transparent); }
.hm-progress { position: absolute; bottom: 0; inset-inline: 0; height: 0.375rem; background: rgb(0 0 0 / 0.3); }
.hm-progress-bar { height: 100%; width: 0; background: var(--app-primary); }
.hm-enrolled-body { padding: 1rem; }
.hm-card-title {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500;
  color: var(--app-foreground); transition: color 150ms;
}
.hm-enrolled:hover .hm-card-title, .hm-tutorial:hover .hm-card-title { color: var(--app-primary); }
.hm-enrolled-meta { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.375rem; }
.hm-badge {
  display: inline-flex; align-items: center; padding: 0.125rem 0.5rem; font-size: 0.75rem; line-height: 1.6; font-weight: 500;
  border-radius: 9999px; background: color-mix(in srgb, var(--app-primary) 15%, transparent); color: var(--app-primary);
}
.hm-tutorial-body { padding: 0.75rem; }
.hm-tutorial-desc { margin-top: 0.125rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; }
.hm-tutorial-author {
  display: block; max-width: 100%; margin-top: 0.25rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground);
}
.hm-tutorial-author:hover { color: var(--app-primary); text-decoration: underline; }
.hm-tut-icon { width: 1.25rem; height: 1.25rem; color: var(--app-primary); }

/* Recommended grid */
.hm-grid { display: grid; gap: 1.5rem; }
@container ar (min-width: 640px) { .hm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container ar (min-width: 1024px) { .hm-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container ar (min-width: 1280px) { .hm-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }

.hm-modal-actions { margin-top: 1.25rem; display: flex; justify-content: flex-end; gap: 0.5rem; }
</style>
