<script setup lang="ts">
/**
 * A window onto a replica of one of our apps, in two modes, so a scrolling app
 * never sits inside the scrolling page:
 *  - Inline, it never scrolls: the app's desktop layout at a fixed aspect
 *    ratio, faded at the bottom, so the wheel and touch always move the page.
 *    Clicks still work. On a phone the desktop layout is too small to use, so
 *    the whole window is one button.
 *  - "Open full view" moves it into a fullscreen dialog (teleported to <body>,
 *    page scroll locked) where the app scrolls as the real one does, and where
 *    a phone gets the app's own mobile layout. Close, Esc or a click on the
 *    backdrop around the window leaves it.
 *
 * The default slot is the app, laid out at least 1180px wide (its desktop
 * layout, as on a laptop) and scaled down with stepped `zoom` to fit: pure CSS,
 * so the prerendered page does not reflow on hydration. In the full view
 * narrower than 900px it is laid out at 1:1 instead. `frameClass` names the
 * box the app is laid out in, so the app's own container queries can target it
 * (`container-name` on that class); `windowClass` carries the app's palette,
 * which must set the --pw-* tokens below.
 *
 * The replica must clip its own scrolling regions inline (`.pw-window.is-inline
 * .its-scroller { overflow: clip }`): a box with overflow hidden or auto is a
 * scroll container and would swallow the wheel.
 */
const props = defineProps<{
  /** Accessible name of the window, such as "Alexandria app preview". */
  label: string
  /** Shown over the full view, such as "App preview · demo data". */
  title: string
  windowClass: string
  frameClass?: string
}>()

const emit = defineEmits<{ open: [], close: [] }>()

/** Fullscreen dialog open: the only mode in which the app scrolls. */
const full = ref(false)
/** Inline window too narrow to use the app in, so it is one big button. */
const compact = ref(false)
const root = ref<HTMLElement | null>(null)
const dialog = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
const openBtn = ref<HTMLButtonElement | null>(null)
let observer: ResizeObserver | undefined

/** Below this inline width the desktop layout is too small to tap, so the window opens the full view instead. */
const COMPACT_BELOW = 640

async function openFull() {
  full.value = true
  document.documentElement.style.overflow = 'hidden'
  document.addEventListener('keydown', onKey)
  emit('open')
  await nextTick()
  closeBtn.value?.focus()
}

async function closeFull() {
  if (!full.value) return
  full.value = false
  document.documentElement.style.overflow = ''
  document.removeEventListener('keydown', onKey)
  emit('close')
  await nextTick()
  openBtn.value?.focus()
}

/**
 * A click on the backdrop around the window closes the full view, as a modal's
 * would. Only when the press started outside the window too: a text selection
 * dragged out of the app, or a slider released past its edge, must not close it.
 */
let pressedOutside = false
const outsideWindow = (event: Event) => !(event.target as Element | null)?.closest('.pw-window')
function onBackdropDown(event: PointerEvent) {
  pressedOutside = full.value && outsideWindow(event)
}
function onBackdropClick(event: MouseEvent) {
  if (pressedOutside && outsideWindow(event)) closeFull()
  pressedOutside = false
}

/** Escape closes, unless the app used it first (to close its own menu); Tab stays inside the dialog. */
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (event.defaultPrevented) return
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
  observer?.disconnect()
  if (full.value) {
    document.documentElement.style.overflow = ''
    document.removeEventListener('keydown', onKey)
  }
})

defineExpose({ full, openFull, closeFull })
</script>

