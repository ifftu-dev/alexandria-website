<script setup lang="ts">
// Replicates the app's Community page: /community redirects to /community/import,
// src/pages/governance/ImportGenesis.vue. The default network's governance card starts in the
// "Available for this profile" state (an older profile); "Accept this default trust anchor"
// pins it in local state. A typed genesis locator gets the app's own checks (the parser's error
// messages, then the locator facts and normalized locator); retrieving it would fetch from the
// network, so that step says so. The genesis shown is the app's bundled default genesis.
// Deliberate differences: no loading spinners (every step is instant here) and the QR code is a
// decorative pattern, not an encoding of the locator.
const { say } = useAppReplica()

const GENESIS_JSON = "{\"acceptances\":[{\"consensus_signature_hex\":\"0286d483434ac1f9cd3292e7bb61ec82c9bf36911d6b775f80928bf5694985ffd9d6aad9aa1fb427909ed82f378a733f5d221f7fab4cc7ace7d55138a8be9a0b\",\"governance_signature_hex\":\"733a5097a6537591e81c089fbc79099c0f19ca89a92adc56daf2289107ecde391ff215b144c63be68537f5c80d61077b3d9d92eaca9bfc5606a908daac6efd05\",\"identity_signature_hex\":\"bf9115ab6926fcd234336e4642b9ad53cffedd4cea46465f93be7c25a99fcca26712ff75e8d58364ca022eac164c5ac60577e7ef834abcebcf7399d5b2be3204\",\"member_id\":\"did:key:z6MkkrbPizh8bGZS49CyJMvWdhGWnfx3sbcpsJpNzhExnZb3\"},{\"consensus_signature_hex\":\"1db13ab245e4d60d31c211ce0b6a9bc15d06fbb8f4532c14306a8ff685c2c97f765c5430557a67ce6d41175c7b1fc5b1f52e499046380f7a05f402fdc8d0f10f\",\"governance_signature_hex\":\"785666b3381aaca3fc847aebba86ff0cf25f76b2af91065ec5213493f1b28f2f05abfb9ff30e20f238cf16a0c1cb773cb8bb0c1bec5aa3262c6f5621f1cce80d\",\"identity_signature_hex\":\"202303c52f3fba6ea59b3ad009f58895796e02ad189d5480a339e36f555f88dbeec503d28fe3911ce2c259beb2b6b35b3a5f4c81283a109fe55a8b181fb17603\",\"member_id\":\"did:key:z6MkmSRNnQHEGX4xGJC7zUFKC5Mu9Q7NDYZ3WJwQ9iY7mGGr\"},{\"consensus_signature_hex\":\"443e6da1ae3f8097b87d9da7c7d96ed00ccfc9cdccbcb39e948f429ac1e401936911a1e5b723504007c0bc537926444a31f439a429902583f09a7cc030a75d00\",\"governance_signature_hex\":\"fa12285e3be6ce40c2396c72e0b3fe75b6ea0c861cc90165b30959f11fe4f41fafdf8464b859874635a64feb5b842d1186744d17bcf17d65a47e7bddeadd0a03\",\"identity_signature_hex\":\"d2bda9ee33fe879c6d6ba41d850d9bc46210a2b41432a3c96f22064437789370e43d9909792891d1b019638b3048f77c4ce2a98c72f9117122f4f66e2bf81203\",\"member_id\":\"did:key:z6MknaXWbXs11PwiJYPNEeALaHA7rHTVjRiRSz8L73T7Xssu\"},{\"consensus_signature_hex\":\"1eebc6434219c31155a7fd5a8be7a99583b208d9d2c538ca3d7783f1763b786dc38afdd67e8d5f45baf2f9847ed30931cefc46bbffda3218f6a4587c85c3e503\",\"governance_signature_hex\":\"7bafba022ae593acb21b522515c8037595b911a20d3e2d0d1cc396fa233c8a877723f5c8d7fd5e1b26ffe0e96458e13f019a105bf098dbc9cb3a2f9470bd0c08\",\"identity_signature_hex\":\"c29eef55a2fe4c7c5edbb5adf54f4450038ba2be8dcb2814d7a25247de89fb9ef48a026b95a3ae444c9fa225729703e38e2eaff94b3f1107a4b0bc3bf827e60e\",\"member_id\":\"did:key:z6MkoDC5yQH85A6dfgiD8DMi6hetzSyhbSuNMt8pt5GE3y5h\"},{\"consensus_signature_hex\":\"0dc71408b3ba094c269d5f2e1f85fd4ced99721b35f872cc2f0744cd846666af5efb56da5d70490958bc8807a5bcc8fbb585f920e9f2025c7714d3e85e0f4409\",\"governance_signature_hex\":\"28a50b410852a517f37ed6802b1bd2490976500a4f804f1470c292715f9dfc105d401887b6fed154f4f631225fecbf3ece3e9e67e32b3d60b1f1e7925fa17b0f\",\"identity_signature_hex\":\"cdb99a0080469aac5f45d170f0e63609d77545a52233dca82c4d4c60edb44506e1a192840bb9c358b48ec8640d987ce2741b133edb41bcf507cd51a30530ea03\",\"member_id\":\"did:key:z6Mkp91XzcP6Uriw48TM7i1oBpUJmgGnuEct1zdJkXKFGSRx\"},{\"consensus_signature_hex\":\"55794fd0fa7fe6643ea847541ab55c16f0c36ac1009ba0b1d1fdd1efdad7c6c770a1c55f95a470fc04dd09054b8d9a32433c1714cfef7dab9252ddf574062a03\",\"governance_signature_hex\":\"5a889de517b0a8ac275e03d264e5c3c23cc4a997dd90faaf69f2b8fa5d4c9ec3407ae742a615dc0e162418780c6e2ff5e87b86c0b6df07e5359b66ae6b8f020a\",\"identity_signature_hex\":\"ab04fd264a621a07402ff95d6aa746ded3e540a8335f7e48ddf9e2df5befe16527f14925cb255250a29b9e01e11c244312c25841f2b632d0c902a13420c44a0b\",\"member_id\":\"did:key:z6MktAPpQnVnujzpD9JuDqSnEFBA4hsU81JHPUMx991zXE2p\"},{\"consensus_signature_hex\":\"5a9e617b9cd4c4588f64f1c825e28e7e960ac2cec23a516edc16273b5bb1aea90dc34bf14d6b54e5d7901aa6ba3039d2d4fdd014a4ade11160425334fd6c7a03\",\"governance_signature_hex\":\"9463df9e91df12ec322517822a2f328d432f8ba191ffc2fc217906f34f05a37a3ae615b7a40bb3959a99e1c1b6d9dbed8f74fbc46d6300c0d75abd859f6a240d\",\"identity_signature_hex\":\"ebe0f37b3eca76780e063010ee1a74757ebcfb3fe88d5e58169363ba0a67e6be86cf136219b79300131922802b97c80bdb12c6f907a6eb3b8435bc9f39fdd004\",\"member_id\":\"did:key:z6MkurN1UbTMvtLz5E1jNPAtfX93Dmm7r4gnpr4nP34hfmry\"}],\"core\":{\"activation\":{\"activation_time_unix\":1790956465,\"cometbft_chain_id\":\"alexandria-preprod-demo-1\",\"initial_epoch\":0,\"initial_height\":1},\"genesis_version\":1,\"members\":[{\"consensus_public_key_hex\":\"3cad58a4beecb6c61891a247b54f46ef5dae9ff5f6e582b236e2d7ab165701ba\",\"governance_public_key_hex\":\"cf01215c199bdb1d531d31488bea29123faa7a5a0f456fad7cb3bc45be3356c4\",\"identity_public_key_hex\":\"5f205b2549a778eec9cbfd1507ffbd1781544d4e195cc90e8f6bbfe9b9221c4e\",\"member_id\":\"did:key:z6MkkrbPizh8bGZS49CyJMvWdhGWnfx3sbcpsJpNzhExnZb3\"},{\"consensus_public_key_hex\":\"4d734174f6a5b80c24425bbf0135ab370d5471466f0349af0e98e25632751dc0\",\"governance_public_key_hex\":\"75d400f0b83e483488661ce3dc5bacf092bbb902daf094a8751683b5b5b2345e\",\"identity_public_key_hex\":\"67cac73584ccf0e9b5a41af6cc26206c17d1c2dad5156deb68b256e56ed74793\",\"member_id\":\"did:key:z6MkmSRNnQHEGX4xGJC7zUFKC5Mu9Q7NDYZ3WJwQ9iY7mGGr\"},{\"consensus_public_key_hex\":\"5be58e55c0b3931f981887ea9461d2784b9ae7e101cc4a657c77e254a584e6d6\",\"governance_public_key_hex\":\"693448f09c8e3e5e2df22d0e870d11045b054873a69e49cfee90837fde206a30\",\"identity_public_key_hex\":\"78ba0c4f69307043a631f4770d340a0969cb7461a1a5c1d28adc192a37ee8e60\",\"member_id\":\"did:key:z6MknaXWbXs11PwiJYPNEeALaHA7rHTVjRiRSz8L73T7Xssu\"},{\"consensus_public_key_hex\":\"86090cf11fb200b535566fb4c864425495af0206065ed1e3fe101a8937bc61bc\",\"governance_public_key_hex\":\"97ad9094ef30845a79e5198d495da5f43cc3f7d0d8e3cdff31b9f5e7f0da327e\",\"identity_public_key_hex\":\"821e931b1c3885d0a83737b7ceda37bd2188516cfb0458cde448bcac388a14f0\",\"member_id\":\"did:key:z6MkoDC5yQH85A6dfgiD8DMi6hetzSyhbSuNMt8pt5GE3y5h\"},{\"consensus_public_key_hex\":\"12b2d7eb2c3560ed61cccb62eb460a95aaeee038bf7e5870556b30bbfbd3d6ca\",\"governance_public_key_hex\":\"b12f1102e71d056d6b46ff209619e32da85350a506522ff3e975479e52cf042a\",\"identity_public_key_hex\":\"8fe80202dd54e24e83717c39f9d0c736865539ce3375704d6667ebd49d96fea3\",\"member_id\":\"did:key:z6Mkp91XzcP6Uriw48TM7i1oBpUJmgGnuEct1zdJkXKFGSRx\"},{\"consensus_public_key_hex\":\"8470e18f41aba3a9d0a7ddf1f39f975f0a84a30b1e0062168a2e0857987dd74a\",\"governance_public_key_hex\":\"038b20226f3eef5421d8ea2a3b418255b4b8311067e0ec8fb32e9bbe3631f3a4\",\"identity_public_key_hex\":\"cbb1882a2f99256497bec042473a39f932669b791ad516c9227201c05a46057d\",\"member_id\":\"did:key:z6MktAPpQnVnujzpD9JuDqSnEFBA4hsU81JHPUMx991zXE2p\"},{\"consensus_public_key_hex\":\"d54b6f472ea1bcf1f89b9e1b3259287efe5ee3f78440d7a5aef24c98c997f993\",\"governance_public_key_hex\":\"5de383c1182f9a17e933bf3ef75472e3712ea1ce2091c93f9cba70ad8ef10eb7\",\"identity_public_key_hex\":\"e4ca67cedb28d819c855718498884ecd1bef81ca560befa7936ab3336439f552\",\"member_id\":\"did:key:z6MkurN1UbTMvtLz5E1jNPAtfX93Dmm7r4gnpr4nP34hfmry\"}],\"name\":\"Alexandria preprod \u2014 temporary single-operator demo governance\",\"protocol_version\":1,\"qualification_policy\":{\"accepted_assessment_evidence\":[\"assessment-credential\"],\"accepted_issuers\":[\"did:key:z6MkrgAA1UeVKMFvnerXN4S4Z1cTnzY31Adih31whBp9KY5U\"],\"policy_version\":\"demo-1\"},\"rules\":{\"committee_size\":7,\"minimum_turnout_count\":1,\"outcome_threshold\":5,\"proposal_approval_denominator\":3,\"proposal_approval_numerator\":2,\"receipt_threshold\":5,\"rules_version\":\"demo-1\"},\"scope\":{\"scope_id\":\"preprod\",\"scope_type\":\"network\"}}}"
const DEFAULT = {
  name: 'Alexandria preprod — temporary single-operator demo governance',
  dao_id: 'af785f1d14788f2d43c8ce8e29c15cd82c4c4cd0e3f56d1646df0dd116e0b671',
  envelope_hash: '44961c11e052776f04f8b851b3a69a5a039b433690fd6fbd59bf4aa18cd23f3e',
}
const pretty = JSON.stringify(JSON.parse(GENESIS_JSON), null, 2)
const pinned = ref(false)

