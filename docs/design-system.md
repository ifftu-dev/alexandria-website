# Design system

Status: live
Updated: 2026-12-04

Type, layout values, pages and components of the marketing site. The code is the reference; this explains the choices behind it.

## Typography

Three site families, all self-hosted at the Latin subset in `assets/css/main.css`. They are **not** loaded from Google Fonts: the site loads no third-party font CDN (Plausible is the only third-party origin). The home page app preview also carries Latin subsets of Inter and JetBrains Mono (`assets/fonts/inter-latin.woff2` and `jetbrains-mono-latin.woff2`), named separately so a visitor's local copy cannot stand in for a different cut and fetched only on pages that render the replica.

| Role | Face | Notes |
| :--- | :--- | :--- |
| Display — h1, section headings, stat figures | Newsreader, weight 300 | At 700 a display-size serif reads as a masthead rather than an argument |
| Body, UI | Public Sans | 21 KB lighter than the Inter it replaced |
| Eyebrows, footnotes, code, data values | IBM Plex Mono | The eyebrow is the one place the mono carries meaning: it marks a label so it stops competing with the serif heading under it |

Both site faces have metric-matched local fallbacks (Georgia on macOS/Windows, Liberation/Noto/DejaVu Serif on Linux and Android for Newsreader, with separate roman and italic metrics; Arial for Public Sans) so any fallback stays close in size. Newsreader uses `font-display: block` and `app.vue` preloads both normal and italic faces (27 KB + 18 KB) so headings paint directly in Newsreader 300 without flashing or getting stuck on a heavier fallback serif, and without re-wrapping the hero.

### The design values live in one place

Section headings, sub-headings and cards are defined once in `assets/css/main.css`. Pages
had drifted to nine `.p-sub` variants and section headings ranging from 24px to 46px, which
is invisible on any single page and obvious the moment you move between two.

```
section heading   clamp(30px, 4vw, 46px), weight 300, display serif
sub-heading       15px / 1.7 / 68ch
card              14px radius, 20px padding   (.card-compact for label-and-value cards)
card heading      15.5px
card body         14px / 1.65
```

Override the measure when a column genuinely differs. Do not re-declare the rest.

## Pages

The site is built around one thesis — **learning became free, recognition did not** — and
every page is a facet of it. It used to lead with mechanism (offline, on-device, own your
credentials), which answers a question the reader has not been asked yet.

| Route | What it is |
| :--- | :--- |
| **/** | The thesis, the app preview, the evidence band, the problem, how it works, the free-forever structure, who pays, and what is *not* built yet |
| **/why-recognition** | The evidence page. Sections `01`–`06` plus a sources appendix. Section 06, "What we do not know", names the two claims that could sink the project |
| **/technology** | How identity, sync, integrity, plugins, the skill graph and platforms work — named precisely enough to argue with |
| **/learners** | Free, portable, offline; what it costs and what it does not |
| **/cloud** | Alexandria Cloud (proprietary, commercial): interactive console preview, hiring (`#hiring`), learning programs (`#learning-programs`), public programs (`#public-programs`), and the pilot inquiry form (`#pilot`) |
| **/verify** | A **working** verifier: the app's reference verifier compiled to WebAssembly. Open a share link, drop a share file or paste a credential, and it shows Valid, Not valid or Can't confirm yet in the wording of protocol specification §14.12c — no upload, no account. Its sample (`public/sample-share.json`) is the app's bundle vector `01-signed-lists-clear`, signed with a published test key |
| **/trust** | Security and compliance posture, dated |
| **/plugins** | Index of the app’s built-in plugins. Built from the `plugin-index.json` on the newest app release that has one, falling back to `data/plugin-index.json` (`modules/plugin-index.ts`, `utils/pluginIndex.ts`) |
| **/privacy** | Plain-language policy. **Not reviewed by a lawyer** |
| **/blog**, **/blog/[slug]** | Posts from `content/blog/*.md`, inlined at build time |
| **error.vue** | Root-level error page; fires a `404` goal on 404 responses |

`/developers` (and `/developers/*`) 301s to `/technology`; the redirect lives in `public/_redirects`, which must stay ahead of the catch-all Nitro appends to it.

Every page states what is not built. That is a positioning choice, not placeholder copy —
"Built, shipped, and unproven" and "Pre-launch · the workflow is built for local evaluation
and is not yet operating for a customer" are meant to be there.

## Components

