/**
 * One repository builds two sites, chosen by environment variables:
 *
 *   ALEXANDRIA_SITE           unset: the marketing site, written to `dist/`.
 *                             `verifier`: the verifier site, written to
 *                             `verify-site/dist/`. It holds the verify page, the
 *                             verifier files and their trust inputs, and nothing
 *                             else: no analytics, forms, server functions or
 *                             other pages.
 *   ALEXANDRIA_VERIFY_ORIGIN  The verifier site's origin, such as
 *                             `https://verify.example.org`. When set, the
 *                             marketing site's `/verify` redirects there with its
 *                             path, query and fragment, and on both sites the
 *                             verify page names it in its canonical link.
 *                             Unset, no redirect.
 *
 * nuxt.config.ts and the scripts around `nuxt generate` read the target from
 * here, so the names and the output directory are written down once.
 */

import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

export const SITE_ENV = 'ALEXANDRIA_SITE'
export const VERIFIER_SITE = 'verifier'
export const VERIFY_ORIGIN_ENV = 'ALEXANDRIA_VERIFY_ORIGIN'

/** The marketing site; the verifier site links back to it. */
export const SITE_ORIGIN = 'https://alexandria.ifftu.dev'

export const SITE_OUT_DIR = 'dist'
/** Inside `verify-site/`, the verifier host's base directory (verify-site/netlify.toml). */
export const VERIFIER_OUT_DIR = 'verify-site/dist'

/** The page the verifier site serves, at the same path as on the marketing site. */
export const VERIFY_PATH = '/verify'

/** `https://host[:port]` with nothing after it, or a thrown error naming the variable. */
function parseOrigin(value) {
  let url
  try { url = new URL(value) }
  catch { url = null }
  const bare = url && url.protocol === 'https:' && !url.username && !url.password
    && url.pathname === '/' && !url.search && !url.hash && !value.includes('#')
  if (!bare) throw new Error(`${VERIFY_ORIGIN_ENV} must be an https origin with no path, such as https://verify.example.org (got ${JSON.stringify(value)})`)
  return url.origin
}

/** Which site this build makes, where it writes it, and the verifier origin if set. */
export function siteTarget(env = process.env) {
  const site = env[SITE_ENV] ?? ''
  if (site !== '' && site !== VERIFIER_SITE) {
    throw new Error(`${SITE_ENV} must be unset or "${VERIFIER_SITE}" (got ${JSON.stringify(site)})`)
  }
  const origin = env[VERIFY_ORIGIN_ENV]
  const verifier = site === VERIFIER_SITE
  return {
    verifier,
    outDir: verifier ? VERIFIER_OUT_DIR : SITE_OUT_DIR,
    verifyOrigin: origin ? parseOrigin(origin) : null,
  }
}

/**
 * The verify page's own address, for its canonical link and `og:url`: on the
 * verifier origin when ALEXANDRIA_VERIFY_ORIGIN is set (for both sites, so
 * they agree), otherwise on the marketing site.
 */
export function verifyPageUrl(target) {
  return `${target.verifyOrigin ?? SITE_ORIGIN}${VERIFY_PATH}`
}

/**
 * `_redirects` rules sending the marketing site's verify page to the verifier
 * origin. Forced (`!`), because the marketing build still writes `verify.html`
 * and Netlify otherwise serves an existing file instead of an unforced rule.
 * The target names no query or fragment, so Netlify carries the query across
 * and the browser keeps the fragment, where a share link holds its credential.
 */
export function verifyRedirectRules(origin) {
  const to = `${origin}${VERIFY_PATH}`
  return [VERIFY_PATH, `${VERIFY_PATH}/`, `${VERIFY_PATH}.html`].map(from => `${from}  ${to}  301!`).join('\n')
}

/**
 * The files from `public/` the verifier site serves: the verifier archive that
 * scripts/fetch-verifier.mjs unpacks, the sample share file the page offers,
 * and the icons its head links to. Nuxt builds that site from a staging copy
 * holding only these (stageVerifierPublic), so nothing else in `public/`
 * reaches the verifier host.
 */
export const VERIFIER_PUBLIC_FILES = [
  'verifier',
  'sample-share.json',
  'icon.svg',
  'favicon.ico',
  'favicon-16x16.png',
  'favicon-32x32.png',
  'apple-touch-icon.png',
  'android-chrome-192x192.png',
  'android-chrome-512x512.png',
  'site.webmanifest',
]

