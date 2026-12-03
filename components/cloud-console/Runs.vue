<script setup lang="ts">
/**
 * The console's Assessments screen (web/src/views/RunsView.vue), with its
 * StatusPill, IntegrityPill and EmptyState. Styles shared across screens live in
 * CloudConsolePreview.vue; the table, segmented control, search box and note
 * are the console's global styles.css rules, scoped here.
 *
 * Twenty runs cover every row the view can draw: recorded, recorded and
 * flagged, awaiting (`invited`), in progress and expired, with and without a
 * composite, credential and erasure date. The Integrity column shows every
 * provenance `integrityProvenance` gives (lib/verification.ts): verified by
 * the device platform, a paired phone present, and self-reported with each of
 * its three explanations, plus "—" for a run with no verified assurance level
 * (one from an older app, or not yet recorded). Filters and search work over
 * them.
 *
 * Deliberate differences from the console:
 *  - Opening a run navigates in the console, so the name and the arrow are
 *    plain text here, without the link hover.
 *  - The loading and error states are left out; the filtered empty state stays,
 *    since the filters and search can reach it.
 *  - The search field is `type="search"`, which the console's input styles do
 *    not cover, so it draws as the browser's default field. That look is
 *    reproduced from the console's own rendering in Chrome.
 *  - "candidate's" takes a curly apostrophe (house style).
 *  - The Integrity pill's explanation is its native tooltip, as in the
 *    console; the preview does not restyle it.
 */
type Filter = 'all' | 'flagged' | 'awaiting' | 'recorded'

interface RunRow {
  id: string
  name: string
  did: string
  role: string
  status: 'recorded' | 'invited' | 'in_progress' | 'expired'
  flagged: boolean
  /** The level the service verified, null on a run with no recorded result or from an older app. */
  assurance: 'device_attested' | 'companion_attested' | 'local' | null
  /** What the device evidence was, for a self-reported result. */
  attestation?: 'verified_session_bound' | 'unverifiable'
  credential: boolean
  composite: number | null
  eraseAfter: string | null
}

