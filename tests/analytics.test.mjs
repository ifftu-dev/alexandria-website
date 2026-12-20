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

test('the tagged-events Plausible script is configured', () => {
  const config = read('nuxt.config.ts')
  assert.match(config, /https:\/\/plausible\.io\/js\/script\.[^']*tagged-events/)
  assert.match(config, /'data-domain':\s*'alexandria\.ifftu\.dev'/)
})

// Plausible's click handler stops walking the DOM at any ancestor <form>;
// conversions must be tagged on the <form> element itself.
test('no Plausible goal class sits inside a form where click listeners ignore it', () => {
  const files = [...walk('pages'), ...walk('components'), ...walk('layouts'), 'app.vue', 'error.vue']
    .filter(path => path.endsWith('.vue'))
  const buried = []
  for (const path of files) {
    const src = read(path).replace(/<!--[\s\S]*?-->/g, '')
    for (const match of src.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)) {
      const inner = match[1] ?? ''
      for (const hit of inner.matchAll(/<([a-zA-Z][\w-]*)[^>]*plausible-event-name=[^\s"'>]+/g)) {
        buried.push(`${path}: <${hit[1]}> inside <form>`)
      }
    }
  }
  assert.deepEqual(buried, [])
})

test('every internal link to a tracked page carries its Plausible goal class', () => {
  const goals = {
    '/verify': 'Nav-Verify',
    '/technology': 'Nav-Technology',
    '/blog': 'Nav-Blog',
    '/why-recognition': 'Nav-Recognition',
    '/learners': 'Nav-Learners',
    '/cloud': 'Nav-Cloud',
    '/cloud#hiring': 'Nav-Recruiter',
    '/cloud#learning-programs': 'Nav-Institutions',
    '/cloud#pilot': 'Nav-Pilots',
  }
  const files = [...walk('pages'), ...walk('components'), ...walk('layouts')]
    .filter(path => path.endsWith('.vue'))
  const untagged = []
  for (const path of files) {
    const src = read(path).replace(/<!--[\s\S]*?-->/g, '')
    for (const match of src.matchAll(/<(?:NuxtLink|a)\b([^>]*)>/g)) {
      const attrs = match[1] ?? ''
      const target = attrs.match(/\b(?:to|href)="([^"]+)"/)?.[1]
      if (!target || !(target in goals)) continue
      const goal = goals[target]
      if (!attrs.includes(`plausible-event-name=${goal}`)) {
        untagged.push(`${path}: ${target} → expected plausible-event-name=${goal}`)
      }
    }
  }
  assert.deepEqual(untagged, [])
})
