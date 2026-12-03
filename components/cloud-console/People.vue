<script setup lang="ts">
/**
 * The console's People directory (web/src/views/CandidatesView.vue, with
 * components/EmptyState.vue inlined). Styles shared across screens live in
 * CloudConsolePreview.vue.
 *
 * The search box filters the twenty people by name, email or DID, and shows the
 * console's "Nothing matches" state when nothing does. Add person opens the
 * console's form and Cancel closes it; the form's own Add person, each name
 * and each row arrow would write to the server or open the person, so they are
 * inert.
 *
 * Deliberate differences from the console:
 *  - "Organisation" and "organisation" are spelled with a z.
 *  - The "Added" column holds the console's own relative strings, fixed,
 *    rather than being computed from timestamps against today.
 *  - No entrance stagger animation.
 */
interface Person { id: string, name: string | null, did: string, email: string | null, runs: number, added: string }

/** Newest first, as /api/candidates returns them. */
const PEOPLE: Person[] = [
  { id: 'c20', name: null, did: 'did:key:z6MkTBXNLTCoDsngMLjf6nn1NyaAW9i1gwxKvyWShduV9Fw8', email: null, runs: 0, added: '3 hours ago' },
  { id: 'c19', name: 'Mei Zhou', did: 'did:key:z6Mk3S7W3LDRnnvNpYW8aX6G1AKJXzXauwwZk69Uwe2Cknjn', email: 'mei.zhou@acme.example', runs: 1, added: '4 days ago' },
  { id: 'c18', name: 'Rafael Duarte', did: 'did:key:z6Mk6D4mma1QpSBDAbaKf8r7z9F6hSg2417V4zK9DKUWyibA', email: 'rafael.duarte@acme.example', runs: 1, added: '8 days ago' },
  { id: 'c17', name: 'Mateo Rossi', did: 'did:key:z6MkT8V9GqvJAD4ibgLY3VZM1jQ9PVKALNjsfTKw7AmZg1Ef', email: 'mateo.rossi@acme.example', runs: 1, added: '16 days ago' },
  { id: 'c16', name: 'Daniel Mensah', did: 'did:key:z6MkGzdCxXBk33Mgo8acYAVN9fJ97qWrswCxCTJb66SAxfg4', email: 'daniel.mensah@acme.example', runs: 2, added: '18 days ago' },
  { id: 'c15', name: 'Priya Raman', did: 'did:key:z6MkbTC8e4crfZ8E6712Z7T3u9L7zk1SqBCvyUkcqfgMn9Ny', email: 'priya.raman@acme.example', runs: 1, added: '36 days ago' },
  { id: 'c14', name: 'Amara Okafor', did: 'did:key:z6MkQ3DfhScEH1sw6PLmt7D7gKWyFgzxegaqeYnW7Hzszf9f', email: 'amara.okafor@acme.example', runs: 1, added: '42 days ago' },
  { id: 'c13', name: 'Niaj Nasser', did: 'did:key:z6Mk8MeqoE72BVbJYzfXsv5zDCz4P25gvoj4cVCt4o92NVga', email: null, runs: 1, added: '44 days ago' },
  { id: 'c12', name: 'Kenji Watanabe', did: 'did:key:z6MkvbxCx8ppZrjDPpePwd9BfTBoJ7oh6LJtFJ66AgjPcsVo', email: 'kenji.watanabe@acme.example', runs: 1, added: '44 days ago' },
  { id: 'c11', name: 'Sofia Lindqvist', did: 'did:key:z6Mk944K3vuCFLntd5QmYCDworruAHjM2qncWmhqhF5BivP8', email: 'sofia.lindqvist@acme.example', runs: 1, added: '47 days ago' },
  { id: 'c10', name: 'Leila Haddad', did: 'did:key:z6MkHokV6jk47KDGdZrYrW8eWXmzcgtKvVsxwsY3h5c3x1rq', email: 'leila.haddad@acme.example', runs: 1, added: '53 days ago' },
  { id: 'c09', name: 'Ingrid Solberg', did: 'did:key:z6MkvHAKZhPftcsgU8uQK8HkubenGtYQ1FWNgwJ2P1H49jAA', email: 'ingrid.solberg@acme.example', runs: 1, added: '56 days ago' },
  { id: 'c08', name: 'Victor Vargas', did: 'did:key:z6Mk7vi3HyRx2WwnWvPatTLkusBFL38fpEZHBbevuFg7vsKA', email: 'victor.vargas@acme.example', runs: 1, added: 'Sep 15, 2026' },
  { id: 'c07', name: 'Yusuf Demir', did: 'did:key:z6MkbAdyvjNchfgj232PGxHvtNfCKuiZdXPHMz3Qm2vjjQ5c', email: 'yusuf.demir@acme.example', runs: 1, added: 'Sep 15, 2026' },
  { id: 'c06', name: 'Frank Foster', did: 'did:key:z6MkATed7YXsPzqHb4sgTBpHDTmN1R7zHabuiyFEVPnWq83K', email: null, runs: 1, added: 'Sep 15, 2026' },
  { id: 'c05', name: 'Ivan Ivanov', did: 'did:key:z6MkLsX7CkeyANpLKh7qMGcUZwTy5aeAcma3tUSpkAuKESTC', email: 'ivan.ivanov@acme.example', runs: 1, added: 'Sep 8, 2026' },
  { id: 'c04', name: 'Tomás Herrera', did: 'did:key:z6MkJncpFWLvogwNdS4A3QjfJvnoFPbd1kRHZJ83KRPA7V8K', email: null, runs: 1, added: 'Sep 6, 2026' },
  { id: 'c03', name: 'Bob Barker', did: 'did:key:z6Mk8956Dxki1yijspqk3L9fPJnKsZCTaRJqbMibQaE6R8FG', email: null, runs: 1, added: 'Sep 2, 2026' },
  { id: 'c02', name: 'Olivia Osei', did: 'did:key:z6MkBHj8MNdvCzbXTJT5mC7rccwFUPdgECc1HnmSNWFHu6wt', email: 'olivia.osei@acme.example', runs: 1, added: 'Sep 2, 2026' },
  { id: 'c01', name: 'Hana Kobayashi', did: 'did:key:z6MkPPQgQFixmCYQrdo2C47TennNWVc4C49kUogWF3mGMCUP', email: 'hana.kobayashi@acme.example', runs: 1, added: 'Sep 1, 2026' },
]

