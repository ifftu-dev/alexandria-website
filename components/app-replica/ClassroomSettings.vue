<script setup lang="ts">
// Replicates the app's src/pages/classrooms/Settings.vue (route /classrooms/:id/settings):
// invite code with Copy, the member list with roles, Danger Zone, and Leave.
// Deliberate differences: the app's page loses the classroom's state when it opens, so
// there it shows "—" and no members; here it shows them. Archive and Leave use say()
// (the app asks to confirm, then acts on the network). The role and Remove controls are
// the owner's; the signed-in learner moderates, so they do not show.
import type { ClassroomRecord } from './Classroom.vue'

const props = defineProps<{ room: ClassroomRecord }>()
const emit = defineEmits<{ back: [] }>()
const { say } = useAppReplica()

function copy() { navigator.clipboard?.writeText(props.room.inviteCode).catch(() => {}) }
function setRole(address: string, role: string) {
  const m = props.room.members.find(x => x.address === address)
  if (m && (role === 'member' || role === 'moderator')) m.role = role
}
function kick(address: string) {
  const i = props.room.members.findIndex(x => x.address === address)
  if (i > -1) props.room.members.splice(i, 1)
}
</script>

<template>
  <div class="cst-route">
    <div class="cst-header">
      <button type="button" class="cst-back" @click="emit('back')">← Back</button>
      <div>
        <h1 class="cst-h1">Classroom Settings</h1>
        <p class="cst-sub">{{ room.name }}</p>
      </div>
    </div>
    <div class="cst-body">
      <section class="cst-card">
        <h2 class="cst-h2">General</h2>
        <div>
          <label class="cst-label">Invite code</label>
          <div class="cst-code-row">
            <code class="cst-code">{{ room.inviteCode }}</code>
            <AppReplicaClassroomButton variant="secondary" size="sm" @click="copy">Copy</AppReplicaClassroomButton>
          </div>
          <p class="cst-hint">Share this code with others so they can find and request to join your classroom.</p>
        </div>
      </section>

      <section class="cst-card">
        <h2 class="cst-h2">Members ({{ room.members.length }})</h2>
        <div class="cst-members">
          <div v-for="m in room.members" :key="m.address" class="cst-member">
            <div class="cst-who">
              <div class="cst-avatar">{{ m.name.charAt(0).toUpperCase() }}</div>
              <div class="cst-text">
                <div class="cst-name">{{ m.name }}</div>
                <div class="cst-role">{{ m.role }}</div>
              </div>
            </div>
            <div v-if="room.myRole === 'owner' && m.role !== 'owner'" class="cst-actions">
              <select class="cst-select" :value="m.role" @change="setRole(m.address, ($event.target as HTMLSelectElement).value)">
                <option value="member">Member</option>
                <option value="moderator">Moderator</option>
              </select>
              <AppReplicaClassroomButton variant="ghost" size="xs" class="cst-kick" @click="kick(m.address)">Remove</AppReplicaClassroomButton>
            </div>
          </div>
        </div>
      </section>

      <section class="cst-card is-danger">
        <h2 class="cst-h2 is-danger">Danger Zone</h2>
        <div class="cst-split">
          <div class="cst-text">
            <p class="cst-line">Archive this classroom</p>
            <p class="cst-small">The classroom will be hidden and can no longer receive messages.</p>
          </div>
          <AppReplicaClassroomButton variant="danger" size="sm" @click="say('Archiving asks you to confirm first. It cannot be undone.')">Archive</AppReplicaClassroomButton>
        </div>
      </section>

      <section v-if="room.myRole !== 'owner'" class="cst-card">
        <div class="cst-split">
          <div class="cst-text">
            <p class="cst-line">Leave this classroom</p>
            <p class="cst-small">You will need to request access again to rejoin.</p>
          </div>
          <AppReplicaClassroomButton variant="secondary" size="sm" @click="say('Leaving asks you to confirm first, then takes you back to your classrooms.')">Leave</AppReplicaClassroomButton>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* The layout's route padding (AppLayout.vue: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.cst-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 640px) { .cst-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .cst-route { padding-inline: 2rem; } }
.cst-header { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1.5rem; border-bottom: 1px solid var(--app-border); }
.cst-back { padding: 0; border: 0; background: none; font: inherit; color: var(--app-muted-foreground); cursor: pointer; transition: color 120ms; }
.cst-back:hover { color: var(--app-foreground); }
.cst-h1 { letter-spacing: -0.015em; margin: 0; font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; color: var(--app-foreground); }
.cst-sub { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cst-body { max-width: 42rem; margin: 0 auto; padding: 2rem 1rem; }
@container ar (min-width: 640px) { .cst-body { padding-inline: 1.5rem; } }
.cst-body > * + * { margin-top: 1.5rem; }
.cst-card { padding: 1.5rem; background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); }
.cst-card.is-danger { border-color: color-mix(in srgb, var(--app-destructive) 30%, transparent); }
.cst-h2 { letter-spacing: -0.015em; margin: 0 0 1rem; font-size: 1rem; line-height: 1.5rem; font-weight: 600; color: var(--app-foreground); }
.cst-h2.is-danger { color: var(--app-destructive); }
.cst-label { display: block; margin-bottom: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cst-code-row { display: flex; gap: 0.5rem; }
.cst-code { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0.5rem 0.75rem; border: 1px solid var(--app-border); border-radius: 1rem; background: var(--app-muted); font-family: var(--font-app-mono); font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); }
.cst-hint { margin: 0.25rem 0 0; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cst-members > * + * { margin-top: 0.5rem; }
.cst-member { display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0; }
.cst-who { display: flex; align-items: center; gap: 0.75rem; }
.cst-avatar { display: flex; width: 2rem; height: 2rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; background: var(--app-muted); font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cst-text { min-width: 0; }
.cst-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); }
.cst-role { font-size: 0.75rem; line-height: 1rem; text-transform: capitalize; color: var(--app-muted-foreground); }
.cst-actions { display: flex; flex-shrink: 0; align-items: center; gap: 0.5rem; }
.cst-select { padding: 0.25rem 0.5rem; border: 1px solid var(--app-border); border-radius: 0.25rem; background-color: var(--app-muted); font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-foreground); }
.cst-kick { color: var(--app-destructive) !important; }
.cst-split { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.cst-line { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); }
.cst-small { margin: 0; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
/* main.css gives every single select this chevron in place of the native arrow. */
select.cst-select {
  -webkit-appearance: none; appearance: none; padding-inline-end: 2.5rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 0.75rem center; background-size: 1rem;
}
select.cst-select option { background-color: var(--app-card); color: var(--app-foreground); }
</style>
