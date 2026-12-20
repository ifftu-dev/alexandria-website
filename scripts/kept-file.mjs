/**
 * Build the verifier file you keep: `verify-site/kept/dist/alexandria-verifier.html`,
 * one HTML file holding the verify page, the verifier and its trust inputs,
 * and its `.sha256` beside it.
 *
 *   npm run generate:verifier && npm run build:kept-file
 *
 * Runs after the verifier site build, because the file carries the same
 * verifier bytes that build lists in `verify-site/dist/build-files.json`, and
 * that list's hash for "Checked by". It refuses to build when the list, the
 * served verifier files and `verifier.build.json` do not agree.
 *
 * Steps: Vite builds the page from verify-site/kept/ (the verify page and the
 * verifier site's frame, as a plain Vue app with every chunk in one module and
 * every asset inlined); then assembleKeptFile folds the module and stylesheet
 * into the HTML, adds the verifier as a data block
 * (verify-site/kept/embedded.ts) and puts a policy naming each inline script
 * by hash at the top of the head (keptFilePolicy). Anything left that would be
 * fetched fails the build.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { FILE_LIST } from './build-files.mjs'
import { sha256 } from './sha256.mjs'
import { STAMP_FILE } from './fetch-verifier.mjs'
import { KEPT_FILE_DIR, KEPT_FILE_NAME, VERIFIER_OUT_DIR, inlineScriptHashes, keptFilePolicy } from './site-target.mjs'
import { EMBEDDED_ID } from '../verify-site/kept/embedded.ts'
import { VERIFIER_FILES } from '../composables/useVerifierModule.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
/** Vite's output for the kept build (verify-site/kept/vite.config.ts). */
export const VITE_OUT_DIR = 'verify-site/kept/.vite'
const VITE_HTML = 'verify-site/kept/index.html'

const MIME = {
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json',
}

/** Script text that cannot end its own element or switch the parser's script states. */
function scriptText(code, name) {
  // Vue's bundled SSR fallback passes an empty comment to its renderer.
  // Escape that literal before embedding the module and hashing the CSP.
  code = code.replace(/(\.ssrRender=\([\w$]+,([\w$]+)\)=>\2\()`<!---->`(\))/g, '$1`\\x3c!---->`$3')
  if (/<!--/.test(code)) throw new Error(`${name} contains "<!--", which changes how the HTML parser reads an inline script`)
  return code.replace(/<\/script/gi, '<\\/script')
}

function styleText(css, name) {
  if (/<\/style/i.test(css)) throw new Error(`${name} contains "</style"`)
  return css
}

/** The data block holding the verifier files (base64) and the list hash. */
export function embeddedBlock({ listHash, files }) {
  const encoded = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, Buffer.from(bytes).toString('base64')]))
  return `<script type="application/json" id="${EMBEDDED_ID}">${JSON.stringify({ listHash, files: encoded })}</script>`
}

/**
 * Every attribute in `html` that would make the browser fetch something, as
 * `tag attr="value"`. `data:` URLs are inside the file; a link someone follows
 * (`<a href="https:…">`, `#…`) is not a fetch. Inline script and style bodies
 * are skipped: they are code, not markup.
 */