const LOCATOR_ERRORS = {
  tooLarge: 'governance genesis locator exceeds the 2048-byte limit',
  url: 'governance genesis locator URL is malformed or unsupported',
  query: 'governance genesis locator contains an unsupported or duplicate field',
  digest: 'governance genesis locator contains an invalid DAO id or content hash',
  locations: 'governance genesis locator requires between 2 and 8 content-addressed locations on distinct public origins',
}
const isDigest = (value: string) => /^[0-9a-f]{64}$/.test(value)
/** The checks of the app's GovernanceGenesisLocator::parse, without the network. Throws the backend's message. */
function reviewLocator(encoded: string) {
  if (new TextEncoder().encode(encoded).length > 2048) throw LOCATOR_ERRORS.tooLarge
  if (encoded.trim() !== encoded) throw LOCATOR_ERRORS.url
  let url: URL
  try { url = new URL(encoded) } catch { throw LOCATOR_ERRORS.url }
  if (url.username || url.password || url.hash || encoded.includes('#') || url.port) throw LOCATOR_ERRORS.url
  const segments = url.pathname.split('/').filter(Boolean)
  let daoId = ''
  if (url.protocol === 'alexandria:' && url.hostname === 'governance' && segments.length === 2 && segments[0] === 'genesis' && url.pathname === `/genesis/${segments[1]}`) daoId = segments[1]!
  else if (url.protocol === 'https:' && url.hostname === 'alexandria.ifftu.dev' && segments.length === 3 && segments[0] === 'governance' && segments[1] === 'genesis' && url.pathname === `/governance/genesis/${segments[2]}`) daoId = segments[2]!
  else throw LOCATOR_ERRORS.url
  if (!isDigest(daoId)) throw LOCATOR_ERRORS.digest
  let content: string | undefined
  const locations: string[] = []
  for (const [key, value] of url.searchParams) {
    if (key === 'content' && content === undefined) content = value
    else if (key === 'source') locations.push(value)
    else throw LOCATOR_ERRORS.query
  }
  if (content === undefined) throw LOCATOR_ERRORS.query
  if (!isDigest(content)) throw LOCATOR_ERRORS.digest
  if (locations.length < 2 || locations.length > 8) throw LOCATOR_ERRORS.locations
  const origins = new Set<string>()
  const canonical = locations.map((location) => {
    if (!location || location.length > 1024) throw LOCATOR_ERRORS.locations
    if (location === `iroh://${content}`) { if (origins.has('iroh://')) throw LOCATOR_ERRORS.locations; origins.add('iroh://'); return location }
    let source: URL
    try { source = new URL(location) } catch { throw LOCATOR_ERRORS.locations }
    if (source.protocol !== 'https:' || source.hash !== `#blake3=${content}` || source.username || source.password || source.port || /^[\d.]+$|^\[/.test(source.hostname) || !source.hostname.includes('.') || origins.has(source.hostname)) throw LOCATOR_ERRORS.locations
    origins.add(source.hostname)
    return source.href
  }).sort()
  const query = new URLSearchParams([['content', content], ...canonical.map(source => ['source', source] as [string, string])])
  return { version: 1, dao_id: daoId, content_hash: content, locations: canonical, canonical_uri: `alexandria://governance/genesis/${daoId}?${query}` }
}
interface Reviewed { dao_id: string; content_hash: string; locations: string[]; canonical_uri: string }
const locatorInput = ref('')
const locator = ref<Reviewed | null>(null)
const error = ref('')
watch(locatorInput, () => { locator.value = null; error.value = '' })
function review() {
  error.value = ''; locator.value = null
  try { locator.value = reviewLocator(locatorInput.value) } catch (reason) { error.value = String(reason) }
}

/** A stand-in for the app's QR code: finder squares and a pattern seeded by the locator. */
const qr = computed(() => {
  const n = 57
  let seed = 0
  for (const ch of locator.value?.canonical_uri ?? '') seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const cells: [number, number][] = []
  const finder = (x: number, y: number) => x < 8 && y < 8
  const inFinder = (x: number, y: number) => finder(x, y) || finder(n - 1 - x, y) || finder(x, n - 1 - y)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (inFinder(x, y)) continue
    seed = (seed * 1103515245 + 12345) >>> 0
    if ((seed >>> 16) & 1) cells.push([x, y])
  }
  const finders: [number, number][] = [[0, 0], [n - 7, 0], [0, n - 7]]
  return { n, cells, finders }
})
</script>

