<script setup lang="ts">
// Replicates the MemberList sub-component of the app's src/pages/classrooms/Classroom.vue:
// Owner, Moderators and Members (with their count), each with a tinted initial.
import { ME, type ClassroomMember } from './Classroom.vue'

const props = defineProps<{ members: ClassroomMember[] }>()
// The signed-in learner's name rotates with the shell's.
const { learner } = useAppReplica()
const nameOf = (m: ClassroomMember) => m.address === ME ? learner.value : m.name
const sections = computed(() => {
  const by = (role: ClassroomMember['role']) => props.members.filter(m => m.role === role)
  const members = by('member')
  return [
    { label: 'Owner', list: by('owner'), tone: 'is-owner' },
    { label: 'Moderators', list: by('moderator'), tone: 'is-mod' },
    { label: `Members — ${members.length}`, list: members, tone: '' },
  ].filter(s => s.list.length > 0)
})
</script>

<template>
  <div class="cml">
    <div class="cml-heading">Members</div>
    <div v-for="s in sections" :key="s.label" class="cml-section">
      <div class="cml-label">{{ s.label }}</div>
      <div v-for="m in s.list" :key="m.address" class="cml-row">
        <div class="cml-avatar" :class="s.tone">{{ nameOf(m).charAt(0).toUpperCase() }}</div>
        <span class="cml-name">{{ nameOf(m) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cml { padding: 1.25rem 1rem; }
.cml-heading { margin-bottom: 0.5rem; font-size: 0.75rem; line-height: 1rem; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--app-muted-foreground); }
.cml-section { margin-bottom: 0.75rem; }
.cml-label { margin-bottom: 0.25rem; font-size: 0.75rem; line-height: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
.cml-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0; }
.cml-avatar { display: flex; width: 1.5rem; height: 1.5rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; background: var(--app-muted); font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cml-avatar.is-owner { background: color-mix(in srgb, var(--app-warning) 20%, transparent); color: var(--app-warning); }
.cml-avatar.is-mod { background: color-mix(in srgb, var(--app-primary) 20%, transparent); color: var(--app-primary); }
.cml-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; color: color-mix(in srgb, var(--app-foreground) 80%, transparent); }
</style>