<template>
  <div ref="root" class="pw-slot">
    <Teleport to="body" :disabled="!full">
      <div
        ref="dialog"
        :class="full ? 'pw-overlay' : 'pw-inline'"
        :role="full ? 'dialog' : undefined"
        :aria-modal="full ? 'true' : undefined"
        :aria-label="full ? `${props.label}, full view` : undefined"
        @pointerdown="onBackdropDown"
        @click="onBackdropClick"
      >
        <div v-if="full" class="pw-overlay-bar">
          <span class="pw-overlay-title">{{ title }}</span>
          <button ref="closeBtn" class="pw-overlay-close" type="button" @click="closeFull">
            Close <kbd>Esc</kbd>
          </button>
        </div>
        <div class="pw-window" :class="[windowClass, full ? 'is-full' : 'is-inline']" :aria-label="label">
          <div class="pw-frame" :class="frameClass" :inert="(!full && compact) || undefined">
            <slot :full="full" />
          </div>

          <slot name="over" :full="full" />

          <template v-if="!full">
            <button class="pw-open-cover" type="button" tabindex="-1" aria-hidden="true" @click="openFull" />
            <button ref="openBtn" class="pw-open" type="button" @click="openFull">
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
/* Unscoped: the window is teleported, and the replicas' own styles refer to
   `.pw-window.is-inline`. Every class is `pw-` prefixed.
   Tokens the window class must set: --pw-page (window background, may be a
   gradient), --pw-bg (a color, for the fade), --pw-card, --pw-fg,
   --pw-border, --pw-primary. */
.pw-window {
  position: relative;
  container: pw / inline-size;
  overflow: hidden;
  border: 1px solid var(--pw-border);
  border-radius: 18px;
  background: var(--pw-page);
  color: var(--pw-fg);
  text-align: left;
  box-shadow: 0 30px 80px -30px rgb(15 27 61 / 0.35);
  -webkit-font-smoothing: antialiased;
}
/* `isolation` keeps the app's own overlays (its dialogs, menus) stacked inside
   the frame, below the window's fade and Open button, even if one is still
   open when the full view closes. */
.pw-frame { position: relative; isolation: isolate; container-type: inline-size; width: 100%; height: 100%; }
/* Each step keeps the laid-out width at or above 1180px. Inline, the steps go
   all the way down to a phone, where the window is a thumbnail of the desktop
   layout. In the full view, below 900px is the app's own mobile layout at 1:1.
   The wider steps name both modes so they outrank the inline ones.
   Both width and height stay 100%: percentage sizes on a zoomed box already
   resolve against the unzoomed parent (`.pw-window`) across Chrome, Safari and
   Firefox, so `.pw-frame` lays out at `parent / zoom` and renders flush with
   the window. Dividing `100cqw / zoom` works in Chrome and Safari only because
   they resolve `cqw` unzoomed; Firefox resolves `cqw` in the zoomed box's
   units, dividing twice and clipping the right edge of the preview. */
@container pw (min-width: 1px) { .pw-window.is-inline .pw-frame { zoom: 0.24; } }
@container pw (min-width: 300px) { .pw-window.is-inline .pw-frame { zoom: 0.25; } }
@container pw (min-width: 330px) { .pw-window.is-inline .pw-frame { zoom: 0.28; } }
@container pw (min-width: 360px) { .pw-window.is-inline .pw-frame { zoom: 0.3; } }
@container pw (min-width: 420px) { .pw-window.is-inline .pw-frame { zoom: 0.35; } }
@container pw (min-width: 480px) { .pw-window.is-inline .pw-frame { zoom: 0.4; } }
@container pw (min-width: 560px) { .pw-window.is-inline .pw-frame { zoom: 0.47; } }
@container pw (min-width: 660px) { .pw-window.is-inline .pw-frame { zoom: 0.55; } }
@container pw (min-width: 760px) { .pw-window.is-inline .pw-frame { zoom: 0.64; } }
@container pw (min-width: 840px) { .pw-window.is-inline .pw-frame { zoom: 0.7; } }
@container pw (min-width: 900px) { .pw-window:is(.is-inline, .is-full) .pw-frame { zoom: 0.72; } }
@container pw (min-width: 1000px) { .pw-window:is(.is-inline, .is-full) .pw-frame { zoom: 0.8; } }
@container pw (min-width: 1100px) { .pw-window:is(.is-inline, .is-full) .pw-frame { zoom: 0.87; } }
@container pw (min-width: 1200px) { .pw-window:is(.is-inline, .is-full) .pw-frame { zoom: 0.94; } }
@container pw (min-width: 1300px) { .pw-window:is(.is-inline, .is-full) .pw-frame { zoom: 1; } }

