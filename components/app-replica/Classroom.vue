<script lang="ts">
// Replicates the app's Classrooms page, src/pages/classrooms/Index.vue (route /classrooms):
// header with Create Classroom (and its AppModal form), and the grid of classroom cards.
// With `detail` set it shows that classroom (ClassroomRoom.vue: /classrooms/:id, with its
// Join Requests and Settings pages). The classrooms, their channels, messages, members and
// requests live in this module, so changes survive leaving the screen.
// Deliberate difference: timestamps are fixed strings.

export type ClassroomRole = 'owner' | 'moderator' | 'member'
export interface ClassroomMember { address: string, name: string, role: ClassroomRole }
export interface ClassroomChannel { id: string, name: string, description: string | null, type: 'text' | 'announcement' }
export interface ClassroomMessage { id: string, address: string, name: string, content: string, time: string, deleted: boolean }
export interface ClassroomRequest { id: string, address: string, name: string, message: string | null, requestedAt: string }
export interface ClassroomCall { startedBy: string }
export interface ClassroomRecord {
  id: string
  name: string
  description: string | null
  emoji: string | null
  inviteCode: string
  myRole: ClassroomRole
  channels: ClassroomChannel[]
  messages: Record<string, ClassroomMessage[]>
  members: ClassroomMember[]
  requests: ClassroomRequest[]
  call: ClassroomCall | null
}

export const ME = 'stake1u8priya4kq0x7m2d9c5h3w6e8r2t4y7u9p0a5s3d'
const addr = (name: string) => `stake1u9${name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 8).padEnd(8, 'x')}q2kx4m0d8a5c3h6w9e2r4t7y`
const member = (name: string, role: ClassroomRole = 'member'): ClassroomMember => ({ address: name === 'Priya' ? ME : addr(name), name, role })
const msg = (id: string, name: string, content: string, time: string): ClassroomMessage => ({ id, address: name === 'Priya' ? ME : addr(name), name, content, time, deleted: false })

const WELDERS = [
  'Wei Chen', 'María López', 'Mohammed Al-Rashid', 'Yuki Tanaka', 'Amara Okafor', 'Sofia Rossi', 'Ivan Petrov', 'Linh Nguyen',
  'Thabo Mokoena', 'Lucas Silva', 'Haripada Das', 'Lakshmi Iyer', 'Muthu Raman', 'Sunita Devi', 'Gopal Sahu', 'Kamla Bai',
  'Basanti Nayak', 'Anima Roy', 'Ramlal Yadav', 'Jagabandhu Behera', 'Aisha Mensah',
]
const SOLAR = [
  ...WELDERS.slice(0, 14), 'Wanjiru Kamau', 'Felipe Castro', 'Diego Herrera', 'Nadia Karimi', 'Tomás Ortega', 'Hana Sato', 'Kwame Asante', 'Elena Popescu',
  'Rahul Mehta', 'Zanele Dube', 'Omar Haddad', 'Mei Lin', 'Pablo Ruiz', 'Asha Kiplagat', 'Arjun Nair', 'Leila Farah', 'Bilal Qureshi',
  'Chloe Martin', 'Jonas Berg', 'Ines Duarte', 'Samuel Osei', 'Nirmala Patil', 'Ravi Kumar', 'Fatima Hassan',
]

