<script setup lang="ts">
// A course thumbnail, drawn the same as the thumbnail_svg the reference data gives the
// app's courses (a two-stop gradient with a line icon). The app renders whatever SVG a
// course carries; these are invented for the demo courses.
const props = defineProps<{ from: string; to: string; icon: string }>()
const gid = useId()
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient :id="gid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" :stop-color="props.from" /><stop offset="1" :stop-color="props.to" /></linearGradient>
    </defs>
    <rect width="320" height="180" :fill="`url(#${gid})`" />
    <circle cx="276" cy="24" r="72" fill="#fff" fill-opacity="0.08" />
    <circle cx="34" cy="172" r="58" fill="#fff" fill-opacity="0.06" />
    <g transform="translate(124 54) scale(3)" fill="none" stroke="#fff" stroke-opacity="0.92" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path :d="props.icon" /></g>
  </svg>
</template>
