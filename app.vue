<script setup lang="ts">
// Theme initialization happens in useTheme composable
// which is called in the layout

// Preload the two faces the hero H1 is set in. It is the LCP element, so these
// are the fonts worth racing the render-blocking CSS. The body and mono faces
// have metric-matched local fallbacks, which makes their swap invisible and
// their preload not worth the bandwidth it takes from these.
//
// The italic is here because the H1 ends in an italic phrase, and a fallback
// cannot be relied on to hold its place. The metric-matched faces are built on
// `local('Georgia')` and `local('Arial')`, which only exist on machines that
// have them: macOS and Windows do, Linux and Android do not. On Android the
// override silently does not apply, the fallback is whatever serif the system
// ships, and the H1 re-wraps when the real italic lands — moving everything
// below the hero. That is a 0.104 layout shift, measured on a Linux CI runner
// standing in for exactly that case.
//
// Both faces are also `font-display: optional` (main.css), so a font that misses
// the block period is skipped for that view rather than swapped in late. The
// preload is what makes "optional" mean "used" on an ordinary connection.
import displayUrl from '~/assets/fonts/newsreader-normal.woff2?url'
import italicUrl from '~/assets/fonts/newsreader-italic.woff2?url'

// Plausible on every page but /verify. A share link carries a credential after
// `#`, and Plausible sends the full address with every page view, so the
// verifier page must never load it; its policy (nuxt.config.ts) does not allow
// the origin either. Keyed so a client-side navigation between other pages
// keeps one copy rather than adding another.
//
// The preconnect: the script is deferred, so the browser discovers it late;
// warming DNS, TCP and TLS up front is worth ~80ms on desktop and ~300ms on
// mobile. No `crossorigin` on purpose: the Plausible tag is a classic script
// fetched in non-CORS mode, and a CORS-mode preconnect opens a separate
// connection that the script then cannot reuse.
const route = useRoute()
const analytics = computed(() => !isVerifyPath(route.path))
useHead(() => analytics.value
  ? {
      script: [
        {
          key: 'plausible',
          src: 'https://plausible.io/js/script.outbound-links.file-downloads.tagged-events.js',
          defer: true,
          'data-domain': 'alexandria.ifftu.dev',
        },
        {
          key: 'plausible-queue',
          innerHTML: `window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}`,
          type: 'text/javascript',
        },
      ],
      link: [{ key: 'plausible-preconnect', rel: 'preconnect', href: 'https://plausible.io' }],
    }
  : {})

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
