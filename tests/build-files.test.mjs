/**
 * The verifier site's file list (scripts/build-files.mjs): every file in the
 * output with its SHA-256, the commit and the verifier version, in an order
 * that does not depend on the file system.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { buildFileList, compareFileLists, serializeFileList } from '../scripts/build-files.mjs'

const work = mkdtempSync(join(tmpdir(), 'alexandria-build-files-'))
after(() => rmSync(work, { recursive: true, force: true }))

// sha256 of the literal bytes, computed once with `printf %s <bytes> | shasum -a 256`.
const SHA = {
  page: '93883e119ff6a20c7097184d72bc4d1cc76da0c3b45ed02ae718ce9f1b9aad9c',
}

let n = 0
/** A small output directory, written in a scrambled order. */
function fixture(files) {
  const dir = join(work, `out-${++n}`)
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), body)
  }
  return dir
}

const FILES = {
  'verify.html': '<p>page</p>',
  'verifier/trust.json': '{"roots":[]}',
  '_nuxt/b.js': 'b()',
  '_headers': '/*\n  X-Frame-Options: DENY\n',
  '_nuxt/A.js': 'A()',
  'verifier/alexandria_verify_wasm_bg.wasm': Buffer.from([0, 97, 115, 109]),
  'sample-share.json': '{}',
}

test('every file is listed once with its SHA-256, in code-point order of its path', () => {
  const list = buildFileList({ dir: fixture(FILES), commit: 'abc123', verifierVersion: '0.11.2-alpha' })
  assert.deepEqual(Object.keys(list.files), [
    '_headers',
    '_nuxt/A.js',
    '_nuxt/b.js',
    'sample-share.json',
    'verifier/alexandria_verify_wasm_bg.wasm',
    'verifier/trust.json',
    'verify.html',
  ])
  assert.equal(list.files['verify.html'], SHA.page)
  for (const hash of Object.values(list.files)) assert.match(hash, /^[0-9a-f]{64}$/)
  assert.equal(list.commit, 'abc123')
  assert.equal(list.verifierVersion, '0.11.2-alpha')
})

test('a changed byte in one file changes that file\'s hash and no other', () => {
  const before = buildFileList({ dir: fixture(FILES), commit: 'abc123', verifierVersion: '1.0.0' })
  const changed = { ...FILES, 'verifier/trust.json': '{"roots":[1]}' }
  const after = buildFileList({ dir: fixture(changed), commit: 'abc123', verifierVersion: '1.0.0' })
  const differ = Object.keys(before.files).filter(path => before.files[path] !== after.files[path])
  assert.deepEqual(differ, ['verifier/trust.json'])
  assert.deepEqual(Object.keys(after.files), Object.keys(before.files))
})

test('the same files written in another order serialize to the same bytes', () => {
  const reversed = Object.fromEntries(Object.entries(FILES).reverse())
  const a = serializeFileList(buildFileList({ dir: fixture(FILES), commit: 'abc123', verifierVersion: '1.0.0' }))
  const b = serializeFileList(buildFileList({ dir: fixture(reversed), commit: 'abc123', verifierVersion: '1.0.0' }))
  assert.equal(a, b)
  assert.ok(a.endsWith('}\n'))
  assert.deepEqual(Object.keys(JSON.parse(a)), ['format', 'commit', 'verifierVersion', 'files'])
})

test('the list leaves out itself and its signature bundle', () => {
  const dir = fixture({ ...FILES, 'build-files.json': '{}', 'build-files.json.sigstore.json': '{}' })
  const list = buildFileList({ dir, commit: 'abc123', verifierVersion: '1.0.0' })
  assert.equal(Object.keys(list.files).length, Object.keys(FILES).length)
  assert.ok(!('build-files.json' in list.files))
  assert.ok(!('build-files.json.sigstore.json' in list.files))
})

test('comparing two lists names every file that differs, is missing or is extra', () => {
  const published = { format: 1, commit: 'abc', verifierVersion: '1.0.0', files: { 'a.js': '1'.repeat(64), 'b.js': '2'.repeat(64), 'c.js': '3'.repeat(64) } }
  const rebuilt = { format: 1, commit: 'abc', verifierVersion: '1.0.0', files: { 'a.js': '1'.repeat(64), 'b.js': '4'.repeat(64), 'd.js': '5'.repeat(64) } }
  assert.deepEqual(compareFileLists(published, structuredClone(published)), [])
  assert.deepEqual(compareFileLists(published, rebuilt), [
    `b.js: published ${'2'.repeat(64)}, rebuilt ${'4'.repeat(64)}`,
    'c.js: published, not rebuilt',
    'd.js: rebuilt, not published',
  ])
})

test('comparing two lists names a different commit, verifier version or format', () => {
  const published = { format: 1, commit: 'abc', verifierVersion: '1.0.0', files: {} }
  assert.deepEqual(compareFileLists(published, { format: 2, commit: 'def', verifierVersion: '1.0.1', files: {} }), [
    'format: published 1, rebuilt 2',
    'commit: published abc, rebuilt def',
    'verifierVersion: published 1.0.0, rebuilt 1.0.1',
  ])
})
