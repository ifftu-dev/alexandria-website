<script setup lang="ts">
/**
 * The verifier site's root component, used in place of app.vue when
 * ALEXANDRIA_SITE=verifier (nuxt.config.ts). The same font preloads, and no
 * analytics: the verifier host loads no code from another origin.
 */
import displayUrl from '~/assets/fonts/newsreader-normal.woff2?url'
import italicUrl from '~/assets/fonts/newsreader-italic.woff2?url'

useHead({
  link: [
    { rel: 'preload', as: 'font', type: 'font/woff2', href: displayUrl, crossorigin: '' },
    { rel: 'preload', as: 'font', type: 'font/woff2', href: italicUrl, crossorigin: '' },
  ],
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
