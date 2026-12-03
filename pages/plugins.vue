<script setup lang="ts">
/**
 * The index of plugins built into the app (App Store guideline 4.7.4).
 *
 * The data is resolved at build time by modules/plugin-index.ts: the
 * `plugin-index.json` attached to the newest app release, or the committed copy
 * in data/plugin-index.json when that cannot be fetched or does not validate.
 * The page states which release it reflects rather than implying it is live.
 */
import pluginIndex from '#build/plugin-index.mjs'
import { pluginListings, releaseUrl } from '~/utils/pluginIndex'

definePageMeta({ layout: 'landing' })

useHead({
  title: 'Plugins — Alexandria',
  meta: [
    { name: 'description', content: 'Every plugin built into the Alexandria app: what each one does, the platforms it runs on and how large its download is. All made by Alexandria.' },
    { property: 'og:title', content: 'Plugins — Alexandria' },
    { property: 'og:description', content: 'Every plugin built into the app, listed from the manifests in each release.' },
    { property: 'og:url', content: 'https://alexandria.ifftu.dev/plugins' },
    { property: 'og:image', content: 'https://alexandria.ifftu.dev/og/plugins.jpg' },
    { property: 'og:image:alt', content: 'Plugins — every plugin built into the app.' },
    { name: 'twitter:image', content: 'https://alexandria.ifftu.dev/og/plugins.jpg' },
    { name: 'twitter:image:alt', content: 'Plugins — every plugin built into the app.' },
    { name: 'twitter:title', content: 'Plugins — Alexandria' },
    { name: 'twitter:description', content: 'Every plugin built into the app, listed from the manifests in each release.' },
  ],
  link: [{ rel: 'canonical', href: 'https://alexandria.ifftu.dev/plugins' }],
})

const release = pluginIndex.release
const listings = pluginListings(pluginIndex)
</script>

<template>
  <div class="page-accent">
    <section class="hero hero-page">
      <MeshGradient :blobs="['79,70,229', '99,102,241', '34,211,238', '129,140,248', '79,70,229']" />
      <div class="hero-scrim" />
      <div class="pad hero-inner hero-centered">
        <p class="eyebrow hero-eyebrow">Plugins</p>
        <h1>Every plugin built into the app.</h1>
        <p class="hero-lede">
          Plugins are the parts of a lesson that plain text cannot hold: a code editor, a graph, a
          3D model. Alexandria makes every plugin on this page. Most download the first time you
          use them.
        </p>
      </div>
    </section>

    <section class="section pad">
      <h2 class="h-sec">{{ listings.length }} built-in plugins</h2>
      <p class="p-sub">
        This list comes from the plugin manifests in release
        <a :href="releaseUrl(release)" target="_blank" rel="noopener noreferrer" class="mono" data-release>{{ release }}</a>.
        Interactive plugins are things you do in a lesson. Graded plugins also score your work.
      </p>

      <div class="pl-grid">
        <article
          v-for="p in listings"
          :id="`plugin-${p.slug}`"
          :key="p.id"
          class="pl-card"
          :data-plugin-id="p.id"
        >
          <h3>{{ p.name }}</h3>
          <p class="pl-desc">{{ p.description }}</p>
          <dl class="pl-facts">
            <div><dt>What it does</dt><dd>{{ p.kinds }}</dd></div>
            <div><dt>Download</dt><dd>{{ p.download }}</dd></div>
            <div><dt>Version</dt><dd class="mono">{{ p.version }}</dd></div>
            <div><dt>Publisher</dt><dd>Alexandria</dd></div>
            <div class="pl-wide"><dt>Platforms</dt><dd>{{ p.platforms }}</dd></div>
          </dl>
          <a class="chev pl-open" :href="p.openUrl" :aria-label="`Open ${p.name} in Alexandria`">
            Open in Alexandria <i aria-hidden="true">→</i>
          </a>
        </article>
      </div>

      <p class="page-note pl-note">
        <b>Plugins download on first use.</b> The sizes above are what the app downloads the first
        time a lesson needs that plugin. Plugins marked “Included with the app” need no download.
        The Open in Alexandria links open the plugin in the app if it is installed on your device.
      </p>
    </section>
  </div>
</template>

<style scoped>
.h-sec { margin-bottom: 14px; }
.p-sub a { color: rgb(var(--color-primary)); }

.pl-grid { display: grid; gap: 16px; margin-top: 36px; }
@media (min-width: 820px) { .pl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

.pl-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid rgb(var(--color-border));
  border-radius: 14px;
  padding: 20px;
  background: rgb(var(--color-card));
}
.pl-card h3 { margin: 0 0 8px; font-size: 15.5px; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.pl-desc { margin: 0; font-size: 14px; line-height: 1.65; color: rgb(var(--color-muted-foreground)); overflow-wrap: anywhere; }

.pl-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 18px 0 0;
  padding-top: 16px;
  border-top: 1px solid rgb(var(--color-border));
}
.pl-wide { grid-column: 1 / -1; }
.pl-facts dt {
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgb(var(--color-muted-foreground));
}
.pl-facts dd { margin: 3px 0 0; font-size: 14px; line-height: 1.5; }

/* Pushed to the card's foot so links line up across a row of uneven descriptions. */
.pl-open { margin-top: auto; padding-top: 14px; min-height: 44px; align-self: flex-start; font-size: 14.5px; }

/* Inside the list section on purpose: a third section would get the 800px
   content-visibility placeholder from main.css for one paragraph. */
.pl-note { margin: 36px 0 0; }
</style>
