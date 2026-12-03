<script setup lang="ts">
// Replicates the app's src/components/opinions/ThreadVotes.vue. One vote per identity: pressing
// the vote you already gave takes it back (0), pressing the other one switches it.
defineProps<{ score: number; vote: number; disabled?: boolean }>()
defineEmits<{ vote: [value: number] }>()
</script>

<template>
  <div class="votes">
    <button type="button" class="vote-button up" :class="{ 'is-on': vote === 1 }" aria-label="Upvote" :aria-pressed="vote === 1" :disabled="disabled" @click="$emit('vote', vote === 1 ? 0 : 1)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m6 11 6-6 6 6M12 5v14" /></svg>
    </button>
    <span class="vote-score">{{ score }}</span>
    <button type="button" class="vote-button down" :class="{ 'is-on': vote === -1 }" aria-label="Downvote" :aria-pressed="vote === -1" :disabled="disabled" @click="$emit('vote', vote === -1 ? 0 : -1)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m6 13 6 6 6-6M12 19V5" /></svg>
    </button>
  </div>
</template>

<style scoped>
.votes { display: inline-flex; flex-shrink: 0; align-items: center; border-radius: var(--radius-lg); background: color-mix(in srgb, var(--app-muted) 40%, transparent); font-size: 0.75rem; line-height: 1rem; }
.vote-button { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; padding: 0; border: 0; background: transparent; color: var(--app-muted-foreground); cursor: pointer; transition: background-color var(--duration-fast, 120ms); }
.vote-button.is-on { color: var(--app-primary); }
.vote-button:hover { background: color-mix(in srgb, var(--app-primary) 10%, transparent); }
.vote-button:disabled { opacity: 0.4; }
.up { border-start-start-radius: var(--radius-lg); border-end-start-radius: var(--radius-lg); }
.down { border-start-end-radius: var(--radius-lg); border-end-end-radius: var(--radius-lg); }
.vote-button svg { width: 1rem; height: 1rem; }
.vote-score { min-width: 1.25rem; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (pointer: coarse) { .vote-button { width: 40px; height: 44px; } }
</style>
