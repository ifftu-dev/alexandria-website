/**
 * Vite build for the verifier file you keep (scripts/kept-file.mjs runs it).
 *
 * The verify page and the verifier site's frame, compiled as a plain Vue app
 * rather than by Nuxt: a file opened from disk has no server, no router path
 * and no other pages, so there is nothing for Nuxt's runtime to do. What Nuxt
 * would supply is supplied here instead:
 *
 * - Auto-imports: Vue's API, `useTheme`, and the few Nuxt calls the page makes
 *   (nuxt-shims.ts).
 * - Components: registered in main.ts by their Nuxt names.
 * - `~/utils/verifySource` resolves to source.ts, which reads the verifier,
 *   the list hash and the sample from inside the file.
 * - The share-link reader and the pre-paint theme script go at the top of the
 *   head, as on the site.
 *
 * The output is one module, one stylesheet and every asset inlined; the kept
 * file script folds those into the HTML.
 */
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import Unimport from 'unimport/unplugin'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { SITE_ORIGIN } from '../../scripts/site-target.mjs'
import { SHARE_FRAGMENT_SCRIPT } from '../../utils/shareFragment.ts'
import { THEME_SCRIPT } from '../../utils/themeScript.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** The two inline scripts every verify page runs before anything else. */
function headScripts(): Plugin {
  return {
    name: 'alexandria-kept-head-scripts',
    transformIndexHtml: () => [
      { tag: 'script', children: SHARE_FRAGMENT_SCRIPT, injectTo: 'head-prepend' },
      { tag: 'script', children: THEME_SCRIPT, injectTo: 'head-prepend' },
    ],
  }
}

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  resolve: {
    alias: [
      { find: /^~\/utils\/verifySource(\.ts)?$/, replacement: here('source.ts') },
      { find: /^~\//, replacement: `${root}/` },
    ],
  },
  define: {
    '__ALEXANDRIA_SITE_ORIGIN__': JSON.stringify(SITE_ORIGIN),
    'import.meta.server': 'false',
    'import.meta.client': 'true',
  },
  plugins: [
    headScripts(),
    vue(),
    tailwindcss(),
    Unimport.vite({
      presets: ['vue'],
      imports: [
        { name: 'useTheme', from: `${root}/composables/useTheme.ts` },
        ...['definePageMeta', 'useHead', 'useRuntimeConfig'].map(name => ({ name, from: here('nuxt-shims.ts') })),
      ],
      dts: false,
    }),
  ],
  build: {
    outDir: here('.vite'),
    emptyOutDir: true,
    // Everything inline: fonts and icons become data URLs.
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
    rolldownOptions: {
      input: here('index.html'),
      output: { codeSplitting: false },
    },
  },
})
