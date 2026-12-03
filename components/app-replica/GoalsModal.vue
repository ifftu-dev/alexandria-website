<script setup lang="ts">
// Replicates the app's src/components/ui/AppModal.vue: dimmed, blurred backdrop, a card
// with a title bar and a close button. Covers the replica window (position: absolute)
// instead of the viewport. Esc and a click on the backdrop close it.
const props = withDefaults(defineProps<{ title: string; maxWidth?: string }>(), { maxWidth: '32rem' })
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLElement | null>(null)
const titleId = useId()
onMounted(() => dialog.value?.focus({ preventScroll: true }))
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  emit('close')
}
</script>

<template>
  <div class="gm-backdrop" @click.self="emit('close')" @keydown="onKey">
    <div ref="dialog" class="gm-card" :style="{ maxWidth: props.maxWidth }" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1">
      <div class="gm-header">
        <div :id="titleId" class="gm-title-wrap"><h2 class="gm-title">{{ props.title }}</h2></div>
        <button type="button" class="gm-close" aria-label="Close" @click="emit('close')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="gm-body"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.gm-backdrop {
  position: absolute; inset: 0; z-index: 60;
  display: flex; align-items: center; justify-content: center; padding: 1rem;
  background: rgb(8 12 22 / 62%);
  -webkit-backdrop-filter: blur(6px) saturate(0.8); backdrop-filter: blur(6px) saturate(0.8);
  font-size: 1rem; line-height: 1.6; text-align: start;
}
.dark .gm-backdrop { background: rgb(0 0 0 / 72%); }
.gm-card {
  display: flex; flex-direction: column; width: 100%; max-height: 100%; padding: 1.5rem;
  background: var(--app-card); color: var(--app-foreground); border-radius: var(--radius-lg, 1rem);
  border: 1px solid color-mix(in srgb, var(--app-foreground) 14%, var(--app-border));
  box-shadow: 0 0 0 1px rgb(0 0 0 / 5%), 0 10px 28px -8px rgb(0 0 0 / 28%), 0 32px 80px -16px rgb(0 0 0 / 48%);
  outline: none;
}
.dark .gm-card {
  border-color: color-mix(in srgb, var(--app-foreground) 24%, var(--app-border));
  box-shadow: 0 0 0 1px rgb(255 255 255 / 7%), 0 10px 28px -8px rgb(0 0 0 / 60%), 0 32px 80px -12px rgb(0 0 0 / 80%);
}
.gm-header {
  display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 0.75rem;
  margin-bottom: 1rem; padding-block-end: 0.75rem; border-block-end: 1px solid var(--app-border);
}
.gm-title-wrap { min-width: 0; overflow-wrap: break-word; }
.gm-title { margin: 0; letter-spacing: -0.015em; font-size: 1rem; line-height: 1.5rem; font-weight: 600; }
.gm-close {
  flex-shrink: 0; display: grid; place-items: center; min-width: 44px; min-height: 44px; padding: 0.5rem;
  border: 0; background: none; border-radius: 0.375rem; color: var(--app-muted-foreground); cursor: pointer;
  transition: background-color 120ms;
}
.gm-close:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.gm-close svg { width: 1rem; height: 1rem; }
.gm-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.pw-window.is-inline .gm-body { overflow: clip; }
@container ar (min-width: 768px) {
  .gm-backdrop { padding: 2rem; }
}
</style>
