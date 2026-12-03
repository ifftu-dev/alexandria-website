<script setup lang="ts">
// Replicates the ChannelList sub-component of the app's src/pages/classrooms/Classroom.vue,
// shared by the desktop sidebar and the mobile channel drawer.
import type { ClassroomChannel } from './Classroom.vue'

defineProps<{ channels: ClassroomChannel[], activeId: string | null, canManage: boolean }>()
const emit = defineEmits<{ select: [id: string], add: [] }>()
</script>

<template>
  <div class="ccl">
    <div class="ccl-head">
      <span class="ccl-heading">Channels</span>
      <button v-if="canManage" type="button" class="ccl-add" title="Add channel" @click="emit('add')">+</button>
    </div>
    <button
      v-for="ch in channels"
      :key="ch.id"
      type="button"
      class="ccl-item"
      :class="{ on: activeId === ch.id }"
      :aria-current="activeId === ch.id ? 'true' : undefined"
      @click="emit('select', ch.id)"
    >
      <span class="ccl-hash">#</span>
      <span class="ccl-name">{{ ch.name }}</span>
      <span v-if="ch.type === 'announcement'" class="ccl-badge" title="Announcement channel">📢</span>
    </button>
  </div>
</template>

<style scoped>
.ccl { flex: 1; min-height: 0; overflow-y: auto; padding: 1rem 0.5rem; }
.pw-window.is-inline .ccl { overflow: clip; }
.ccl-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.25rem; padding: 0 0.75rem; }
.ccl-heading { font-size: 0.75rem; line-height: 1rem; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--app-muted-foreground); }
.ccl-add { padding: 0; border: 0; background: none; font: inherit; font-size: 0.875rem; line-height: 1; color: var(--app-muted-foreground); cursor: pointer; transition: color 120ms; }
.ccl-add:hover { color: var(--app-foreground); }
.ccl-item {
  position: relative; isolation: isolate; display: flex; width: 100%; align-items: center; gap: 0.5rem; margin: 0.25rem 0; padding: 0.5rem 0.75rem;
  border: 0; border-radius: 1rem; background: none; font: inherit; font-size: 0.875rem; line-height: 1.25rem; text-align: start; cursor: pointer;
  color: var(--app-muted-foreground); transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms, background-color 120ms;
}
.ccl-item:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); color: var(--app-foreground); }
.ccl-item:active { scale: 0.97; }
/* The app's .selection-indicator, tinted primary/10. */
.ccl-item::before {
  content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none;
  background: color-mix(in srgb, var(--app-primary) 10%, transparent); opacity: 0; scale: 0.92;
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), scale 200ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ccl-item.on { font-weight: 500; color: var(--app-primary); background: none; }
.ccl-item.on::before { opacity: 1; scale: 1; }
.ccl-hash { font-size: 0.75rem; line-height: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
.ccl-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
.ccl-badge { margin-inline-start: auto; font-size: 0.75rem; line-height: 1rem; color: var(--app-warning); }
</style>