const ROWS: RunRow[] = [
  { id: 'r01', name: 'Niaj Nasser', did: 'did:key:z6Mk8MeqoE72BVbJYzfXsv5zDCz4P25gvoj4cVCt4o92NVga', role: 'Frontend engineer', status: 'recorded', flagged: false, assurance: 'device_attested', credential: true, composite: 0.76, eraseAfter: 'May 4, 2027' },
  { id: 'r02', name: 'Bob Barker', did: 'did:key:z6Mk8956Dxki1yijspqk3L9fPJnKsZCTaRJqbMibQaE6R8FG', role: 'Site reliability engineer', status: 'recorded', flagged: false, assurance: 'device_attested', credential: true, composite: 0.86, eraseAfter: 'May 1, 2027' },
  { id: 'r03', name: 'Olivia Osei', did: 'did:key:z6MkBHj8MNdvCzbXTJT5mC7rccwFUPdgECc1HnmSNWFHu6wt', role: 'Backend engineer', status: 'recorded', flagged: false, assurance: 'companion_attested', credential: true, composite: 0.94, eraseAfter: 'April 29, 2027' },
  { id: 'r04', name: 'Frank Foster', did: 'did:key:z6MkATed7YXsPzqHb4sgTBpHDTmN1R7zHabuiyFEVPnWq83K', role: 'Backend engineer', status: 'recorded', flagged: true, assurance: 'local', credential: true, composite: 0.45, eraseAfter: 'April 28, 2027' },
  { id: 'r05', name: 'Victor Vargas', did: 'did:key:z6Mk7vi3HyRx2WwnWvPatTLkusBFL38fpEZHBbevuFg7vsKA', role: 'QA engineer', status: 'invited', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r06', name: 'Ivan Ivanov', did: 'did:key:z6MkLsX7CkeyANpLKh7qMGcUZwTy5aeAcma3tUSpkAuKESTC', role: 'Frontend engineer', status: 'invited', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r07', name: 'Rafael Duarte', did: 'did:key:z6Mk6D4mma1QpSBDAbaKf8r7z9F6hSg2417V4zK9DKUWyibA', role: 'Product designer', status: 'invited', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r08', name: 'Leila Haddad', did: 'did:key:z6MkHokV6jk47KDGdZrYrW8eWXmzcgtKvVsxwsY3h5c3x1rq', role: 'Data analyst', status: 'recorded', flagged: true, assurance: 'local', attestation: 'verified_session_bound', credential: true, composite: 0.47, eraseAfter: 'April 22, 2027' },
  { id: 'r09', name: 'Mei Zhou', did: 'did:key:z6Mk3S7W3LDRnnvNpYW8aX6G1AKJXzXauwwZk69Uwe2Cknjn', role: 'Data analyst', status: 'invited', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r10', name: 'Amara Okafor', did: 'did:key:z6MkQ3DfhScEH1sw6PLmt7D7gKWyFgzxegaqeYnW7Hzszf9f', role: 'Data analyst', status: 'recorded', flagged: false, assurance: 'device_attested', credential: true, composite: 0.78, eraseAfter: 'April 16, 2027' },
  { id: 'r11', name: 'Daniel Mensah', did: 'did:key:z6MkGzdCxXBk33Mgo8acYAVN9fJ97qWrswCxCTJb66SAxfg4', role: 'Frontend engineer', status: 'recorded', flagged: true, assurance: 'local', attestation: 'unverifiable', credential: true, composite: 0.41, eraseAfter: 'April 12, 2027' },
  { id: 'r12', name: 'Priya Raman', did: 'did:key:z6MkbTC8e4crfZ8E6712Z7T3u9L7zk1SqBCvyUkcqfgMn9Ny', role: 'Site reliability engineer', status: 'recorded', flagged: false, assurance: 'device_attested', credential: true, composite: 0.9, eraseAfter: 'April 9, 2027' },
  { id: 'r13', name: 'Ingrid Solberg', did: 'did:key:z6MkvHAKZhPftcsgU8uQK8HkubenGtYQ1FWNgwJ2P1H49jAA', role: 'Site reliability engineer', status: 'recorded', flagged: true, assurance: 'companion_attested', credential: true, composite: 0.52, eraseAfter: 'April 5, 2027' },
  { id: 'r14', name: 'Yusuf Demir', did: 'did:key:z6MkbAdyvjNchfgj232PGxHvtNfCKuiZdXPHMz3Qm2vjjQ5c', role: 'Product designer', status: 'expired', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r15', name: 'Mateo Rossi', did: 'did:key:z6MkT8V9GqvJAD4ibgLY3VZM1jQ9PVKALNjsfTKw7AmZg1Ef', role: 'Data analyst', status: 'recorded', flagged: false, assurance: null, credential: true, composite: 0.91, eraseAfter: 'April 1, 2027' },
  { id: 'r16', name: 'Tomás Herrera', did: 'did:key:z6MkJncpFWLvogwNdS4A3QjfJvnoFPbd1kRHZJ83KRPA7V8K', role: 'Data analyst', status: 'recorded', flagged: true, assurance: 'local', credential: true, composite: 0.48, eraseAfter: 'March 30, 2027' },
  { id: 'r17', name: 'Hana Kobayashi', did: 'did:key:z6MkPPQgQFixmCYQrdo2C47TennNWVc4C49kUogWF3mGMCUP', role: 'Product designer', status: 'recorded', flagged: true, assurance: 'local', attestation: 'verified_session_bound', credential: true, composite: 0.34, eraseAfter: 'March 24, 2027' },
  { id: 'r18', name: 'Daniel Mensah', did: 'did:key:z6MkGzdCxXBk33Mgo8acYAVN9fJ97qWrswCxCTJb66SAxfg4', role: 'Frontend engineer', status: 'in_progress', flagged: false, assurance: null, credential: false, composite: null, eraseAfter: null },
  { id: 'r19', name: 'Kenji Watanabe', did: 'did:key:z6MkvbxCx8ppZrjDPpePwd9BfTBoJ7oh6LJtFJ66AgjPcsVo', role: 'Product designer', status: 'recorded', flagged: false, assurance: 'device_attested', credential: true, composite: 0.89, eraseAfter: 'March 19, 2027' },
  { id: 'r20', name: 'Sofia Lindqvist', did: 'did:key:z6Mk944K3vuCFLntd5QmYCDworruAHjM2qncWmhqhF5BivP8', role: 'QA engineer', status: 'recorded', flagged: false, assurance: 'companion_attested', credential: true, composite: 0.84, eraseAfter: 'March 17, 2027' },
]

const FILTERS = [
  ['all', 'All'],
  ['flagged', 'Flagged'],
  ['awaiting', 'Awaiting'],
  ['recorded', 'Recorded'],
] as const satisfies readonly (readonly [Filter, string])[]

const filter = ref<Filter>('all')
const q = ref('')

function passes(k: Filter, r: RunRow) {
  return k === 'all'
    || (k === 'flagged' && r.flagged)
    || (k === 'awaiting' && r.status === 'invited')
    || (k === 'recorded' && r.status === 'recorded' && !r.flagged)
}

const COUNTS = Object.fromEntries(FILTERS.map(([k]) => [k, ROWS.filter(r => passes(k, r)).length])) as Record<Filter, number>

const shown = computed(() => {
  const needle = q.value.trim().toLowerCase()
  return ROWS.filter((r) => {
    if (!passes(filter.value, r)) return false
    if (!needle) return true
    return r.name.toLowerCase().includes(needle)
      || r.role.toLowerCase().includes(needle)
      || r.did.toLowerCase().includes(needle)
  })
})

/** format.ts `shortDid`: the distinguishing head and tail of the key. */
function shortDid(did: string, keep = 14) {
  const body = did.replace(/^did:key:/, '')
  return body.length <= keep * 2 ? body : `${body.slice(0, keep)}…${body.slice(-4)}`
}

/** format.ts `statusLabel` / `statusTone`: flagged wins, `invited` reads "awaiting". */
function statusLabel(r: RunRow) {
  if (r.flagged) return 'flagged'
  if (r.status === 'invited') return 'awaiting'
  if (r.status === 'in_progress') return 'in progress'
  return r.status
}
function statusTone(r: RunRow) {
  if (r.flagged) return 'flag'
  return r.status === 'recorded' ? 'ok' : 'wait'
}

/** verification.ts `integrityProvenance`: who vouched for the result, if anyone did. */
function integrity(r: RunRow) {
  if (!r.assurance) return null
  if (r.assurance === 'device_attested') {
    return { label: 'Verified', verified: true, detail: 'The candidate’s device platform vouched for this result.' }
  }
  if (r.assurance === 'companion_attested') {
    return { label: 'Phone present', verified: false, detail: 'A paired phone was present and attested; nothing is verified about the desktop the result came from.' }
  }
  const detail = r.attestation === 'verified_session_bound'
    ? 'The device was attested for the session, not for this result.'
    : r.attestation === 'unverifiable'
      ? 'Carries device evidence this service cannot check.'
      : 'No device evidence: the result is the candidate’s own report.'
  return { label: 'Self-reported', verified: false, detail }
}
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head">
      <p class="cc-eyebrow">Assessment</p>
      <h1>Assessments</h1>
      <p class="cc-lede">
        A run happens on the candidate’s device. This is the record that one did: what it
        scored, the credential it produced, and the date the record is erased.
      </p>
    </header>

    <section>
      <div class="cc-section-head">
        <div class="cc-segmented">
          <button
            v-for="[key, label] in FILTERS"
            :key="key"
            type="button"
            :class="{ on: filter === key }"
            @click="filter = key"
          >
            {{ label }}
            <span class="cc-mono cc-segment-count">{{ COUNTS[key] }}</span>
          </button>
        </div>

        <div class="cc-search">
          <CloudConsoleIcon name="search" />
          <input v-model="q" type="search" aria-label="Search assessments" placeholder="Name, role or DID">
        </div>
      </div>

      <div v-if="!shown.length" class="cc-table-wrap">
        <div class="cc-empty">
          <h3>Nothing here</h3>
          <p>{{ q ? 'No run matches that search.' : 'No runs in this filter.' }}</p>
        </div>
      </div>

      <div v-else class="cc-table-wrap">
        <table class="cc-table">
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Role</th>
              <th>Status</th>
              <th>Integrity</th>
              <th class="right">Composite</th>
              <th>Credential</th>
              <th class="right">Erase after</th>
              <th><span class="cc-sr-only">Open run</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in shown" :key="r.id">
              <td>
                <span class="cc-row-primary-link">{{ r.name }}</span>
                <div class="cc-cell-sub cc-mono">{{ shortDid(r.did) }}</div>
              </td>
              <td class="cc-muted">{{ r.role }}</td>
              <td><span class="cc-pill" :class="statusTone(r)">{{ statusLabel(r) }}</span></td>
              <td>
                <span v-if="integrity(r)" class="cc-pill" :class="integrity(r)!.verified ? 'ok' : 'wait'" :title="integrity(r)!.detail">{{ integrity(r)!.label }}</span>
                <span v-else class="cc-absent">—</span>
              </td>
              <td class="right cc-num">{{ r.composite?.toFixed(2) ?? '—' }}</td>
              <td>
                <span v-if="r.credential" class="cc-muted">received</span>
                <span v-else class="cc-absent">not received</span>
              </td>
              <td class="right cc-muted">{{ r.eraseAfter ?? '—' }}</td>
              <td class="right"><span class="cc-row-open" aria-hidden="true">→</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="cc-runs-note">
        A credential that never arrived is shown as not having arrived, and there is no
        <em>declined</em> state anywhere in this table. Whether a candidate refused or
        simply never responded is not recorded — a distinction visible to a decision-maker
        is itself the penalty.
      </div>
    </section>
  </div>
</template>

<style scoped>
/* The console's global rules for these pieces (styles.css), under `cc-` names. */
.cc-mono { font-family: var(--font-mono); font-size: 0.875em; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }

/* .segmented, over the global button rule it inherits from */
.cc-segmented { display: inline-flex; overflow: hidden; border: 1px solid var(--cc-border); border-radius: var(--cc-r); background: var(--cc-card); }
.cc-segmented button {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem;
  padding: 0.32rem 0.75rem; border: 0; border-radius: 0; background: transparent;
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.22), 0 4px 12px rgb(79 70 229 / 0.18);
  color: var(--cc-muted-fg); font-size: 0.82rem; font-weight: 500; line-height: 1.2;
  transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease;
}
.cc-segmented button + button { border-left: 1px solid var(--cc-border); }
.cc-segmented button:hover:not(.on) { background: var(--cc-well); color: var(--cc-fg); }
.cc-segmented button.on { background: color-mix(in srgb, var(--cc-primary) 10%, transparent); color: var(--cc-primary); font-weight: 600; }
.cc-segmented button:focus-visible { outline: 2px solid var(--cc-primary); outline-offset: 3px; }
.cc-segment-count { margin-left: 0.3rem; opacity: 0.6; }

/* .search. The console's input rule names text, email, url and password, not
   search, so this field is Chrome's default one with the console's padding,
   placeholder and focus rules on top. */
.cc-search { position: relative; flex: 1; max-width: 17rem; }
.cc-search svg {
  position: absolute; top: 50%; left: 0.6rem; width: 14px; height: 14px;
  color: var(--cc-muted-fg); transform: translateY(-50%); pointer-events: none;
}
.cc-search input {
  box-sizing: border-box; width: 11.4rem; height: 1.28rem; padding: 1px 2px 1px 2rem;
  border: 1px solid color-mix(in srgb, var(--cc-fg) 55%, transparent); border-radius: 2px;
  background: var(--cc-card); color: var(--cc-fg);
  font: 400 13.333px/normal Arial, Helvetica, sans-serif; letter-spacing: normal;
}
.dark .cc-search input { background: color-mix(in srgb, var(--cc-fg) 14%, var(--cc-card)); }
.cc-search input::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-search input:focus {
  border-color: var(--cc-primary);
  outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0;
}

/* .table-wrap and table */
.cc-table-wrap { overflow-x: auto; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-table { width: 100%; border-collapse: collapse; }
.cc-table thead th {
  padding: 0.68rem 1rem; border-bottom: 1px solid var(--cc-border); background: var(--cc-well);
  color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.08em;
  text-align: left; text-transform: uppercase; white-space: nowrap;
}
.cc-table tbody td { padding: 0.78rem 1rem; border-bottom: 1px solid var(--cc-hairline); line-height: 1.45; vertical-align: middle; }
.cc-table tbody tr:last-child td { border-bottom: 0; }
.cc-table th.right, .cc-table td.right { text-align: right; }
.cc-cell-sub { color: var(--cc-muted-fg); font-size: 0.78rem; }
.cc-absent { color: var(--cc-muted-fg); font-style: italic; opacity: 0.75; }
.cc-row-primary-link { color: var(--cc-fg); font-weight: 600; }
.cc-row-open { display: inline-grid; place-items: center; min-width: 2rem; min-height: 2rem; border-radius: var(--cc-r-sm); color: var(--cc-primary); font-weight: 600; }
.cc-sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

/* EmptyState */
.cc-empty { padding: 3rem 1.5rem; color: var(--cc-muted-fg); text-align: center; }
.cc-empty h3 { margin-bottom: 0.3rem; font-family: var(--font-display); font-size: 1.05rem; color: var(--cc-fg); }
.cc-empty p { margin: 0; font-size: 0.88rem; }

/* .note */
.cc-runs-note {
  max-width: 44rem; margin: 1.15rem 0 0; padding: 0.7rem 1rem;
  border-left: 2px solid color-mix(in srgb, var(--cc-primary) 45%, transparent); border-radius: 0 var(--cc-r) var(--cc-r) 0;
  background: color-mix(in srgb, var(--cc-primary) 4%, transparent);
  color: var(--cc-muted-fg); font-size: 0.87rem; line-height: 1.6;
}

/* styles.css @media (max-width: 900px): `td a` gets a finger-sized target
   (which also turns .row-open from a grid into a flex box, as there). */
@container cc (max-width: 900px) {
  .cc-row-primary-link, .cc-row-open { display: inline-flex; align-items: center; min-height: 34px; }
  .cc-table tbody td { padding-top: 0.7rem; padding-bottom: 0.7rem; }
}
</style>
