/**
 * The "Checked by" line under Details: the verifier version and the site's
 * commit the page was built with, and the SHA-256 of the build's file list
 * when the site serves one.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BUILD_FILES_PATH, buildFilesHash, checkedBy } from '../utils/checkedBy.ts'

const BUILD = {
  version: '0.11.2-alpha',
  commit: '3f9c2a1b7e04d5c6b7a8f9e0d1c2b3a4f5e6d7c8',
  files: {},
}
// sha256("hello\n"), the worked example from sha256sum.
const LIST = 'hello\n'
const LIST_HASH = '5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03'

test('the line names the verifier version and the commit, and the list hash only when served', () => {
  assert.deepEqual(checkedBy(BUILD, null), {
    version: '0.11.2-alpha',
    commit: '3f9c2a1b7e04d5c6b7a8f9e0d1c2b3a4f5e6d7c8',
    commitShort: '3f9c2a1b7e04',
    listHash: null,
    listHashShort: null,
  })
  const served = checkedBy(BUILD, LIST_HASH)
  assert.equal(served.listHash, LIST_HASH)
  assert.equal(served.listHashShort, '5891b5b522d5')
  assert.equal(checkedBy({ ...BUILD, commit: null }, null).commitShort, null)
})

test('the list hash is the SHA-256 of /build-files.json from the page\'s own origin', async () => {
  const seen = []
  const fetch = async (url) => { seen.push(url); return new Response(LIST) }
  assert.equal(await buildFilesHash({ fetch }), LIST_HASH)
  assert.deepEqual(seen, [BUILD_FILES_PATH])
  assert.equal(BUILD_FILES_PATH, '/build-files.json')
})

test('no list (the marketing site\'s build of the page) or a failed fetch leaves the hash out', async () => {
  assert.equal(await buildFilesHash({ fetch: async () => new Response('Not found', { status: 404 }) }), null)
  assert.equal(await buildFilesHash({ fetch: async () => { throw new TypeError('offline') } }), null)
})
