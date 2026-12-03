<script lang="ts">
// Replicates the app's Live Tutoring page, src/pages/tutoring/Index.vue (route /tutoring):
// header, the rejoin banner for the session in progress, Start a Session / Join a Session
// with their two-step modals (form, then Device Check), and Past Sessions. With `detail`
// set it shows that session instead (TutoringSession.vue, the app's /tutoring/:id).
// Deliberate differences: dates are fixed strings; the QR scanner is not opened (say());
// the sessions and the call live in this module, so they survive leaving the screen.
// The app labels a cancelled session with its raw status, "cancelled", as shown here.

export interface TutoringPeer { id: string, name: string, connected: boolean }
export interface TutoringChatMessage { self: boolean, name: string, text: string, time: string }
export interface TutoringRecord {
  id: string
  title: string
  status: 'active' | 'ended' | 'cancelled'
  /** created_at as the app formats it (month, day, 2-digit time). */
  when: string
  peers: TutoringPeer[]
  chat: TutoringChatMessage[]
}
export interface TutoringCall {
  /** The session this device is in, as tutoring_status reports it; null when in none. */
  id: string | null
  audio: boolean
  video: boolean
  share: boolean
  captions: boolean
  /** Seconds the call had run when the page loaded. */
  elapsedBase: number
  unread: number
}

const records = reactive<TutoringRecord[]>([
  {
    id: 's-root-pass',
    title: '6G root pass review',
    status: 'active',
    when: 'Dec 3, 09:37 AM',
    peers: [{ id: 'node-ravi', name: 'Ravi Kumar', connected: true }],
    chat: [
      { self: false, name: 'Ravi Kumar', text: 'Can you tilt the camera so I can see the 6 o’clock side of the joint?', time: '09:52 AM' },
      { self: true, name: 'You', text: 'Done. That’s where the suck-back starts.', time: '09:53 AM' },
      { self: false, name: 'Ravi Kumar', text: 'Your gap closes up there. Keep it at 3 mm all the way round and drop 5 amps for the overhead.', time: '09:55 AM' },
      { self: false, name: 'Ravi Kumar', text: 'Run another coupon and send me a photo of the root.', time: '09:58 AM' },
    ],
  },
  { id: 's-isometric', title: 'Reading isometric drawings', status: 'ended', when: 'Dec 1, 01:05 PM', peers: [], chat: [] },
  { id: 's-solar-load', title: 'Solar load calculation', status: 'cancelled', when: 'Nov 28, 10:05 AM', peers: [], chat: [] },
])

const call = reactive<TutoringCall>({ id: 's-root-pass', audio: true, video: true, share: false, captions: false, elapsedBase: 23 * 60 + 41, unread: 2 })
let created = 0
</script>

<script setup lang="ts">
const { go, detail, say } = useAppReplica()

const session = computed(() => (detail.value ? records.find(r => r.id === detail.value) ?? null : null))
const activeSession = computed(() => records.find(r => r.status === 'active'))
const pastSessions = computed(() => records.filter(r => r.status !== 'active'))

const showCreate = ref(false)
const showJoin = ref(false)
const step = ref<'form' | 'preview'>('form')
const checking = ref(false)
const roomTitle = ref('')
const displayName = ref('')
const joinTicket = ref('')
const joinTitle = ref('')
const camera = ref('0')
const mic = ref('mic-1')
const speaker = ref('spk-1')
const modal = ref<HTMLElement | null>(null)

function openCreate() { reset(); showCreate.value = true; focusModal() }
function openJoin() { reset(); showJoin.value = true; focusModal() }
function reset() {
  showCreate.value = false
  showJoin.value = false
  step.value = 'form'
  roomTitle.value = ''
  displayName.value = ''
  joinTicket.value = ''
  joinTitle.value = ''
  camera.value = '0'
  mic.value = 'mic-1'
  speaker.value = 'spk-1'
}
function focusModal() { nextTick(() => modal.value?.focus({ preventScroll: true })) }
function onModalKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  reset()
}

function preview() {
  if (showCreate.value ? !roomTitle.value.trim() : !joinTicket.value.trim()) return
  checking.value = true
  setTimeout(() => { checking.value = false; step.value = 'preview' }, 350)
}

