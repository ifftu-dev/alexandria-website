# Deployment

Status: live
Updated: 2026-12-03

## Netlify build

Netlify builds with `npm install && npm run generate` and publishes `dist/`. `generate` first fetches the verifier (below), then runs `nuxt generate`, `scripts/finish-output.mjs`, `scripts/order-headers.mjs` and `scripts/build-files.mjs` (verifier site only). Asset caching for `/_nuxt/*`, `/_nuxt/builds/*` and `/_nuxt/builds/meta/*` lives in `public/_headers`; `scripts/order-headers.mjs` orders the rules so specific paths win. `netlify.toml` carries:

- Security headers on every path: `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- A JSON content type for `/.well-known/apple-app-site-association`, required for iOS Universal Links

## Content security policy

The policy is not in `netlify.toml`. It is in `routeRules` in `nuxt.config.ts`, for production builds only, and Nitro writes it to `dist/_headers`:

- `/*`: the site policy. Allows the Plausible origin. The comments in `nuxt.config.ts` explain why `script-src` still allows `'unsafe-inline'`.
- `/verify` and `/verify.html`: the verifier's own policy. No analytics origin, `'wasm-unsafe-eval'` so the WebAssembly verifier can compile, and `https://cloudflare-dns.com` in `connect-src` for the organisation lookup.

For the marketing site, every policy lives in that one file because a browser enforces every policy header on a response, so a page given the site policy and its own would be held to both and refused the verifier. Netlify serves the last matching `_headers` rule for a header; `scripts/order-headers.mjs` sorts the rules broad to narrow so the `/verify` rules come last.

A policy belongs to the document, so a client-side navigation into `/verify` keeps the previous page's policy and the verifier is refused. Every link to `/verify` is a full page load: `external` on `NuxtLink`, `location.assign` in the command palette, and `middleware/verify-full-load.global.ts` for anything else.

## Verifier build

`/verify` loads the browser build of the reference verifier from `/verifier/`. `scripts/fetch-verifier.mjs` (`npm run fetch:verifier`, and the first step of `generate`) downloads `alexandria-verify-wasm-<version>.tar.gz` from the `ifftu-dev/alexandria` release tagged `v<version>`, checks it against the sha256 in `verifier.pin.json`, and unpacks the module, its glue and `trust.json` into `public/verifier/` (gitignored). A mismatch, a missing asset or a missing file stops the build.

After installing, it writes `verifier.build.json` at the repository root (gitignored): the verifier version, the commit being built and the SHA-256 of each file the page runs. The build compiles it into the page (`utils/verifierBuild.ts`). Before running the verifier, the page fetches those files, hashes them and compares (the load check); a difference, a missing hash or a failed fetch gives no answer and offers the kept file and the app instead. A build without `verifier.build.json` gives no answer at all, so `generate` always runs the fetch first.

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
| `ALEXANDRIA_VERIFY_ORIGIN` | The verifier's origin (`https://` and a host, no path). Both sites set the same value. On the marketing site, `/verify`, `/verify/` and `/verify.html` answer 301 to `<origin>/verify`; the query is carried over and the browser keeps the fragment, so share links keep working. On both sites, the verify page's canonical link and `og:url` name `<origin>/verify`. Unset, there is no redirect and the page names the marketing site's `/verify` |

What the verifier build changes:

- Only `pages/verify.vue` is routed and prerendered. `verify-site/app.vue` and `verify-site/layout.vue` replace `app.vue` and the `landing` layout, so Plausible, the waiting list, search and structured data are not compiled in. Links to other pages are full loads, and the host sends those paths to the main site.
- `public/` is not copied whole. Nuxt builds from a staged copy (`verify-site/.public/`, gitignored) holding only `VERIFIER_PUBLIC_FILES`: `verifier/`, `sample-share.json` and the icons.
- Every response header comes from one rule, `verifierHeaders` in `scripts/site-target.mjs`, which `scripts/finish-output.mjs` writes to `verify-site/dist/_headers` after the build. Nothing is allowed by default; scripts come from the site itself, its inline scripts are named by hash and `'wasm-unsafe-eval'` lets the verifier compile; connections go to the site and `https://cloudflare-dns.com` only; workers, framing, form submissions and referrers are refused; HSTS is preload-eligible. No service worker is registered.
- `verify-site/dist/_redirects` sends `/` to `/verify` and any path the site does not serve to the same path on the main site.
- `verify-site/dist/build-files.json` lists every other file in the output with its SHA-256, plus the commit and the verifier version (`scripts/build-files.mjs`, the last step of `generate`). The page shows a short hash of it under Details.

Build and check it locally:

```sh
ALEXANDRIA_VERIFY_WASM_ARCHIVE=/path/to/alexandria-verify-wasm-<version>.tar.gz NETLIFY=true npm run generate:verifier
npm run test:build:verifier   # files, headers, redirects
npm run test:e2e:verifier     # the page under its served headers
```

### Publishing the verifier site

Only `.github/workflows/verifier-publish.yml` publishes the verifier site, and only when a `verify-v*` tag is pushed (for example `verify-v1.0.0`) on a commit that is on `main`. It cannot be started by hand or by a branch push. It:

1. Builds the tagged commit with the Node version in `.nvmrc`, `npm ci` from the lockfile and the verifier release pinned in `verifier.pin.json` (a local archive is refused).
2. Runs the verifier site's build and browser checks.
3. Builds the verifier file you keep (`npm run build:kept-file`) from that output, opens it from disk with the network off (`npm run test:e2e:kept`) and checks its `.sha256`.
4. Signs `build-files.json` and `alexandria-verifier.html` keylessly with Sigstore, which records each signature in its public transparency log, and writes each bundle beside its file (`.sigstore.json`).
5. Creates a GitHub release for the tag with five files: `build-files.json`, `build-files.json.sigstore.json`, `alexandria-verifier.html`, `alexandria-verifier.html.sha256` and `alexandria-verifier.html.sigstore.json`.
6. Deploys `verify-site/dist`, list and bundle included, to the verifier's Netlify project with a token held as a GitHub secret. The kept file is a download from the release, not part of the site.

The signature identity is the workflow at its tag:

| | |
|---|---|
| Certificate identity | `https://github.com/ifftu-dev/alexandria-website/.github/workflows/verifier-publish.yml@refs/tags/<tag>` |
| OIDC issuer | `https://token.actions.githubusercontent.com` |

A list or kept file whose bundle does not verify against this identity, for the release's own tag, is not a published build.

### Checking a published build

Check the signature of a release's list (needs [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) 2.4 or later):

```sh
TAG=verify-v1.0.0
gh release download "$TAG" --repo ifftu-dev/alexandria-website --pattern 'build-files.json*'
cosign verify-blob build-files.json \
  --bundle build-files.json.sigstore.json \
  --certificate-identity "https://github.com/ifftu-dev/alexandria-website/.github/workflows/verifier-publish.yml@refs/tags/$TAG" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

The kept file is checked the same way, against its `.sha256` and its own bundle: [the verify guarantees doc](verify-guarantees.md#the-verifier-file-you-keep) has the commands.

Rebuild the tag from source and compare with that list:

```sh
node scripts/rebuild-verifier.mjs "$TAG"                         # list from the release
node scripts/rebuild-verifier.mjs "$TAG" --list build-files.json # a list you already have
```

The script fetches the tag into a clean temporary checkout, runs `npm ci` and `npm run generate:verifier` there, and compares every file hash, the commit and the verifier version. It prints each difference and exits non-zero on any. Use the Node version in that tag's `.nvmrc`; the script warns when it differs. `--repo <path>` builds from a local clone instead, to check a commit before tagging it. A tag published while the repository variable `ALEXANDRIA_VERIFY_ORIGIN` was set rebuilds with the same value: add `--origin https://<verify-host>`.

Two builds of one commit give the same bytes: Nuxt's build id is the commit, the app manifest (which carries a build time) is off, and each payload's prerender time is the commit's time. CI's repeatable-build jobs build every commit twice on clean runners, from different checkout paths, and fail on any difference.

To compare served files with a list, hash each listed path on the verifier's address. `_headers` and `_redirects` are host configuration, not served files; check the response headers against `verifierHeaders` in `scripts/site-target.mjs` instead.

### Watching the verifier site

`.github/workflows/verifier-watch.yml` runs `scripts/watch-verifier.mjs` every five minutes. It takes the newest published `verify-v*` release from the GitHub API, downloads its list and bundle from GitHub (never from the verifier's address), and checks the bundle with `cosign verify-blob` for the publish workflow's identity at that tag. Then it fetches every listed file, `/verify`, and the served list and bundle from the verifier's address and compares each SHA-256, and checks every response carries `verifierHeaders`, with the script hashes taken from the listed pages. `_headers` and `_redirects` are not fetched.

| Setting | Where | Purpose |
|---|---|---|
| `VERIFIER_WATCH_ORIGIN` | Repository variable (Settings, Secrets and variables, Actions, Variables) | The verifier site's origin, `https://<verify-host>`. Unset, the job is skipped |
| `VERIFIER_WATCH_REPO` | Set by the workflow | This repository, whose releases carry the list |
| `VERIFIER_WATCH_IDENTITY` | Set by the workflow | `https://github.com/<this repository>/.github/workflows/verifier-publish.yml`; the tag is appended for each release |

A difference present in two consecutive runs fails the run, and GitHub notifies whoever last changed the schedule. One run is not enough, because a deployment replaces files over a few seconds and the release appears shortly before its files. The previous run's findings travel in the Actions cache (`.verifier-watch/state.json`). A run that cannot read the release from GitHub could not check: it keeps the previous findings, and two such runs in a row fail the run as a difference does. A list whose signature does not verify is itself a difference. The run summary names each file or header with the signed and served values. The watcher never changes the site.

GitHub may start scheduled runs late under load. Scheduled workflows pause after 60 days without repository activity; re-enable this one from the repository's Actions tab (select the workflow, then **Enable workflow**). The monitoring service runs the same check independently, with its own alert (see the monitoring repository's architecture doc).

Run it by hand with **Run workflow** and `dry_run` to check the committed fixture (`tests/fixtures/verifier-watch`) instead of the live site; the dry run skips the signature check. Locally:

```sh
node scripts/watch-verifier.mjs --dry-run tests/fixtures/verifier-watch
VERIFIER_WATCH_ORIGIN=https://<verify-host> VERIFIER_WATCH_REPO=ifftu-dev/alexandria-website \
  VERIFIER_WATCH_IDENTITY=https://github.com/ifftu-dev/alexandria-website/.github/workflows/verifier-publish.yml \
  node scripts/watch-verifier.mjs   # needs cosign
```

Set `VERIFIER_WATCH_ORIGIN` once the custom domain (step 6 below) serves the site.

### Setting up the verifier host

The hosting project, DNS and account settings are the operator's job. In order:

1. Create a second Netlify project with no linked repository (a project deployed from the command line). `verify-site/netlify.toml` declares no functions, plugins or headers and cancels any build Netlify starts itself; add none in the project settings.
2. Create a personal access token for deploying it, and note the project's site ID. A Netlify token acts for its whole account, so issue it from an account whose only access is this project.
3. In this repository's GitHub settings, create the environment `verifier-production`. Limit its deployment refs to tags matching `verify-v*`, and add the secrets `NETLIFY_AUTH_TOKEN` and `NETLIFY_VERIFIER_SITE_ID` to it. No other workflow or environment holds them.
4. Protect `verify-v*` tags so only maintainers can create them.
5. Push a `verify-v*` tag on `main` and wait for the workflow to finish.
6. Add the `verify` subdomain of the site's domain as the project's custom domain and wait for the managed certificate.
7. Check the live headers against `npm run test:build:verifier` output, for example `curl --head https://<verify-host>/verify`.
8. Set `ALEXANDRIA_VERIFY_ORIGIN` to that origin in the marketing project's build environment and redeploy it. `/verify` on the marketing site now redirects. Set the same value as a repository variable named `ALEXANDRIA_VERIFY_ORIGIN`, which the publish workflow passes to the verifier build, and publish the next `verify-v*` tag so the verifier site names its own address in its canonical link.
9. Only after that, the app's network profile may name the verifier's address for share links, so no released link points at the marketing site.

## Managed TLS for form submissions

Builds use Node 22.23.4, which includes the eMudhra certificate-compromise fix. Netlify manages the deployed functions runtime separately. Form submissions rely on Netlify's managed runtime and its certificate trust store, with Node's normal HTTPS certificate and hostname verification enabled. The early-access and enquiry handlers do not block submissions based on the runtime's Node version. The patched build requirement in `package.json` remains in place; it does not attest to the functions runtime's patch level.

After deployment, send an `OPTIONS` request to `/api/early-access`, `/api/pilot`, and `/api/partner` (for example, `curl --include --request OPTIONS https://alexandria.ifftu.dev/api/early-access`). Each handler returns 204 with `Allow: POST, OPTIONS` and `Cache-Control: no-store`. These probes send no credentials, create no contacts, and send no email; they check route availability, not runtime patch level or Plunk delivery. Missing Plunk configuration still returns 503, and an upstream contact-request failure, including TLS validation failure, returns 502. `node --test tests/*.test.mjs` covers submissions on managed runtimes, upstream failures, and probes without side effects.
