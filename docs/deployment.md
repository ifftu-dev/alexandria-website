# Deployment

Status: live
Updated: 2026-12-03

## Netlify build

Netlify builds with `npm install && npm run generate` and publishes `dist/`. `generate` first fetches the verifier (below), then runs `nuxt generate` and `scripts/order-headers.mjs`. Asset caching for `/_nuxt/*`, `/_nuxt/builds/*` and `/_nuxt/builds/meta/*` lives in `public/_headers`; `scripts/order-headers.mjs` orders the rules so specific paths win. `netlify.toml` carries:

- Security headers on every path: `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- A JSON content type for `/.well-known/apple-app-site-association`, required for iOS Universal Links

## Content security policy

The policy is not in `netlify.toml`. It is in `routeRules` in `nuxt.config.ts`, for production builds only, and Nitro writes it to `dist/_headers`:

- `/*`: the site policy. Allows the Plausible origin. The comments in `nuxt.config.ts` explain why `script-src` still allows `'unsafe-inline'`.
- `/verify` and `/verify.html`: the verifier's own policy. No analytics origin, `'wasm-unsafe-eval'` so the WebAssembly verifier can compile, and `https://cloudflare-dns.com` in `connect-src` for the organisation lookup.

Every policy lives in that one file because a browser enforces every policy header on a response, so a page given the site policy and its own would be held to both and refused the verifier. Netlify serves the last matching `_headers` rule for a header; `scripts/order-headers.mjs` sorts the rules broad to narrow so the `/verify` rules come last.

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

## Managed TLS for form submissions

Builds use Node 22.23.4, which includes the eMudhra certificate-compromise fix. Netlify manages the deployed functions runtime separately. Form submissions rely on Netlify's managed runtime and its certificate trust store, with Node's normal HTTPS certificate and hostname verification enabled. The early-access and enquiry handlers do not block submissions based on the runtime's Node version. The patched build requirement in `package.json` remains in place; it does not attest to the functions runtime's patch level.

After deployment, send an `OPTIONS` request to `/api/early-access`, `/api/pilot`, and `/api/partner` (for example, `curl --include --request OPTIONS https://alexandria.ifftu.dev/api/early-access`). Each handler returns 204 with `Allow: POST, OPTIONS` and `Cache-Control: no-store`. These probes send no credentials, create no contacts, and send no email; they check route availability, not runtime patch level or Plunk delivery. Missing Plunk configuration still returns 503, and an upstream contact-request failure, including TLS validation failure, returns 502. `node --test tests/*.test.mjs` covers submissions on managed runtimes, upstream failures, and probes without side effects.
