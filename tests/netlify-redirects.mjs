/**
 * Read `_redirects` the way Netlify applies it: the first rule whose path
 * matches wins, and a rule without `!` is skipped when a file exists at the
 * requested path. Enough of the format for the rules this site writes.
 */
import { readFileSync } from 'node:fs'

/** `[{ from, to, status, force }]` in file order. */
export function parseRedirects(text) {
  return text.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map((line) => {
      const [from, to, code = '301'] = line.split(/\s+/)
      return { from, to, status: Number.parseInt(code, 10), force: code.endsWith('!') }
    })
}

const pattern = from => new RegExp(`^${from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '(.*)')}$`)

/**
 * The rule Netlify applies to a request path, or null when the file is served.
 * `exists(path)` says whether a file would answer the path on its own.
 */
export function resolveRedirect(rules, urlPath, exists = () => false) {
  for (const rule of rules) {
    const match = pattern(rule.from).exec(urlPath)
    if (!match) continue
    if (!rule.force && exists(urlPath)) return null
    return { status: rule.status, location: rule.to.replace(':splat', match[1] ?? '') }
  }
  return null
}

/**
 * Where a browser lands after one redirect: a Location without a fragment keeps
 * the fragment of the address that was requested (Fetch standard, HTTP-redirect
 * fetch). The fragment never reaches the server.
 */
export function follow(rules, address, exists) {
  const from = new URL(address)
  const hit = resolveRedirect(rules, from.pathname, exists)
  if (!hit) return null
  const to = new URL(hit.location, from)
  if (!to.search) to.search = from.search
  if (!to.hash) to.hash = from.hash
  return { status: hit.status, url: to.href }
}

export const readRedirects = file => parseRedirects(readFileSync(file, 'utf8'))
