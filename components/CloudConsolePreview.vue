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
 * Every sidebar destination is a screen in components/cloud-console/, rebuilt
 * from the matching console view, and so is Operations → Verify credentials,
 * reached from its section tab or the Bulk verification card. Their data is invented and chosen so each
 * screen shows every state it can be in (every run status, pending and decided
 * reviews, and so on), which no single real organization would at once.
 *
 * Deliberate differences from the console, all of them about data or copy:
 *  - The "candidates cannot be contacted yet" banner is left out; it only shows
 *    until an organization proves its domain.
 *  - Copy uses American spelling, where the console currently says
 *    "organisation", "Programme" and "modelling".
 *
 * Two modes, so a scrolling app never sits inside the scrolling page:
 *  - Inline, it is a window that never scrolls: the console's desktop layout
 *    at a fixed aspect ratio, faded at the bottom, so the wheel and touch
 *    always move the page. The sidebar still switches screens. On a phone the
 *    desktop layout is too small to use, so the whole window is one button.
 *  - "Open full view" moves it into a fullscreen dialog (teleported to <body>,
 *    page scroll locked) where the console scrolls as the real one does, and
 *    where a phone gets the console's own mobile layout.
 *
 * Breakpoints are container queries on the replica rather than media queries,
 * so it lays out as the console would in a window of the same width. Inline at
 * any width, and in the full view wider than 900px, the console is laid out at
 * least 1180px wide (its desktop layout, as on a laptop) and scaled down with
 * stepped `zoom` to fit: pure CSS, so the prerendered page does not reflow on
 * hydration.
 */
import {
  CloudConsoleGovernance, CloudConsoleHiring, CloudConsoleOperations, CloudConsolePeople,
  CloudConsoleReviews, CloudConsoleRuns, CloudConsoleTalent, CloudConsoleToday, CloudConsoleVerify,
} from '#components'

type Screen = 'hiring' | 'today' | 'talent' | 'runs' | 'reviews' | 'people' | 'governance' | 'operations' | 'verify'
type Group = 'hiring' | 'governance' | 'operations'

const SCREENS = {
  hiring: CloudConsoleHiring,
  today: CloudConsoleToday,
  talent: CloudConsoleTalent,
  runs: CloudConsoleRuns,
  reviews: CloudConsoleReviews,
  people: CloudConsolePeople,
  governance: CloudConsoleGovernance,
  operations: CloudConsoleOperations,
  verify: CloudConsoleVerify,
} satisfies Record<Screen, unknown>

/** App.vue's NAV, in its order. */
const NAV: { screen: Screen, icon: string, label: string, badge?: number }[] = [
  { screen: 'hiring', icon: 'hiring', label: 'Hiring' },
  { screen: 'today', icon: 'inbox', label: 'Today' },
  { screen: 'talent', icon: 'search', label: 'Talent' },
  { screen: 'runs', icon: 'runs', label: 'Assessments' },
  { screen: 'reviews', icon: 'reviews', label: 'Integrity', badge: 4 },
  { screen: 'people', icon: 'candidates', label: 'People' },
  { screen: 'governance', icon: 'audit', label: 'Governance' },
  { screen: 'operations', icon: 'overview', label: 'Operations' },
]

/**
 * App.vue's section groups: the tab bar over every screen in a group. A tab
 * with a screen here opens it; the rest are labels.
 */
const SECTIONS: Record<Group, { label: string, tabs: { label: string, screen?: Screen }[] }> = {
  hiring: { label: 'Hiring', tabs: [{ label: 'Overview', screen: 'hiring' }, { label: 'Role requirements' }, { label: 'Compare evidence' }, { label: 'Access' }, { label: 'Interviews and offers' }] },
  governance: { label: 'Governance', tabs: [{ label: 'Overview', screen: 'governance' }, { label: 'Audit chain' }, { label: 'Organization settings' }, { label: 'Assistant access' }] },
  operations: {
    label: 'Operations',
    tabs: [
      { label: 'Overview', screen: 'operations' }, { label: 'Verify credentials', screen: 'verify' }, { label: 'Programs' }, { label: 'Cohorts' },
      { label: 'Plan and usage' }, { label: 'Validity pilot' }, { label: 'Integrations' }, { label: 'Record store' },
    ],
  },
}

/** The group a screen belongs to, which also decides the sidebar item lit for it. */
const GROUP_OF: Partial<Record<Screen, Group>> = { hiring: 'hiring', governance: 'governance', operations: 'operations', verify: 'operations' }

