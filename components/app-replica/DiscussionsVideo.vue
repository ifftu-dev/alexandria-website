<script setup lang="ts">
// The app's src/components/course/VideoPlayer.vue as it first appears with a video loaded:
// paused, play button and control bar showing. The replica has no video, so every control
// says so instead of playing.
defineProps<{ title?: string }>()
const { say } = useAppReplica()
const play = () => say('The video plays here in the app.')
</script>

<template>
  <div class="player" @click="play">
    <svg class="poster" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="ard-arc" cx="0.62" cy="0.48" r="0.5"><stop offset="0" stop-color="#fef3c7" /><stop offset="0.08" stop-color="#fbbf24" stop-opacity="0.85" /><stop offset="0.35" stop-color="#b45309" stop-opacity="0.25" /><stop offset="1" stop-color="#000" stop-opacity="0" /></radialGradient></defs>
      <rect width="160" height="90" fill="#0b0f14" />
      <rect x="0" y="52" width="160" height="10" fill="#374151" /><rect x="0" y="52" width="160" height="2" fill="#6b7280" />
      <rect x="40" y="40" width="70" height="12" rx="2" fill="#4b5563" /><rect x="40" y="40" width="70" height="2" fill="#9ca3af" />
      <rect width="160" height="90" fill="url(#ard-arc)" />
    </svg>
    <button type="button" class="big-play" :aria-label="`Play ${title ?? ''}`" @click.stop="play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7z" /></svg></button>
    <div class="controls" @click.stop="play">
      <div class="vp-track"><span class="buffered" /></div>
      <div class="bar">
        <span class="ib"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7z" /></svg></span>
        <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8V4l-4 4 4 4V8c2.761 0 5 2.239 5 5a5 5 0 01-9.163 2.748" /></svg></span>
        <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="transform: scaleX(-1)" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8V4l-4 4 4 4V8c2.761 0 5 2.239 5 5a5 5 0 01-9.163 2.748" /></svg></span>
        <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5 6 9H3v6h3l5 4V5Zm4 4a3 3 0 0 1 0 6m2.5-8.5a6 6 0 0 1 0 11" /></svg></span>
        <span class="volume" />
        <span class="time">0:00 / 2:47</span>
        <span class="right">
          <span class="ib cc">CC</span>
          <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width: 1.35rem; height: 1.35rem" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h10M4 12h16M4 18h10" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="16" cy="18" r="2" /></svg></span>
          <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5h18v14H3V5Zm11 6h6v5h-6v-5Z" /></svg></span>
          <span class="ib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg></span>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.player { position: relative; aspect-ratio: 16 / 9; overflow: clip; background: #000; cursor: pointer; }
.poster { position: absolute; inset: 0; width: 100%; height: 100%; }
.big-play { position: absolute; left: 50%; top: 50%; z-index: 10; display: flex; width: 4rem; height: 4rem; translate: -50% -50%; align-items: center; justify-content: center; border: 0; border-radius: 9999px; background: rgb(0 0 0 / 0.65); color: #fff; cursor: pointer; transition: background-color 150ms; }
.big-play:hover { background: rgb(0 0 0 / 0.8); }
.big-play svg { width: 2rem; height: 2rem; }
.controls { position: absolute; inset-inline: 0; bottom: 0; z-index: 20; background: linear-gradient(to top, rgb(0 0 0 / 0.8), transparent); padding: 2rem 0.75rem 0.5rem; color: #fff; }
.vp-track { margin-bottom: 0.5rem; height: 0.375rem; border-radius: 9999px; background: linear-gradient(to right, rgb(255 255 255 / 0.45) 18%, rgb(255 255 255 / 0.25) 18%); }
.bar { display: flex; align-items: center; gap: 0.5rem; }
.ib { display: inline-flex; align-items: center; justify-content: center; border-radius: 0.375rem; padding: 0.375rem; color: rgb(255 255 255 / 0.94); }
.ib:hover { background: rgb(255 255 255 / 0.14); }
.ib svg { width: 1.25rem; height: 1.25rem; }
.cc { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.02em; line-height: 1; }
.volume { width: 5rem; height: 0.375rem; border-radius: 9999px; background: linear-gradient(to right, #ff3344 100%, rgb(255 255 255 / 0.35) 100%); }
.time { margin-inline-start: 0.25rem; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; color: rgb(255 255 255 / 0.9); }
.right { margin-inline-start: auto; display: flex; align-items: center; gap: 0.25rem; }
@container ar (max-width: 520px) { .volume, .cc { display: none; } }
</style>
