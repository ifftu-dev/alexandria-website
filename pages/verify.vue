<script setup lang="ts">
/**
 * The claim "anyone can check a credential without asking us", made executable.
 *
 * The page runs the reference verifier, the same Rust library the app and the
 * CLI use, compiled to WebAssembly (composables/useVerifierModule.ts), on a
 * share link, a share file or a bare credential. It shows the three verdicts in
 * the wording every surface shares (utils/verdict.ts). Nothing is uploaded and
 * no status list is fetched: a share file carries its issuer’s signed lists.
 * The one request to another origin is the organization lookup
 * (utils/credentialCheck.ts).
 *
 * The verifier runs only when its files match the hashes built into the page;
 * otherwise the page gives no answer and offers other ways to check
 * (components/VerifierUnavailable.vue). Under each verdict's Details, “Checked
 * by” names the build (utils/checkedBy.ts).
 *
 * The verifier, the file-list hash and the sample come from utils/verifySource.ts:
 * this origin on the site, the file itself in the verifier file you keep
 * (verify-site/kept/).
 */
import { SHARE_FRAGMENT_SCRIPT, takeShareFragment } from '~/utils/shareFragment'
import { checkedBy } from '~/utils/checkedBy'
import type { CheckedBy } from '~/utils/checkedBy'
import { checkCredential } from '~/utils/credentialCheck'
import type { CheckResult } from '~/utils/credentialCheck'
import { verdictCounts } from '~/utils/verdict'
import { VERIFIER_BUILD } from '~/utils/verifierBuild'
import { VERIFY_DOCS } from '~/utils/verifyDocs'
import { verifySource } from '~/utils/verifySource'

definePageMeta({ layout: 'landing' })

const DESCRIPTION = 'Check an Alexandria credential in your browser with the reference verifier: open a share link, drop a share file or paste a credential. No account, and nothing is sent to this site.'

// The verifier's origin when the build sets ALEXANDRIA_VERIFY_ORIGIN, else
// this site (scripts/site-target.mjs, verifyPageUrl).
const { verifyUrl } = useRuntimeConfig().public

useHead({
  title: 'Verify a credential — Alexandria',
  meta: [
    { name: 'description', content: DESCRIPTION },
    { property: 'og:title', content: 'Verify a credential — Alexandria' },
    { property: 'og:description', content: DESCRIPTION },
    { property: 'og:url', content: verifyUrl },
    { property: 'og:image', content: 'https://alexandria.ifftu.dev/og/verify.jpg' },
    { property: 'og:image:alt', content: 'Verify — check an Alexandria credential yourself, in your browser.' },
    { name: 'twitter:image', content: 'https://alexandria.ifftu.dev/og/verify.jpg' },
    { name: 'twitter:image:alt', content: 'Verify — check an Alexandria credential yourself, in your browser.' },
    { name: 'twitter:title', content: 'Verify a credential — Alexandria' },
    { name: 'twitter:description', content: DESCRIPTION },
  ],
  link: [{ rel: 'canonical', href: verifyUrl }],
  // Read a share link's fragment and clear it from the address before any
  // other script runs (utils/shareFragment.ts).
  script: [{ key: 'share-fragment', tagPriority: 'critical', innerHTML: SHARE_FRAGMENT_SCRIPT }],
})

type Source = 'link' | 'file' | 'text' | 'sample' | 'altered'
const SOURCE_LINE: Record<Source, string> = {
  link: 'From the share link you opened. Its contents are no longer in the address bar.',
  file: 'From the file you opened.',
  text: 'From what you pasted.',
  sample: 'From the sample share file.',
  altered: 'From the box, with one claim changed.',
}

/** A check's outcome, or `unloaded` when the verifier could not be loaded as built. */
type PageResult = (CheckResult | { ok: false, unloaded: true }) & { source: Source }