<template>
  <div class="ar-comm">
    <div class="page">
      <div>
        <h1 class="title">Governance trust anchors</h1>
        <p class="subtitle">See the default network’s verified founding document, or review a genesis locator for another community.</p>
      </div>

      <section class="default" data-testid="default-genesis">
        <div class="default-head">
          <h2 class="h2">Default network governance</h2>
          <span class="pill">{{ pinned ? 'Pinned for this profile' : 'Available for this profile' }}</span>
        </div>
        <p class="name">{{ DEFAULT.name }}</p>
        <p class="hint">New profiles automatically pin the verified genesis bundled with Alexandria. Existing profiles can review and accept it here. This anchor establishes trust; voting services are configured separately.</p>
        <details class="facts">
          <summary>Verified founding trust facts</summary>
          <dl>
            <div><dt>DAO ID / genesis hash</dt><dd class="gx-mono">{{ DEFAULT.dao_id }}</dd></div>
            <div><dt>Content hash</dt><dd class="gx-mono">{{ DEFAULT.envelope_hash }}</dd></div>
          </dl>
          <pre class="genesis">{{ pretty }}</pre>
        </details>
        <button v-if="!pinned" type="button" class="gx-btn" @click="pinned = true">Accept this default trust anchor</button>
      </section>

      <section class="card">
        <label class="label" for="ard-genesis-locator">Genesis locator</label>
        <textarea id="ard-genesis-locator" v-model="locatorInput" class="input locator" dir="ltr" placeholder="alexandria://governance/genesis/…" />
        <p class="small">Reviewing a locator does not fetch content or trust a DAO.</p>
        <button type="button" class="gx-btn" @click="review">Review locator</button>
      </section>

      <p v-if="error" class="error">{{ error }}</p>

      <section v-if="locator" class="card" data-testid="locator-facts">
        <h2 class="h2">Locator facts</h2>
        <dl class="facts-grid">
          <div><dt>DAO ID / genesis hash</dt><dd class="gx-mono" dir="ltr">{{ locator.dao_id }}</dd></div>
          <div><dt>Content hash</dt><dd class="gx-mono" dir="ltr">{{ locator.content_hash }}</dd></div>
        </dl>
        <h3 class="h3">Content-addressed sources</h3>
        <ul class="sources">
          <li v-for="source in locator.locations" :key="source" class="gx-code" dir="ltr">{{ source }}</li>
        </ul>
        <h3 class="h3">Normalized locator (used for retrieval and the QR code)</h3>
        <p class="gx-code canonical" dir="ltr" data-testid="canonical-locator">{{ locator.canonical_uri }}</p>
        <details class="qr">
          <summary>Share this locator as a QR code</summary>
          <div class="qr-wrap">
            <div class="qr-box">
              <svg :viewBox="`-2 -2 ${qr.n + 4} ${qr.n + 4}`" width="240" height="240" shape-rendering="crispEdges" aria-hidden="true">
                <rect x="-2" y="-2" :width="qr.n + 4" :height="qr.n + 4" fill="#fff" />
                <g v-for="[fx, fy] in qr.finders" :key="`${fx}-${fy}`"><rect :x="fx" :y="fy" width="7" height="7" fill="#000" /><rect :x="fx + 1" :y="fy + 1" width="5" height="5" fill="#fff" /><rect :x="fx + 2" :y="fy + 2" width="3" height="3" fill="#000" /></g>
                <rect v-for="[x, y] in qr.cells" :key="`${x}.${y}`" :x="x" :y="y" width="1" height="1" fill="#000" />
              </svg>
            </div>
          </div>
        </details>
        <p class="small retrieve-hint">Retrieval checks the BLAKE3 content hash and every founding signature. It still does not pin the DAO.</p>
        <button type="button" class="gx-btn retrieve" @click="say('Retrieval fetches the genesis from these sources in the app, then shows its verified founding trust facts before anything is pinned.')">Retrieve and verify</button>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* The app's route content padding (AppLayout: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.ar-comm { padding: 1.5rem 1rem 2rem; line-height: 1.6; color: var(--app-foreground); font-family: var(--font-app); }