const screen = ref<Screen>('hiring')
/** Fullscreen dialog open: the only mode in which the console scrolls. */
const full = ref(false)
/** Inline window too narrow to use the console in, so it is one big button. */
const compact = ref(false)
const root = ref<HTMLElement | null>(null)
const dialog = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
const openBtn = ref<HTMLButtonElement | null>(null)
let observer: ResizeObserver | undefined
const section = computed(() => {
  const group = GROUP_OF[screen.value]
  return group ? SECTIONS[group] : undefined
})
/** The sidebar item for the screen on show: a group's screens light its home. */
const navScreen = computed<Screen>(() => GROUP_OF[screen.value] ?? screen.value)
const navOpen = ref(false)
const note = ref('')
const body = ref<HTMLElement | null>(null)
let noteTimer: ReturnType<typeof setTimeout> | undefined

const { setTheme } = useTheme()

function go(next: Screen) {
  navOpen.value = false
  screen.value = next
  body.value?.scrollTo({ top: 0 })
}

// Screens open each other as the console's links do (a tool card, "All runs →").
provide('cloud-console-go', go)

function say(message: string) {
  note.value = message
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.value = '' }, 2600)
}

/** The console's own theme switch, wired to the site's: they are one setting here. */
function toggleTheme() {
  setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
}

/** Below this inline width the desktop layout is too small to tap, so the window opens the full view instead. */
const COMPACT_BELOW = 640

async function openFull() {
  full.value = true
  document.documentElement.style.overflow = 'hidden'
  document.addEventListener('keydown', onKey)
  await nextTick()
  closeBtn.value?.focus()
}

async function closeFull() {
  if (!full.value) return
  full.value = false
  document.documentElement.style.overflow = ''
  document.removeEventListener('keydown', onKey)
  await nextTick()
  openBtn.value?.focus()
}

/** Escape closes; Tab stays inside the dialog while it is open. */
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeFull()
    return
  }
  if (event.key !== 'Tab' || !dialog.value) return
  const focusable = [...dialog.value.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null)
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  if (!root.value) return
  observer = new ResizeObserver(([entry]) => {
    if (entry) compact.value = entry.contentRect.width < COMPACT_BELOW
  })
  observer.observe(root.value)
})

onBeforeUnmount(() => {
  clearTimeout(noteTimer)
  observer?.disconnect()
  if (full.value) {
    document.documentElement.style.overflow = ''
    document.removeEventListener('keydown', onKey)
  }
})
</script>

<template>
  <div ref="root" class="cc-slot">
    <Teleport to="body" :disabled="!full">
      <div
        ref="dialog"
        :class="full ? 'cc-overlay' : 'cc-inline'"
        :role="full ? 'dialog' : undefined"
        :aria-modal="full ? 'true' : undefined"
        :aria-label="full ? 'Alexandria Cloud console preview, full view' : undefined"
      >
        <div v-if="full" class="cc-overlay-bar">
          <span class="cc-overlay-title">Console preview · demo data</span>
          <button ref="closeBtn" class="cc-overlay-close" type="button" @click="closeFull">
            Close <kbd>Esc</kbd>
          </button>
        </div>
        <div class="cloud-console" :class="full ? 'is-full' : 'is-inline'" aria-label="Alexandria Cloud console preview">
          <div class="cc-frame" :inert="(!full && compact) || undefined">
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
                    <CloudConsoleIcon :name="navOpen ? 'close' : 'menu'" />
                  </button>
                </div>

                <nav class="cc-nav" :class="{ open: navOpen }" aria-label="Console preview navigation">
                  <button
                    v-for="item in NAV"
                    :key="item.screen"
                    type="button"
                    :class="{ active: item.screen === navScreen }"
                    :aria-current="item.screen === navScreen ? 'page' : undefined"
                    @click="go(item.screen)"
                  >
                    <CloudConsoleIcon :name="item.icon" />
                    {{ item.label }}
                    <span v-if="item.badge" class="cc-badge">{{ item.badge }}</span>
                  </button>
                </nav>

                <div class="cc-sidebar-foot" :class="{ expanded: navOpen }">
                  <button class="cc-command" type="button" aria-label="Commands" @click="say('Commands open the console’s ⌘K palette.')">
                    <CloudConsoleIcon name="search" />
                    <span>Commands</span><kbd>⌘ K</kbd>
                  </button>
                  <span class="cc-icon-btn" aria-hidden="true"><CloudConsoleIcon name="help" /></span>
                  <span class="cc-icon-btn" aria-hidden="true"><span class="cc-keyboard">⌨</span></span>
                  <button class="cc-icon-btn cc-theme" type="button" aria-label="Switch theme" @click="toggleTheme">
                    <CloudConsoleIcon class="cc-moon" name="moon" />
                    <CloudConsoleIcon class="cc-sun" name="sun" />
                  </button>
                  <span class="cc-spacer" />
                  <span class="cc-icon-btn" aria-hidden="true"><CloudConsoleIcon name="exit" /></span>
                </div>
              </aside>

              <div ref="body" class="cc-content">
                <nav v-if="section" class="cc-section-nav" :aria-label="`${section.label} sections`">
                  <span class="cc-section-label">{{ section.label }}</span>
                  <template v-for="tab in section.tabs" :key="tab.label">
                    <button
                      v-if="tab.screen"
                      type="button"
                      class="cc-section-link"
                      :class="{ active: tab.screen === screen }"
                      :aria-current="tab.screen === screen ? 'page' : undefined"
                      @click="go(tab.screen)"
                    >
                      {{ tab.label }}
                    </button>
                    <span v-else class="cc-section-link">{{ tab.label }}</span>
                  </template>
                </nav>
                <component :is="SCREENS[screen]" />
              </div>
            </div>
          </div>

          <Transition name="cc-note">
            <div v-if="note" class="cc-note" role="status">{{ note }}</div>
          </Transition>

          <template v-if="!full">
            <button class="cc-open-cover" type="button" tabindex="-1" aria-hidden="true" @click="openFull" />
            <button ref="openBtn" class="cc-open" type="button" @click="openFull">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
              Open full view
            </button>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
