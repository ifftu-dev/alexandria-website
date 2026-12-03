<script setup lang="ts">
// Replicates the app’s AppModal (src/components/ui/AppModal.vue): dimmed, blurred
// backdrop, a card with a title bar, a scrolling body and an optional footer. It
// covers the replica window (absolute, not teleported) and closes on Esc, the
// close button or a backdrop click. No enter/leave transition.
const props = withDefaults(defineProps<{ open: boolean; title: string; maxWidth?: string }>(), { maxWidth: '32rem' })
const emit = defineEmits<{ close: [] }>()
const card = ref<HTMLElement | null>(null)
watch(() => props.open, (open) => { if (open) void nextTick(() => (card.value?.querySelector<HTMLElement>(".sk-modal-body input:not([type=hidden]), .sk-modal-body textarea") ?? card.value)?.focus({ preventScroll: true })) }, { immediate: true })
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  emit('close')
}
</script>

<template>
  <div v-if="open" class="sk-modal-backdrop" @click.self="emit('close')" @keydown="onKey">
    <div ref="card" class="sk-modal-card" :style="{ maxWidth }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
      <div class="sk-modal-header">
        <h2 class="sk-modal-title">{{ title }}</h2>
        <button type="button" class="sk-modal-close" aria-label="Close" @click="emit('close')">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="sk-modal-body"><slot /></div>
      <div v-if="$slots.footer" class="sk-modal-footer"><slot name="footer" /></div>
    </div>
  </div>
</template>

<style scoped>
.sk-modal-backdrop { position: absolute; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgb(8 12 22 / 62%); -webkit-backdrop-filter: blur(6px) saturate(0.8); backdrop-filter: blur(6px) saturate(0.8); }
@container ar (min-width: 768px) { .sk-modal-backdrop { padding: 2rem; } }
.dark .sk-modal-backdrop { background: rgb(0 0 0 / 72%); }
.sk-modal-card { box-sizing: border-box; width: 100%; max-height: 100%; display: flex; flex-direction: column; padding: 1.5rem; background: var(--app-card); border: 1px solid color-mix(in srgb, var(--app-foreground) 14%, var(--app-border)); border-radius: var(--radius-lg); box-shadow: 0 0 0 1px rgb(0 0 0 / 5%), 0 10px 28px -8px rgb(0 0 0 / 28%), 0 32px 80px -16px rgb(0 0 0 / 48%); outline: none; text-align: start; }
.dark .sk-modal-card { border-color: color-mix(in srgb, var(--app-foreground) 24%, var(--app-border)); box-shadow: 0 0 0 1px rgb(255 255 255 / 7%), 0 10px 28px -8px rgb(0 0 0 / 60%), 0 32px 80px -12px rgb(0 0 0 / 80%); }
.sk-modal-header { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; padding-bottom: 0.75rem; border-bottom: 1px solid var(--app-border); }
.sk-modal-title { margin: 0; min-width: 0; font-size: 1rem; line-height: 1.5rem; font-weight: 600; overflow-wrap: break-word; }
.sk-modal-close { flex-shrink: 0; display: grid; place-items: center; min-width: 44px; min-height: 44px; padding: 0.5rem; border: 0; border-radius: 0.375rem; background: transparent; color: var(--app-muted-foreground); cursor: pointer; }
.sk-modal-close:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.sk-modal-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.pw-window.is-inline .sk-modal-body { overflow: clip; }
.sk-modal-footer { flex-shrink: 0; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--app-border); }
</style>