const input = ref('')
const result = ref<PageResult | null>(null)
const build = ref<CheckedBy | null>(VERIFIER_BUILD ? checkedBy(VERIFIER_BUILD, null) : null)
const busy = ref(false)
const dragging = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
let latest = 0

async function check(text: string, source: Source) {
  if (!text.trim()) return
  const run = ++latest
  busy.value = true
  result.value = null
  let checked: CheckResult | { ok: false, unloaded: true }
  try {
    const verifier = await loadVerifier()
    checked = await checkCredential(text, { verifier, fetch: (url, init) => fetch(url, init) })
  }
  catch (error) {
    console.error(error)
    checked = { ok: false, unloaded: true }
  }
  if (run !== latest) return
  result.value = { ...checked, source }
  busy.value = false
}

function loadVerifier() {
  return verifySource.loadVerifier()
}

const views = computed(() => (result.value?.ok ? result.value.views : []))
const counts = computed(() => verdictCounts(views.value))

function onHashChange() {
  const fragment = takeShareFragment()
  if (fragment) void check(fragment, 'link')
}

onMounted(() => {
  window.addEventListener('hashchange', onHashChange)
  if (VERIFIER_BUILD) {
    const stamp = VERIFIER_BUILD
    void verifySource.listHash().then((hash) => {
      if (hash) build.value = checkedBy(stamp, hash)
    })
  }
  const fragment = takeShareFragment()
  if (fragment) void check(fragment, 'link')
  // Start fetching the module now, so the first check does not wait for it.
  else loadVerifier().catch(() => { /* reported when a check runs */ })
})
onBeforeUnmount(() => window.removeEventListener('hashchange', onHashChange))

/**
 * The sample is a copy of the `bundle` in the app repository's
 * `crates/alexandria-verify/tests/vectors/bundles/01-signed-lists-clear.json`:
 * a share file holding one credential and its issuer's revocation and
 * suspension lists, all signed with a test key published with the vectors.
 */
async function loadSample() {
  input.value = JSON.stringify(await verifySource.sample(), null, 2)
  await check(input.value, 'sample')
}

/** Change one claim in what is loaded, to show the check has teeth. */
async function tamper() {
  let doc: unknown
  try { doc = JSON.parse(input.value) }
  catch { return }
  if (typeof doc !== 'object' || doc === null) return
  const record = doc as { credentials?: unknown, credentialSubject?: unknown }
  const target = Array.isArray(record.credentials) ? record.credentials[0] as { credentialSubject?: unknown } | undefined : record
  const subject = target?.credentialSubject
  if (typeof subject !== 'object' || subject === null) return
  const s = subject as Record<string, unknown>
  s.level = s.level === 5 ? 4 : 5
  input.value = JSON.stringify(doc, null, 2)
  await check(input.value, 'altered')
}

async function readFile(file: File | undefined) {
  if (!file) return
  input.value = await file.text()
  await check(input.value, 'file')
}

async function onDrop(event: DragEvent) {
  dragging.value = false
  await readFile(event.dataTransfer?.files?.[0])
}

async function onPick(event: Event) {
  const picker = event.target as HTMLInputElement
  await readFile(picker.files?.[0])
  picker.value = ''
}
</script>