/* Unscoped on purpose: the screens are child components and share these. Every
   class is `cc-` prefixed, so nothing here can reach the rest of the site. */
/* Palette tokens live in assets/css/main.css; they key off `.dark` on <html>.
   Sizes are the console's own (styles.css), in the same units. */
.cloud-console {
  position: relative;
  container: ccw / inline-size;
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
   makes the rendered width exactly the window's. Inline, the steps go all the
   way down to a phone, where the window is a thumbnail of the desktop layout.
   In the full view, below 900px is the console's own mobile layout at 1:1.
   The wider steps name `.cloud-console` so they outrank the inline ones. */
@container ccw (min-width: 1px) { .is-inline .cc-frame { zoom: 0.24; width: calc(100cqw / 0.24); height: calc(100% / 0.24); } }
@container ccw (min-width: 300px) { .is-inline .cc-frame { zoom: 0.25; width: calc(100cqw / 0.25); height: calc(100% / 0.25); } }
@container ccw (min-width: 330px) { .is-inline .cc-frame { zoom: 0.28; width: calc(100cqw / 0.28); height: calc(100% / 0.28); } }
@container ccw (min-width: 360px) { .is-inline .cc-frame { zoom: 0.3; width: calc(100cqw / 0.3); height: calc(100% / 0.3); } }
@container ccw (min-width: 420px) { .is-inline .cc-frame { zoom: 0.35; width: calc(100cqw / 0.35); height: calc(100% / 0.35); } }
@container ccw (min-width: 480px) { .is-inline .cc-frame { zoom: 0.4; width: calc(100cqw / 0.4); height: calc(100% / 0.4); } }
@container ccw (min-width: 560px) { .is-inline .cc-frame { zoom: 0.47; width: calc(100cqw / 0.47); height: calc(100% / 0.47); } }
@container ccw (min-width: 660px) { .is-inline .cc-frame { zoom: 0.55; width: calc(100cqw / 0.55); height: calc(100% / 0.55); } }
@container ccw (min-width: 760px) { .is-inline .cc-frame { zoom: 0.64; width: calc(100cqw / 0.64); height: calc(100% / 0.64); } }
@container ccw (min-width: 840px) { .is-inline .cc-frame { zoom: 0.7; width: calc(100cqw / 0.7); height: calc(100% / 0.7); } }
@container ccw (min-width: 900px) { .cloud-console .cc-frame { zoom: 0.72; width: calc(100cqw / 0.72); height: calc(100% / 0.72); } }
@container ccw (min-width: 1000px) { .cloud-console .cc-frame { zoom: 0.8; width: calc(100cqw / 0.8); height: calc(100% / 0.8); } }
@container ccw (min-width: 1100px) { .cloud-console .cc-frame { zoom: 0.87; width: calc(100cqw / 0.87); height: calc(100% / 0.87); } }
@container ccw (min-width: 1200px) { .cloud-console .cc-frame { zoom: 0.94; width: calc(100cqw / 0.94); height: calc(100% / 0.94); } }
@container ccw (min-width: 1300px) { .cloud-console .cc-frame { zoom: 1; width: 100%; height: 100%; } }

/* ── Inline: a window that never scrolls ── */
.cloud-console.is-inline { aspect-ratio: 16 / 10; max-height: 780px; }
/* `clip`, not `hidden`: a hidden box is still a scroll container, and the
   content's `overscroll-behavior: contain` would then swallow the wheel. */
.is-inline .cc-content, .is-inline .cc-nav { overflow: clip; overscroll-behavior: auto; }
/* The fade is an overlay on the unzoomed window rather than a mask on the
   content: Chrome paints a mask inside a zoomed box at the unzoomed size. */
.cloud-console.is-inline::before {
  content: ''; position: absolute; z-index: 2; inset: auto 0 0; height: 34%; pointer-events: none;
  background: linear-gradient(to bottom, transparent, var(--cc-bg) 88%);
}
.cc-open {
  position: absolute; z-index: 4; bottom: 18px; left: 50%; transform: translateX(-50%);
  display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px;
  border: 1px solid var(--cc-border); border-radius: 999px; background: var(--cc-card); color: var(--cc-fg);
  box-shadow: 0 1px 2px rgb(15 27 61 / 0.08), 0 10px 26px -8px rgb(15 27 61 / 0.35);
  font-size: 14px; font-weight: 600; white-space: nowrap; transition: transform 150ms ease, border-color 150ms ease;
}
.cc-open:hover { border-color: var(--cc-primary); color: var(--cc-primary); transform: translate(-50%, -1px); }
.cc-open svg { width: 15px; height: 15px; }
.cc-open:focus-visible, .cc-overlay-close:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 2px; }
/* On a phone the whole window is the button: the desktop layout is too small to tap. */
.cc-open-cover { display: none; position: absolute; z-index: 3; inset: 0; padding: 0; border: 0; background: none; }
@container ccw (max-width: 639px) {
  .cc-open-cover { display: block; }
  .cc-open { bottom: 50%; transform: translate(-50%, 50%); }
  .cc-open:hover { transform: translate(-50%, 50%); }
  .cloud-console.is-inline::after { content: ''; position: absolute; inset: 0; background: color-mix(in srgb, var(--cc-bg) 35%, transparent); pointer-events: none; }
}

