<script setup lang="ts">
// Replicates the app's classroom, src/pages/classrooms/Classroom.vue (route /classrooms/:id):
// channel sidebar (header with settings, voice call banner, channels, member count and
// Requests link), the channel header with Start call, messages with load-earlier and delete,
// the composer, the member list, the mobile header with its channel and member drawers, and
// the Create channel modal. Its Join Requests and Settings pages (/requests, /settings) are
// ClassroomRequests.vue and ClassroomSettings.vue, shown in place.
// Deliberate differences: joining the call uses say() (the app opens its mini call window);
// "Load earlier messages" finds none, as the app does at the start of a channel.
import { ME, type ClassroomRecord } from './Classroom.vue'

const props = defineProps<{ room: ClassroomRecord }>()
const { say, full, learner } = useAppReplica()

const view = ref<'room' | 'requests' | 'settings'>('room')
const activeId = ref<string | null>(props.room.channels[0]?.id ?? null)
const input = ref('')
const inputHeight = ref(40)
const hasMore = reactive<Record<string, boolean>>({})
const showNewChannel = ref(false)
const newChannelName = ref('')
const newChannelType = ref<'text' | 'announcement'>('text')
const showChannelDrawer = ref(false)
const showMembersDrawer = ref(false)
const scroller = ref<HTMLElement | null>(null)
const inner = ref<HTMLElement | null>(null)
const anchored = ref(false)

const canManage = computed(() => props.room.myRole === 'owner' || props.room.myRole === 'moderator')
const activeChannel = computed(() => props.room.channels.find(c => c.id === activeId.value) ?? null)
const messages = computed(() => (activeId.value ? props.room.messages[activeId.value] ?? [] : []))
const canEndCall = computed(() => !!props.room.call && (props.room.call.startedBy === ME || canManage.value))

function select(id: string) { activeId.value = id }
/** The signed-in learner's name rotates with the shell's, so their own entries follow it. */
function nameOf(m: { address: string, name: string }) { return m.address === ME ? learner.value : m.name }
function canDelete(address: string) { return address === ME || canManage.value }

// The app keeps the newest message in view by scrolling to the bottom. Inline, where the
// replica never scrolls, the list instead sits on its bottom edge once it overflows.
function settle() {
  nextTick(() => {
    const el = scroller.value
    if (!el) return
    if (full.value) { anchored.value = false; el.scrollTop = el.scrollHeight; return }
    const styles = getComputedStyle(el)
    const room = el.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom)
    anchored.value = (inner.value?.offsetHeight ?? 0) > room + 1
  })
}
watch([activeId, () => messages.value.length, full, view], settle)
let observer: ResizeObserver | null = null
watch(scroller, (el) => {
  observer?.disconnect()
  if (el && typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(settle); observer.observe(el) }
  settle()
}, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())

function send() {
  const content = input.value.trim()
  if (!content || !activeId.value) return
  input.value = ''
  inputHeight.value = 40
  const list = props.room.messages[activeId.value] ?? (props.room.messages[activeId.value] = [])
  list.push({ id: `m-${Date.now()}`, address: ME, name: learner.value, content, time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }), deleted: false })
}
function remove(id: string) {
  const m = messages.value.find(x => x.id === id)
  if (m) { m.deleted = true; m.content = '[deleted]' }
}
function adjust(e: Event) {
  const el = e.target as HTMLTextAreaElement
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  inputHeight.value = Math.min(el.scrollHeight, 120)
}

function createChannel() {
  const name = newChannelName.value.trim()
  if (!name) return
  const id = `ch-${Date.now()}`
  props.room.channels.push({ id, name, description: null, type: newChannelType.value })
  props.room.messages[id] = []
  newChannelName.value = ''
  newChannelType.value = 'text'
  showNewChannel.value = false
}

function startCall() { props.room.call = { startedBy: ME } }
function joinCall() { say('You join the voice call. It opens in a small call window that stays with you around the app.') }
function endCall() { props.room.call = null }

function onDrawerKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  showChannelDrawer.value = false
  showMembersDrawer.value = false
}
const vFocus = { mounted: (el: HTMLElement) => el.focus({ preventScroll: true }) }

const GEAR = 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28z'
const TRASH = 'M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0'
const PEOPLE = 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z'
</script>