<template>
  <div class="page-accent">
    <section class="hero hero-page">
      <MeshGradient />
      <div class="hero-scrim" />
      <div class="pad hero-inner hero-centered">
        <p class="eyebrow hero-eyebrow">Verify</p>
        <h1>Check a credential yourself.</h1>
        <p class="hero-lede">
          Open a share link, drop a share file or paste a credential. This page runs the same
          verifier as the Alexandria app, in your browser, and tells you whether you can rely on it.
        </p>
      </div>
    </section>

    <section class="section pad">
      <div class="v-grid">
        <div>
          <div class="v-head">
            <h2 class="v-col-h">The credential</h2>
            <StatusChip state="alpha" label="Working now" />
          </div>

          <div
            class="v-drop"
            :class="{ on: dragging }"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
          >
            <label class="sr-only" for="vc-input">Share link, share file or credential</label>
            <textarea
              id="vc-input"
              v-model="input"
              spellcheck="false"
              autocomplete="off"
              placeholder="Paste a share link, a share file or a credential here, or drop the file."
            />
          </div>

          <p class="v-note v-privacy">
            The credential is checked in your browser. Nothing you open, drop or paste here is sent
            to this site. When a credential names an organization, the page asks a public DNS
            resolver (Cloudflare) for that organization’s domain record. The resolver learns the
            domain, not the credential or who holds it.
          </p>

          <div class="v-actions">
            <button type="button" class="btn" :disabled="busy || !input.trim()" @click="check(input, 'text')">
              {{ busy ? 'Checking…' : 'Verify' }}
            </button>
            <button type="button" class="btn-ghost btn-solid" @click="fileInput?.click()">Open a file</button>
            <input ref="fileInput" class="sr-only" type="file" accept=".json,application/json" tabindex="-1" aria-hidden="true" @change="onPick">
            <button type="button" class="btn-ghost btn-solid" @click="loadSample">Load a sample</button>
            <button v-if="input.trim()" type="button" class="btn-ghost btn-solid" @click="tamper">
              Alter it
            </button>
          </div>
          <p class="v-note">
            The sample is a share file signed with a published test key. Altering it changes one
            claim, and the signature no longer matches.
          </p>
        </div>

        <div aria-live="polite">
          <div class="v-head">
            <h2 class="v-col-h">Result</h2>
          </div>

          <div v-if="busy" class="v-empty">
            <p>Checking…</p>
          </div>

          <div v-else-if="!result" class="v-empty">
            <p>Nothing checked yet.</p>
            <p class="v-note">Load the sample if you don’t have a credential on hand.</p>
          </div>

          <VerifierUnavailable v-else-if="'unloaded' in result" />

          <div v-else-if="!result.ok" class="v-empty v-refused">
            <p>{{ result.message }}</p>
          </div>

          <template v-else>
            <p class="v-source">{{ SOURCE_LINE[result.source] }}</p>

            <div v-if="views.length === 0" class="v-empty">
              <p>This holds no credentials.</p>
            </div>

            <VerdictBlock v-else-if="views.length === 1" :view="views[0]!" :checked-by="build" />

            <template v-else>
              <dl class="v-counts" :aria-label="`${views.length} credentials`">
                <div class="valid"><dt>Valid</dt><dd>{{ counts.valid }}</dd></div>
                <div class="cannot-confirm"><dt>Can’t confirm yet</dt><dd>{{ counts.cannotConfirm }}</dd></div>
                <div class="not-valid"><dt>Not valid</dt><dd>{{ counts.notValid }}</dd></div>
              </dl>
              <ol class="v-rows">
                <li v-for="(view, i) in views" :key="i">
                  <VerdictBlock :view="view" :label="`Credential ${i + 1}`" row :checked-by="build" />
                </li>
              </ol>
            </template>

            <p v-if="result.lookups.length" class="v-note">
              Asked the DNS resolver for {{ result.lookups.join(', ') }}.
            </p>
          </template>
        </div>
      </div>

      <div class="v-explain">
        <h2 class="h-sec">What this checks</h2>
        <ol class="v-steps">
          <li>
            <b>Who signed it, and that nothing changed since.</b>
            An Alexandria issuer is a <span class="mono">did:key</span>, which carries its own public
            key, so there is no key server to ask. The signature covers every field: change one value
            and it no longer matches.
          </li>
          <li>
            <b>Whether the issuer still stands behind it.</b>
            A share link or share file carries the issuer’s revocation and suspension lists, signed by
            the issuer. The page checks each list is the issuer’s, then reads the credential’s entry.
            A bare credential carries no lists, so the answer for one that names them is
            “Can’t confirm yet”, never “Valid”.
          </li>
          <li>
            <b>Who stands behind it.</b>
            A credential may name an organization. The page names it only when the organization’s
            own domain lists the signing key; otherwise it shows the key. A self-reported credential
            says so.
          </li>
        </ol>
        <p class="v-note">
          <b>This is the reference verifier.</b> The app, its command-line tool and this page run the
          same library (<span class="mono">alexandria-verify</span>, MIT OR Apache-2.0), so they give the
          same answer for the same file. The page cannot tell who holds a credential: confirm the
          person by your own means.
        </p>
        <p class="v-note">
          <b>Chain anchors are not checked here.</b> This page does not query Cardano to confirm an
          anchor. A valid credential tells you who signed it and that they still stand behind it; it
          does not establish assessment quality or recognition by an institution.
        </p>
        <p class="v-note">
          See <NuxtLink to="/technology" class="plausible-event-name=Nav-Technology">the credential format and how it is signed</NuxtLink> if you would rather
          read the implementation than trust this page.
        </p>
        <p class="v-note">
          <a :href="VERIFY_DOCS.withoutSite" rel="noopener">Check without this website</a>: keep the
          verifier as one file on your own computer, or use the Alexandria app.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.v-grid { display: grid; gap: 26px; }