const q = ref('')
const adding = ref(false)
const form = ref({ did: '', name: '', email: '' })

const shown = computed(() => {
  const n = q.value.trim().toLowerCase()
  if (!n) return PEOPLE
  return PEOPLE.filter(c =>
    (c.name ?? '').toLowerCase().includes(n)
    || (c.email ?? '').toLowerCase().includes(n)
    || c.did.toLowerCase().includes(n))
})

/** format.ts shortDid: the DID without its method, keeping the distinguishing tail. */
function shortDid(did: string, keep = 14) {
  const body = did.replace(/^did:key:/, '')
  return body.length <= keep * 2 ? body : `${body.slice(0, keep)}…${body.slice(-4)}`
}
</script>

<template>
  <div class="cc-main">
    <header class="cc-page-head">
      <p class="cc-eyebrow">Organization directory</p>
      <h1>People</h1>
      <p class="cc-lede">
        The DID is the key. An email is a label this organization added for its own
        convenience — several of these people never gave one, and nothing joins on it.
      </p>
    </header>

    <section>
      <div class="cc-section-head">
        <div class="cc-people-search">
          <CloudConsoleIcon name="search" />
          <input v-model="q" type="search" aria-label="Search people" placeholder="Name, email or DID">
        </div>
        <button v-if="!adding" type="button" class="cc-btn" @click="adding = true">Add person</button>
      </div>

      <div v-if="adding" class="cc-card cc-people-form">
        <label class="cc-people-field">
          <span class="cc-people-label">DID</span>
          <input v-model="form.did" type="text" placeholder="did:key:z6Mk…">
        </label>
        <label class="cc-people-field">
          <span class="cc-people-label">Name — optional</span>
          <input v-model="form.name" type="text">
        </label>
        <label class="cc-people-field">
          <span class="cc-people-label">Email — optional</span>
          <input v-model="form.email" type="email">
        </label>
        <div class="cc-people-actions">
          <span class="cc-btn">Add person</span>
          <button type="button" class="cc-btn ghost" @click="adding = false">Cancel</button>
        </div>
      </div>

      <div v-if="!shown.length" class="cc-people-table-wrap">
        <div class="cc-people-empty">
          <h3>Nothing matches</h3>
          <p>Try a different name, email or DID.</p>
        </div>
      </div>

      <div v-else class="cc-people-table-wrap">
        <table class="cc-people-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>DID</th>
              <th>Email</th>
              <th class="right">Runs</th>
              <th class="right">Added</th>
              <th><span class="cc-people-sr-only">Open person</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in shown" :key="c.id">
              <td><span class="cc-people-link">{{ c.name ?? 'Unnamed person' }}</span></td>
              <td class="cc-people-mono cc-muted">{{ shortDid(c.did) }}</td>
              <td>
                <span v-if="c.email" class="cc-muted">{{ c.email }}</span>
                <span v-else class="cc-people-absent">none given</span>
              </td>
              <td class="right cc-num">{{ c.runs }}</td>
              <td class="right cc-muted">{{ c.added }}</td>
              <td class="right"><span class="cc-people-open" aria-hidden="true">→</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* The console's sizes (styles.css: tables, `.search`, `label.field`, `.empty`,
   `.row-primary-link`, `.row-open`), in its units. */