<template>
  <AppReplicaClassroomRequests v-if="view === 'requests'" :room="room" @back="view = 'room'" />
  <AppReplicaClassroomSettings v-else-if="view === 'settings'" :room="room" @back="view = 'room'" />
  <div v-else class="cr-root">
    <!-- Mobile header -->
    <div class="cr-mhead">
      <button type="button" class="cr-mbtn" aria-label="Channels" @click="showChannelDrawer = true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
      </button>
      <div class="cr-mtitle">
        <div class="cr-mname">{{ room.name }}</div>
        <div v-if="activeChannel" class="cr-mchan"># {{ activeChannel.name }}</div>
      </div>
      <button type="button" class="cr-mbtn" aria-label="Members" @click="showMembersDrawer = true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="PEOPLE" /></svg>
      </button>
    </div>

    <!-- Left sidebar: channels (desktop) -->
    <div class="cr-side">
      <div class="cr-side-head">
        <div class="cr-side-title">
          <span class="cr-emoji">{{ room.emoji ?? '🏫' }}</span>
          <span class="cr-side-name">{{ room.name }}</span>
        </div>
        <button v-if="canManage" type="button" class="cr-gear" title="Settings" @click="view = 'settings'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="GEAR" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
      </div>
      <div v-if="room.call" class="cr-call">
        <div class="cr-call-label">🎙 Voice call active</div>
        <AppReplicaClassroomButton variant="primary" size="xs" class="cr-wide" @click="joinCall">Join call</AppReplicaClassroomButton>
        <AppReplicaClassroomButton v-if="canEndCall" variant="outline" size="xs" class="cr-wide cr-mt1" @click="endCall">End call</AppReplicaClassroomButton>
      </div>
      <AppReplicaClassroomChannelList :channels="room.channels" :active-id="activeId" :can-manage="canManage" @select="select" @add="showNewChannel = true" />
      <div class="cr-side-foot">
        {{ room.members.length }} {{ room.members.length === 1 ? 'member' : 'members' }}
        <button v-if="canManage" type="button" class="cr-link" @click="view = 'requests'">Requests{{ room.requests.length > 0 ? ` (${room.requests.length})` : '' }}</button>
      </div>
    </div>

    <!-- Main content: messages -->
    <div class="cr-main">
      <div class="cr-chead">
        <div class="cr-chead-left">
          <span class="cr-chead-hash">#</span>
          <span class="cr-chead-name">{{ activeChannel?.name ?? 'Select a channel' }}</span>
          <span v-if="activeChannel?.description" class="cr-chead-desc">· {{ activeChannel.description }}</span>
        </div>
        <div class="cr-chead-right">
          <button type="button" class="cr-members-btn" @click="showMembersDrawer = true">Members</button>
          <AppReplicaClassroomButton v-if="!room.call" variant="outline" size="xs" @click="startCall">🎙 Start call</AppReplicaClassroomButton>
        </div>
      </div>

      <div ref="scroller" class="cr-msgs" :class="{ 'is-anchored': anchored }">
        <div v-if="!activeId" class="cr-center cr-muted">Select a channel to start chatting</div>
        <div v-else-if="messages.length === 0" class="cr-center">
          <div class="cr-empty">
            <div class="cr-empty-icon">#</div>
            <p class="cr-empty-text">No messages yet. Start the conversation!</p>
          </div>
        </div>
        <div v-else ref="inner" class="cr-msgs-inner">
          <button v-if="hasMore[activeId] !== false" type="button" class="cr-more" @click="hasMore[activeId] = false">Load earlier messages</button>
          <div v-for="m in messages" :key="m.id" class="cr-msg">
            <div class="cr-avatar">{{ nameOf(m).charAt(0).toUpperCase() }}</div>
            <div class="cr-msg-body">
              <div class="cr-msg-head">
                <span class="cr-msg-name">{{ nameOf(m) }}</span>
                <span class="cr-msg-time">{{ m.time }}</span>
              </div>
              <p v-if="!m.deleted" class="cr-msg-text">{{ m.content }}</p>
              <p v-else class="cr-msg-deleted">[deleted]</p>
            </div>
            <button v-if="!m.deleted && canDelete(m.address)" type="button" class="cr-del" aria-label="Delete" @click="remove(m.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="TRASH" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div v-if="activeId" class="cr-composer">
        <div class="cr-composer-row">
          <textarea
            v-model="input"
            rows="1"
            class="cr-input"
            :placeholder="`Message #${activeChannel?.name ?? 'channel'}`"
            :style="{ height: `${inputHeight}px` }"
            @keydown.enter.exact.prevent="send"
            @input="adjust"
          />
          <AppReplicaClassroomButton variant="primary" size="sm" :disabled="!input.trim()" @click="send">Send</AppReplicaClassroomButton>
        </div>
        <div class="cr-hint">Enter to send · Shift+Enter for newline</div>
      </div>
    </div>

    <!-- Right sidebar: members (desktop) -->
    <div class="cr-members">
      <AppReplicaClassroomMemberList :members="room.members" />
    </div>

    <!-- Mobile channel drawer -->
    <div v-if="showChannelDrawer" v-focus class="cr-drawer cr-drawer-ch" tabindex="-1" @keydown="onDrawerKey">
      <div class="cr-drawer-scrim" @click="showChannelDrawer = false" />
      <div class="cr-drawer-panel is-start">
        <div class="cr-side-head">
          <div class="cr-side-title">
            <span class="cr-emoji">{{ room.emoji ?? '🏫' }}</span>
            <span class="cr-side-name">{{ room.name }}</span>
          </div>
          <button type="button" class="cr-close" aria-label="Close" @click="showChannelDrawer = false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div v-if="room.call" class="cr-call">
          <div class="cr-call-label">🎙 Voice call active</div>
          <AppReplicaClassroomButton variant="primary" size="xs" class="cr-wide" @click="joinCall(); showChannelDrawer = false">Join call</AppReplicaClassroomButton>
          <AppReplicaClassroomButton v-if="canEndCall" variant="outline" size="xs" class="cr-wide cr-mt1" @click="endCall(); showChannelDrawer = false">End call</AppReplicaClassroomButton>
        </div>
        <AppReplicaClassroomButton v-else variant="outline" size="sm" class="cr-drawer-start" @click="startCall(); showChannelDrawer = false">Start call</AppReplicaClassroomButton>
        <AppReplicaClassroomChannelList
          :channels="room.channels"
          :active-id="activeId"
          :can-manage="canManage"
          @select="(id: string) => { select(id); showChannelDrawer = false }"
          @add="showNewChannel = true; showChannelDrawer = false"
        />
        <div class="cr-side-foot">
          {{ room.members.length }} {{ room.members.length === 1 ? 'member' : 'members' }}
          <button v-if="canManage" type="button" class="cr-link" @click="showChannelDrawer = false; view = 'settings'">Settings</button>
        </div>
      </div>
    </div>

    <!-- Mobile members drawer -->
    <div v-if="showMembersDrawer" v-focus class="cr-drawer cr-drawer-mem" tabindex="-1" @keydown="onDrawerKey">
      <div class="cr-drawer-scrim" @click="showMembersDrawer = false" />
      <div class="cr-drawer-panel is-end">
        <div class="cr-side-head">
          <span class="cr-side-name">Members</span>
          <button type="button" class="cr-close" aria-label="Close" @click="showMembersDrawer = false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <AppReplicaClassroomMemberList :members="room.members" />
      </div>
    </div>

    <!-- New channel modal -->
    <AppReplicaClassroomModal v-if="showNewChannel" title="Create channel" @close="showNewChannel = false">
      <div class="cr-form">
        <input v-model="newChannelName" type="text" class="cr-field" placeholder="channel-name" @keydown.enter="createChannel">
        <select v-model="newChannelType" class="cr-field">
          <option value="text">Text channel</option>
          <option value="announcement">Announcement channel</option>
        </select>
      </div>
      <template #footer>
        <div class="cr-footer">
          <AppReplicaClassroomButton variant="secondary" class="cr-flex1" @click="showNewChannel = false">Cancel</AppReplicaClassroomButton>
          <AppReplicaClassroomButton variant="primary" class="cr-flex1" :disabled="!newChannelName.trim()" @click="createChannel">Create</AppReplicaClassroomButton>
        </div>
      </template>
    </AppReplicaClassroomModal>
  </div>