| Component | What it is |
| :--- | :--- |
| `PreviewWindow.vue` | Shared inline/full-view preview frame for app replicas. Inline, it never scrolls (desktop layout scaled by stepped CSS `zoom` with container queries, faded at the bottom; one button on phones). "Open full view" teleports the same instance into a fullscreen dialog capped at 1,440px where content scrolls and phones get the app's own mobile layout |
| `AppReplica.vue` | Interactive recreation of the Alexandria app shell (`components/app-replica/`), built from the app's own tokens and screens inside `PreviewWindow`: Home, Discussions, Community governance trust anchors, Skills & Credentials (credentials, skill atlas graph, browse, share and selective disclosure modals), Goals, Live Tutoring (lobby and session) and Classrooms. Off-screen views lazy-load so the prerendered home HTML stays lean. The signed-in learner cycles through twenty-two names — rural Indian, Bengali and Odia ones among them, since that is who the app is for — so no one place reads as the default; reduced motion keeps the rotation and cuts the slide |
| `CloudConsolePreview.vue` | Interactive recreation of the Alexandria Cloud console (`components/cloud-console/`), mounted in `PreviewWindow` in light and dark modes: Hiring, Today, Talent, Assessments, Integrity, People, Governance and Operations (including Bulk verification) |
| `SkillGraph.vue` | The app's compact sidebar skill graph matching `SidebarSkillGraph.vue`, with the same status colors and Bloom-scaled node radii |
| `CommandPalette.vue` | Keyboard-driven (`/` or `⌘K`) search palette reaching every top-level page and `/cloud` section; stands aside while another modal dialog holds the page |
| `MeshGradient.vue` | Animated gradient behind every hero and CTA band. Time-based, so drift is identical at 60 Hz and 120 Hz; pauses off-screen; static under `prefers-reduced-motion` |
| `VerdictBlock.vue`, `VerdictDetails.vue` | One credential's verdict on `/verify` and its collapsed details. The words come from `utils/verdict.ts`; the verdict's color follows the decision alone, and a self-reported line takes the caution color (`--color-warn`) without changing it |
| `VerifierUnavailable.vue` | Shown on `/verify` in place of a verdict when the page could not load its checker: one sentence and three ways forward (reload, the verifier file you keep, the app). Not a verdict, so it takes no verdict color or symbol; it uses the shared card surface (`.card-surface`) and stacks its buttons full width on phones |
| "Checked by" (in `VerdictDetails.vue`) | The last line of a verdict's Details: verifier version, the first 12 characters of the commit and of the file list's SHA-256, with "Show full" for the whole hash (`utils/checkedBy.ts`). Plain body text with the values in IBM Plex Mono, like the other Details values |
| `StatusChip.vue` | One label for how real a thing is — `alpha` / `building` / `planned` / `sample`. Used wherever a capability, price or demo is described, because mixing shipped features with roadmap items makes the credible parts inherit the doubt of the speculative ones |
| `EnquiryForm.vue` | Pilot and partnership inquiries on `/cloud`. Posts to `/api/pilot` or `/api/partner` — deliberately *not* the learner waiting list, so a hiring or program lead never lands in a campaign written for someone waiting on a build |
| `EarlyAccessForm.vue` | Waiting-list form — address, role, platforms. Role and platform controls stay collapsed until the email field is touched, so the fast path is unchanged |
| `WaitlistModal.vue` | The form in a native `<dialog>`. Rendered once from the layout; the nav, drawer, footer, hero and CTA band all open this one instance through `useWaitlist` |
| `ui/ThemeToggle.vue` | Light / dark / system |

`usePlatform` answers "which OS and CPU is this?" from the user agent alone. `useDownload`
shares it rather than duplicating the detection, and the waiting-list form uses it
directly — pulling in `useDownload` there meant fetching every GitHub release (25 KB of
third-party JSON, plus DNS and TLS) to render one string.

## Social cards and icons

`python3 scripts/generate-og.py` renders one card per route with headless Chrome
and writes JPEGs to `public/og/` — run it after changing headline copy or the
palette. It reuses the site's own values rather than approximating them: the base
color and blob palettes come from `MeshGradient.vue`, the positions are its
`SEEDS`, the mark is the nav's SVG, and the type is the same self-hosted
Newsreader and Public Sans.

JPEG rather than PNG on purpose: these are flat gradients, which PNG stores
badly, and WhatsApp declines to fetch previews much beyond 300 KB.

### Light and dark, and what that actually means

The generator produces **two sets** — `home.jpg` and `home-light.jpg`, and so on
for every route with a card (eleven today). It is worth being exact about what the pair buys, because
it is easy to assume more:

> **Open Graph has no mechanism for color scheme.** Slack, LinkedIn, X, iMessage
> and every other unfurler fetches one image on the server, with no browser and
> no `prefers-color-scheme` to consult. There is no media query, no `<picture>`,
> and no second URL it will consider.

So `og:image` points at the **dark** card, which matches the site's hero. The
light set exists for the places a theme-aware asset genuinely works — a
light-background deck, a README, documentation — and so the pair stays in step
when the copy changes.

The asset that *does* follow the reader's setting is **`public/icon.svg`**, which
carries its own `prefers-color-scheme` media query and is declared ahead of the
raster icons in `nuxt.config.ts`. A browser takes the first favicon format it
understands, so the theme-aware mark wins wherever SVG icons are supported and
the PNG/ICO files remain the fallback. `theme-color` is likewise declared per
scheme.

Every route sets its own `og:image`; before this they silently inherited the
homepage card.
