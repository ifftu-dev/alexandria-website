<script setup lang="ts">
// Replicates the app's src/components/ui/InfoTip.vue: an info icon whose tooltip opens on
// hover or focus. The app teleports the tooltip to <body> and clamps it to the viewport;
// here it is positioned inside the replica window and clamped to that window.
const props = defineProps<{ text: string; label: string }>()
const open = ref(false)
const trigger = ref<HTMLButtonElement | null>(null)
const shift = ref(0)
const tipId = useId()
const MAX_WIDTH = 256
const MARGIN = 8
function show() {
  const el = trigger.value
  if (el) {
    const r = el.getBoundingClientRect()
    const box = (el.closest('.app-replica') ?? document.body).getBoundingClientRect()
    const scale = r.width ? el.offsetWidth / r.width : 1
    const half = (MAX_WIDTH / 2) / scale
    const cx = r.left + r.width / 2
    const clamped = Math.min(Math.max(cx, box.left + MARGIN / scale + half), box.right - MARGIN / scale - half)
    shift.value = (clamped - cx) * scale
  }
  open.value = true
}
function hide() { open.value = false }
</script>

<template>
  <span class="it">
    <button
      ref="trigger" type="button" class="it-trigger" :class="{ 'it-trigger--on': open }" :aria-label="props.label"
      :aria-expanded="open" :aria-describedby="tipId" @mouseenter="show" @mouseleave="hide" @focus="show" @blur="hide" @keydown.esc="hide"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 11v5" />
        <path stroke-linecap="round" d="M12 8h.01" />
      </svg>
    </button>
    <Transition name="it-fade">
      <span v-show="open" :id="tipId" role="tooltip" class="it-pop" :style="{ '--it-shift': `${shift}px` }">{{ props.text }}</span>
    </Transition>
  </span>
</template>

<style scoped>
.it { position: relative; display: inline-flex; vertical-align: middle; line-height: 0; }
.it-trigger {
  display: inline-flex; align-items: center; justify-content: center; width: 1rem; height: 1rem; padding: 0; margin: 0;
  border: 0; background: none; color: var(--app-muted-foreground); border-radius: 9999px; cursor: pointer; transition: color 120ms;
}
.it-trigger svg { width: 0.875rem; height: 0.875rem; }
.it-trigger:hover, .it-trigger--on { color: var(--app-foreground); }
.it-pop {
  position: absolute; z-index: 50; bottom: calc(100% + 6px); left: 50%;
  transform: translate(calc(-50% + var(--it-shift, 0px)), 0);
  width: max-content; max-width: 16rem; padding: 0.5rem 0.625rem; border-radius: 0.5rem;
  border: 1px solid var(--app-border); background: var(--app-card); color: var(--app-foreground);
  font-size: 0.75rem; font-weight: 400; line-height: 1.4; text-align: left; white-space: normal;
  box-shadow: 0 8px 24px -8px rgb(0 0 0 / 0.28); pointer-events: none;
}
.it-fade-enter-active { transition: opacity 120ms ease-out, scale 120ms ease-out; }
.it-fade-leave-active { transition: opacity 120ms ease-in, scale 120ms ease-in; }
.it-fade-enter-from, .it-fade-leave-to { opacity: 0; scale: 0.95; }
</style>
