import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RESOLVER } from '../utils/credentialCheck.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('website and email distinguish the application and verifier licenses', () => {
  for (const path of ['layouts/landing.vue', 'netlify/email/confirmation.ts', 'README.md']) {
    const source = read(path)
    assert.match(source, /GNU AGPL v3 or later/)
    assert.match(source, /MIT OR Apache-2\.0/)
    assert.doesNotMatch(source, /MIT-licensed core|Core released under the MIT License|IFFTU Enterprise License/)
  }
  assert.match(read('README.md'), /This website repository is MIT-licensed/)
  assert.doesNotMatch(read('layouts/landing.vue'), /License \(open-core\)/)
})

test('verifier says what leaves the browser, before the Verify action', () => {
  const source = read('pages/verify.vue')
  const note = source.slice(source.indexOf('class="v-note v-privacy"'), source.indexOf('</p>', source.indexOf('class="v-note v-privacy"')))
  assert.match(note, /checked in your browser/)
  assert.match(note, /Nothing you open, drop or paste here is sent\s+to this site/)
  assert.match(note, /When a credential names an organization, the page asks a public DNS\s+resolver/)
  assert.match(note, /learns the\s+domain, not the credential or who holds it/)
  assert.ok(source.indexOf('class="v-note v-privacy"') < source.indexOf("@click=\"check(input, 'text')\""))
  // The status-list fetch and its disclosures went with the TypeScript verifier.
  assert.doesNotMatch(source, /status host|attempts to fetch|status-list checks may make network requests|Signature valid/)
})

