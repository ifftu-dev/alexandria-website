/**
 * Fetch the pinned browser build of the reference verifier for /verify.
 *
 * The app repository attaches `alexandria-verify-wasm-<version>.tar.gz` (the
 * WebAssembly module, its JavaScript glue and `trust.json`) to its releases.
 * `verifier.pin.json` names the version and the archive's sha256; this script
 * downloads that asset, refuses it unless the checksum matches, and unpacks it
 * into `public/verifier/` (gitignored), which the build copies to `/verifier/`.
 *
 * `ALEXANDRIA_VERIFY_WASM_ARCHIVE=/path/to/archive.tar.gz` uses a local archive
 * instead, for development and tests before a release carries one. It is still
 * checked, against the `<archive>.sha256` file beside it, which shows only that
 * the file is intact. So it is refused when Netlify's `CONTEXT` is `production`.
 *
 * After installing, it writes `verifier.build.json` (gitignored): the verifier
 * version, the site's commit and the SHA-256 of each file the page runs. The
 * build compiles it into /verify (utils/verifierBuild.ts), which checks the
 * served files against it before running them and shows the version and commit
 * under Details.
 *
 * Runs before `nuxt generate` (package.json). Any failure exits non-zero, so a
 * placeholder pin, a missing asset or a checksum mismatch stops the build.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const REPO = 'ifftu-dev/alexandria'
export const ENV_ARCHIVE = 'ALEXANDRIA_VERIFY_WASM_ARCHIVE'
/** Files the page needs; anything else in the archive is copied along. */
export const REQUIRED = ['alexandria_verify_wasm.js', 'alexandria_verify_wasm_bg.wasm', 'trust.json']

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const PIN_FILE = join(ROOT, 'verifier.pin.json')
export const OUT_DIR = join(ROOT, 'public', 'verifier')
export const STAMP_FILE = join(ROOT, 'verifier.build.json')

export const assetName = version => `alexandria-verify-wasm-${version}.tar.gz`
export const assetUrl = version =>
  `https://github.com/${REPO}/releases/download/v${version}/${assetName(version)}`

const HEX64 = /^[0-9a-f]{64}$/

/** Read the pin. Throws on the placeholder, so a build cannot ship without one. */
export function readPin(file = PIN_FILE) {
  const { version, sha256 } = JSON.parse(readFileSync(file, 'utf8'))
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+/.test(version) || typeof sha256 !== 'string' || !HEX64.test(sha256)) {
    throw new Error(
      `verifier.pin.json holds no release (version ${JSON.stringify(version)}). `
      + `No app release carries ${assetName('<version>')} yet, so /verify has no verifier to ship. `
      + `Pin a release's version and sha256, or set ${ENV_ARCHIVE} to a locally built archive. See docs/deployment.md.`,
    )
  }
  return { version, sha256 }
}

export function sha256Of(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

/** The digest in a `sha256sum`-style file: a bare hex digest or `<hex>  <name>`. */
export function readChecksumFile(file) {
  let text
  try { text = readFileSync(file, 'utf8') }
  catch { throw new Error(`no checksum file at ${file}; a local archive needs its .sha256 beside it`) }
  const digest = text.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
  if (!HEX64.test(digest)) throw new Error(`${file} does not start with a sha256 hex digest`)
  return digest
}

/** Check, list, extract and install. Throws before touching `outDir` on any problem. */
export function installArchive({ archive, expected, outDir = OUT_DIR }) {
  const actual = sha256Of(archive)
  if (actual !== expected) {
    throw new Error(`checksum mismatch for ${archive}: expected ${expected}, got ${actual}`)
  }

  const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).split('\n').filter(Boolean)
  for (const entry of entries) {
    if (entry.startsWith('/') || entry.split('/').includes('..')) {
      throw new Error(`refusing archive entry outside its root: ${entry}`)
    }
  }
  // Only plain files and directories: a link entry could point a later entry
  // outside the staging directory during extraction.
  const types = execFileSync('tar', ['-tvzf', archive], { encoding: 'utf8' }).split('\n').filter(Boolean)
  for (const line of types) {
    if (!['-', 'd'].includes(line[0])) throw new Error(`refusing non-file archive entry: ${line}`)
  }

  const staging = mkdtempSync(join(tmpdir(), 'alexandria-verifier-'))
  try {
    execFileSync('tar', ['-xzf', archive, '-C', staging])
    // Accept the files at the top level or inside one wrapping directory.
    let root = staging
    const top = readdirSync(root)
    if (top.length === 1 && lstatSync(join(root, top[0])).isDirectory()) root = join(root, top[0])

    const walk = dir => readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) throw new Error(`refusing symlink in archive: ${name}`)
      return stat.isDirectory() ? walk(path) : [path]
    })
    walk(root)
    const missing = REQUIRED.filter(name => !readdirSync(root).includes(name))
    if (missing.length) throw new Error(`archive lacks ${missing.join(', ')}`)

    rmSync(outDir, { recursive: true, force: true })
    cpSync(root, outDir, { recursive: true })
  }
  finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

/**
 * What /verify is built with: the verifier version, the site's commit, and the
 * SHA-256 of each file the page runs (REQUIRED), read from the installed copy.
 */
export function buildStamp({ dir = OUT_DIR, version, commit }) {
  const files = Object.fromEntries(REQUIRED.map(name => [name, sha256Of(join(dir, name))]))
  return { version, commit, files }
}

/** The commit being built: Netlify's `COMMIT_REF`, GitHub's `GITHUB_SHA`, else `git rev-parse HEAD`, else null. */
export function sourceCommit(env = process.env) {
  if (env.COMMIT_REF) return env.COMMIT_REF
  if (env.GITHUB_SHA) return env.GITHUB_SHA
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null }
  catch { return null }
}

/** The version in a local archive's file name, as the release names it. */
export function localVersion(archive) {
  return /alexandria-verify-wasm-(\d+\.\d+\.\d+[^/]*?)\.tar\.gz$/.exec(archive)?.[1] ?? null
}

function writeStamp(version, env) {
  writeFileSync(STAMP_FILE, `${JSON.stringify(buildStamp({ version, commit: sourceCommit(env) }), null, 2)}\n`)
}

async function download(url, to) {
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) throw new Error(`GET ${url} answered ${res.status}`)
  writeFileSync(to, Buffer.from(await res.arrayBuffer()))
}

export async function main(env = process.env) {
  const local = env[ENV_ARCHIVE]
  if (local && env.CONTEXT === 'production') {
    // An archive checked only against the .sha256 beside it proves nothing
    // about where it came from. Production ships the pinned release.
    throw new Error(`${ENV_ARCHIVE} is refused in a production deploy (Netlify CONTEXT=production). Unset it; production builds use the release pinned in verifier.pin.json.`)
  }
  if (local) {
    const expected = readChecksumFile(`${local}.sha256`)
    installArchive({ archive: local, expected })
    writeStamp(localVersion(local) ?? 'local', env)
    console.warn(`fetch-verifier: installed LOCAL archive ${local} (${expected}) from ${ENV_ARCHIVE}, not the pinned release`)
    return
  }

  const { version, sha256 } = readPin()
  const work = mkdtempSync(join(tmpdir(), 'alexandria-verifier-dl-'))
  try {
    const archive = join(work, assetName(version))
    await download(assetUrl(version), archive)
    installArchive({ archive, expected: sha256 })
    writeStamp(version, env)
    console.log(`fetch-verifier: installed ${assetName(version)} (${sha256})`)
  }
  finally {
    rmSync(work, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`\nfetch-verifier: ${error.message}\n`)
    process.exit(1)
  })
}
