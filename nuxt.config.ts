import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { NuxtPage } from 'nuxt/schema'
import { SITE_ORIGIN, VERIFIER_PUBLIC_DIR, VERIFY_PATH, siteTarget, stageVerifierPublic } from './scripts/site-target.mjs'

// Content security policy, one per page.
//
// The site carries deep links into the desktop and mobile app (/guardian/*,
// /course/*, /classroom/*, /open), so a script-injection here has a path toward
// app users rather than stopping at a marketing page.
//
// The policy is written against what this site actually serves, which was
// checked against a real `npm run generate` output rather than assumed:
//
//   script-src 'unsafe-inline'  — Nuxt emits several inline scripts per page
//     (the import map, the no-flash theme bootstrap, `window.__NUXT__`) and a
//     static `generate` build has no nonce to hand them. Removing this needs
//     build-side CSP hash support, not a header edit, and shipping a policy
//     that blanks the site is worse than shipping an honest one. Recorded as
//     still open in the monorepo security audit index (alexandria repo,
//     docs/audits/monorepo-security-2026-08.md).
//   script-src https://plausible.io — the analytics bundle.
//   connect-src https://plausible.io — where it sends events.
//
// The directives that DO bite without that work are still worth having:
// `connect-src` bounds where injected script could exfiltrate to,
// `frame-ancestors 'none'` stops clickjacking (and is the half browsers honour
// over X-Frame-Options), `object-src 'none'` and `base-uri 'none'` close two
// classic injection vectors, and `form-action 'self'` stops a form being
// repointed at another origin.
//
// /verify gets its own policy. It runs the reference verifier as WebAssembly,
// which needs 'wasm-unsafe-eval' (compiling wasm, not JavaScript `eval`), and
// its one cross-origin request is the organisation lookup to Cloudflare's
// DNS-over-HTTPS resolver. It allows no analytics origin: a share link carries
// a credential after `#`, and Plausible sends the full address with every page
// view. app.vue leaves the Plausible script off that page to match.
//
// Every policy lives here, and nowhere else, because a browser enforces every
// policy header on a response: a page given the site policy from netlify.toml
// and its own from dist/_headers would be held to both, and refused the
// verifier. Nitro
// writes these rules to dist/_headers; scripts/order-headers.mjs sorts them
// broad to narrow, and Netlify serves the last matching rule for a header, so
// /verify and /verify.html get exactly one policy, their own.
//
// A policy belongs to the document, so a client-side navigation into /verify
// would keep the previous page's policy and the verifier would be refused.
// Every link to /verify is therefore a full page load: see
// middleware/verify-full-load.global.ts.
const csp = ({ script, connect }: { script: string, connect: string }) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${script}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${connect}`,
  "media-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const SITE_CSP = csp({ script: 'https://plausible.io', connect: 'https://plausible.io' })
const VERIFY_CSP = csp({ script: "'wasm-unsafe-eval'", connect: 'https://cloudflare-dns.com' })

// Which site this build makes (scripts/site-target.mjs). ALEXANDRIA_SITE=verifier
// builds the verifier site into verify-site/dist: the verify page, the
// verifier files and their trust inputs, with its own frame (verify-site/) in
// place of app.vue and the landing layout, so no analytics, forms, search or
// other pages are compiled in. Its headers are written after the build by
// scripts/finish-output.mjs, which needs the built pages to hash their inline
// scripts, so this file sets none for it.
const target = siteTarget()
const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** The commit in verifier.build.json (scripts/fetch-verifier.mjs writes it before the build), if any. */
function verifierStampCommit(): string | undefined {
  try {
    const { commit } = JSON.parse(readFileSync(fromRoot('verifier.build.json'), 'utf8')) as { commit?: unknown }
    return typeof commit === 'string' && commit ? commit : undefined
  }
  catch { return undefined }
}

export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',

  // Pinned explicitly. Pages, layouts and components live at the repo root,
  // and Nuxt 4 will treat an `app/` directory as the source root if it finds
  // one — which it now does, because router options must live at
  // `<srcDir>/app/router.options.ts`.
  srcDir: '.',

  // With srcDir at the repo root, the build output sits *inside* the watched
  // tree — so `nuxt dev` reloads on its own artefacts and, worse, can end up
  // serving them instead of the source it just recompiled.
  ignore: ['dist/**', '.netlify/**', 'verify-site/dist/**'],

  devtools: { enabled: true },

  modules: target.verifier ? [] : ['@nuxtjs/sitemap'],

  // The verifier site serves one page and a staged copy of the public files it
  // needs (VERIFIER_PUBLIC_FILES), never the rest of `public/`.
  ...(target.verifier && {
    dir: { public: VERIFIER_PUBLIC_DIR },
    plugins: [{ src: fromRoot('verify-site/leave-site.ts'), mode: 'client' as const }],
    // Two builds of one commit must give the same files (scripts/build-files.mjs
    // lists them, scripts/rebuild-verifier.mjs compares). Nuxt's build id is
    // random by default and lands in the inline config script, so it is the
    // commit the verifier stamp names. The app manifest is off: it carries a
    // build timestamp, and a one-page site has no client routes to look up.
    buildId: verifierStampCommit(),
    experimental: { appManifest: false },
    hooks: {
      // Before modules load: Nitro takes the public directory only if it
      // already exists when it is set up, so a clean checkout needs it staged
      // this early.
      'modules:before': () => { stageVerifierPublic(fromRoot('.')) },
      'pages:extend': (pages: NuxtPage[]) => {
        pages.splice(0, pages.length, ...pages.filter(page => page.path === VERIFY_PATH))
      },
      'app:resolve': (app) => {
        app.mainComponent = fromRoot('verify-site/app.vue')
        app.layouts = { landing: { name: 'landing', file: fromRoot('verify-site/layout.vue') } }
      },
    },
  }),

  runtimeConfig: {
    public: { siteOrigin: SITE_ORIGIN },
  },

  // Production only: `nuxt dev` serves these headers too, and the site policy's
  // `frame-ancestors 'none'` would stop the devtools panel loading its frame.
  // The dev server never had a policy while it lived in netlify.toml either.
  $production: target.verifier ? {} : {
    routeRules: {
      '/**': { headers: { 'Content-Security-Policy': SITE_CSP } },
      '/verify': { headers: { 'Content-Security-Policy': VERIFY_CSP } },
      '/verify.html': { headers: { 'Content-Security-Policy': VERIFY_CSP } },
    },
  },

  // Emit the prerendered static site to `dist/` so it matches
  // netlify.toml's `publish = "dist"`. (Nuxt 4's default is
  // `.output/public`.) Keeps public/.well-known + app-open.html in the
  // published output for deep linking.
  nitro: {
    output: { publicDir: target.outDir },

    prerender: {
      // Emit `recruiter.html`, not `recruiter/index.html`. With the default,
      // Netlify serves the page at `/recruiter/` and 301s `/recruiter` to it —
      // while every canonical, sitemap entry and internal link says
      // `/recruiter`. Canonicals pointing at a redirect is the kind of thing
      // that quietly wastes crawl budget. Flat files make the served URL and
      // the declared one the same string.
      autoSubfolderIndex: false,
      ...(target.verifier && { routes: [VERIFY_PATH], crawlLinks: false }),
    },
  },

  // Read by the sitemap module, which the verifier site does not load.
  ...(!target.verifier && { site: { url: SITE_ORIGIN } }),

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [
      (await import('@tailwindcss/vite')).default(),
    ],
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'en-US',
      },
      title: 'Alexandria — Free learning, credentials you own',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'A free, open-source learning app for macOS, Windows, Linux, iOS and Android. Study offline, earn credentials you truly own and keep your data on your own device.' },
        { name: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#0f172a', media: '(prefers-color-scheme: dark)' },
        { name: 'color-scheme', content: 'light dark' },
        { name: 'keywords', content: 'learning platform, free education, open source, decentralized, verifiable credentials, DID, selective disclosure, peer-to-peer learning, offline-first, native app, Tauri, Cardano' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Alexandria' },
        // Per-page cards override these; this is the fallback for any route
        // that does not set its own. Regenerate with scripts/generate-og.py.
        { property: 'og:image', content: 'https://alexandria.ifftu.dev/og/home.jpg' },
        { property: 'og:image:type', content: 'image/jpeg' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'Alexandria — education, and its recognition, free forever. A free, open-source learning app.' },
        { property: 'og:locale', content: 'en_US' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:site', content: '@Alexandria_FTU' },
        { name: 'twitter:creator', content: '@Alexandria_FTU' },
        { name: 'twitter:image', content: 'https://alexandria.ifftu.dev/og/home.jpg' },
        { name: 'twitter:image:alt', content: 'Alexandria — education, and its recognition, free forever. A free, open-source learning app.' },
      ],
      script: [
        {
          // Runs before first paint so the theme is right on the first frame.
          // The announcement is a fixed-position toast now, so it no longer
          // needs hiding here to avoid moving the page.
          // Unset means `system`, and the test is for LIGHT rather than dark on
          // purpose: `prefers-color-scheme` has a third state, `no-preference`,
          // and asking "is it light?" makes dark the answer for both dark and
          // no-preference. Keep this in step with `getSystemTheme` in
          // composables/useTheme.ts — the two encode the same rule in different
          // languages, and only this one runs before first paint.
          innerHTML: `(function(){try{var d=document.documentElement;var t=localStorage.getItem('alexandria-theme')||'system';if(t==='dark'||(t==='system'&&!matchMedia('(prefers-color-scheme:light)').matches))d.classList.add('dark')}catch(e){}})()`,
          type: 'text/javascript',
        },
      ],
      link: [
        // Plausible and its preconnect are added per page in app.vue, which
        // leaves them off /verify.
        // Declared before the raster icons on purpose: a browser that supports
        // SVG favicons takes the first one it understands, and only this file
        // follows the reader's colour scheme.
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
    },
  },
})
