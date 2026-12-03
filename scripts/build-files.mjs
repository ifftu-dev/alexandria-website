/**
 * Write `build-files.json` into the verifier site's output: every file in it
 * with its SHA-256, the commit it was built from and the verifier version.
 *
 * `node scripts/build-files.mjs compare <a> <b>` prints the differences between
 * two lists and exits 1 on any.
 *
 * Runs last in `npm run generate` (after scripts/order-headers.mjs, so
 * `_headers` is final) and does nothing for the marketing site. The tag
 * workflow (.github/workflows/verifier-publish.yml) signs this file and
 * publishes it with its Sigstore bundle; scripts/rebuild-verifier.mjs rebuilds
 * a tag and compares against it. The page shows a short hash of it under
 * Details.
 *
 * Format (`format: 1`):
 *
 *   {
 *     "format": 1,
 *     "commit": "<40-hex commit>",
 *     "verifierVersion": "<version from verifier.build.json>",
 *     "files": { "<path>": "<sha256 hex>", ... }
 *   }
 *
 * Paths are relative to the output root with `/` separators and no leading
 * slash, sorted by UTF-16 code unit. The list leaves out itself and its
 * Sigstore bundle, which are written after it. Serialized with two-space
 * indentation and a trailing newline, so equal lists are equal bytes.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { STAMP_FILE } from './fetch-verifier.mjs'
import { siteTarget } from './site-target.mjs'

export const FILE_LIST = 'build-files.json'
export const FILE_LIST_BUNDLE = `${FILE_LIST}.sigstore.json`
export const FILE_LIST_FORMAT = 1

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const UNLISTED = new Set([FILE_LIST, FILE_LIST_BUNDLE])

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** The file list for the output in `dir`. */
export function buildFileList({ dir, commit, verifierVersion }) {
  const paths = walk(dir)
    .map(file => relative(dir, file).split(sep).join('/'))
    .filter(path => !UNLISTED.has(path))
    .sort(byCodeUnit)
  const files = Object.fromEntries(paths.map(path => [path, createHash('sha256').update(readFileSync(join(dir, path))).digest('hex')]))
  return { format: FILE_LIST_FORMAT, commit, verifierVersion, files }
}

/** The bytes written to `build-files.json`. */
export function serializeFileList(list) {
  return `${JSON.stringify(list, null, 2)}\n`
}

/**
 * Every difference between two file lists, one line each, or an empty array
 * when they are the same. `labels` name the two sides in the lines.
 */
export function compareFileLists(a, b, labels = ['published', 'rebuilt']) {
  const [left, right] = labels
  const out = []
  for (const key of ['format', 'commit', 'verifierVersion']) {
    if (a[key] !== b[key]) out.push(`${key}: ${left} ${a[key]}, ${right} ${b[key]}`)
  }
  const paths = [...new Set([...Object.keys(a.files ?? {}), ...Object.keys(b.files ?? {})])].sort(byCodeUnit)
  for (const path of paths) {
    const [x, y] = [a.files?.[path], b.files?.[path]]
    if (x === y) continue
    if (y === undefined) out.push(`${path}: ${left}, not ${right}`)
    else if (x === undefined) out.push(`${path}: ${right}, not ${left}`)
    else out.push(`${path}: ${left} ${x}, ${right} ${y}`)
  }
  return out
}

/** Write the list for the verifier site's output, using the commit and version the page was built with. */
export function writeFileList({ outDir, stampFile = STAMP_FILE }) {
  const { version, commit } = JSON.parse(readFileSync(stampFile, 'utf8'))
  if (!commit) throw new Error(`${stampFile} names no commit; build from a git checkout or set GITHUB_SHA`)
  const list = buildFileList({ dir: outDir, commit, verifierVersion: version })
  writeFileSync(join(outDir, FILE_LIST), serializeFileList(list))
  return list
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // `compare <a> <b>`: print the differences between two lists, exit 1 on any.
    // The repeatable-build job compares two clean builds with it.
    const [command, a, b] = process.argv.slice(2)
    if (command === 'compare') {
      const diffs = compareFileLists(JSON.parse(readFileSync(a, 'utf8')), JSON.parse(readFileSync(b, 'utf8')), [a, b])
      for (const line of diffs) console.error(line)
      console.log(diffs.length ? `build-files: ${diffs.length} differences` : 'build-files: the lists match')
      process.exit(diffs.length ? 1 : 0)
    }
    const target = siteTarget()
    if (target.verifier) {
      const list = writeFileList({ outDir: join(ROOT, target.outDir) })
      console.log(`build-files: listed ${Object.keys(list.files).length} files for ${list.commit}`)
    }
  }
  catch (error) {
    console.error(`\nbuild-files: ${error.message}\n`)
    process.exit(1)
  }
}