/** Where the staging copy goes, relative to the repository root. */
export const VERIFIER_PUBLIC_DIR = 'verify-site/.public'

/** Replace the staging copy with VERIFIER_PUBLIC_FILES from `public/`. */
export function stageVerifierPublic(root) {
  const from = join(root, 'public')
  const to = join(root, VERIFIER_PUBLIC_DIR)
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  for (const name of VERIFIER_PUBLIC_FILES) {
    if (!existsSync(join(from, name))) throw new Error(`public/${name} is missing; the verifier site needs it (run npm run fetch:verifier for public/verifier)`)
    cpSync(join(from, name), join(to, name), { recursive: true })
  }
  return to
}

/**
 * The verifier host's `_redirects`: its root opens the verify page, and any
 * path it does not serve goes to the same path on the main site. Netlify
 * serves an existing file before an unforced rule, so the page and its files
 * are untouched.
 */
export function verifierRedirectRules() {
  return [`/  ${VERIFY_PATH}  301`, `/*  ${SITE_ORIGIN}/:splat  301`].join('\n')
}

/** The DNS-over-HTTPS resolver the page asks for organisation records (utils/credentialCheck.ts). */
export const DOH_ORIGIN = 'https://cloudflare-dns.com'

/**
 * `'sha256-…'` sources for every inline script in `html` that a browser runs:
 * no `src`, and no type or a type that executes (classic, module, import map).
 * Data blocks such as Nuxt's payload are not run, so they are not listed.
 */
export function inlineScriptHashes(html) {
  const runs = new Set(['', 'text/javascript', 'module', 'importmap'])
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => !/\bsrc=/.test(attrs) && runs.has(/\btype="([^"]*)"/.exec(attrs)?.[1] ?? ''))
    .map(([, , body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`)
}

/**
 * Every response header the verifier site sets, on every path. This is the one
 * place they are defined; scripts/finish-output.mjs writes them to `_headers`.
 *
 * - Nothing is allowed by default. Scripts come from this origin only, plus
 *   the page's own inline scripts by hash (Nuxt's config and import map, the
 *   theme bootstrap, the share-link reader), and `'wasm-unsafe-eval'`, which
 *   lets the verifier compile its WebAssembly and allows no JavaScript eval.
 * - Connections go to this origin (the verifier, its trust inputs, the sample
 *   file, Nuxt's build manifest) and the DNS-over-HTTPS resolver only.
 * - No workers, so no service worker; no framing; no form submissions; no
 *   referrer; strict transport security, eligible for the preload list.
 * - Styles allow inline: Vue writes style attributes, and a style cannot run
 *   code or send a request this policy does not already allow.
 */
export function verifierHeaders(scriptHashes) {
  const hashes = [...new Set(scriptHashes)].sort()
  return {
    'Content-Security-Policy': [
      "default-src 'none'",
      ["script-src 'self' 'wasm-unsafe-eval'", ...hashes].join(' '),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self'",
      "font-src 'self'",
      `connect-src 'self' ${DOH_ORIGIN}`,
      "manifest-src 'self'",
      "worker-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; '),
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  }
}

/** The verifier file you keep: built by scripts/kept-file.mjs into this directory. */
export const KEPT_FILE_DIR = 'verify-site/kept/dist'
export const KEPT_FILE_NAME = 'alexandria-verifier.html'

/**
 * The policy the verifier file you keep carries in a `<meta>` tag, since a
 * file opened from disk gets no response headers. Everything the page needs is
 * inside the file, so nothing is fetched from anywhere:
 *
 * - Scripts: the file's own inline scripts by hash, `'wasm-unsafe-eval'` to
 *   compile the verifier's WebAssembly, and `blob:`, because the verifier's
 *   JavaScript glue is run from its checked bytes through a blob URL the page
 *   makes itself (verify-site/kept/embedded.ts).
 * - Styles, images and fonts are inline or `data:` URLs.
 * - One connection: the DNS-over-HTTPS resolver for an organisation lookup.
 *   Without a network it fails, and the result says the organisation was not
 *   checked.
 * - `frame-ancestors` has no effect in a `<meta>` policy, so it is left out.
 */
export function keptFilePolicy(scriptHashes) {
  const hashes = [...new Set(scriptHashes)].sort()
  return [
    "default-src 'none'",
    ["script-src 'wasm-unsafe-eval' blob:", ...hashes].join(' '),
    "style-src 'unsafe-inline'",
    'img-src data:',
    'font-src data:',
    `connect-src ${DOH_ORIGIN}`,
    "manifest-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}
