/**
 * Runs after `nuxt generate`, before scripts/order-headers.mjs, on the output
 * directory of the site being built (scripts/site-target.mjs).
 *
 * Marketing site: when ALEXANDRIA_VERIFY_ORIGIN is set, put the `/verify`
 * redirect at the top of `_redirects`, ahead of Nitro's catch-all.
 *
 * Verifier site: set each payload's prerender time to the commit's time
 * (pinPrerenderedAt), so two builds of one commit match; add its headers
 * (verifierHeaders) for every path to `_headers`, naming each inline script of
 * the built pages by hash; and replace `_redirects` (its root opens the verify
 * page, other paths go to the main site).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { VERIFY_ORIGIN_ENV, inlineScriptHashes, siteTarget, verifierHeaders, verifierRedirectRules, verifyRedirectRules } from './site-target.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/**
 * Nuxt stamps every prerendered payload with the time it was rendered
 * (`prerenderedAt`, read by the client only as "this page was prerendered").
 * Replace it with `at`, so two builds of one commit write the same bytes.
 * `text` is a page, whose payloads sit in `__NUXT_DATA__` script blocks, or an
 * extracted `_payload.json`. Only the number the payload's root points to is
 * changed; nothing is reserialized.
 */
export function pinPrerenderedAt(text, at) {
  const pin = (json) => {
    let data
    try { data = JSON.parse(json) }
    catch { return json }
    const index = Array.isArray(data) ? data[0]?.prerenderedAt : undefined
    const value = Number.isInteger(index) ? data[index] : undefined
    if (!Number.isInteger(value)) return json
    return json.replace(new RegExp(`([,[])${value}(?=[,\\]])`, 'g'), `$1${at}`)
  }
  if (text.trimStart().startsWith('[')) return pin(text)
  return text.replace(/(<script\b[^>]*\bid="__NUXT_DATA__"[^>]*>)([\s\S]*?)(<\/script>)/g, (_, open, json, close) => `${open}${pin(json)}${close}`)
}

/**
 * The time a build of this commit says it was made, in milliseconds:
 * `SOURCE_DATE_EPOCH` (seconds) when set, else the commit's time, so it is the
 * same for every build of one commit.
 */
export function sourceTime(env = process.env) {
  if (env.SOURCE_DATE_EPOCH) return Number(env.SOURCE_DATE_EPOCH) * 1000
  const seconds = execFileSync('git', ['log', '-1', '--format=%ct'], { cwd: ROOT, encoding: 'utf8' }).trim()
  if (!/^\d+$/.test(seconds)) throw new Error('no commit time; build from a git checkout or set SOURCE_DATE_EPOCH')
  return Number(seconds) * 1000
}

export async function finishOutput({ outDir, env = process.env, prerenderedAt }) {
  const target = siteTarget(env)
  if (target.verifier) {
    const at = prerenderedAt ?? sourceTime(env)
    for (const file of readdirSync(outDir, { recursive: true }).map(String).filter(f => /(\.html|_payload\.json)$/.test(f))) {
      const path = join(outDir, file)
      const before = readFileSync(path, 'utf8')
      const after = pinPrerenderedAt(before, at)
      if (after !== before) writeFileSync(path, after)
    }
    const html = readdirSync(outDir, { recursive: true }).filter(f => String(f).endsWith('.html'))
    const hashes = html.flatMap(f => inlineScriptHashes(readFileSync(join(outDir, String(f)), 'utf8')))
    if (!hashes.length) throw new Error(`no inline scripts found in ${outDir}; is the verifier site built?`)
    const rule = ['/*', ...Object.entries(verifierHeaders(hashes)).map(([name, value]) => `  ${name}: ${value}`)].join('\n')
    const headersFile = join(outDir, '_headers')
    const current = existsSync(headersFile) ? readFileSync(headersFile, 'utf8') : ''
    if (/^\/\*\s*$/m.test(current)) throw new Error(`${headersFile} already has a /* rule; run finish-output once per build`)
    writeFileSync(headersFile, `${rule}\n${current}`)
    writeFileSync(join(outDir, '_redirects'), `${verifierRedirectRules()}\n`)
    console.log(`finish-output: verifier headers written with ${new Set(hashes).size} inline script hashes`)
    return
  }
  if (target.verifyOrigin) {
    const file = join(outDir, '_redirects')
    const current = existsSync(file) ? readFileSync(file, 'utf8') : ''
    const block = `# The verify page lives on its own host (${VERIFY_ORIGIN_ENV}).\n${verifyRedirectRules(target.verifyOrigin)}\n`
    writeFileSync(file, `${block}\n${current}`)
    console.log(`finish-output: /verify redirects to ${target.verifyOrigin}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  Promise.resolve().then(() => finishOutput({ outDir: join(ROOT, siteTarget().outDir) })).catch((error) => {
    console.error(`\nfinish-output: ${error.message}\n`)
    process.exit(1)
  })
}