test('verifier shows the reference verifier’s verdicts, not its own', () => {
  const source = read('pages/verify.vue')
  assert.equal(existsSync(new URL('../utils/credential.ts', import.meta.url)), false, 'the TypeScript verifier is gone')
  assert.doesNotMatch(source, /verifyCredential|sample-credential\.json/)
  assert.match(source, /checkCredential\(/)
  assert.match(source, /verifySource\.sample\(\)/)
  assert.match(read('utils/verifySource.ts'), /\/sample-share\.json/)
  const verdicts = read('utils/verdict.ts')
  for (const verdict of ['Valid', 'Not valid', 'Can’t confirm yet']) assert.match(verdicts, new RegExp(`'${verdict}'`))
  assert.match(source, /Chain anchors are not checked here/)
  assert.match(source, /does not establish assessment quality or recognition by an institution/)
  assert.match(source, /The page cannot tell who holds a credential/)
})

test('search palette reaches every top-level page', () => {
  const palette = read('components/CommandPalette.vue')
  const pages = readdirSync(new URL('../pages', import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory() || entry.name.endsWith('.vue'))
    .map(entry => entry.isDirectory() ? entry.name : entry.name.replace(/\.vue$/, ''))
    .filter(name => !['index', '[slug]'].includes(name))
  assert.ok(pages.includes('privacy'), 'expected to discover the privacy page')
  for (const page of pages) {
    // /verify goes through VERIFY_PATH, the name its full-load rule uses.
    const target = page === 'verify' ? 'VERIFY_PATH' : `'/${page}'`
    assert.match(palette, new RegExp(`go\\(${target}\\)`), `no palette command opens /${page}`)
  }
})

test('privacy policy discloses the one third-party origin the site loads', () => {
  const privacy = read('pages/privacy.vue')
  assert.match(read('app.vue'), /https:\/\/plausible\.io\//)
  assert.match(privacy, /Plausible/)
  assert.doesNotMatch(privacy, /embeds nothing from another origin/)
  // The verify page's one request elsewhere is disclosed too.
  assert.match(RESOLVER, /^https:\/\/cloudflare-dns\.com\//)
  assert.match(privacy, /The verify page loads no analytics; when a credential checked there names an organization, it asks Cloudflare’s public DNS resolver/)
})

/** Every file a visitor or crawler reads text from, minus the dated blog posts. */
function copyFiles() {
  const walk = dir => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`])
  return [
    ...walk('pages'), ...walk('components'), ...walk('layouts'),
    'error.vue', 'app.vue', 'nuxt.config.ts', 'content/evidence.ts',
    'composables/useSiteSchema.ts', 'utils/verdict.ts', 'utils/credentialCheck.ts', 'netlify/email/confirmation.ts',
    'netlify/functions/early-access.ts', 'netlify/functions/enquiry.ts', 'public/app-open.html',
  ].filter(path => /\.(vue|ts|html)$/.test(path))
}

/** Source with comments removed, so prose in a code comment cannot trip a copy rule. */
function visible(path) {
  const source = path.startsWith('netlify/functions/')
    // Handlers are mostly code and logs; only their responses and emails reach a person.
    ? read(path).split('\n').map(line => /\b(?:error|subject|body):/.test(line) ? line : '').join('\n')
    : read(path)
  return source
    .replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ''))
    .replace(/^[ \t]*\/\/.*$/gm, '')
}

const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)'
const HOUSE_STYLE = [
  [/\blicence\b/i, 'American spelling: license'],
  [/canonicalis/i, 'American spelling: canonicalization'],
  [/\b[Rr]igour\b/, 'American spelling: rigor'],
  [/\bper cent\b/i, 'American usage: percent, or a figure with %'],
  [/\benrol\b/i, 'American spelling: enroll'],
  [/\bprogrammes?\b/i, 'American spelling: program'],
  [/\b(?:colour|behaviour|favour|honour|labour|neighbour)s?\b/i, 'American spelling: -or, not -our'],
  [/\b(?:centre|metre|theatre)s?\b/i, 'American spelling: -er, not -re'],
  [/\banalys(?:e|ed|es|ing)\b|\bcatalogue\b|\bjudgement\b/i, 'American spelling: analyze, catalog, judgment'],
  // Skips the enquiry payload's `organisation` field, which Plunk segments read:
  // `v-model="organisation"`, `organisation: …`, `const organisation =`, `organisation ||`, `organisation.value`.
  // Also skips the reference verifier's `'organisation'` verdict case, a wire identifier.
  [/(?<![\w."])[Oo]rganis(?:e|ed|es|ing|ation|ations|ational)\b(?!\s*[:=|).'])/, 'American spelling: organization'],
  [/\b(?:recogni|realis|prioriti|minimi|optimi|customi|authori|standardi|centrali|locali|summari)s(?:e|ed|es|ing|ation)\b/i, 'American spelling: -ize, not -ise'],
  [/\bre-(?:discover|test)/i, 'no hyphen: rediscover, retest'],
  // Skips identifiers that keep the old spelling on purpose: `EnquiryForm`, the
  // `#enquiry` anchor, `id="enquiry"` and the `enquiry.ts` path.
  [/(?<![#/"=\w-])[Ee]nquir(?:y|ies)\b(?!\.ts)/, 'American usage in visible copy: inquiry'],
  // Skips the `waitlist` composable: `const waitlist =`, `waitlist.open()`, `action: 'waitlist'`.
  [/(?<![\w.'])waitlist\b(?!\.[a-z(]|\s*=)/, 'the list is the "waiting list"'],
  [/\bskill map\b/i, 'the app calls it the "skill graph"'],
  [/\bOpinions\b/, 'the app renamed Opinions to "Discussions"'],
  [new RegExp(`\\b\\d{1,2} ${MONTH} \\d{4}\\b`), 'dates read "Month day, year"'],
  [/[A-Za-z]\\?'[a-z]/, 'curly apostrophes (’) in prose'],
]

test('visible copy follows the house style', () => {
  const problems = []
  for (const path of copyFiles()) {
    const lines = visible(path).split('\n')
    lines.forEach((line, i) => {
      for (const [rule, why] of HOUSE_STYLE) {
        const hit = line.match(rule)
        if (hit) problems.push(`${path}:${i + 1} "${hit[0]}" — ${why}`)
      }
    })
  }
  assert.deepEqual(problems, [])
})