/* ── Full view: a dialog over the page, the only place the console scrolls ── */
.cc-overlay {
  position: fixed; z-index: 1000; inset: 0; display: flex; flex-direction: column; gap: 10px;
  padding: 12px clamp(0px, 2.5vw, 28px) clamp(0px, 2.5vw, 28px);
  background: rgb(8 12 28 / 0.62); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  overscroll-behavior: contain;
}
.cc-overlay-bar { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px; color: #fff; font-family: var(--font-sans); }
.cc-overlay-title { font-size: 13px; opacity: 0.8; }
.cc-overlay-close {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 0; border-radius: 999px;
  background: rgb(255 255 255 / 0.16); color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
}
.cc-overlay-close:hover { background: rgb(255 255 255 / 0.26); }
.cc-overlay-close kbd { padding: 1px 5px; border: 1px solid rgb(255 255 255 / 0.3); border-radius: 4px; font-family: var(--font-mono); font-size: 11px; font-weight: 400; }
.cloud-console.is-full { flex: 1; min-height: 0; box-shadow: 0 30px 90px -20px rgb(0 0 0 / 0.6); }
/* A laptop's width at most: on a large screen the console would otherwise
   stretch edge to edge, much wider than anybody keeps it. */
.cc-overlay > .cc-overlay-bar, .cloud-console.is-full { box-sizing: border-box; width: 100%; max-width: 1440px; margin-inline: auto; }
@media (max-width: 640px) {
  .cc-overlay { gap: 0; padding: 0; }
  .cc-overlay-bar { padding: 8px 8px 8px 16px; background: rgb(8 12 28 / 0.9); }
  .cc-overlay-close kbd { display: none; }
  .cloud-console.is-full { border: 0; border-radius: 0; }
}
.cloud-console :where(h1, h2, h3) { font-family: var(--font-display); font-weight: 500; letter-spacing: -0.015em; margin: 0; line-height: 1.2; color: var(--cc-fg); }
.cloud-console :where(p) { margin: 0; }
.cloud-console button { font: inherit; color: inherit; cursor: pointer; }
.cc-num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 0.875em; }

/* ── Shell ── */
.cc-shell { display: grid; grid-template-columns: 16rem minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: 100%; }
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
.dark .cloud-console .cc-sun { display: block; }
.dark .cloud-console .cc-moon { display: none; }

.cc-content { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.cc-section-nav {
  display: flex; align-items: center; gap: 0.35rem; margin: 1.1rem 2rem 0; padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--cc-hairline); overflow-x: auto; scrollbar-width: none;
}
.cc-section-label { flex: none; margin-right: 0.5rem; color: var(--cc-muted-fg); font-size: 0.7rem; }
.cc-section-link { flex: none; padding: 0.45rem 0.65rem; border-radius: var(--cc-r); color: var(--cc-muted-fg); font-size: 0.76rem; }
.cc-section-link.active { background: var(--cc-accent-wash); color: var(--cc-primary); font-weight: 600; }
button.cc-section-link { border: 0; background: none; color: var(--cc-muted-fg); font-size: 0.76rem; line-height: inherit; }
button.cc-section-link:hover:not(.active) { background: var(--cc-well); color: var(--cc-fg); }
button.cc-section-link.active { background: var(--cc-accent-wash); color: var(--cc-primary); }
button.cc-section-link:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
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