function enter(title: string) {
  created += 1
  const id = `s-new-${created}`
  records.unshift({ id, title, status: 'active', when: 'Dec 3, 10:15 AM', peers: [], chat: [] })
  Object.assign(call, { id, audio: true, video: true, share: false, captions: false, elapsedBase: 0, unread: 0 })
  reset()
  go('tutoring', id)
}
function confirmCreate() { enter(roomTitle.value.trim()) }
function confirmJoin() { enter(joinTitle.value.trim() || 'Live Tutoring') }

function leave() {
  call.id = null
  go('tutoring')
}
function rejoin(id: string) {
  Object.assign(call, { id, audio: true, video: true, share: false, captions: false, elapsedBase: 0, unread: 0 })
}

const VIDEO = 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
const MIC = 'M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z'
const SPEAKER = 'M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z'
const CHECK = 'M4.5 12.75l6 6 9-13.5'
const QR = 'M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z'
</script>

<template>
  <AppReplicaTutoringSession
    v-if="detail"
    :key="detail"
    :session="session"
    :call="call"
    @back="go('tutoring')"
    @leave="leave"
    @rejoin="rejoin"
  />
  <div v-else class="tu-route">
    <div class="tu-page">
      <!-- Header -->
      <div class="tu-header">
        <div class="tu-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" :d="VIDEO" /></svg>
        </div>
        <div>
          <h1 class="tu-h1">Live Tutoring</h1>
          <p class="tu-sub">Live video — direct and private, no servers.</p>
        </div>
      </div>

      <!-- Active session banner -->
      <div v-if="activeSession" class="tu-banner" role="button" tabindex="0" @click="go('tutoring', activeSession.id)" @keydown.enter="go('tutoring', activeSession.id)">
        <span class="tu-ping-wrap">
          <span class="tu-ping" />
          <span class="tu-ping-dot" />
        </span>
        <div class="tu-banner-text">
          <p class="tu-banner-title">{{ activeSession.title }}</p>
          <p class="tu-banner-hint">Session in progress — tap to rejoin</p>
        </div>
        <svg class="tu-banner-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
      </div>

      <!-- Action cards -->
      <div class="tu-actions">
        <button type="button" class="tu-action" @click="openCreate">
          <div class="tu-action-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
          </div>
          <h3 class="tu-action-title">Start a Session</h3>
          <p class="tu-action-desc">Start a live video session with camera and mic. Share the invite so others can join.</p>
        </button>
        <button type="button" class="tu-action" @click="openJoin">
          <div class="tu-action-icon is-accent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" /></svg>
          </div>
          <h3 class="tu-action-title">Join a Session</h3>
          <p class="tu-action-desc">Enter an invite to join a session someone else started. Your camera and mic turn on when you join.</p>
        </button>
      </div>

      <!-- Past sessions -->
      <div v-if="pastSessions.length > 0">
        <h2 class="tu-h2">Past Sessions</h2>
        <div class="tu-list">
          <div v-for="s in pastSessions" :key="s.id" class="tu-row">
            <div class="tu-row-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="VIDEO" /></svg>
            </div>
            <div class="tu-row-text">
              <p class="tu-row-title">{{ s.title }}</p>
              <p class="tu-row-date">{{ s.when }}</p>
            </div>
            <span class="tu-pill" :class="{ 'is-ended': s.status === 'ended' }">{{ s.status === 'ended' ? 'Ended' : s.status }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Start / Join modal -->
    <div v-if="showCreate || showJoin" class="tu-overlay" @click.self="reset">
      <div ref="modal" class="tu-modal" role="dialog" aria-modal="true" tabindex="-1" @keydown="onModalKey">
        <!-- Step 1: Start form -->
        <template v-if="showCreate && step === 'form'">
          <h2 class="tu-m-title">Start a Tutoring Session</h2>
          <p class="tu-m-sub">Give your session a name. Others join using the invite you share.</p>
          <div class="tu-m-fields">
            <div>
              <label class="tu-label" for="tu-room-title">Session Title</label>
              <input id="tu-room-title" v-model="roomTitle" type="text" class="tu-input" placeholder="e.g. Graph Algorithms Review" @keydown.enter="preview">
            </div>
            <div>
              <label class="tu-label" for="tu-create-name">Your Name (optional)</label>
              <input id="tu-create-name" v-model="displayName" type="text" class="tu-input" placeholder="e.g. Alice">
            </div>
          </div>
          <div class="tu-m-actions">
            <button type="button" class="tu-btn-outline" @click="reset">Cancel</button>
            <button type="button" class="tu-btn-primary" :disabled="!roomTitle.trim() || checking" @click="preview">{{ checking ? 'Checking…' : 'Next' }}</button>
          </div>
        </template>

        <!-- Step 1: Join form -->
        <template v-else-if="showJoin && step === 'form'">
          <h2 class="tu-m-title">Join a Tutoring Session</h2>
          <p class="tu-m-sub">Paste the invite shared with you.</p>
          <div class="tu-m-fields">
            <div>
              <div class="tu-label-row">
                <label class="tu-label" for="tu-join-ticket">Invite code</label>
                <button type="button" class="tu-scan" @click="say('The camera opens here to scan the invite’s QR code.')">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="QR" /></svg>
                  Scan QR
                </button>
              </div>
              <textarea id="tu-join-ticket" v-model="joinTicket" rows="3" class="tu-input tu-ticket" placeholder="Paste your invite here…" />
            </div>
            <div>
              <label class="tu-label" for="tu-join-title">Session Label (optional)</label>
              <input id="tu-join-title" v-model="joinTitle" type="text" class="tu-input" placeholder="e.g. My Study Session">
            </div>
            <div>
              <label class="tu-label" for="tu-join-name">Your Name (optional)</label>
              <input id="tu-join-name" v-model="displayName" type="text" class="tu-input" placeholder="e.g. Bob">
            </div>
          </div>
          <div class="tu-m-actions">
            <button type="button" class="tu-btn-outline" @click="reset">Cancel</button>
            <button type="button" class="tu-btn-primary" :disabled="!joinTicket.trim() || checking" @click="preview">{{ checking ? 'Checking…' : 'Next' }}</button>
          </div>
        </template>

        <!-- Step 2: Device Check -->
        <template v-else>
          <h2 class="tu-m-title">Device Check</h2>
          <p class="tu-m-sub">{{ showCreate ? 'Check your devices before starting.' : 'Check your devices before joining.' }}</p>
          <div class="tu-m-fields">
            <div class="tu-dev">
              <div class="tu-dev-head">
                <div class="tu-dev-icon is-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="VIDEO" /></svg></div>
                <p class="tu-dev-name">Camera</p>
                <svg class="tu-dev-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CHECK" /></svg>
              </div>
              <select v-model="camera" class="tu-select"><option value="0">Built-in Camera</option></select>
            </div>
            <div class="tu-dev">
              <div class="tu-dev-head">
                <div class="tu-dev-icon is-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="MIC" /></svg></div>
                <p class="tu-dev-name">Microphone</p>
                <svg class="tu-dev-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CHECK" /></svg>
              </div>
              <select v-model="mic" class="tu-select">
                <option value="mic-1">Built-in Microphone (Default)</option>
                <option value="mic-2">USB Headset</option>
              </select>
            </div>
            <div class="tu-dev">
              <div class="tu-dev-head">
                <div class="tu-dev-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="SPEAKER" /></svg></div>
                <p class="tu-dev-name">Speaker</p>
                <svg class="tu-dev-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CHECK" /></svg>
              </div>
              <select v-model="speaker" class="tu-select"><option value="spk-1">Built-in Speakers (Default)</option></select>
            </div>
          </div>
          <div class="tu-m-actions">
            <button type="button" class="tu-btn-outline" @click="step = 'form'">Back</button>
            <button type="button" class="tu-btn-primary" @click="showCreate ? confirmCreate() : confirmJoin()">{{ showCreate ? 'Start Session' : 'Join Session' }}</button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The layout's route padding (AppLayout.vue: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.tu-route { padding: 1.5rem 1rem 2rem; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
@container ar (min-width: 640px) { .tu-route { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .tu-route { padding-inline: 2rem; } }
.tu-route p, .tu-route h1, .tu-route h2, .tu-route h3 { margin: 0; }
.tu-route svg { display: block; flex-shrink: 0; }
.tu-page > * + * { margin-top: 1.5rem; }

.tu-header { display: flex; align-items: center; gap: 0.75rem; }
.tu-header-icon { display: flex; width: 2.5rem; height: 2.5rem; align-items: center; justify-content: center; border-radius: 1rem; background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); }
.tu-header-icon svg { width: 1.25rem; height: 1.25rem; }
.tu-h1 { letter-spacing: -0.015em; font-size: 1.5rem; line-height: 2rem; font-weight: 700; color: var(--app-foreground); }
.tu-sub { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }

.tu-banner {
  position: relative; overflow: hidden; display: flex; align-items: center; gap: 0.75rem; padding: 1.25rem; cursor: pointer;
  border-radius: 1.25rem; border: 1px solid color-mix(in srgb, var(--app-primary) 30%, transparent);
  background: color-mix(in srgb, var(--app-primary) 5%, transparent); transition: background-color 120ms cubic-bezier(0.4, 0, 0.2, 1);
}
.tu-banner:hover { background: color-mix(in srgb, var(--app-primary) 10%, transparent); }
.tu-ping-wrap { position: relative; display: flex; width: 0.75rem; height: 0.75rem; }
.tu-ping { position: absolute; display: inline-flex; width: 100%; height: 100%; border-radius: 9999px; background: var(--app-primary); opacity: 0.75; animation: tu-ping 1s cubic-bezier(0, 0, 0.2, 1) 1 forwards; }
.tu-ping-dot { position: relative; display: inline-flex; width: 0.75rem; height: 0.75rem; border-radius: 9999px; background: var(--app-primary); }
@keyframes tu-ping { 75%, 100% { transform: scale(2); opacity: 0; } }
.tu-banner-text { flex: 1; min-width: 0; }
.tu-banner-title { font-weight: 600; color: var(--app-foreground); }
.tu-banner-hint { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.tu-banner-chev { width: 1.25rem; height: 1.25rem; color: var(--app-primary); }

.tu-actions { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@container ar (min-width: 640px) { .tu-actions { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tu-action {
  font: inherit; text-align: start; cursor: pointer; padding: 1.5rem; border-radius: 1.25rem; border: 1px solid var(--app-border);
  background: var(--app-card); color: inherit; transition: all 120ms cubic-bezier(0.4, 0, 0.2, 1);
}
.tu-action:hover { border-color: color-mix(in srgb, var(--app-primary) 40%, transparent); box-shadow: var(--shadow-md); }
.tu-action-icon {
  display: flex; width: 3rem; height: 3rem; align-items: center; justify-content: center; border-radius: 1rem;
  background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); transition: background-color 120ms cubic-bezier(0.4, 0, 0.2, 1);
}
.tu-action:hover .tu-action-icon { background: color-mix(in srgb, var(--app-primary) 20%, transparent); }
.tu-action-icon.is-accent { background: color-mix(in srgb, var(--app-accent) 10%, transparent); color: var(--app-accent); }
.tu-action:hover .tu-action-icon.is-accent { background: color-mix(in srgb, var(--app-accent) 20%, transparent); }
.tu-action-icon svg { width: 1.5rem; height: 1.5rem; }
.tu-action-title { letter-spacing: -0.015em; margin-top: 1rem !important; font-size: 1.125rem; line-height: 1.75rem; font-weight: 600; color: var(--app-foreground); }
.tu-action-desc { margin-top: 0.25rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }

.tu-h2 { letter-spacing: -0.015em; margin-bottom: 0.75rem !important; font-size: 1.125rem; line-height: 1.75rem; font-weight: 600; color: var(--app-foreground); }
.tu-list { overflow: hidden; border-radius: 1.25rem; border: 1px solid var(--app-border); background: var(--app-card); }
.tu-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; }
.tu-row + .tu-row { border-top: 1px solid var(--app-border); }
.tu-row-icon { display: flex; width: 2rem; height: 2rem; align-items: center; justify-content: center; border-radius: 1rem; background: var(--app-muted); color: var(--app-muted-foreground); }
.tu-row-icon svg { width: 1rem; height: 1rem; }
.tu-row-text { flex: 1; min-width: 0; }
.tu-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.tu-row-date { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.tu-pill { display: inline-flex; align-items: center; border-radius: 9999px; padding: 0.125rem 0.5rem; font-size: 0.65rem; font-weight: 500; background: color-mix(in srgb, var(--app-destructive) 10%, transparent); color: var(--app-destructive); }
.tu-pill.is-ended { background: var(--app-muted); color: var(--app-muted-foreground); }

/* Modals: the page's own (fixed inset-0 z-50 bg-black/50 backdrop-blur-sm, card max-w-md rounded-xl p-6 shadow-xl). */
.tu-overlay {
  position: absolute; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center;
  background: rgb(0 0 0 / 0.5); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  font-size: 1rem; line-height: 1.6; color: var(--app-foreground); text-align: start;
}
.tu-modal {
  width: 100%; max-width: 28rem; margin: 0 1rem; padding: 1.5rem; border-radius: 1.25rem; border: 1px solid var(--app-border); background: var(--app-card); outline: none;
  box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
.tu-modal p, .tu-modal h2 { margin: 0; }
.tu-modal svg { display: block; flex-shrink: 0; }
.tu-m-title { letter-spacing: -0.015em; font-size: 1.125rem; line-height: 1.75rem; font-weight: 600; color: var(--app-foreground); }
.tu-m-sub { margin-top: 0.25rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.tu-m-fields { margin-top: 1rem; }
.tu-m-fields > * + * { margin-top: 0.75rem; }
.tu-label { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.tu-label-row { display: flex; align-items: center; justify-content: space-between; }
.tu-input {
  display: block; box-sizing: border-box; width: 100%; margin-top: 0.25rem; padding: 0.5rem 0.75rem; border-radius: 1rem; border: 1px solid var(--app-border);
  background: var(--app-background); color: var(--app-foreground); font: inherit; font-size: 0.875rem; line-height: 1.25rem; outline: none;
}
.tu-input::placeholder { color: var(--app-muted-foreground); }
/* main.css's unlayered :focus-visible ring beats the focus:ring-1 utility. */
.tu-input:focus { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
.tu-ticket { font-family: var(--font-app-mono); resize: none; }
.tu-scan {
  display: flex; align-items: center; gap: 0.25rem; padding: 0.25rem 0.5rem; border-radius: 0.375rem; border: 1px solid var(--app-border);
  background: none; color: var(--app-foreground); font: inherit; font-size: 0.75rem; line-height: 1rem; font-weight: 500; cursor: pointer; transition: background-color 120ms;
}
.tu-scan:hover { background: var(--app-muted); }
.tu-scan svg { width: 0.875rem; height: 0.875rem; }
.tu-m-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1.5rem; }
.tu-btn-outline, .tu-btn-primary {
  padding: 0.5rem 1rem; border-radius: 1rem; font: inherit; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; cursor: pointer; transition: background-color 120ms;
}
.tu-btn-outline { border: 1px solid var(--app-border); background: none; color: var(--app-foreground); }
.tu-btn-outline:hover { background: var(--app-muted); }
.tu-btn-primary { border: 0; background: var(--app-primary); color: var(--app-primary-foreground); }
.tu-btn-primary:hover { background: color-mix(in srgb, var(--app-primary) 90%, transparent); }
.tu-btn-primary:disabled { opacity: 0.5; cursor: default; }

.tu-dev { padding: 0.75rem; border-radius: 1rem; border: 1px solid var(--app-border); }
.tu-dev > * + * { margin-top: 0.5rem; }
.tu-dev-head { display: flex; align-items: center; gap: 0.75rem; }
.tu-dev-icon { display: flex; width: 2.25rem; height: 2.25rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 1rem; background: var(--app-muted); color: var(--app-foreground); }
.tu-dev-icon.is-ok { background: color-mix(in srgb, var(--app-success) 10%, transparent); color: var(--app-success); }
.tu-dev-icon svg { width: 1.125rem; height: 1.125rem; }
.tu-dev-name { flex: 1; min-width: 0; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.tu-dev-check { width: 1rem; height: 1rem; color: var(--app-success); }
.tu-select {
  display: block; box-sizing: border-box; width: 100%; padding: 0.375rem 0.625rem; border-radius: 0.375rem; border: 1px solid var(--app-border);
  background-color: var(--app-background); color: var(--app-foreground); font: inherit; font-size: 0.75rem; line-height: 1rem; outline: none;
}
.tu-select:focus { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
/* main.css gives every single select this chevron in place of the native arrow. */
select.tu-select {
  -webkit-appearance: none; appearance: none; padding-inline-end: 2.5rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 0.75rem center; background-size: 1rem;
}
select.tu-select option { background-color: var(--app-card); color: var(--app-foreground); }
</style>
