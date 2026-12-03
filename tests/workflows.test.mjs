/**
 * Who can publish the verifier site: only the tag workflow, only from a
 * `verify-v*` tag, and only it holds the deploy token.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const DIR = fileURLToPath(new URL('../.github/workflows/', import.meta.url))
const PUBLISH = 'verifier-publish.yml'
const read = name => readFileSync(join(DIR, name), 'utf8')
const workflows = readdirSync(DIR).filter(f => /\.ya?ml$/.test(f))

/** The lines of a top-level key's block, comments dropped. */
function block(yaml, key) {
  const lines = yaml.split('\n')
  const start = lines.findIndex(l => l === `${key}:`)
  if (start < 0) return []
  const end = lines.findIndex((l, i) => i > start && /^\S/.test(l) && !l.startsWith('#'))
  return lines.slice(start + 1, end < 0 ? undefined : end).map(l => l.replace(/\s+#.*$/, '')).filter(l => l.trim() && !l.trim().startsWith('#'))
}

test('the publish workflow runs only on a pushed verify-v* tag', () => {
  const yaml = read(PUBLISH)
  assert.deepEqual(block(yaml, 'on'), ['  push:', '    tags:', '      - "verify-v*"'])
  assert.doesNotMatch(yaml, /workflow_dispatch|workflow_call|pull_request|schedule|branches:/)
  assert.match(yaml, /^\s+if: startsWith\(github\.ref, 'refs\/tags\/verify-v'\)$/m)
})

test('the publish workflow builds with the pinned verifier, never a local archive', () => {
  const yaml = read(PUBLISH)
  assert.doesNotMatch(yaml, /ALEXANDRIA_VERIFY_WASM_ARCHIVE/)
  assert.match(yaml, /CONTEXT: production/)
  assert.match(yaml, /npm ci\b/)
  assert.match(yaml, /node-version-file: "?\.nvmrc"?/)
})

test('the publish workflow signs the list, attaches it to the release and checks the signature', () => {
  const yaml = read(PUBLISH)
  assert.match(yaml, /id-token: write/)
  assert.match(yaml, /cosign sign-blob/)
  assert.match(yaml, /cosign verify-blob/)
  assert.match(yaml, /build-files\.json\.sigstore\.json/)
  assert.match(yaml, /gh release create/)
})

test('the publish workflow builds, tests and signs the verifier file you keep and attaches it to the same release', () => {
  const yaml = read(PUBLISH)
  const at = text => { const i = yaml.indexOf(text); assert.ok(i >= 0, `${text} missing`); return i }
  assert.ok(at('npm run build:kept-file') < at('npm run test:e2e:kept'))
  assert.ok(at('npm run test:e2e:kept') < at('cosign sign-blob --yes --new-bundle-format --bundle alexandria-verifier.html.sigstore.json alexandria-verifier.html'))
  assert.match(yaml, /cosign verify-blob[\s\S]*--bundle alexandria-verifier\.html\.sigstore\.json[\s\S]*alexandria-verifier\.html\n/)
  assert.match(yaml, /sha256sum -c alexandria-verifier\.html\.sha256/)
  const release = yaml.slice(at('gh release create'))
  for (const asset of ['alexandria-verifier.html', 'alexandria-verifier.html.sha256', 'alexandria-verifier.html.sigstore.json']) {
    assert.match(release, new RegExp(`verify-site/kept/dist/${asset.replaceAll('.', '\\.')}$`, 'm'), asset)
  }
  assert.ok(at('gh release create') < at('netlify-cli'), 'released before the deploy, as the list is')
})

test('CI builds the verifier file you keep and opens it in a browser', () => {
  const yaml = read('ci.yml')
  assert.match(yaml, /npm run build:kept-file/)
  assert.match(yaml, /npm run test:e2e:kept/)
})

test('the deploy token is named in the publish workflow only, inside its protected environment', () => {
  const holders = workflows.filter(name => /NETLIFY_AUTH_TOKEN|secrets\.NETLIFY/.test(read(name)))
  assert.deepEqual(holders, [PUBLISH])
  assert.match(read(PUBLISH), /^\s+environment: verifier-production$/m)
})

test('CI builds the verifier site twice in clean runners and compares the lists', () => {
  const yaml = read('ci.yml')
  assert.match(yaml, /repeatable:/)
  assert.match(yaml, /node scripts\/build-files\.mjs compare/)
})

test('CI builds the verifier file you keep in both clean runners and compares them', () => {
  const yaml = read('ci.yml')
  const build = yaml.slice(yaml.indexOf('repeatable-build:'), yaml.indexOf('\n  repeatable:'))
  assert.match(build, /npm run build:kept-file/)
  assert.match(build, /path: \$\{\{ matrix\.run \}\}\/website\/verify-site\/kept\/dist/)
  assert.match(yaml, /diff -r kept\/kept-file-first kept\/kept-file-second/)
})

test('every third-party action that installs cosign is pinned by commit', () => {
  for (const name of workflows) {
    for (const [, ref] of read(name).matchAll(/uses: sigstore\/cosign-installer@(\S+)/g)) {
      assert.match(ref, /^[0-9a-f]{40}$/, `${name}: cosign-installer@${ref}`)
    }
  }
})

test('CI runs with read-only repository access by default', () => {
  assert.deepEqual(block(read('ci.yml'), 'permissions'), ['  contents: read'])
})