const classrooms = reactive<ClassroomRecord[]>([
  {
    id: 'c-welding',
    name: 'Welding · Batch 12',
    description: 'Pipe welding practice group: 6G positions, root passes and bend-test prep.',
    emoji: '🔥',
    inviteCode: 'WELD-B12-7KQ4',
    myRole: 'moderator',
    channels: [
      { id: 'general', name: 'general', description: 'Questions, practice notes and anything welding', type: 'text' },
      { id: 'announcements', name: 'announcements', description: 'Schedule changes and test dates', type: 'announcement' },
      { id: 'weld-photos', name: 'weld-photos', description: 'Post your coupons for feedback', type: 'text' },
      { id: 'bend-test-prep', name: 'bend-test-prep', description: null, type: 'text' },
    ],
    messages: {
      'general': [
        msg('g1', 'Ravi Kumar', 'Morning all. Booth 3 is free from 10 for anyone who wants to run 6G roots before Friday.', '07:12 AM'),
        msg('g2', 'Wei Chen', 'I’ll take the 10 slot. Still getting suck-back at the 6 o’clock position.', '07:19 AM'),
        msg('g3', 'Fatima Hassan', 'Try a slightly tighter gap there and keep the rod angle pushing up into the joint. Worked for me.', '07:23 AM'),
        msg('g4', 'Priya', 'Same problem last week. Dropping 5 amps on the overhead section fixed most of it.', '07:28 AM'),
        msg('g5', 'María López', 'Is anyone driving from the bus stand on Thursday? Happy to share fuel.', '08:56 AM'),
        msg('g6', 'Thabo Mokoena', 'I can, leaving at 8. Room for two.', '09:02 AM'),
        msg('g7', 'Ravi Kumar', 'Reminder: bring your own gloves and a clean wire brush. Coupons are cut and labeled on the rack.', '09:59 AM'),
        msg('g8', 'Yuki Tanaka', 'Thanks! Uploading my last two coupons to #weld-photos tonight.', '10:18 AM'),
      ],
      'announcements': [
        msg('a1', 'Ravi Kumar', 'Bend test for Batch 12 is on the 14th. Two coupons each, 6G position, 8 mm wall.', '10:30 AM'),
        msg('a2', 'Fatima Hassan', 'Workshop is closed on Monday for the gas line inspection.', '05:30 AM'),
        msg('a3', 'Ravi Kumar', 'New practice schedule is up: booths 1–4 open 9 to 5, Tuesday to Saturday.', '03:50 AM'),
      ],
      'weld-photos': [
        msg('w1', 'Yuki Tanaka', 'Root pass on 6 inch pipe, uphill. Cap is a bit wide at the top.', '05:30 AM'),
        msg('w2', 'Ravi Kumar', 'Good penetration. Tighten your weave on the cap and it will pass.', '05:50 AM'),
      ],
      'bend-test-prep': [],
    },
    members: [member('Ravi Kumar', 'owner'), member('Priya', 'moderator'), member('Fatima Hassan', 'moderator'), ...WELDERS.map(n => member(n))],
    requests: [
      { id: 'r1', address: addr('Dinesh Pradhan'), name: 'Dinesh Pradhan', message: 'Finished arc welding safety last month. Hoping to join the 6G practice sessions.', requestedAt: '12/3/2026, 7:24:10 AM' },
      { id: 'r2', address: addr('Rekha Mahato'), name: 'Rekha Mahato', message: null, requestedAt: '12/2/2026, 8:41:52 AM' },
      { id: 'r3', address: addr('Suresh Majhi'), name: 'Suresh Majhi', message: 'Ravi suggested I ask here.', requestedAt: '12/1/2026, 4:05:33 PM' },
    ],
    call: null,
  },
  {
    id: 'c-solar',
    name: 'Solar installers circle',
    description: 'Site surveys, panel mounting and small-business tips for rooftop solar installers.',
    emoji: '☀️',
    inviteCode: 'SOLAR-9TX2',
    myRole: 'member',
    channels: [
      { id: 'general', name: 'general', description: 'Site surveys, mounting and wiring', type: 'text' },
      { id: 'announcements', name: 'announcements', description: null, type: 'announcement' },
      { id: 'business', name: 'business', description: 'Quotes, pricing and finding customers', type: 'text' },
    ],
    messages: {
      'general': [
        msg('s1', 'Amara Okafor', 'Surveyed a tin roof today: 18° pitch, slight shade from a neem tree after 3 pm. Would you still go south-facing?', '08:10 AM'),
        msg('s2', 'Lucas Silva', 'Yes, but put the shaded string on its own MPPT input so it doesn’t drag the rest down.', '08:22 AM'),
        msg('s3', 'Priya', 'Good tip. Is anyone using rail-less mounts on tin? Wondering about leaks at the screws.', '08:40 AM'),
        msg('s4', 'Amara Okafor', 'Rail-less is fine with EPDM washers. Seal every hole and check after the first rain.', '08:47 AM'),
      ],
      'announcements': [msg('sa1', 'Amara Okafor', 'Monthly call is on Saturday at 6 pm. Bring one job you learned something from.', '06:00 AM')],
      'business': [],
    },
    members: [member('Amara Okafor', 'owner'), member('Grace Achieng', 'moderator'), member('Priya'), ...SOLAR.map(n => member(n))],
    requests: [],
    call: { startedBy: addr('Amara Okafor') },
  },
])
let created = 0
export function useClassrooms() { return classrooms }
</script>

<script setup lang="ts">
const { go, detail } = useAppReplica()

const showCreate = ref(false)
const form = reactive({ name: '', description: '', iconEmoji: '' })
const room = computed(() => (detail.value ? classrooms.find(c => c.id === detail.value) ?? null : null))

function create() {
  if (!form.name.trim()) return
  created += 1
  const id = `c-new-${created}`
  classrooms.push({
    id, name: form.name.trim(), description: form.description.trim() || null, emoji: form.iconEmoji.trim() || null,
    inviteCode: `CLASS-${created}H7P`, myRole: 'owner',
    channels: [{ id: 'general', name: 'general', description: null, type: 'text' }],
    messages: { general: [] }, members: [member('Priya', 'owner')], requests: [], call: null,
  })
  showCreate.value = false
  Object.assign(form, { name: '', description: '', iconEmoji: '' })
  go('classroom', id)
}
</script>

