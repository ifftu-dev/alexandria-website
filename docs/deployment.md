# Deployment

Status: live
Updated: 2026-12-03

## Netlify build

Netlify builds with `npm install && npm run generate` and publishes `dist/`. `generate` first fetches the verifier (below), then runs `nuxt generate` and `scripts/order-headers.mjs`. `netlify.toml` also carries:

- Security headers on every path: `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- A JSON content type for `/.well-known/apple-app-site-association`, required for iOS Universal Links

Asset caching comes from the rules Nitro writes to `dist/_headers`; the comments in `netlify.toml` say why it is not set there.

## Content security policy

The policy is not in `netlify.toml`. It is in `routeRules` in `nuxt.config.ts`, for production builds only, and Nitro writes it to `dist/_headers`:

- `/*`: the site policy. Allows the Plausible origin. The comments in `nuxt.config.ts` explain why `script-src` still allows `'unsafe-inline'`.
- `/verify` and `/verify.html`: the verifier's own policy. No analytics origin, `'wasm-unsafe-eval'` so the WebAssembly verifier can compile, and `https://cloudflare-dns.com` in `connect-src` for the organisation lookup.

For the marketing site, every policy lives in that one file because a browser enforces every policy header on a response, so a page given the site policy and its own would be held to both and refused the verifier. Netlify serves the last matching `_headers` rule for a header; `scripts/order-headers.mjs` sorts the rules broad to narrow so the `/verify` rules come last.

A policy belongs to the document, so a client-side navigation into `/verify` keeps the previous page's policy and the verifier is refused. Every link to `/verify` is a full page load: `external` on `NuxtLink`, `location.assign` in the command palette, and `middleware/verify-full-load.global.ts` for anything else.

## Verifier build

`/verify` loads the browser build of the reference verifier from `/verifier/`. `scripts/fetch-verifier.mjs` (`npm run fetch:verifier`, and the first step of `generate`) downloads `alexandria-verify-wasm-<version>.tar.gz` from the `ifftu-dev/alexandria` release tagged `v<version>`, checks it against the sha256 in `verifier.pin.json`, and unpacks the module, its glue and `trust.json` into `public/verifier/` (gitignored). A mismatch, a missing asset or a missing file stops the build.

**Until an app release carries the asset, `verifier.pin.json` holds the placeholder `UNRELEASED` and every production build fails on it.** To pin a release, copy its version and the digest from its `.sha256` asset into the file.

For development and tests, use a locally built archive. It is still checked, against the `.sha256` file beside it:

```sh
ALEXANDRIA_VERIFY_WASM_ARCHIVE=/path/to/alexandria-verify-wasm-<version>.tar.gz npm run fetch:verifier
```

That check shows only that the file is intact, not where it came from, so the override is refused when Netlify's `CONTEXT` is `production`: a production deploy always ships the pinned release. Deploy previews and branch deploys still accept it.

`nuxt dev` serves whatever is in `public/verifier/` and sends no policy. After a generate, `npm run test:build` checks `dist/` and `npm run test:e2e:local` loads `/verify` under its served headers. `dist/_headers` is only written with the Netlify preset, so generate with `NETLIFY=true` locally.

`.github/workflows/verifier-release.yml` runs weekly and fails when the app repository has published a newer release carrying the asset than the pinned one. The run's summary names the release.

The deep-link rewrites (`/guardian/*`, `/course/*`, `/classroom/*`, `/open` to
`app-open.html`, status 200 so the original URL stays) are **not** in `netlify.toml`. On
Netlify, Nitro builds with its `netlify-static` preset, which writes its own
`dist/_redirects` ending in `/* /404.html 404` — and Netlify evaluates `_redirects` before
`netlify.toml`, so rules kept in the toml lost to that catch-all and every one of those
paths returned a 404. They live in `public/_redirects`, which the preset appends its
catch-all *after*. Order in that file is what makes them work.

`/og-image.png` also redirects there, to `/og/home.jpg`, for anything that scraped the old
card before the redesign.

## Verifier site

The same repository builds a second site that holds the verify page, the verifier files and their trust inputs, and nothing else: no analytics, forms, server functions or other pages. It is a separate Netlify project with its own publishing rights. `scripts/site-target.mjs` names the build variables and output directories:

| Variable | Effect |
|---|---|
| `ALEXANDRIA_SITE=verifier` | Build the verifier site into `verify-site/dist/` instead of the marketing site into `dist/` |
| `ALEXANDRIA_VERIFY_ORIGIN` | Marketing site only. When set to the verifier's origin (`https://` and a host, no path), `/verify`, `/verify/` and `/verify.html` answer 301 to `<origin>/verify`. The query is carried over and the browser keeps the fragment, so share links keep working. Unset, there is no redirect and `/verify` is served as before |

What the verifier build changes:

- Only `pages/verify.vue` is routed and prerendered. `verify-site/app.vue` and `verify-site/layout.vue` replace `app.vue` and the `landing` layout, so Plausible, the waiting list, search and structured data are not compiled in. Links to other pages are full loads, and the host sends those paths to the main site.
- `public/` is not copied whole. Nuxt builds from a staged copy (`verify-site/.public/`, gitignored) holding only `VERIFIER_PUBLIC_FILES`: `verifier/`, `sample-share.json` and the icons.
- Every response header comes from one rule, `verifierHeaders` in `scripts/site-target.mjs`, which `scripts/finish-output.mjs` writes to `verify-site/dist/_headers` after the build. Nothing is allowed by default; scripts come from the site itself, its inline scripts are named by hash and `'wasm-unsafe-eval'` lets the verifier compile; connections go to the site and `https://cloudflare-dns.com` only; workers, framing, form submissions and referrers are refused; HSTS is preload-eligible. No service worker is registered.
- `verify-site/dist/_redirects` sends `/` to `/verify` and any path the site does not serve to the same path on the main site.

Build and check it locally:

```sh
ALEXANDRIA_VERIFY_WASM_ARCHIVE=/path/to/alexandria-verify-wasm-<version>.tar.gz NETLIFY=true npm run generate:verifier
npm run test:build:verifier   # files, headers, redirects
npm run test:e2e:verifier     # the page under its served headers
```

### Setting up the verifier host

The hosting project, DNS and account settings are the operator's job. In order:

1. Create a second Netlify project from this repository with its base directory set to `verify-site`. Netlify then reads `verify-site/netlify.toml`, which sets `ALEXANDRIA_SITE=verifier`, builds from the repository root and publishes `verify-site/dist`. It declares no functions, plugins or headers; add none in the project settings.
2. Restrict who can deploy it: production deploys from the main branch only, no deploys by hand.
3. Add the `verify` subdomain of the site's domain as its custom domain and wait for the managed certificate.
4. Check the live headers against `npm run test:build:verifier` output, for example `curl --head https://<verify-host>/verify`.
5. Set `ALEXANDRIA_VERIFY_ORIGIN` to that origin in the marketing project's build environment and redeploy it. `/verify` on the marketing site now redirects.
6. Only after that, the app's network profile may name the verifier's address for share links, so no released link points at the marketing site.

## Managed TLS for form submissions

Builds use Node 22.23.4, which includes the eMudhra certificate-compromise fix. Netlify manages the deployed functions runtime separately. Form submissions rely on Netlify's managed runtime and its certificate trust store, with Node's normal HTTPS certificate and hostname verification enabled. The early-access and enquiry handlers do not block submissions based on the runtime's Node version. The patched build requirement in `package.json` remains in place; it does not attest to the functions runtime's patch level.

After deployment, send an `OPTIONS` request to `/api/early-access`, `/api/pilot`, and `/api/partner` (for example, `curl --include --request OPTIONS https://alexandria.ifftu.dev/api/early-access`). Each handler returns 204 with `Allow: POST, OPTIONS` and `Cache-Control: no-store`. These probes send no credentials, create no contacts, and send no email; they check route availability, not runtime patch level or Plunk delivery. Missing Plunk configuration still returns 503, and an upstream contact-request failure, including TLS validation failure, returns 502. `node --test tests/*.test.mjs` covers submissions on managed runtimes, upstream failures, and probes without side effects.
