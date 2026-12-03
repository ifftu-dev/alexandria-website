<script setup lang="ts">
// Replicates the app's call screen, src/pages/tutoring/Session.vue (route /tutoring/:id),
// desktop branch, with src/components/live/VideoGrid.vue (utils/videoGrid.ts bestGrid) for
// the tiles: top bar (back, live dot, timer, signal, peers, connection details, Devices,
// Copy Invite, QR, Chat, Captions, Leave), equal tiles, the control bar (mic, camera, screen
// share, speaker level, Leave with its confirmation), the Session Chat panel, and the
// not-joined / ended states.
// Deliberate differences: no video. A tile with the camera on shows the person's initials
// as the app's peer tiles do, and the self tile does the same in place of the camera
// preview. Mic and speaker levels are simulated. Connection details uses say(); the QR
// invite draws a stand-in pattern, not a scannable code.
import type { TutoringCall, TutoringRecord } from './Tutoring.vue'

const props = defineProps<{ session: TutoringRecord | null, call: TutoringCall }>()
const emit = defineEmits<{ back: [], leave: [], rejoin: [id: string] }>()
const { say, learner } = useAppReplica()

const isActive = computed(() => !!props.session && props.call.id === props.session.id)
const sessionEnded = computed(() => props.session?.status === 'ended')
const peers = computed(() => (isActive.value ? props.session!.peers : []))
const connected = computed(() => peers.value.filter(p => p.connected).length)
const title = computed(() => props.session?.title ?? 'Live Tutoring')

const showChat = ref(false)
const showLeave = ref(false)
const showQr = ref(false)
const showDevices = ref(false)
const showCaptions = ref(false)
const copied = ref(false)
const chatInput = ref('')
const chatScroll = ref<HTMLElement | null>(null)
const deviceCamera = ref('')
const deviceMic = ref('')
const deviceSpeaker = ref('')

watch(showChat, (open) => { if (open) { props.call.unread = 0; scrollChat() } })

// Duration timer: runs from the moment the page saw the call.
const clockStart = ref<number | null>(null)
const now = ref(0)
const elapsed = computed(() => props.call.elapsedBase + (clockStart.value === null ? 0 : Math.floor((now.value - clockStart.value) / 1000)))
const duration = computed(() => {
  const s = elapsed.value
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
})

// Simulated levels (the app gets them ~20x a second from the audio pipeline).
const micLevel = ref(0)
const outputLevel = ref(0)
let timer: ReturnType<typeof setInterval> | null = null
let levels: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  clockStart.value = Date.now()
  now.value = clockStart.value
  timer = setInterval(() => { now.value = Date.now() }, 1000)
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let t = 0
    levels = setInterval(() => {
      t += 1
      const talk = Math.sin(t / 9) > -0.2
      micLevel.value = props.call.audio && !talk ? 0.15 + Math.random() * 0.55 : 0
      outputLevel.value = talk ? 0.12 + Math.random() * 0.6 : 0.06
    }, 160)
  }
})
onBeforeUnmount(() => { if (timer) clearInterval(timer); if (levels) clearInterval(levels) })

// VideoGrid: equal tiles, as large as the area allows.
const gridArea = ref<HTMLElement | null>(null)
const gridSize = ref({ width: 0, height: 0 })
let observer: ResizeObserver | null = null
function measure() { if (gridArea.value) gridSize.value = { width: gridArea.value.clientWidth, height: gridArea.value.clientHeight } }
watch(gridArea, (el) => {
  observer?.disconnect()
  if (el && typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(measure); observer.observe(el); measure() }
}, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
const tileStyle = computed(() => {
  const count = peers.value.length + 1, gap = 12, aspect = 16 / 9
  const { width, height } = gridSize.value
  let best = { w: 0, h: 0 }
  if (width > 0 && height > 0) {
    for (let columns = 1; columns <= count; columns++) {
      const rows = Math.ceil(count / columns)
      const tile = Math.floor(Math.min((width - gap * (columns - 1)) / columns, ((height - gap * (rows - 1)) / rows) * aspect))
      if (tile > best.w) best = { w: tile, h: Math.floor(tile / aspect) }
    }
  }
  return { width: `${best.w}px`, height: `${best.h}px` }
})

const quality = computed(() => {
  if (!isActive.value) return 'none'
  const total = peers.value.length
  if (total === 0) return 'good'
  const ratio = connected.value / total
  return ratio >= 1 ? 'good' : ratio >= 0.5 ? 'fair' : 'poor'
})
const qualityLabel = computed(() => ({ good: 'Good', fair: 'Fair', poor: 'Poor', none: 'Not connected' })[quality.value])

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2 && parts[0]?.[0] && parts[1]?.[0]) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

function copyInvite() {
  copied.value = true
  setTimeout(() => { copied.value = false }, 2000)
}

function sendChat() {
  const text = chatInput.value.trim()
  if (!text || !props.session) return
  chatInput.value = ''
  props.session.chat.push({ self: true, name: 'You', text, time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) })
  scrollChat()
}
function scrollChat() { nextTick(() => { if (chatScroll.value) chatScroll.value.scrollTop = chatScroll.value.scrollHeight }) }

function openLeave() { showLeave.value = true }
function closeOnEsc(e: KeyboardEvent, close: () => void) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  close()
}
const vFocus = { mounted: (el: HTMLElement) => el.focus({ preventScroll: true }) }

// A stand-in QR pattern: three finder squares and deterministic modules.
const QR_N = 33
const qrModules = computed(() => {
  const cells: string[] = []
  let seed = 7
  const finder = (x: number, y: number) => (x < 8 && y < 8) || (x >= QR_N - 8 && y < 8) || (x < 8 && y >= QR_N - 8)
  for (let y = 0; y < QR_N; y++) {
    for (let x = 0; x < QR_N; x++) {
      seed = (seed * 9301 + 49297) % 233280
      if (!finder(x, y) && seed / 233280 > 0.52) cells.push(`M${x} ${y}h1v1h-1z`)
    }
  }
  return cells.join('')
})