<template>
  <AppReplicaClassroomRoom v-if="room" :key="room.id" :room="room" />
  <div v-else class="cl-route">
    <div class="cl-header">
      <div>
        <h1 class="cl-h1">Classrooms</h1>
        <p class="cl-sub">Group spaces for learning together</p>
      </div>
      <AppReplicaClassroomButton variant="primary" size="sm" @click="showCreate = true">+ Create Classroom</AppReplicaClassroomButton>
    </div>

    <div class="cl-grid">
      <button v-for="c in classrooms" :key="c.id" type="button" class="cl-card" @click="go('classroom', c.id)">
        <div class="cl-card-head">
          <div class="cl-card-icon">{{ c.emoji ?? '🏫' }}</div>
          <div class="cl-card-text">
            <h3 class="cl-card-name">{{ c.name }}</h3>
            <div class="cl-card-meta">
              <span>{{ c.members.length }} {{ c.members.length === 1 ? 'member' : 'members' }}</span>
              <span class="cl-dot">·</span>
              <span class="cl-role">{{ c.myRole }}</span>
            </div>
          </div>
        </div>
        <p v-if="c.description" class="cl-card-desc">{{ c.description }}</p>
      </button>
    </div>

    <AppReplicaClassroomModal v-if="showCreate" title="Create Classroom" @close="showCreate = false">
      <div class="cl-form">
        <div>
          <label class="cl-label" for="cl-name">Classroom name *</label>
          <input id="cl-name" v-model="form.name" type="text" class="cl-input" placeholder="e.g. Advanced Mathematics">
        </div>
        <div>
          <label class="cl-label" for="cl-desc">Description</label>
          <textarea id="cl-desc" v-model="form.description" rows="3" class="cl-input cl-textarea" placeholder="What is this classroom about?" />
        </div>
        <div>
          <label class="cl-label" for="cl-emoji">Icon emoji</label>
          <input id="cl-emoji" v-model="form.iconEmoji" type="text" maxlength="4" class="cl-input cl-emoji" placeholder="🏫">
        </div>
      </div>
      <template #footer>
        <div class="cl-footer">
          <AppReplicaClassroomButton variant="secondary" class="cl-flex1" @click="showCreate = false">Cancel</AppReplicaClassroomButton>
          <AppReplicaClassroomButton variant="primary" class="cl-flex1" :disabled="!form.name.trim()" @click="create">Create</AppReplicaClassroomButton>
        </div>
      </template>
    </AppReplicaClassroomModal>
  </div>
</template>

<style scoped>
/* The layout's route padding (AppLayout.vue: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.cl-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 640px) { .cl-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .cl-route { padding-inline: 2rem; } }
/* The app's list adds its own 1.5rem inside the route padding; dropped here so
   the list starts the same distance from the sidebar as every other screen. */
.cl-header { display: flex; align-items: center; justify-content: space-between; padding: 0 0 1rem; border-bottom: 1px solid var(--app-border); }
.cl-h1 { letter-spacing: -0.015em; margin: 0; font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; color: var(--app-foreground); }
.cl-sub { margin: 0.125rem 0 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cl-grid { display: grid; grid-template-columns: 1fr; gap: 1.5rem; padding: 1.5rem 0 0; }
@container ar (min-width: 640px) { .cl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container ar (min-width: 1024px) { .cl-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.cl-card {
  display: block; padding: 1rem; font: inherit; color: inherit; text-align: start; cursor: pointer;
  background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm);
  transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), border-color 120ms;
}
.cl-card:hover { border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.cl-card:active { scale: 0.985; }
.cl-card-head { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
.cl-card-icon { display: flex; width: 2.5rem; height: 2.5rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 1rem; background: color-mix(in srgb, var(--app-primary) 10%, transparent); font-size: 1.25rem; line-height: 1.75rem; }
.cl-card-text { min-width: 0; }
.cl-card-name { letter-spacing: -0.015em; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1rem; line-height: 1.3; font-weight: 600; color: var(--app-foreground); }
@container ar (min-width: 640px) { .cl-card-name { font-size: 1.125rem; } }
.cl-card-meta { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.125rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cl-dot { opacity: 0.4; }
.cl-role { text-transform: capitalize; }
.cl-card-desc { display: -webkit-box; margin: 0; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }

.cl-form > * + * { margin-top: 1rem; }
.cl-label { display: block; margin-bottom: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cl-input {
  display: block; box-sizing: border-box; width: 100%; padding: 0.5rem 0.75rem; border: 1px solid var(--app-border); border-radius: 1rem;
  background: var(--app-muted); color: var(--app-foreground); font: inherit; font-size: 0.875rem; line-height: 1.25rem; outline: none;
}
.cl-input::placeholder { color: var(--app-muted-foreground); }
.cl-input:focus { border-color: var(--app-primary); }
/* main.css's unlayered :focus-visible ring beats focus:outline-none on every app field. */
.cl-input:focus-visible { box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
.cl-textarea { resize: none; }
.cl-emoji { width: 6rem; }
.cl-footer { display: flex; gap: 0.75rem; }
.cl-flex1 { flex: 1; }
</style>
