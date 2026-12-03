/**
 * Rebuild the verifier site from a tag in a clean checkout and compare it with
 * the published file list. Exits 0 when every file, the commit and the
 * verifier version match; otherwise prints each difference and exits 1.
 *
 *   node scripts/rebuild-verifier.mjs verify-v1.0.0
 *   node scripts/rebuild-verifier.mjs <ref> --list <path-or-url> [--repo <url-or-path>] [--origin <url>] [--keep]
 *
 * --list   The list to compare with. Default: `build-files.json` from the
 *          GitHub release for the tag.
 * --repo   Where to fetch the source. Default: the public repository. A local
 *          path works too, for checking a commit before tagging it.
 * --origin The ALEXANDRIA_VERIFY_ORIGIN the release was built with: the
 *          verifier's own address, once it served when the tag was published.
 *          It sets the page's canonical link, so a rebuild needs the same value.
 * --keep   Leave the checkout in place and print where it is.
 *
 * The checkout is fetched fresh into a temporary directory and built with
 * `npm ci` and `npm run generate:verifier`, the same commands the tag
 * workflow runs, so nothing from this working tree reaches it. The build
 * downloads the verifier release pinned in that commit's verifier.pin.json;
 * ALEXANDRIA_VERIFY_WASM_ARCHIVE is passed through for local checks before a
 * release carries the archive (the result then differs from any published
 * list). Use the Node version in that commit's .nvmrc: the script warns when
 * it differs.
 *
 * This script is what "repeatable" means for the verifier site: if two builds
 * of one tag differ, the build is fixed until they do not.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { FILE_LIST, compareFileLists } from './build-files.mjs'
import { VERIFIER_OUT_DIR, VERIFY_ORIGIN_ENV, siteTarget } from './site-target.mjs'

export const PUBLIC_REPO = 'ifftu-dev/alexandria-website'
export const releaseListUrl = tag => `https://github.com/${PUBLIC_REPO}/releases/download/${tag}/${FILE_LIST}`

/** A list from a URL or a file. */
export async function readList(source) {
  if (/^https:\/\//.test(source)) {
    const res = await fetch(source, { redirect: 'follow' })
    if (!res.ok) throw new Error(`GET ${source} answered ${res.status}`)
    return res.json()
  }
  return JSON.parse(readFileSync(source, 'utf8'))
}

const run = (cmd, args, opts) => execFileSync(cmd, args, { stdio: 'inherit', ...opts })

/** Fetch `ref` from `repo` into an empty directory and build the verifier site there. Returns its list. */
export function cleanBuild({ repo, ref, dir, origin = null }) {
  run('git', ['init', '--quiet', dir])
  run('git', ['-C', dir, 'fetch', '--quiet', '--depth', '1', repo, ref])
  run('git', ['-C', dir, '-c', 'advice.detachedHead=false', 'checkout', '--quiet', 'FETCH_HEAD'])

  const wanted = readFileSync(join(dir, '.nvmrc'), 'utf8').trim().replace(/^v/, '')
  if (process.versions.node !== wanted) {
    console.warn(`rebuild-verifier: running Node ${process.versions.node}; ${ref} builds with ${wanted} (.nvmrc). A difference may come from that.`)
  }

  // The checkout's own HEAD names the commit, as `git rev-parse HEAD` does in
  // the tag workflow; nothing from the calling environment overrides it.
  const env = { ...process.env, NETLIFY: 'true' }
  for (const name of ['COMMIT_REF', 'GITHUB_SHA', 'ALEXANDRIA_SITE', VERIFY_ORIGIN_ENV, 'CONTEXT']) delete env[name]
  if (origin) env[VERIFY_ORIGIN_ENV] = origin
  run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir, env })
  run('npm', ['run', 'generate:verifier'], { cwd: dir, env })

  const listFile = join(dir, VERIFIER_OUT_DIR, FILE_LIST)
  if (!existsSync(listFile)) throw new Error(`the build wrote no ${VERIFIER_OUT_DIR}/${FILE_LIST}`)
  return JSON.parse(readFileSync(listFile, 'utf8'))
}

export async function main(argv = process.argv.slice(2)) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { list: { type: 'string' }, repo: { type: 'string' }, origin: { type: 'string' }, keep: { type: 'boolean' } },
  })
  const [ref] = positionals
  if (!ref || positionals.length > 1) throw new Error('usage: rebuild-verifier.mjs <tag> [--list <path-or-url>] [--repo <url-or-path>] [--origin <url>] [--keep]')
  // Checked here, so a malformed value fails before the clone.
  const origin = values.origin ? siteTarget({ [VERIFY_ORIGIN_ENV]: values.origin }).verifyOrigin : null
  const listSource = values.list ?? releaseListUrl(ref)
  const repo = values.repo ?? `https://github.com/${PUBLIC_REPO}.git`

  const published = await readList(listSource)
  const dir = mkdtempSync(join(tmpdir(), 'alexandria-verifier-rebuild-'))
  try {
    const rebuilt = cleanBuild({ repo, ref, dir, origin })
    const diffs = compareFileLists(published, rebuilt)
    if (diffs.length) {
      console.error(`\nrebuild-verifier: ${ref} rebuilt differently from ${listSource}:`)
      for (const line of diffs) console.error(`  ${line}`)
      return 1
    }
    console.log(`\nrebuild-verifier: ${ref} rebuilt the same ${Object.keys(rebuilt.files).length} files as ${listSource} (commit ${rebuilt.commit}, verifier ${rebuilt.verifierVersion}).`)
    return 0
  }
  finally {
    if (values.keep) console.log(`rebuild-verifier: checkout kept at ${dir}`)
    else rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => process.exit(code), (error) => {
    console.error(`\nrebuild-verifier: ${error.message}\n`)
    process.exit(1)
  })
}