@media (min-width: 900px) { .v-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; } }

.v-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
/* Column labels, not section headings — "What this checks" below is the
   real heading on this page and takes the site-wide .h-sec. */
.v-col-h { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: -0.01em; }

.v-drop {
  border: 1px dashed rgb(var(--color-border));
  border-radius: 14px;
  padding: 4px;
  transition: border-color 150ms ease, background 150ms ease;
}
.v-drop.on { border-color: rgb(var(--color-primary)); background: rgb(var(--color-primary) / 0.05); }
.v-drop textarea {
  width: 100%;
  min-height: 220px;
  resize: vertical;
  border: 0;
  outline: none;
  background: transparent;
  color: rgb(var(--color-foreground));
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
  padding: 12px;
}

.v-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }

.v-note { margin: 10px 0 0; font-size: 12.5px; line-height: 1.6; color: rgb(var(--color-muted-foreground)); overflow-wrap: anywhere; }
.v-note a { color: rgb(var(--color-primary)); }

.v-empty {
  border: 1px solid rgb(var(--color-border));
  border-radius: 14px;
  padding: 20px;
  background: rgb(var(--color-card));
}
.v-empty p { margin: 0; font-size: 14px; color: rgb(var(--color-muted-foreground)); }
.v-empty .v-note { margin-top: 8px; font-size: 12.5px; }
.v-refused p { color: rgb(var(--color-foreground)); }

.v-source { margin: 0 0 10px; font-size: 12.5px; color: rgb(var(--color-muted-foreground)); }

.v-counts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0 0 12px; }
.v-counts > div {
  border: 1px solid rgb(var(--color-border));
  border-radius: 12px;
  padding: 10px 12px;
  background: rgb(var(--color-card));
}
.v-counts dt { font-size: 12px; font-weight: 600; color: rgb(var(--color-muted-foreground)); }
.v-counts dd { margin: 2px 0 0; font-family: var(--font-display); font-size: 26px; font-weight: 300; line-height: 1.1; }
.v-counts .valid dd { color: rgb(var(--color-ok)); }
.v-counts .cannot-confirm dd { color: rgb(var(--color-warn)); }
.v-counts .not-valid dd { color: rgb(var(--color-no)); }

.v-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }

.v-explain { margin-top: 42px; max-width: 74ch; }
.v-steps { list-style: revert; margin: 12px 0 0; padding-inline-start: 20px; display: grid; gap: 12px; }
.v-steps li { font-size: 14px; line-height: 1.65; color: rgb(var(--color-muted-foreground)); }
.v-steps b { color: rgb(var(--color-foreground)); font-weight: 600; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}
</style>
