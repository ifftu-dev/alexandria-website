/**
 * Read a `_headers` file the way Netlify serves it: every rule whose path matches
 * applies, and where two set the same header the LAST match wins. That is what
 * production shows for `/_nuxt/builds/latest.json` (see scripts/order-headers.mjs),
 * and it is the rule the per-page policy relies on.
 */
import { readFileSync } from 'node:fs'

/** `[{ path, headers: [[name, value], ...] }]` in file order. */
export function parseHeaders(text) {
  const rules = []
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) { rules.push({ path: line.trim(), headers: [] }); continue }
    const at = line.indexOf(':')
    rules.at(-1)?.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()])
  }
  return rules
}

const pattern = path => new RegExp(`^${path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`)

/** Header name (lower-cased) -> every value the matching rules set, in order. */
export function matching(rules, urlPath) {
  const out = new Map()
  for (const rule of rules) {
    if (!pattern(rule.path).test(urlPath)) continue
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase()
      out.set(key, [...(out.get(key) ?? []), value])
    }
  }
  return out
}

/** What Netlify sends: the last value per header. */
export function served(rules, urlPath) {
  return Object.fromEntries([...matching(rules, urlPath)].map(([k, v]) => [k, v.at(-1)]))
}

export const readRules = file => parseHeaders(readFileSync(file, 'utf8'))
