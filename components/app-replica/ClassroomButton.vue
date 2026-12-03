<script setup lang="ts">
// Replicates the app's src/components/ui/AppButton.vue with main.css's .btn classes
// (variants primary, secondary, outline, ghost, danger; sizes xs, sm, md), as the
// classroom pages use it.
withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'xs' | 'sm' | 'md'
  disabled?: boolean
}>(), { variant: 'primary', size: 'md', disabled: false })
</script>

<template>
  <button type="button" class="cb" :class="[`is-${variant}`, `is-${size}`]" :disabled="disabled">
    <span class="cb-label"><slot /></span>
  </button>
</template>

<style scoped>
.cb {
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.625rem 1.25rem; border: none;
  border-radius: var(--radius); font-family: inherit; font-size: 0.875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; text-decoration: none;
  transition: background-color 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms, box-shadow 120ms, transform 120ms;
}
.cb:disabled { opacity: 0.5; cursor: not-allowed; }
.cb:active:not(:disabled) { transform: translateY(1px) scale(0.98); }
.cb-label { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; }
.cb.is-sm { padding: 0.375rem 0.875rem; font-size: 0.8125rem; }
.cb.is-xs { padding: 0.25rem 0.625rem; font-size: 0.75rem; }
.cb.is-primary { background-color: var(--app-primary); color: var(--app-primary-foreground); }
.cb.is-primary:hover:not(:disabled) { background-color: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
.cb.is-secondary { background-color: var(--app-secondary); color: var(--app-secondary-foreground); }
.cb.is-secondary:hover:not(:disabled) { background-color: var(--app-muted); }
.cb.is-outline { background-color: transparent; border: 1px solid var(--app-border); color: var(--app-foreground); }
.cb.is-outline:hover:not(:disabled) { background-color: var(--app-muted); border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.cb.is-ghost { background-color: transparent; color: var(--app-foreground); }
.cb.is-ghost:hover:not(:disabled) { background-color: var(--app-muted); }
.cb.is-danger { background-color: var(--app-error); color: var(--app-error-foreground); }
.cb.is-danger:hover:not(:disabled) { background-color: color-mix(in srgb, var(--app-error) 85%, transparent); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-error) 25%, transparent); }
</style>
