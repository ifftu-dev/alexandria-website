<script setup lang="ts">
// Replicates the app's src/components/opinions/ThreadMeta.vue: author (the last eight characters
// of their DID, or "You"), date, "edited" and the topic tag. Dates are formatted in UTC so the
// seeded posts read the same everywhere.
const props = defineProps<{ author: string; createdAt: number; topic?: string; own?: boolean; edited?: boolean }>()
const date = computed(() => new Date(props.createdAt * 1000))
</script>

<template>
  <div class="meta">
    <span class="avatar" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
    </span>
    <span :title="author" :aria-label="author" class="who">{{ own ? 'You' : `…${author.slice(-8)}` }}</span>
    <span aria-hidden="true">·</span>
    <time :datetime="date.toISOString()" :title="date.toLocaleString('en-US', { timeZone: 'UTC' })">{{ date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) }}</time>
    <span v-if="edited">edited</span>
    <span v-if="topic" class="topic">{{ topic }}</span>
  </div>
</template>

<style scoped>
.meta { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.avatar { display: flex; width: 1.5rem; height: 1.5rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); }
.avatar svg { width: 0.875rem; height: 0.875rem; }
.who { font-weight: 500; color: var(--app-foreground); }
.topic { margin-inline-start: 0.25rem; border-radius: 0.25rem; background: color-mix(in srgb, var(--app-primary) 10%, transparent); padding: 0.125rem 0.5rem; font-weight: 500; color: var(--app-primary); }
</style>