export function externalReferences(html) {
  const markup = html.replace(/(<(script|style)\b[^>]*>)[\s\S]*?(<\/\2>)/gi, '$1$3')
  const found = []
  for (const [, rawTag, attrs] of markup.matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    const tag = rawTag.toLowerCase()
    for (const [, attr, value] of attrs.matchAll(/\s(src|href|srcset|poster|action|formaction|data|background)\s*=\s*"([^"]*)"/gi)) {
      if (value.startsWith('data:')) continue
      if (tag === 'a' && /^(https:|mailto:|#)/.test(value)) continue
      found.push(`${tag} ${attr.toLowerCase()}="${value}"`)
    }
  }
  return found
}

/**
 * Vite's HTML, made into one file. `htmlDir` is where the HTML sits in Vite's
 * output directory, and `readAsset(path)` returns the bytes of a file Vite
 * wrote, by its path relative to that directory.
 */
export function assembleKeptFile({ html, htmlDir = '.', readAsset, verifierFiles, listHash }) {
  const read = relative => readAsset(posix.normalize(posix.join(htmlDir, relative)))
  let out = html
    .replace(/<script\b([^>]*?)\s+src="(\.\.?\/[^"]+)"([^>]*)><\/script>/g, (all, before, path, after) => {
      if (!/\btype="module"/.test(before + after)) throw new Error(`unexpected classic script ${path}`)
      return `<script type="module">${scriptText(read(path).toString('utf8'), path)}</script>`
    })
    .replace(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="(\.\.?\/[^"]+)"[^>]*>/g, (all, path) => `<style>${styleText(read(path).toString('utf8'), path)}</style>`)
    .replace(/<link\b[^>]*\brel="modulepreload"[^>]*>\n?/g, '')
    .replace(/\s(src|href)="(\.\.?\/[^"]+)"/g, (all, attr, path) => {
      const type = MIME[extname(path)]
      if (!type) throw new Error(`no type for ${path}`)
      return ` ${attr}="data:${type};base64,${read(path).toString('base64')}"`
    })
  if (!out.includes('</body>')) throw new Error('no </body> in the page')
  out = out.replace('</body>', `${embeddedBlock({ listHash, files: verifierFiles })}\n</body>`)

  const charset = '<meta charset="utf-8">'
  if (!out.includes(charset)) throw new Error(`no ${charset} in the page`)
  const policy = keptFilePolicy(inlineScriptHashes(out))
  out = out.replace(charset, `${charset}\n<meta http-equiv="Content-Security-Policy" content="${policy}">`)

  const outside = externalReferences(out)
  if (outside.length) throw new Error(`the file loads from outside the file: ${outside.join(', ')}`)
  return out
}

/**
 * The verifier files and list hash for the kept file, from the verifier site
 * build in `distDir`, after checking that the list, the files and the stamp
 * name the same build.
 */
export function verifierFromSiteBuild({ distDir, stampFile = STAMP_FILE }) {
  let list
  try { list = JSON.parse(readFileSync(join(distDir, FILE_LIST), 'utf8')) }
  catch { throw new Error(`no ${join(distDir, FILE_LIST)}: build the verifier site first (npm run generate:verifier)`) }
  const stamp = JSON.parse(readFileSync(stampFile, 'utf8'))
  if (list.commit !== stamp.commit) throw new Error(`${FILE_LIST} is for ${list.commit}, verifier.build.json for ${stamp.commit}; rebuild the verifier site`)
  const files = {}
  for (const name of VERIFIER_FILES) {
    const bytes = readFileSync(join(distDir, 'verifier', name))
    const hash = sha256(bytes)
    if (list.files[`verifier/${name}`] !== hash) throw new Error(`verifier/${name} does not match ${FILE_LIST}`)
    if (stamp.files[name] !== hash) throw new Error(`verifier/${name} does not match verifier.build.json`)
    files[name] = bytes
  }
  return { files, listHash: sha256(readFileSync(join(distDir, FILE_LIST))) }
}

export async function buildKeptFile({ root = ROOT } = {}) {
  const { files, listHash } = verifierFromSiteBuild({ distDir: join(root, VERIFIER_OUT_DIR) })
  const { build } = await import('vite')
  await build({ configFile: join(root, 'verify-site/kept/vite.config.ts'), logLevel: 'warn' })
  const viteOut = join(root, VITE_OUT_DIR)
  const html = assembleKeptFile({
    html: readFileSync(join(viteOut, VITE_HTML), 'utf8'),
    htmlDir: posix.dirname(VITE_HTML),
    readAsset: path => readFileSync(join(viteOut, path)),
    verifierFiles: files,
    listHash,
  })
  const outDir = join(root, KEPT_FILE_DIR)
  mkdirSync(outDir, { recursive: true })
  const file = join(outDir, KEPT_FILE_NAME)
  writeFileSync(file, html)
  const hash = sha256(Buffer.from(html))
  writeFileSync(`${file}.sha256`, `${hash}  ${KEPT_FILE_NAME}\n`)
  return { file, hash }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildKeptFile().then(({ file, hash }) => {
    console.log(`kept-file: wrote ${file} (sha256 ${hash})`)
  }).catch((error) => {
    console.error(`\nkept-file: ${error.message}\n`)
    process.exit(1)
  })
}