/* ── Inline: a window that never scrolls ── */
.pw-window.is-inline { aspect-ratio: 16 / 10; max-height: 780px; }
/* The fade is an overlay on the unzoomed window rather than a mask on the
   content: Chrome paints a mask inside a zoomed box at the unzoomed size. */
.pw-window.is-inline::before {
  content: ''; position: absolute; z-index: 2; inset: auto 0 0; height: 34%; pointer-events: none;
  background: linear-gradient(to bottom, transparent, var(--pw-bg) 88%);
}
.pw-window .pw-open {
  position: absolute; z-index: 4; bottom: 18px; left: 50%; transform: translateX(-50%);
  display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px;
  border: 1px solid var(--pw-border); border-radius: 999px; background: var(--pw-card); color: var(--pw-fg);
  box-shadow: 0 1px 2px rgb(15 27 61 / 0.08), 0 10px 26px -8px rgb(15 27 61 / 0.35);
  font-family: var(--font-sans); font-size: 14px; font-weight: 600; line-height: 1.4; white-space: nowrap; cursor: pointer;
  transition: transform 150ms ease, border-color 150ms ease;
}
.pw-window .pw-open:hover { border-color: var(--pw-primary); color: var(--pw-primary); transform: translate(-50%, -1px); }
.pw-open svg { width: 15px; height: 15px; }
.pw-open:focus-visible, .pw-overlay-close:focus-visible { outline: 2px solid var(--pw-primary); outline-offset: 2px; }
/* On a phone the whole window is the button: the desktop layout is too small to tap. */
.pw-window .pw-open-cover { display: none; position: absolute; z-index: 3; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; }
@container pw (max-width: 639px) {
  .pw-window .pw-open-cover { display: block; }
  .pw-window .pw-open { bottom: 50%; transform: translate(-50%, 50%); }
  .pw-window .pw-open:hover { transform: translate(-50%, 50%); }
  .pw-window.is-inline::after { content: ''; position: absolute; inset: 0; background: color-mix(in srgb, var(--pw-bg) 35%, transparent); pointer-events: none; }
}

/* ── Full view: a dialog over the page, the only place the app scrolls ── */
.pw-overlay {
  position: fixed; z-index: 1000; inset: 0; display: flex; flex-direction: column; gap: 10px;
  padding: 12px clamp(0px, 2.5vw, 28px) clamp(0px, 2.5vw, 28px);
  background: rgb(8 12 28 / 0.62); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  overscroll-behavior: contain;
}
.pw-overlay-bar { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px; color: #fff; font-family: var(--font-sans); }
.pw-overlay-title { font-size: 13px; opacity: 0.8; }
.pw-overlay-close {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 0; border-radius: 999px;
  background: rgb(255 255 255 / 0.16); color: #fff; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
}
.pw-overlay-close:hover { background: rgb(255 255 255 / 0.26); }
.pw-overlay-close kbd { padding: 1px 5px; border: 1px solid rgb(255 255 255 / 0.3); border-radius: 4px; font-family: var(--font-mono); font-size: 11px; font-weight: 400; }
.pw-window.is-full { flex: 1; min-height: 0; box-shadow: 0 30px 90px -20px rgb(0 0 0 / 0.6); }
/* A laptop's width at most: on a large screen the app would otherwise
   stretch edge to edge, much wider than anybody keeps it. */
.pw-overlay > .pw-overlay-bar, .pw-window.is-full { box-sizing: border-box; width: 100%; max-width: 1440px; margin-inline: auto; }
@media (max-width: 640px) {
  .pw-overlay { gap: 0; padding: 0; }
  .pw-overlay-bar { padding: 8px 8px 8px 16px; background: rgb(8 12 28 / 0.9); }
  .pw-overlay-close kbd { display: none; }
  .pw-window.is-full { border: 0; border-radius: 0; }
}
</style>
