<script setup lang="ts">
// Replicates the app's src/components/ui/AppButton.vue and its .btn classes in
// src/assets/css/main.css (primary, secondary, outline, ghost; sizes xs, sm, md).
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'outline' | 'ghost'; size?: 'xs' | 'sm' | 'md'; disabled?: boolean }>(), {
  variant: 'primary',
  size: 'md',
  disabled: false,
})
</script>

<template>
  <button type="button" class="gb" :class="[`gb-${variant}`, `gb-${size}`]" :disabled="disabled">
    <span class="gb-label"><slot /></span>
  </button>
</template>

<style scoped>
.gb {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  padding: 0.625rem 1.25rem; margin: 0; font-family: inherit; font-size: 0.875rem; font-weight: 500; line-height: 1.25rem;
  border-radius: var(--radius, 0.5rem); border: none; cursor: pointer; white-space: nowrap;
  transition: background-color 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms cubic-bezier(0.22, 1, 0.36, 1), transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
}
.gb:disabled { opacity: 0.5; cursor: not-allowed; }
.gb:active:not(:disabled) { transform: translateY(1px) scale(0.98); }
.gb-label { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; }
.gb-primary { background: var(--app-primary); color: var(--app-primary-foreground); }
.gb-primary:hover:not(:disabled) { background: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
.gb-secondary { background: var(--app-secondary); color: var(--app-secondary-foreground); }
.gb-secondary:hover:not(:disabled) { background: var(--app-muted); }
.gb-outline { background: transparent; border: 1px solid var(--app-border); color: var(--app-foreground); }
.gb-outline:hover:not(:disabled) { background: var(--app-muted); border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.gb-ghost { background: transparent; color: var(--app-foreground); }
.gb-ghost:hover:not(:disabled) { background: var(--app-muted); }
.gb-sm { padding: 0.375rem 0.875rem; font-size: 0.8125rem; }
.gb-xs { padding: 0.25rem 0.625rem; font-size: 0.75rem; }
</style>