const qrFinders = [[0, 0], [QR_N - 7, 0], [0, QR_N - 7]].map(([x = 0, y = 0]) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`)

const VIDEO = 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
const VIDEO_OFF = 'M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M12 18.75H4.5a2.25 2.25 0 01-2.25-2.25V9m12.841 9.091L16.5 19.5m-1.409-1.409c.407-.407.659-.97.659-1.591v-9a2.25 2.25 0 00-2.25-2.25h-9c-.621 0-1.184.252-1.591.659m12.182 12.182L2.909 5.909M1.5 4.5l1.409 1.409'
const MIC = 'M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z'
const SCREEN = 'M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a9 9 0 01-9 9m9-15V12a9 9 0 01-9 9m0 0a9 9 0 01-9-9V5.25'
const SPEAKER = 'M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z'
const LEAVE = 'M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75'
const CHAT = 'M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z'
const PEOPLE = 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128H9m6 0a5.97 5.97 0 00-.786-3.07M9 19.128v-.003c0-1.113.285-2.16.786-3.07M9 19.128H3.375a4.125 4.125 0 01-.003-8.25 4.125 4.125 0 017.533-2.493M9 19.128a5.97 5.97 0 01.786-3.07'
const FLASK = 'M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611l-.772.13c-1.687.282-3.404.418-5.129.418s-3.442-.136-5.129-.418l-.772-.131c-1.716-.293-2.299-2.379-1.067-3.61L5 14.5'
const CLIPBOARD = 'M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184'
const QR = 'M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z'
const QR_DOTS = 'M6.75 6.75h.75v.75h-.75v-.75zM6.75 16.5h.75v.75h-.75v-.75zM16.5 6.75h.75v.75h-.75v-.75zM13.5 13.5h.75v.75h-.75v-.75zM13.5 19.5h.75v.75h-.75v-.75zM19.5 13.5h.75v.75h-.75v-.75zM19.5 19.5h.75v.75h-.75v-.75zM16.5 16.5h.75v.75h-.75v-.75z'
const CAPTIONS = 'M7.5 8.25h-1.875A2.625 2.625 0 003 10.875v2.25a2.625 2.625 0 002.625 2.625H7.5m9-7.5h1.875A2.625 2.625 0 0121 10.875v2.25a2.625 2.625 0 01-2.625 2.625H16.5M8.25 12h7.5'
const CROWD = 'M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z'
const X = 'M6 18L18 6M6 6l12 12'
const SEND = 'M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5'
</script>

<template>
  <div class="ts-root">
    <!-- Top bar -->
    <div class="ts-top">
      <div class="ts-top-left">
        <button type="button" class="ts-back" @click="emit('back')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
          <span class="ts-sm-inline">Back</span>
        </button>
        <div class="ts-divider" />
        <div class="ts-title-group">
          <span v-if="isActive" class="ts-live"><span class="ts-ping" /><span class="ts-live-dot" /></span>
          <span v-else class="ts-idle-dot" />
          <span class="ts-title" :title="title">{{ title }}</span>
          <span v-if="isActive" class="ts-timer">{{ duration }}</span>
          <div v-if="isActive" class="ts-signal" :title="`Connection: ${qualityLabel}`">
            <svg :class="`is-${quality}`" viewBox="0 0 20 20" fill="currentColor">
              <rect x="2" y="14" width="3" height="4" rx="0.5" :opacity="quality !== 'none' ? 1 : 0.3" />
              <rect x="7" y="10" width="3" height="8" rx="0.5" :opacity="quality === 'good' || quality === 'fair' ? 1 : 0.3" />
              <rect x="12" y="6" width="3" height="12" rx="0.5" :opacity="quality === 'good' || quality === 'fair' ? 1 : 0.3" />
              <rect x="17" y="2" width="3" height="16" rx="0.5" :opacity="quality === 'good' ? 1 : 0.3" />
            </svg>
          </div>
        </div>
      </div>

      <div class="ts-top-right">
        <div class="ts-peers">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="PEOPLE" /></svg>
          <span class="ts-sm-inline">{{ connected }}/{{ peers.length }} connected</span>
          <span class="ts-sm-hidden">{{ connected }}</span>
        </div>
        <template v-if="isActive">
          <button type="button" class="ts-tb ts-tb-diag" title="Connection details" @click="say('Connection details open here: how each person in the call is reached, for troubleshooting.')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="FLASK" /></svg>
          </button>
          <button type="button" class="ts-tb ts-tb-plain" @click="showDevices = true"><span>Devices</span></button>
          <button type="button" class="ts-tb ts-tb-wide" :title="copied ? 'Copied' : 'Copy invite'" @click="copyInvite">
            <svg v-if="!copied" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CLIPBOARD" /></svg>
            <svg v-else class="ts-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
            <span class="ts-sm-inline">{{ copied ? 'Copied' : 'Copy Invite' }}</span>
          </button>
          <button type="button" class="ts-tb ts-tb-wide" title="Show QR code to invite" @click="showQr = true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="QR" /><path stroke-linecap="round" stroke-linejoin="round" :d="QR_DOTS" /></svg>
            <span class="ts-sm-inline">QR</span>
          </button>
          <button type="button" class="ts-tb ts-tb-chat" :class="{ on: showChat }" @click="showChat = !showChat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CHAT" /></svg>
            <span class="ts-sm-inline">Chat</span>
            <span v-if="call.unread > 0 && !showChat" class="ts-unread">{{ call.unread > 99 ? '99+' : call.unread }}</span>
          </button>
          <button
            type="button"
            class="ts-tb ts-tb-plain ts-tb-captions"
            :class="{ on: call.captions }"
            :title="call.captions ? 'Stop sharing on-device captions' : 'Share on-device captions with the room'"
            @click="call.captions ? (call.captions = false) : (showCaptions = true)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="CAPTIONS" /></svg>
            <span class="ts-sm-inline">Captions</span>
          </button>
          <button type="button" class="ts-tb-leave" @click="openLeave">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="LEAVE" /></svg>
            <span class="ts-sm-inline">Leave</span>
          </button>
        </template>
      </div>
    </div>

    <!-- Main content area with optional chat sidebar -->
    <div class="ts-main">
      <div class="ts-stage-col" :class="{ 'has-chat': showChat && isActive }">
        <div v-if="isActive" class="ts-stage">
          <div class="ts-stage-inner">
            <div ref="gridArea" class="ts-grid">
              <div class="ts-grid-flow">
                <!-- Self -->
                <div class="ts-tile ts-tile-self" :style="tileStyle">
                  <div v-if="call.video && !call.share" class="ts-peer-ph">
                    <div class="ts-avatar">{{ initials(learner) }}</div>
                    <span class="ts-peer-ph-name">{{ learner }}</span>
                  </div>
                  <div v-else class="ts-self-ph">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path stroke-linecap="round" stroke-linejoin="round" :d="call.share ? SCREEN : VIDEO" /></svg>
                    <div class="ts-self-ph-text">
                      <p class="ts-self-ph-title">{{ call.share ? 'Screen Sharing Active' : 'Camera off' }}</p>
                      <p class="ts-self-ph-sub">{{ call.share ? 'Your screen is being shared with others' : 'Tap the camera button to turn it on' }}</p>
                    </div>
                  </div>
                  <div class="ts-self-tag">
                    <span v-if="call.video || call.share" class="ts-tag-live"><span class="ts-ping" /><span class="ts-tag-live-dot" /></span>
                    <span v-else class="ts-tag-idle" />
                    <span class="ts-self-tag-name">You</span>
                  </div>
                  <div class="ts-audio-tag">
                    <svg v-if="call.audio" class="ts-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="MIC" /></svg>
                    <svg v-else class="ts-bad" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="MIC" /><line x1="3" y1="3" x2="21" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
                    <div v-if="call.audio" class="ts-vu">
                      <div
                        v-for="i in 5"
                        :key="i"
                        class="ts-vu-bar"
                        :class="micLevel >= i * 0.18 ? (i <= 3 ? 'is-ok' : i === 4 ? 'is-warn' : 'is-bad') : ''"
                        :style="{ height: micLevel >= i * 0.18 ? `${3 + i * 1.8}px` : '2px' }"
                      />
                    </div>
                    <span v-else class="ts-muted-label">Muted</span>
                  </div>
                </div>

                <!-- Participants -->
                <div v-for="peer in peers" :key="peer.id" class="ts-tile ts-tile-peer" :style="tileStyle">
                  <div class="ts-peer-ph">
                    <div class="ts-avatar">{{ initials(peer.name) }}</div>
                    <span class="ts-peer-ph-name">{{ peer.name }}</span>
                  </div>
                  <div class="ts-peer-tag">
                    <span class="ts-peer-dot" :class="{ 'is-wait': !peer.connected }" />
                    <span class="ts-peer-tag-name">{{ peer.connected ? peer.name : 'Connecting…' }}</span>
                  </div>
                  <div v-if="peers.length === 1 && outputLevel > 0.05" class="ts-spk-tag">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="SPEAKER" /></svg>
                    <div class="ts-vu">
                      <div
                        v-for="i in 4"
                        :key="i"
                        class="ts-vu-bar is-thin"
                        :class="outputLevel >= i * 0.2 ? (i <= 2 ? 'is-blue' : i === 3 ? 'is-warn' : 'is-bad') : ''"
                        :style="{ height: outputLevel >= i * 0.2 ? `${2 + i * 1.5}px` : '2px' }"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- No peers yet -->
            <div v-if="peers.length === 0" class="ts-waiting">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" :d="CROWD" /></svg>
              <p class="ts-waiting-title">Waiting for others to join…</p>
              <p class="ts-waiting-hint">Share the invite using the button above.</p>
            </div>
          </div>
        </div>

        <!-- Not in active session -->
        <div v-else class="ts-out">
          <div class="ts-out-inner">
            <div class="ts-out-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" :d="VIDEO" /></svg>
            </div>
            <h3 class="ts-out-title">{{ sessionEnded ? 'Session Ended' : 'You are not in this session' }}</h3>
            <p class="ts-out-desc">{{ sessionEnded ? 'This session has ended. Empty rooms close automatically after five minutes. Ask the host for a new session invite.' : 'Join with a current invite to take part. Your camera and microphone turn on when you join.' }}</p>
            <button v-if="session && !sessionEnded" type="button" class="ts-out-join" @click="emit('rejoin', session.id)">Join Session</button>
            <button type="button" class="ts-out-back" @click="emit('back')">Back to Lobby</button>
          </div>
        </div>

        <!-- Control bar -->
        <div v-if="isActive" class="ts-controls">
          <div class="ts-ctl-wrap">
            <button type="button" class="ts-ctl" :class="{ 'is-off': !call.audio }" :title="call.audio ? 'Mute microphone' : 'Unmute microphone'" @click="call.audio = !call.audio">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" :d="MIC" />
                <line v-if="!call.audio" x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
              </svg>
            </button>
            <svg v-if="call.audio && micLevel > 0.02" class="ts-ring" viewBox="0 0 44 44">
              <circle cx="22" cy="22" r="20" fill="none" :stroke="micLevel > 0.8 ? '#f97316' : '#22c55e'" stroke-width="2.5" :stroke-dasharray="`${micLevel * 125.6} 125.6`" stroke-linecap="round" />
            </svg>
          </div>
          <button type="button" class="ts-ctl" :class="{ 'is-off': !(call.video && !call.share) }" :title="call.video ? 'Turn off camera' : 'Turn on camera'" @click="call.video = !call.video">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="call.video && !call.share ? VIDEO : VIDEO_OFF" /></svg>
          </button>
          <button type="button" class="ts-ctl" :class="{ 'is-share': call.share }" :title="call.share ? 'Stop screen sharing' : 'Share screen'" @click="call.share = !call.share">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="SCREEN" /></svg>
          </button>
          <div v-if="outputLevel > 0.02" class="ts-ctl-wrap">
            <div class="ts-ctl is-static" title="Speaker output level">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="SPEAKER" /></svg>
            </div>
            <svg class="ts-ring" viewBox="0 0 44 44">
              <circle cx="22" cy="22" r="20" fill="none" :stroke="outputLevel > 0.8 ? '#f97316' : '#3b82f6'" stroke-width="2.5" :stroke-dasharray="`${outputLevel * 125.6} 125.6`" stroke-linecap="round" />
            </svg>
          </div>
          <div class="ts-ctl-divider" />
          <button type="button" class="ts-ctl-leave" @click="openLeave">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="LEAVE" /></svg>
            Leave
          </button>
        </div>
      </div>

      <!-- Chat: side panel at sm and up, an overlay over the window below -->
      <div v-if="showChat && isActive" class="ts-chat-backdrop" @click="showChat = false" />
      <div v-if="showChat && isActive" class="ts-chat">
        <div class="ts-chat-head">
          <h3 class="ts-chat-title">Session Chat</h3>
          <button type="button" class="ts-chat-close" aria-label="Close" @click="showChat = false">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="X" /></svg>
          </button>
        </div>
        <div ref="chatScroll" class="ts-chat-list">
          <div v-if="!session?.chat.length" class="ts-chat-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" :d="CHAT" /></svg>
            <p class="ts-chat-empty-title">No messages yet</p>
            <p class="ts-chat-empty-hint">Messages are sent directly and privately</p>
          </div>
          <div v-for="(msg, i) in session?.chat ?? []" :key="i" class="ts-bubble" :class="msg.self ? 'is-self' : 'is-peer'">
            <div class="ts-bubble-head">
              <span class="ts-bubble-name">{{ msg.self ? 'You' : msg.name }}</span>
              <span class="ts-bubble-time">{{ msg.time }}</span>
            </div>
            <p class="ts-bubble-text">{{ msg.text }}</p>
          </div>
        </div>
        <div class="ts-chat-input">
          <input v-model="chatInput" type="text" maxlength="2000" placeholder="Type a message…" @keydown.enter="sendChat">
          <button type="button" :disabled="!chatInput.trim()" aria-label="Send" @click="sendChat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="SEND" /></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Leave confirmation -->
    <div v-if="showLeave" class="ts-overlay" @click.self="showLeave = false">
      <div class="ts-modal is-sm" v-focus role="dialog" aria-modal="true" tabindex="-1" @keydown="closeOnEsc($event, () => (showLeave = false))">
        <h2 class="ts-m-title">Leave the call?</h2>
        <p class="ts-m-desc">Your camera and microphone will stop. Other people will see you leave.</p>
        <div class="ts-m-actions">
          <button type="button" class="ts-btn-outline" @click="showLeave = false">Stay</button>
          <button type="button" class="ts-btn-danger" @click="showLeave = false; emit('leave')">Leave call</button>
        </div>
      </div>
    </div>

    <!-- QR invite -->
    <div v-if="showQr" class="ts-overlay" @click.self="showQr = false">
      <div class="ts-modal is-sm" role="dialog" aria-modal="true" tabindex="-1" v-focus @keydown="closeOnEsc($event, () => (showQr = false))">
        <h2 class="ts-m-title">Scan to join</h2>
        <p class="ts-m-sub">Open Alexandria on another device and scan this code from the Join screen.</p>
        <div class="ts-qr-wrap">
          <div class="ts-qr">
            <svg :viewBox="`-2 -2 ${QR_N + 4} ${QR_N + 4}`" shape-rendering="crispEdges">
              <rect x="-2" y="-2" :width="QR_N + 4" :height="QR_N + 4" fill="#fff" />
              <g fill="#000">
                <path :d="qrModules" />
                <path v-for="d in qrFinders" :key="d" :d="d" fill-rule="evenodd" />
              </g>
            </svg>
          </div>
        </div>
        <div class="ts-m-actions is-tight">
          <button type="button" class="ts-btn-outline is-sm" @click="copyInvite">{{ copied ? 'Copied' : 'Copy invite' }}</button>
          <button type="button" class="ts-btn-primary is-sm" @click="showQr = false">Done</button>
        </div>
      </div>
    </div>

    <!-- Devices -->
    <div v-if="showDevices" class="ts-overlay" @click.self="showDevices = false">
      <div class="ts-modal" role="dialog" aria-modal="true" tabindex="-1" v-focus @keydown="closeOnEsc($event, () => (showDevices = false))">
        <h2 class="ts-m-title ts-m-title-gap">Devices</h2>
        <div class="ts-picker">
          <label>
            <span class="ts-picker-label">Camera</span>
            <select v-model="deviceCamera" class="ts-input">
              <option value="">Automatic</option>
              <option value="0">Built-in Camera</option>
            </select>
          </label>
          <label>
            <span class="ts-picker-label">Microphone</span>
            <select v-model="deviceMic" class="ts-input">
              <option value="">Automatic</option>
              <option value="mic-1">Built-in Microphone (Default)</option>
              <option value="mic-2">USB Headset</option>
            </select>
          </label>
          <label>
            <span class="ts-picker-label">Speaker</span>
            <select v-model="deviceSpeaker" class="ts-input">
              <option value="">Automatic</option>
              <option value="spk-1">Built-in Speakers (Default)</option>
            </select>
          </label>
          <p class="ts-picker-hint">Microphone and speaker changes apply the next time you join.</p>
        </div>
        <div class="ts-m-actions is-end">
          <button type="button" class="ts-btn-outline is-sm is-plain" @click="showDevices = false">Dismiss</button>
        </div>
      </div>
    </div>

    <!-- Captions consent -->
    <div v-if="showCaptions" class="ts-overlay is-padded" @click.self="showCaptions = false">
      <div class="ts-modal is-card" role="dialog" aria-modal="true" tabindex="-1" v-focus @keydown="closeOnEsc($event, () => (showCaptions = false))">
        <h2 class="ts-m-title">Share live captions?</h2>
        <p class="ts-m-desc is-relaxed">Alexandria will transcribe this device’s microphone only when the WebView guarantees on-device processing, then share final text segments and your room display name with current peers. Tutoring does not persist these captions.</p>
        <div class="ts-m-actions">
          <button type="button" class="ts-app-btn is-outline" @click="showCaptions = false">Cancel</button>
          <button type="button" class="ts-app-btn is-primary" @click="showCaptions = false; call.captions = true">Enable and share text</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ts-root { display: flex; flex-direction: column; height: 100%; min-height: 0; font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
:where(.ts-root p, .ts-root h2, .ts-root h3) { margin: 0; }
.ts-root svg { display: block; flex-shrink: 0; }
:where(.ts-root button) { font: inherit; color: inherit; }
.ts-sm-inline { display: none; }
.ts-sm-hidden { display: inline; }
@container ar (min-width: 640px) { .ts-sm-inline { display: inline; } .ts-sm-hidden { display: none; } }

/* Top bar */
.ts-top { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.625rem 0.75rem; border-bottom: 1px solid var(--app-border); }
.ts-top-left { display: flex; min-width: 0; align-items: center; gap: 0.5rem; }
.ts-back {
  display: flex; align-items: center; gap: 0.25rem; padding: 0.25rem 0.375rem; border: 0; border-radius: 1rem; background: none; cursor: pointer;
  font-size: 0.875rem !important; line-height: 1.25rem; color: var(--app-muted-foreground) !important; transition: background-color 120ms, color 120ms;
}
.ts-back:hover { background: var(--app-muted); color: var(--app-foreground) !important; }
.ts-back svg { width: 1rem; height: 1rem; }
.ts-divider { display: none; width: 1px; height: 1rem; background: var(--app-border); }
.ts-title-group { display: flex; min-width: 0; align-items: center; gap: 0.375rem; }
.ts-live { position: relative; display: flex; width: 0.625rem; height: 0.625rem; flex-shrink: 0; }
.ts-ping { position: absolute; display: inline-flex; width: 100%; height: 100%; border-radius: 9999px; background: var(--app-success); opacity: 0.75; animation: ts-ping 1s cubic-bezier(0, 0, 0.2, 1) 1 forwards; }
@keyframes ts-ping { 75%, 100% { transform: scale(2); opacity: 0; } }
.ts-live-dot { position: relative; display: inline-flex; width: 0.625rem; height: 0.625rem; border-radius: 9999px; background: var(--app-success); }
.ts-idle-dot { width: 0.625rem; height: 0.625rem; flex-shrink: 0; border-radius: 9999px; background: color-mix(in srgb, var(--app-muted-foreground) 30%, transparent); }
.ts-title { overflow: hidden; max-width: 120px; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-foreground); }
.ts-timer { padding: 0.125rem 0.25rem; border-radius: 0.25rem; background: var(--app-muted); font-family: var(--font-app-mono); font-size: 0.65rem; color: var(--app-muted-foreground); font-variant-numeric: tabular-nums; }
.ts-signal { display: flex; align-items: center; gap: 0.125rem; }
.ts-signal svg { width: 0.875rem; height: 0.875rem; }
.ts-signal .is-good { color: var(--app-success); }
.ts-signal .is-fair { color: var(--app-warning); }
.ts-signal .is-poor { color: var(--app-destructive); }
.ts-signal .is-none { color: var(--app-muted-foreground); }
.ts-top-right { display: flex; flex-shrink: 0; align-items: center; gap: 0.375rem; }
.ts-peers { display: flex; align-items: center; gap: 0.25rem; padding: 0.375rem 0.5rem; border-radius: 1rem; background: var(--app-muted); font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-muted-foreground); }
.ts-peers svg, .ts-tb svg, .ts-tb-leave svg { width: 0.875rem; height: 0.875rem; }
.ts-tb {
  position: relative; display: flex; align-items: center; gap: 0.375rem; padding: 0.375rem 0.5rem; border: 1px solid var(--app-border); border-radius: 1rem;
  background: none; cursor: pointer; font-size: 0.75rem !important; line-height: 1rem; font-weight: 500; color: var(--app-foreground) !important;
  transition: background-color 120ms, color 120ms, border-color 120ms, scale 120ms;
}
.ts-tb:hover { background: var(--app-muted); }
.ts-tb:active { scale: 0.97; }
.ts-tb-diag { gap: 0.25rem; padding: 0.375rem; font-weight: 400; color: var(--app-muted-foreground) !important; }
.ts-tb-diag:hover { color: var(--app-foreground) !important; }
.ts-tb-plain { gap: 0.25rem; font-weight: 400; }
.ts-tb-captions { font-weight: 500; }
.ts-tb-chat { gap: 0.25rem; }
.ts-tb-chat.on { background: var(--app-primary); border-color: var(--app-primary); color: var(--app-primary-foreground) !important; }
.ts-tb-captions.on { border-color: var(--app-primary); background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary) !important; }
.ts-ok { color: var(--app-success); }
.ts-bad { color: var(--app-destructive); }
.ts-unread {
  position: absolute; top: -0.375rem; inset-inline-end: -0.375rem; display: flex; height: 1rem; min-width: 1rem; align-items: center; justify-content: center;
  padding: 0 0.25rem; border-radius: 9999px; background: var(--app-destructive); font-size: 0.6rem; font-weight: 700;
}
.ts-tb-leave {
  display: flex; align-items: center; gap: 0.25rem; padding: 0.375rem 0.625rem; border: 0; border-radius: 1rem; background: var(--app-destructive); cursor: pointer;
  font-size: 0.75rem !important; line-height: 1rem; font-weight: 500; transition: background-color 120ms, scale 120ms;
}
.ts-tb-leave:hover { background: color-mix(in srgb, var(--app-destructive) 90%, transparent); }
.ts-tb-leave:active, .ts-ctl:active, .ts-ctl-leave:active { scale: 0.97; }
@container ar (min-width: 640px) {
  .ts-top { padding: 0.75rem 1rem; }
  .ts-top-left { gap: 0.75rem; }
  .ts-back { padding: 0.375rem 0.5rem; }
  .ts-divider { display: block; }
  .ts-title-group { gap: 0.5rem; }
  .ts-title { max-width: 200px; font-size: 0.875rem; line-height: 1.25rem; }
  .ts-timer { padding-inline: 0.375rem; font-size: 0.75rem; line-height: 1rem; }
  .ts-top-right { gap: 0.5rem; }
  .ts-peers { gap: 0.375rem; padding-inline: 0.625rem; }
  .ts-tb-wide, .ts-tb-chat { padding-inline: 0.625rem; }
  .ts-tb-chat { gap: 0.375rem; }
  .ts-tb-leave { gap: 0.375rem; padding-inline: 0.75rem; }
}

/* Stage */
.ts-main { display: flex; flex: 1; min-height: 0; overflow: hidden; }
.ts-stage-col { display: flex; min-height: 0; min-width: 0; flex: 1; flex-direction: column; }
.ts-stage-col.has-chat { border-inline-end: 1px solid var(--app-border); }
.ts-stage { display: flex; min-height: 0; flex: 1; flex-direction: column; padding: 1rem; }
.ts-stage-inner { display: flex; min-height: 0; width: 100%; flex: 1; flex-direction: column; gap: 1rem; }
.ts-grid { position: relative; min-height: 0; width: 100%; flex: 1; overflow: hidden; }
.ts-grid-flow { display: flex; height: 100%; width: 100%; flex-wrap: wrap; align-content: center; align-items: center; justify-content: center; gap: 12px; }
.ts-tile { position: relative; flex-shrink: 0; overflow: hidden; border: 1px solid var(--app-border); background: var(--app-card); }
.ts-tile-self { border-radius: 1rem; box-shadow: var(--shadow-sm); }
.ts-tile-peer { border-radius: 1.25rem; }
.ts-self-ph { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.75rem; color: var(--app-muted-foreground); }
.ts-self-ph svg { width: 3rem; height: 3rem; opacity: 0.3; }
.ts-self-ph-text { text-align: center; }
.ts-self-ph-title { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.ts-self-ph-sub { font-size: 0.75rem; line-height: 1rem; opacity: 0.7; }
.ts-peer-ph { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.5rem; color: var(--app-muted-foreground); }
.ts-avatar { display: flex; width: 3.5rem; height: 3.5rem; align-items: center; justify-content: center; border-radius: 9999px; background: var(--app-muted); font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; }
.ts-peer-ph-name { font-size: 0.75rem; line-height: 1rem; opacity: 0.6; }
.ts-self-tag { position: absolute; bottom: 0.75rem; inset-inline-start: 0.75rem; display: flex; align-items: center; gap: 0.5rem; padding: 0.375rem 0.75rem; border-radius: 1rem; background: rgb(0 0 0 / 0.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.ts-tag-live { position: relative; display: flex; width: 0.5rem; height: 0.5rem; }
.ts-tag-live-dot { position: relative; display: inline-flex; width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: var(--app-success); }
.ts-tag-idle { width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: color-mix(in srgb, var(--app-muted-foreground) 50%, transparent); }
.ts-self-tag-name { font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: #fff; }
.ts-audio-tag { position: absolute; bottom: 0.75rem; inset-inline-end: 0.75rem; display: flex; align-items: center; gap: 0.375rem; padding: 0.25rem 0.5rem; border-radius: 1rem; background: rgb(0 0 0 / 0.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.ts-audio-tag svg { width: 0.75rem; height: 0.75rem; }
.ts-vu { display: flex; height: 0.75rem; align-items: flex-end; gap: 2px; }
.ts-vu-bar { width: 2.5px; border-radius: 1px; background: rgb(255 255 255 / 0.2); transition: height 120ms, background-color 120ms; }
.ts-vu-bar.is-thin { width: 2px; }
.ts-vu-bar.is-ok { background: var(--app-success); }
.ts-vu-bar.is-warn { background: var(--app-warning); }
.ts-vu-bar.is-bad { background: var(--app-destructive); }
.ts-vu-bar.is-blue { background: oklch(70.7% 0.165 254.624); }
.ts-muted-label { font-size: 0.6rem; font-weight: 500; color: #fff; }
.ts-peer-tag { position: absolute; bottom: 0.5rem; inset-inline-start: 0.5rem; display: flex; align-items: center; gap: 0.375rem; padding: 0.25rem 0.5rem; border-radius: 0.25rem; background: rgb(0 0 0 / 0.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.ts-peer-dot { width: 0.375rem; height: 0.375rem; border-radius: 9999px; background: var(--app-success); }
.ts-peer-dot.is-wait { background: var(--app-warning); }
.ts-peer-tag-name { font-size: 0.6rem; font-weight: 500; color: #fff; }
.ts-spk-tag { position: absolute; bottom: 0.5rem; inset-inline-end: 0.5rem; display: flex; align-items: center; gap: 0.25rem; padding: 0.25rem 0.375rem; border-radius: 0.25rem; background: rgb(0 0 0 / 0.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.ts-spk-tag svg { width: 0.75rem; height: 0.75rem; color: oklch(70.7% 0.165 254.624); }
.ts-waiting { flex-shrink: 0; padding: 1rem; text-align: center; border-radius: 1.25rem; border: 1px dashed color-mix(in srgb, var(--app-border) 60%, transparent); background: color-mix(in srgb, var(--app-muted) 10%, transparent); }
.ts-waiting svg { width: 2rem; height: 2rem; margin: 0 auto; color: color-mix(in srgb, var(--app-muted-foreground) 30%, transparent); }
.ts-waiting-title { margin-top: 0.75rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.ts-waiting-hint { margin-top: 0.25rem !important; font-size: 0.75rem; line-height: 1rem; color: color-mix(in srgb, var(--app-muted-foreground) 70%, transparent); }

/* Not in the session */
.ts-out { display: flex; min-height: 0; flex: 1; align-items: center; justify-content: center; overflow-y: auto; padding: 0 1.5rem; }
.pw-window.is-inline .ts-out { overflow: clip; }
.ts-out-inner { max-width: 28rem; padding: 2.5rem 0; text-align: center; }
.ts-out-icon { display: flex; width: 4rem; height: 4rem; margin: 0 auto 1rem; align-items: center; justify-content: center; border-radius: 9999px; background: color-mix(in srgb, var(--app-muted) 30%, transparent); }
.ts-out-icon svg { width: 2rem; height: 2rem; color: color-mix(in srgb, var(--app-muted-foreground) 50%, transparent); }
.ts-out-title { letter-spacing: -0.015em; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; color: var(--app-foreground); }
.ts-out-desc { margin-top: 0.25rem !important; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.ts-out-join, .ts-out-back {
  display: inline-block; border: 0; border-radius: 1rem; background: var(--app-primary); color: var(--app-primary-foreground) !important; cursor: pointer;
  font-size: 0.875rem !important; line-height: 1.25rem; font-weight: 500; transition: background-color 120ms;
}
.ts-out-join { margin-top: 1.25rem; padding: 0.75rem 1.25rem; }
.ts-out-back { margin: 1rem 0.5rem 0; padding: 0.5rem 1rem; }
.ts-out-back:hover { background: color-mix(in srgb, var(--app-primary) 90%, transparent); }

/* Control bar */
.ts-controls { display: flex; flex-shrink: 0; align-items: center; justify-content: center; gap: 0.75rem; padding: 0.75rem 1rem; border-top: 1px solid var(--app-border); background: var(--app-card); }
.ts-ctl-wrap { position: relative; }
.ts-ctl {
  display: flex; width: 2.75rem; height: 2.75rem; align-items: center; justify-content: center; border-radius: 9999px; border: 1px solid var(--app-border);
  background: var(--app-muted); color: var(--app-foreground) !important; cursor: pointer; transition: background-color 120ms, color 120ms, border-color 120ms, scale 120ms;
}
.ts-ctl:hover { background: color-mix(in srgb, var(--app-muted) 80%, transparent); }
.ts-ctl.is-static { cursor: default; }
.ts-ctl.is-off { border-color: color-mix(in srgb, var(--app-destructive) 50%, transparent); background: color-mix(in srgb, var(--app-destructive) 10%, transparent); color: var(--app-destructive) !important; }
.ts-ctl.is-off:hover { background: color-mix(in srgb, var(--app-destructive) 20%, transparent); }
.ts-ctl.is-share { border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary) !important; }
.ts-ctl.is-share:hover { background: color-mix(in srgb, var(--app-primary) 20%, transparent); }
.ts-ctl svg { width: 1.25rem; height: 1.25rem; }
.ts-ring { position: absolute; inset: 0; width: 2.75rem; height: 2.75rem; transform: rotate(-90deg); pointer-events: none; }
.ts-ring circle { transition: stroke-dasharray 120ms, stroke 120ms; }
.ts-ctl-divider { width: 1px; height: 1.5rem; background: var(--app-border); }
.ts-ctl-leave {
  display: flex; height: 2.75rem; align-items: center; gap: 0.5rem; padding: 0 1.25rem; border: 0; border-radius: 9999px; background: var(--app-destructive); cursor: pointer;
  font-size: 0.875rem !important; line-height: 1.25rem; font-weight: 500; transition: background-color 120ms, scale 120ms;
}
.ts-ctl-leave:hover { background: color-mix(in srgb, var(--app-destructive) 90%, transparent); }
.ts-ctl-leave svg { width: 1rem; height: 1rem; }

/* Chat. The app means w-72 at sm and up, but its Transition strips that class when the
   panel finishes opening, so the panel stays min(20rem, 85vw) wide; that is what shows. */
.ts-chat-backdrop { position: absolute; inset: 0; z-index: 20; background: rgb(0 0 0 / 0.4); }
.ts-chat {
  position: absolute; inset-block: 0; inset-inline-end: 0; z-index: 30; display: flex; width: min(20rem, 85cqw); flex-shrink: 0; flex-direction: column; overflow: hidden;
  border-inline-start: 1px solid var(--app-border); background: var(--app-card);
  box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
@container ar (min-width: 640px) {
  .ts-chat-backdrop { display: none; }
  .ts-chat { position: relative; inset: auto; z-index: auto; box-shadow: none; }
}
.ts-chat-head { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; border-bottom: 1px solid var(--app-border); }
.ts-chat-title { letter-spacing: -0.015em; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; color: var(--app-foreground); }
.ts-chat-close { padding: 0.25rem; border: 0; border-radius: 0.25rem; background: none; color: var(--app-muted-foreground) !important; cursor: pointer; }
.ts-chat-close:hover { background: var(--app-muted); color: var(--app-foreground) !important; }
.ts-chat-close svg { width: 1rem; height: 1rem; }
.ts-chat-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0.75rem; }
.pw-window.is-inline .ts-chat-list { overflow: clip; }
.ts-chat-list > * + * { margin-top: 0.75rem; }
.ts-chat-empty { display: flex; height: 100%; flex-direction: column; align-items: center; justify-content: center; padding: 2rem 0; text-align: center; }
.ts-chat-empty svg { width: 2rem; height: 2rem; margin-bottom: 0.5rem; color: color-mix(in srgb, var(--app-muted-foreground) 20%, transparent); }
.ts-chat-empty-title { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.ts-chat-empty-hint { margin-top: 0.125rem !important; font-size: 0.65rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
.ts-bubble { padding: 0.5rem 0.75rem; border-radius: 1rem; font-size: 0.875rem; line-height: 1.25rem; }
.ts-bubble.is-self { margin-inline-start: 1.5rem; background: color-mix(in srgb, var(--app-primary) 10%, transparent); }
.ts-bubble.is-peer { margin-inline-end: 1.5rem; background: var(--app-muted); }
.ts-bubble-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.125rem; }
.ts-bubble-name { font-size: 0.65rem; font-weight: 600; color: var(--app-foreground); }
.is-self .ts-bubble-name { color: var(--app-primary); }
.ts-bubble-time { font-size: 0.6rem; color: color-mix(in srgb, var(--app-muted-foreground) 60%, transparent); }
.ts-bubble-text { font-size: 0.75rem; line-height: 1rem; white-space: pre-wrap; overflow-wrap: break-word; color: color-mix(in srgb, var(--app-foreground) 90%, transparent); }
.ts-chat-input { display: flex; flex-shrink: 0; gap: 0.5rem; padding: 0.75rem; border-top: 1px solid var(--app-border); }
.ts-chat-input input {
  flex: 1; min-width: 0; padding: 0.5rem 0.75rem; border-radius: 1rem; border: 1px solid var(--app-border); background: var(--app-background);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); outline: none;
}
.ts-chat-input input::placeholder { color: var(--app-muted-foreground); }
/* main.css's unlayered :focus-visible ring beats the focus:ring-1 utility. */
.ts-chat-input input:focus { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
.ts-chat-input button {
  display: flex; width: 2.25rem; height: 2.25rem; flex-shrink: 0; align-items: center; justify-content: center; border: 0; border-radius: 1rem;
  background: var(--app-primary); color: var(--app-primary-foreground) !important; cursor: pointer; transition: background-color 120ms, opacity 120ms;
}
.ts-chat-input button:hover { background: color-mix(in srgb, var(--app-primary) 90%, transparent); }
.ts-chat-input button:disabled { opacity: 0.4; cursor: default; }
.ts-chat-input button svg { width: 1rem; height: 1rem; }

/* Modals: the page's own (fixed inset-0 z-50 bg-black/50 backdrop-blur-sm; card rounded-xl p-6 shadow-xl). */
.ts-overlay {
  position: absolute; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center;
  background: rgb(0 0 0 / 0.5); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); text-align: start;
}
.ts-overlay.is-padded { padding: 1rem; }
.ts-modal {
  width: 100%; max-width: 28rem; margin: 0 1rem; padding: 1.5rem; border-radius: 1.25rem; border: 1px solid var(--app-border); background: var(--app-card); outline: none;
  box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
.ts-modal.is-sm { max-width: 24rem; }
/* The captions dialog uses the app's .card (radius-lg, shadow-sm). */
.ts-modal.is-card { margin: 0; border-radius: 1rem; box-shadow: var(--shadow-sm); }
.ts-m-title { letter-spacing: -0.015em; font-size: 1.125rem; line-height: 1.75rem; font-weight: 600; color: var(--app-foreground); }
.ts-m-title-gap { margin-bottom: 1rem !important; }
.ts-m-sub { margin-top: 0.25rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.ts-m-desc { margin-top: 0.5rem !important; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.ts-m-desc.is-relaxed { line-height: 1.625; }
.ts-m-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1.5rem; }
.ts-m-actions.is-tight { margin-top: 1rem; }
.ts-m-actions.is-end { margin-top: 1.25rem; }
.ts-btn-outline, .ts-btn-primary, .ts-btn-danger {
  padding: 0.5rem 1rem; border-radius: 1rem; cursor: pointer; font-size: 0.875rem !important; line-height: 1.25rem; font-weight: 500; transition: background-color 120ms;
}
.ts-btn-outline { border: 1px solid var(--app-border); background: none; color: var(--app-foreground) !important; }
.ts-btn-outline:hover { background: var(--app-muted); }
.ts-btn-outline.is-sm { padding: 0.375rem 0.75rem; }
.ts-btn-outline.is-plain { font-weight: 400; }
.ts-btn-primary { border: 0; background: var(--app-primary); color: var(--app-primary-foreground) !important; }
.ts-btn-primary.is-sm { padding: 0.375rem 1rem; }
.ts-btn-primary:hover { background: color-mix(in srgb, var(--app-primary) 90%, transparent); }
.ts-btn-danger { border: 0; background: var(--app-destructive); }
.ts-btn-danger:hover { background: color-mix(in srgb, var(--app-destructive) 90%, transparent); }
.ts-qr-wrap { display: flex; justify-content: center; margin-top: 1rem; }
.ts-qr { padding: 0.75rem; border-radius: 1rem; background: #fff; }
.ts-qr svg { width: 260px; height: 260px; }
.ts-picker > * + * { margin-top: 0.75rem; }
.ts-picker label { display: block; }
/* main.css's .label is unlayered, so it beats the picker's text-xs text-muted-foreground. */
.ts-picker-label { display: block; margin-bottom: 0.375rem; font-size: 0.875rem; line-height: calc(1 / 0.75); font-weight: 500; color: var(--app-foreground); }
.ts-input {
  display: block; box-sizing: border-box; width: 100%; padding: 0.625rem 0.875rem; border-radius: var(--radius); border: 1px solid var(--app-input);
  background-color: var(--app-background); color: var(--app-foreground); font: inherit; font-size: 1rem; line-height: 1.5; outline: none;
}
.ts-input:focus { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); }
.ts-picker-hint { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
/* The app's .btn .btn-outline / .btn-primary. */
.ts-app-btn { display: inline-flex; align-items: center; justify-content: center; padding: 0.625rem 1.25rem; border-radius: var(--radius); cursor: pointer; font-size: 0.875rem !important; line-height: 1.25rem; font-weight: 500; transition: background-color 120ms, box-shadow 120ms; }
.ts-app-btn.is-outline { border: 1px solid var(--app-border); background: transparent; color: var(--app-foreground) !important; }
.ts-app-btn.is-outline:hover { background: var(--app-muted); border-color: color-mix(in srgb, var(--app-primary) 50%, transparent); }
.ts-app-btn.is-primary { border: 0; background: var(--app-primary); color: var(--app-primary-foreground) !important; }
.ts-app-btn.is-primary:hover { background: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
/* main.css gives every single select this chevron in place of the native arrow. */
select.ts-input {
  -webkit-appearance: none; appearance: none; padding-inline-end: 2.5rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 0.75rem center; background-size: 1rem;
}
select.ts-input option { background-color: var(--app-card); color: var(--app-foreground); }
</style>
