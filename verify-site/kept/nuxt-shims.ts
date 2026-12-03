/**
 * The few Nuxt functions the verify page and the verifier site's frame call,
 * for the kept build, which compiles them as a plain Vue app (vite.config.ts
 * auto-imports these in their place). Each does what the page needs from it
 * in a single file opened from disk, and nothing else.
 */
import { defineComponent, h } from 'vue'

declare const __ALEXANDRIA_SITE_ORIGIN__: string

/** Page metadata selects a layout in Nuxt; the kept file has one frame. */
export function definePageMeta(_meta: unknown): void {}

/** Only the title applies: the file's head is written at build time (index.html, vite.config.ts). */
export function useHead(input: { title?: string }): void {
  if (input.title) document.title = input.title
}

export function useRuntimeConfig() {
  return { public: { siteOrigin: __ALEXANDRIA_SITE_ORIGIN__, verifyUrl: `${__ALEXANDRIA_SITE_ORIGIN__}/verify` } }
}

/**
 * A link to another page of the site. The kept file has no other pages, so it
 * is a plain link to that path on the main site.
 */
export const NuxtLink = defineComponent({
  name: 'NuxtLink',
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    return () => h('a', { href: new URL(props.to, __ALEXANDRIA_SITE_ORIGIN__).href }, slots.default?.())
  },
})
