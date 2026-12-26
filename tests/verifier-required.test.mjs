/**
 * The vector and lookup tests skip without the verifier module only locally.
 * In CI a missing module is a failure, so a broken fetch cannot pass quietly.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { skipWithoutVerifier } from './vector-support.mjs'

const NOTE = 'no public/verifier: set ALEXANDRIA_VERIFY_WASM_ARCHIVE and run npm run fetch:verifier'

test('a missing module skips locally and fails in CI', () => {
  assert.equal(skipWithoutVerifier({ present: true, env: {} }), false)
  assert.equal(skipWithoutVerifier({ present: true, env: { CI: 'true' } }), false)
  assert.equal(skipWithoutVerifier({ present: false, env: {} }), NOTE)
  assert.throws(() => skipWithoutVerifier({ present: false, env: { CI: 'true' } }), /CI.*public\/verifier/s)
  // The job that runs before any module exists says so explicitly.
  assert.equal(skipWithoutVerifier({ present: false, env: { CI: 'true', ALEXANDRIA_VERIFIER_ABSENT_OK: '1' } }), NOTE)
})
