<script setup lang="ts">
// Replicates the app's src/pages/classrooms/JoinRequests.vue (route /classrooms/:id/requests):
// pending requests with Deny / Approve, and the empty state once none are left.
// Deliberate difference: the app's page loses the classroom's state when it opens (leaving
// the classroom clears it), so there it always reads empty; here it shows the requests the
// page is built to show. Approving adds the person to the members.
import type { ClassroomRecord, ClassroomRequest } from './Classroom.vue'

const props = defineProps<{ room: ClassroomRecord }>()
const emit = defineEmits<{ back: [] }>()

function short(addr: string) { return addr.length > 12 ? `${addr.slice(0, 8)}...${addr.slice(-4)}` : addr }
function approve(req: ClassroomRequest) {
  props.room.requests.splice(props.room.requests.indexOf(req), 1)
  props.room.members.push({ address: req.address, name: req.name, role: 'member' })
}
function deny(req: ClassroomRequest) { props.room.requests.splice(props.room.requests.indexOf(req), 1) }
</script>

<template>
  <div class="crq-route">
    <div class="crq-header">
      <button type="button" class="crq-back" @click="emit('back')">← Back</button>
      <div>
        <h1 class="crq-h1">Join Requests</h1>
        <p class="crq-sub">{{ room.name }}</p>
      </div>
    </div>
    <div class="crq-body">
      <div v-if="room.requests.length === 0" class="crq-empty">
        <div class="crq-empty-icon">✅</div>
        <p class="crq-empty-text">No pending join requests</p>
      </div>
      <div v-else class="crq-list">
        <div v-for="req in room.requests" :key="req.id" class="crq-card">
          <div class="crq-who">
            <div class="crq-avatar">{{ (req.name || req.address).charAt(0).toUpperCase() }}</div>
            <div class="crq-text">
              <div class="crq-name">{{ req.name || short(req.address) }}</div>
              <div class="crq-addr">{{ req.address }}</div>
              <div v-if="req.message" class="crq-msg">"{{ req.message }}"</div>
              <div class="crq-time">{{ req.requestedAt }}</div>
            </div>
          </div>
          <div class="crq-actions">
            <AppReplicaClassroomButton variant="secondary" size="xs" @click="deny(req)">Deny</AppReplicaClassroomButton>
            <AppReplicaClassroomButton variant="primary" size="xs" @click="approve(req)">Approve</AppReplicaClassroomButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The layout's route padding (AppLayout.vue: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.crq-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 640px) { .crq-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .crq-route { padding-inline: 2rem; } }
.crq-header { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1.5rem; border-bottom: 1px solid var(--app-border); }
.crq-back { padding: 0; border: 0; background: none; font: inherit; color: var(--app-muted-foreground); cursor: pointer; transition: color 120ms; }
.crq-back:hover { color: var(--app-foreground); }
.crq-h1 { letter-spacing: -0.015em; margin: 0; font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; color: var(--app-foreground); }
.crq-sub { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.crq-body { max-width: 42rem; margin: 0 auto; padding: 2rem 1rem; }
@container ar (min-width: 640px) { .crq-body { padding-inline: 1.5rem; } }
.crq-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 0; text-align: center; }
.crq-empty-icon { display: flex; width: 4rem; height: 4rem; margin-bottom: 1rem; align-items: center; justify-content: center; border-radius: 1rem; background: color-mix(in srgb, var(--app-success) 10%, transparent); font-size: 1.875rem; line-height: 2.25rem; }
.crq-empty-text { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.crq-list > * + * { margin-top: 0.75rem; }
.crq-card { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); }
.crq-who { display: flex; min-width: 0; align-items: center; gap: 0.75rem; }
.crq-avatar { display: flex; width: 2.5rem; height: 2.5rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; background: var(--app-muted); font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.crq-text { min-width: 0; }
.crq-name { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.crq-addr { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.crq-msg { margin-top: 0.25rem; font-size: 0.75rem; line-height: 1rem; font-style: italic; color: var(--app-muted-foreground); }
.crq-time { margin-top: 0.25rem; font-size: 0.75rem; line-height: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
.crq-actions { display: flex; flex-shrink: 0; gap: 0.5rem; }
</style>
