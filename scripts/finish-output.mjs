/**
 * Runs after `nuxt generate`, before scripts/order-headers.mjs, on the output
 * directory of the site being built (scripts/site-target.mjs).
 *
 * Marketing site: when ALEXANDRIA_VERIFY_ORIGIN is set, put the `/verify`
 * redirect at the top of `_redirects`, ahead of Nitro's catch-all.
 *
 * Verifier site: add its headers (verifierHeaders) for every path to
 * `_headers`, naming each inline script of the built pages by hash, and
 * replace `_redirects` (its root opens the verify page, other paths go to the
 * main site).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { VERIFY_ORIGIN_ENV, inlineScriptHashes, siteTarget, verifierHeaders, verifierRedirectRules, verifyRedirectRules } from './site-target.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

export async function finishOutput({ outDir, env = process.env }) {
  const target = siteTarget(env)
  if (target.verifier) {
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