/* `button` / `button.ghost`, for the shell's .cc-btn on a real button. */
button.cc-btn { color: var(--cc-primary-fg); font-size: 0.875rem; font-weight: 600; line-height: 1.2; transition: background 110ms ease, border-color 110ms ease, opacity 110ms ease; }
button.cc-btn:hover { background: var(--cc-primary-hover); border-color: transparent; }
button.cc-btn.ghost { color: var(--cc-fg); }
button.cc-btn.ghost:hover {
  border-color: color-mix(in srgb, var(--cc-primary) 32%, transparent); background: var(--cc-card);
  box-shadow: 0 1px 2px rgb(79 70 229 / 0.1), 0 4px 14px rgb(79 70 229 / 0.14);
}

/* ── Search ── */
.cc-people-search { position: relative; flex: 1; max-width: 17rem; }
/* `type="search"` is not among the console's styled input types, so this is
   the browser's own field, with only `.search input` and `input:focus` applied. */
.cc-people-search input { all: revert; padding-left: 2rem; }
.cc-people-search input::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-people-search input:focus { border-color: var(--cc-primary); outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0; }
.cc-people-search svg { position: absolute; top: 50%; left: 0.6rem; width: 14px; height: 14px; transform: translateY(-50%); color: var(--cc-muted-fg); pointer-events: none; }

/* ── Add person ── */
.cc-people-form { max-width: 32rem; margin-bottom: 1rem; padding: 1.1rem 1.25rem; }
.cc-people-field { display: block; margin-bottom: 0.85rem; }
.cc-people-label { display: block; margin-bottom: 0.3rem; color: var(--cc-muted-fg); font-size: 0.74rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.cc-people-field input {
  width: 100%; padding: 0.5rem 0.7rem; border: 1px solid var(--cc-border); border-radius: var(--cc-r);
  background: var(--cc-card); color: var(--cc-fg); font: inherit; font-size: 0.88rem;
}
.cc-people-field input::placeholder { color: var(--cc-muted-fg); opacity: 0.65; }
.cc-people-field input:focus { border-color: var(--cc-primary); outline: 3px solid color-mix(in srgb, var(--cc-primary) 18%, transparent); outline-offset: 0; }
.cc-people-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; }

/* ── Table ── */
.cc-people-table-wrap { overflow-x: auto; border: 1px solid var(--cc-hairline); border-radius: var(--cc-r-lg); background: var(--cc-card); box-shadow: var(--cc-shadow); }
.cc-people-table { width: 100%; border-collapse: collapse; }
.cc-people-table th {
  padding: 0.68rem 1rem; border-bottom: 1px solid var(--cc-border); background: var(--cc-well);
  color: var(--cc-muted-fg); font-size: 0.68rem; font-weight: 600; letter-spacing: 0.08em; text-align: left; text-transform: uppercase; white-space: nowrap;
}
.cc-people-table td { padding: 0.78rem 1rem; border-bottom: 1px solid var(--cc-hairline); line-height: 1.45; text-align: left; vertical-align: middle; }
.cc-people-table tbody tr:last-child td { border-bottom: 0; }
.cc-people-table .right { text-align: right; }
.cc-people-mono { font-family: var(--font-mono); font-size: 0.875em; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
.cc-people-absent { color: var(--cc-muted-fg); font-style: italic; opacity: 0.75; }
.cc-people-link { color: var(--cc-fg); font-weight: 600; }
.cc-people-open { display: inline-grid; place-items: center; min-width: 2rem; min-height: 2rem; border-radius: var(--cc-r-sm); color: var(--cc-primary); font-weight: 600; }
.cc-people-sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

/* ── Empty state (EmptyState.vue) ── */
.cc-people-empty { padding: 3rem 1.5rem; color: var(--cc-muted-fg); text-align: center; }
.cc-people-empty h3 { margin-bottom: 0.3rem; font-family: var(--font-display); font-size: 1.05rem; }
.cc-people-empty p { margin: 0; font-size: 0.88rem; }

/* ── The console's breakpoints ── */
@container cc (max-width: 900px) {
  .cc-people-link, .cc-people-open { display: inline-flex; align-items: center; min-height: 34px; }
  .cc-people-table td { padding-top: 0.7rem; padding-bottom: 0.7rem; }
}
</style>
