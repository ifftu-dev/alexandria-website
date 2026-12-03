import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const walk = dir => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`])

/** The goals the registration script creates in Plausible. */
function registeredGoals() {
  const block = read('scripts/create-plausible-goals.sh').match(/GOALS=\(([\s\S]*?)\)/)
  assert.ok(block, 'no GOALS=( … ) list in scripts/create-plausible-goals.sh')
  return new Set(block[1].split(/\s+/).filter(Boolean))
}

// Plausible drops an event whose name has no goal, without an error anywhere,
// so a tagged link with an unregistered name is a funnel that silently reads zero.
test('every tagged event name is registered as a Plausible goal', () => {
  const goals = registeredGoals()
  const files = [...walk('pages'), ...walk('components'), ...walk('layouts'), 'app.vue', 'error.vue']
    .filter(path => path.endsWith('.vue'))
  const missing = new Set()
  for (const path of files) {
    for (const [, name] of read(path).matchAll(/plausible-event-name=([\w-]+)/g)) {
      if (!goals.has(name)) missing.add(`${name} (${path})`)
    }
  }
  assert.deepEqual([...missing], [])
})