</template>

<style scoped>
.cr-root { display: flex; height: 100%; min-height: 0; flex-direction: column; overflow: hidden; background: var(--app-background); font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 1024px) { .cr-root { flex-direction: row; } }
.cr-root svg { display: block; flex-shrink: 0; }

/* Mobile header */
.cr-mhead { display: flex; flex-shrink: 0; align-items: center; gap: 0.5rem; padding: 0.625rem 0.75rem; border-bottom: 1px solid var(--app-border); background: var(--app-card); }
.cr-mbtn { padding: 0.625rem; border: 0; border-radius: 1rem; background: none; color: var(--app-muted-foreground); cursor: pointer; transition: background-color 120ms; }
.cr-mbtn:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.cr-mbtn svg { width: 1.25rem; height: 1.25rem; }
.cr-mtitle { flex: 1; min-width: 0; }
.cr-mname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; color: var(--app-foreground); }
.cr-mchan { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }

/* Channel sidebar */
.cr-side { display: none; width: 13rem; min-height: 0; flex-shrink: 0; flex-direction: column; border-inline-end: 1px solid var(--app-border); background: color-mix(in srgb, var(--app-card) 30%, transparent); }
@container ar (min-width: 1024px) { .cr-mhead { display: none; } .cr-side { display: flex; } }
@container ar (min-width: 1280px) { .cr-side { width: 15rem; } }
.cr-side-head { box-sizing: border-box; display: flex; min-height: 4rem; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--app-border); }
.cr-side-title { display: flex; min-width: 0; align-items: center; gap: 0.5rem; }
.cr-emoji { font-size: 1.125rem; line-height: 1.75rem; }
.cr-side-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; color: var(--app-foreground); }
.cr-gear { padding: 0; border: 0; background: none; color: var(--app-muted-foreground); cursor: pointer; transition: color 120ms; }
.cr-gear:hover { color: var(--app-foreground); }
.cr-gear svg { width: 1rem; height: 1rem; }
.cr-call { margin: 0.75rem 0.75rem 0; padding: 0.5rem; border: 1px solid color-mix(in srgb, var(--app-success) 30%, transparent); border-radius: 1rem; background: color-mix(in srgb, var(--app-success) 10%, transparent); }
.cr-call-label { margin-bottom: 0.25rem; font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-success); }
.cr-wide { width: 100%; }
.cr-mt1 { margin-top: 0.25rem; }
.cr-side-foot { padding: 0.75rem 1rem; border-top: 1px solid var(--app-border); font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-link { margin-inline-start: 0.5rem; padding: 0; border: 0; background: none; font: inherit; color: var(--app-primary); cursor: pointer; }
.cr-link:hover { color: color-mix(in srgb, var(--app-primary) 80%, transparent); }

/* Messages */
.cr-main { display: flex; min-height: 0; min-width: 0; flex: 1; flex-direction: column; }
.cr-chead { box-sizing: border-box; display: none; min-height: 4rem; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem 1.25rem; border-bottom: 1px solid var(--app-border); background: color-mix(in srgb, var(--app-card) 50%, transparent); }
@container ar (min-width: 1024px) { .cr-chead { display: flex; } }
.cr-chead-left { display: flex; min-width: 0; align-items: center; gap: 0.5rem; }
.cr-chead-hash { color: var(--app-muted-foreground); }
.cr-chead-name { font-weight: 600; color: var(--app-foreground); }
.cr-chead-desc { display: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cr-chead-right { display: flex; flex-shrink: 0; align-items: center; gap: 0.5rem; }
.cr-members-btn { padding: 0.5rem; border: 0; border-radius: 1rem; background: none; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); cursor: pointer; }
@container ar (min-width: 1280px) { .cr-chead-desc { display: inline; } .cr-members-btn { display: none; } }
.cr-msgs { display: flex; min-height: 0; flex: 1; flex-direction: column; overflow-y: auto; padding: 1.25rem; }
.cr-msgs.is-anchored { justify-content: flex-end; }
.pw-window.is-inline .cr-msgs { overflow: clip; }
.cr-msgs-inner > * + * { margin-top: 0.5rem; }
.cr-center { display: flex; height: 100%; align-items: center; justify-content: center; }
.cr-muted { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cr-empty { max-width: 24rem; padding: 0 1.5rem; text-align: center; }
.cr-empty-icon { display: flex; width: 4rem; height: 4rem; margin: 0 auto 1rem; align-items: center; justify-content: center; border-radius: 1rem; background: color-mix(in srgb, var(--app-primary) 10%, transparent); font-size: 1.5rem; line-height: 2rem; }
.cr-empty-text { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.cr-more { width: 100%; padding: 0.5rem 0; border: 0; background: none; font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-primary); cursor: pointer; transition: color 120ms; }
.cr-more:hover { color: color-mix(in srgb, var(--app-primary) 80%, transparent); }
.cr-msg { display: flex; gap: 0.75rem; margin-inline: -0.5rem; padding: 0.25rem 0.5rem; border-radius: 0.25rem; }
.cr-msg:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.cr-avatar { display: flex; width: 2rem; height: 2rem; flex-shrink: 0; align-items: center; justify-content: center; margin-top: 0.125rem; border-radius: 9999px; background: var(--app-muted); font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-msg-body { flex: 1; min-width: 0; }
.cr-msg-head { display: flex; align-items: baseline; gap: 0.5rem; margin-bottom: 0.125rem; }
.cr-msg-name { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.cr-msg-time { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.cr-msg-text { margin: 0; overflow-wrap: break-word; font-size: 0.875rem; line-height: 1.25rem; color: color-mix(in srgb, var(--app-foreground) 90%, transparent); }
.cr-msg-deleted { margin: 0; font-size: 0.875rem; line-height: 1.25rem; font-style: italic; color: var(--app-muted-foreground); }
.cr-del { align-self: flex-start; padding: 0.5rem; border: 0; background: none; color: var(--app-muted-foreground); opacity: 0.7; cursor: pointer; transition: all 120ms; }
@container ar (min-width: 1024px) { .cr-del { opacity: 0; } }
.cr-msg:hover .cr-del, .cr-del:focus-visible { opacity: 1; }
.cr-del:hover { color: var(--app-destructive); }
.cr-del svg { width: 1rem; height: 1rem; }
.cr-composer { flex-shrink: 0; padding: 1rem 1.25rem; border-top: 1px solid var(--app-border); background: color-mix(in srgb, var(--app-card) 40%, transparent); }
.cr-composer-row { display: flex; align-items: flex-end; gap: 0.5rem; }
.cr-input {
  box-sizing: border-box; flex: 1; min-width: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--app-border); border-radius: 1rem; background: var(--app-muted);
  color: var(--app-foreground); font: inherit; font-size: 0.875rem; line-height: 1.25rem; resize: none; outline: none;
}
.cr-input::placeholder { color: var(--app-muted-foreground); }
.cr-input:focus { border-color: var(--app-primary); }
/* main.css's unlayered :focus-visible ring beats focus:outline-none on every app field. */
.cr-input:focus-visible, .cr-field:focus-visible { box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
.cr-hint { display: none; margin-top: 0.25rem; font-size: 0.75rem; line-height: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
@container ar (min-width: 1024px) { .cr-hint { display: block; } }

/* Member sidebar */
.cr-members { display: none; width: 13rem; flex-shrink: 0; overflow-y: auto; border-inline-start: 1px solid var(--app-border); background: color-mix(in srgb, var(--app-card) 30%, transparent); }
.pw-window.is-inline .cr-members { overflow: clip; }
@container ar (min-width: 1280px) { .cr-members { display: block; } }

/* Mobile drawers */
.cr-drawer { position: absolute; inset: 0; z-index: 40; outline: none; }
@container ar (min-width: 1024px) { .cr-drawer-ch { display: none; } }
@container ar (min-width: 1280px) { .cr-drawer-mem { display: none; } }
.cr-drawer-scrim { position: absolute; inset: 0; background: rgb(0 0 0 / 0.5); }
.cr-drawer-panel { position: absolute; inset-block: 0; display: flex; width: 18rem; flex-direction: column; overflow-y: auto; background: var(--app-card); font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
.pw-window.is-inline .cr-drawer-panel { overflow: clip; }
.cr-drawer-panel.is-start { inset-inline-start: 0; border-inline-end: 1px solid var(--app-border); animation: cr-in-start 200ms cubic-bezier(0, 0, 0.2, 1); }
.cr-drawer-panel.is-end { inset-inline-end: 0; display: block; border-inline-start: 1px solid var(--app-border); animation: cr-in-end 200ms cubic-bezier(0, 0, 0.2, 1); }
@keyframes cr-in-start { from { transform: translateX(-100%); } }
@keyframes cr-in-end { from { transform: translateX(100%); } }
.cr-close { padding: 0.5rem; border: 0; background: none; color: var(--app-muted-foreground); cursor: pointer; }
.cr-close:hover { color: var(--app-foreground); }
.cr-close svg { width: 1.25rem; height: 1.25rem; }
.cr-drawer-start { margin: 0.75rem 0.75rem 0; }

.cr-form > * + * { margin-top: 0.75rem; }
.cr-field {
  display: block; box-sizing: border-box; width: 100%; padding: 0.5rem 0.75rem; border: 1px solid var(--app-border); border-radius: 1rem;
  background-color: var(--app-muted); color: var(--app-foreground); font: inherit; font-size: 0.875rem; line-height: 1.25rem; outline: none;
}
.cr-field::placeholder { color: var(--app-muted-foreground); }
.cr-field:focus { border-color: var(--app-primary); }
.cr-footer { display: flex; gap: 0.75rem; }
.cr-flex1 { flex: 1; }
/* main.css gives every single select this chevron in place of the native arrow. */
select.cr-field {
  -webkit-appearance: none; appearance: none; padding-inline-end: 2.5rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 0.75rem center; background-size: 1rem;
}
select.cr-field option { background-color: var(--app-card); color: var(--app-foreground); }
</style>