@container ar (min-width: 640px) { .ar-comm { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .ar-comm { padding-inline: 2rem; } }
/* Left-aligned rather than centered (the app's mx-auto), so every screen's
   content starts the same distance from the sidebar. */
.page { max-width: 56rem; }
.page > * + * { margin-top: 1.5rem; }
.title { font-size: 1.5rem; line-height: 2rem; font-weight: 700; letter-spacing: -0.015em; }
.subtitle { margin-top: 0.5rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.h2 { font-size: 1rem; line-height: 1.5rem; font-weight: 600; letter-spacing: -0.015em; }
.h3 { margin-top: 1.25rem; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; letter-spacing: -0.015em; }
.default { border: 1px solid var(--app-border); border-radius: var(--radius-xl); background: var(--app-card); padding: 1.25rem; }
.default-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 0.75rem; }
.pill { border-radius: 9999px; background: color-mix(in srgb, var(--app-primary) 10%, transparent); padding: 0.25rem 0.75rem; font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-primary); }
.name { margin-top: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; }
.hint { margin-top: 0.5rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.facts { margin-top: 1rem; font-size: 0.875rem; line-height: 1.25rem; }
.facts summary { cursor: pointer; }
.facts dl { margin-top: 0.75rem; }
.facts dl > * + * { margin-top: 0.75rem; }
dt { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.gx-mono { word-break: break-all; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; }
.genesis { margin-top: 0.75rem; max-height: 18rem; overflow: auto; white-space: pre-wrap; word-break: break-all; border-radius: 0.25rem; background: var(--app-background); padding: 0.75rem; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; }
.pw-window.is-inline .genesis { overflow: clip; }
.gx-btn { margin-top: 1rem; display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.625rem 1.25rem; border: 0; border-radius: var(--radius); background: var(--app-primary); color: var(--app-primary-foreground); font: inherit; font-size: 0.875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; transition: background-color 120ms, box-shadow 120ms, transform 120ms; }
.gx-btn:hover { background: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
.gx-btn:active { transform: translateY(1px) scale(0.98); }
.card { border-radius: var(--radius-xl); background: var(--app-card); padding: 1.25rem; box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.label { font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.input { width: 100%; padding: 0.625rem 0.875rem; font-size: 1rem; line-height: 1.5; background: var(--app-background); border: 1px solid var(--app-input); border-radius: var(--radius); color: var(--app-foreground); transition: border-color 120ms, box-shadow 120ms; }
.input::placeholder { color: var(--app-muted-foreground); }
.input:focus { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); outline: none; }
.locator { margin-top: 0.5rem; display: inline-block; vertical-align: baseline; min-height: 7rem; resize: vertical; font-family: var(--font-app-mono); }
.small { margin-top: 0.5rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.error { border: 1px solid color-mix(in srgb, oklch(63.7% 0.237 25.331) 30%, transparent); border-radius: var(--radius-lg); background: color-mix(in srgb, oklch(63.7% 0.237 25.331) 10%, transparent); padding: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; color: oklch(57.7% 0.245 27.325); }
.dark .error { color: oklch(70.4% 0.191 22.216); }
.facts-grid { margin-top: 1rem; display: grid; gap: 1rem; }
@container ar (min-width: 640px) { .facts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.facts-grid dd { margin-top: 0.25rem; }
.sources { margin-top: 0.5rem; }
.sources > * + * { margin-top: 0.5rem; }
.gx-code { word-break: break-all; border-radius: 0.25rem; background: var(--app-background); padding: 0.5rem; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; }
.canonical { margin-top: 0.5rem; }
.qr { margin-top: 1rem; border: 1px solid var(--app-border); border-radius: 0.25rem; padding: 0.75rem; }
.qr summary { cursor: pointer; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; }
.qr-wrap { margin-top: 0.75rem; display: flex; flex-direction: column; align-items: center; }
.qr-box { border-radius: var(--radius-lg); background: #fff; padding: 0.75rem; }
.qr-box svg { display: block; }
.retrieve-hint { margin-top: 1rem; }
.retrieve { margin-top: 0.75rem; }
</style>
