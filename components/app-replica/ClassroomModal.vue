<script setup lang="ts">
// Replicates the app's src/components/ui/AppModal.vue as the classroom pages use it: dimmed,
// blurred backdrop, a card with a title bar and close button, and an optional footer above
// a rule. Covers the replica window (position: absolute) instead of the viewport. Esc and a
// click on the backdrop close it.
const props = withDefaults(defineProps<{ title: string, maxWidth?: string }>(), { maxWidth: '32rem' })
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLElement | null>(null)
const titleId = useId()
// Same initial focus as the app's useModalFocus: [autofocus], then the first field, then the
// first focusable element, then the dialog itself.
onMounted(() => nextTick(() => {
  const el = dialog.value
  if (!el) return
  const targets = Array.from(el.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
  const initial = targets.find(t => t.matches('[autofocus]')) ?? targets.find(t => t.matches('input, select, textarea')) ?? targets[0] ?? el
  initial.focus({ preventScroll: true })
}))
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  emit('close')
}
</script>

<template>
  <div class="cm-backdrop" @click.self="emit('close')" @keydown="onKey">
    <div ref="dialog" class="cm-card" :style="{ maxWidth: props.maxWidth }" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1">
      <div class="cm-header">
        <div :id="titleId" class="cm-title-wrap"><h2 class="cm-title">{{ props.title }}</h2></div>
        <button type="button" class="cm-close" aria-label="Close" @click="emit('close')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="cm-body"><slot /></div>
      <div v-if="$slots.footer" class="cm-footer"><slot name="footer" /></div>
    </div>
  </div>
</template>

<style scoped>
.cm-backdrop {
  position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 1rem;
  background: rgb(8 12 22 / 62%); -webkit-backdrop-filter: blur(6px) saturate(0.8); backdrop-filter: blur(6px) saturate(0.8);
  font-size: 1rem; line-height: 1.6; color: var(--app-foreground); text-align: start;
}
@container ar (min-width: 768px) { .cm-backdrop { padding: 2rem; } }
.dark .cm-backdrop { background: rgb(0 0 0 / 72%); }
.cm-card {
  box-sizing: border-box; display: flex; width: 100%; max-height: calc(100% - 2rem); flex-direction: column; padding: 1.5rem; outline: none;
  border-radius: var(--radius-lg); background: var(--app-card);
  border: 1px solid color-mix(in srgb, var(--app-foreground) 14%, var(--app-border));
  box-shadow: 0 0 0 1px rgb(0 0 0 / 5%), 0 10px 28px -8px rgb(0 0 0 / 28%), 0 32px 80px -16px rgb(0 0 0 / 48%);
}
.dark .cm-card {
  border-color: color-mix(in srgb, var(--app-foreground) 24%, var(--app-border));
  box-shadow: 0 0 0 1px rgb(255 255 255 / 7%), 0 10px 28px -8px rgb(0 0 0 / 60%), 0 32px 80px -12px rgb(0 0 0 / 80%);
}
.cm-header { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; padding-bottom: 0.75rem; border-bottom: 1px solid var(--app-border); }
.cm-title-wrap { min-width: 0; overflow-wrap: break-word; }
.cm-title { letter-spacing: -0.015em; margin: 0; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.cm-close {
  display: grid; min-width: 44px; min-height: 44px; flex-shrink: 0; place-items: center; padding: 0.5rem; border: 0; border-radius: 0.375rem;
  background: none; color: var(--app-muted-foreground); cursor: pointer; transition: background-color 120ms;
}
.cm-close:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.cm-close svg { display: block; width: 1rem; height: 1rem; }
.cm-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.pw-window.is-inline .cm-body { overflow: clip; }
.cm-footer { flex-shrink: 0; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--app-border); }
</style>
