/**
 * Serve `dist/` with the headers Netlify would send from `dist/_headers`, and
 * with Netlify's flat-file lookup (`/verify` -> `verify.html`). For the local
 * browser suite (playwright.local.config.ts); not a production server.
 *
 *   node tests/serve-dist.mjs [port]
 */
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readRules, served } from '../scripts/netlify-headers.mjs'

// `dist/`, or the directory in SERVE_DIST (verify-site/dist for the verifier site).
const DIST = fileURLToPath(new URL(`../${process.env.SERVE_DIST ?? 'dist'}/`, import.meta.url))
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 4319)
const rules = readRules(join(DIST, '_headers'))
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'text/xml',
}

const isFile = path => existsSync(path) && statSync(path).isFile()

function resolve(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '')
  const base = join(DIST, clean)
  if (!base.startsWith(DIST.slice(0, -1))) return null
  for (const candidate of [base, `${base.replace(/\/$/, '')}.html`, join(base, 'index.html')]) {
    if (isFile(candidate)) return candidate
  }
  return null
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const file = resolve(pathname)
  const status = file ? 200 : 404
  const body = readFileSync(file ?? join(DIST, '404.html'))
  res.writeHead(status, {
    ...served(rules, pathname),
    'content-type': TYPES[extname(file ?? '404.html')] ?? 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}).listen(PORT, () => console.log(`serving ${DIST} on http://localhost:${PORT}`))
