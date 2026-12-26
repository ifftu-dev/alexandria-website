/**
 * Fail when the app repository has a newer release carrying the verifier's
 * browser build than the one `verifier.pin.json` pins.
 *
 * Run weekly by .github/workflows/verifier-release.yml. A failing scheduled run
 * is the report: GitHub notifies the workflow's owner, and the step summary
 * names the release to pin. No issue is opened, matching the repo's practice of
 * tracking work in docs rather than GitHub Issues.
 *
 * "Newer" means published later than the pinned release, among non-draft
 * releases whose assets include `alexandria-verify-wasm-<version>.tar.gz`.
 */
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { PIN_FILE, REPO, assetName } from './fetch-verifier.mjs'

/** `v0.12.0-alpha` -> `0.12.0-alpha`. */
const versionOf = tag => tag.replace(/^v/, '')

/** Releases that carry the archive for their own version, newest first. */
export function releasesWithAsset(releases) {
  return releases
    .filter(r => !r.draft && r.assets?.some(a => a.name === assetName(versionOf(r.tag_name))))
    .map(r => ({ version: versionOf(r.tag_name), publishedAt: r.published_at, url: r.html_url }))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}

/**
 * The release to move to, or null when the pin is current.
 * `pinned` is the pinned version, or null for the UNRELEASED placeholder.
 */
export function newerRelease(releases, pinned) {
  const carrying = releasesWithAsset(releases)
  const latest = carrying[0]
  if (!latest || latest.version === pinned) return null
  const current = carrying.find(r => r.version === pinned)
  // A pin that matches no carrying release (placeholder, or a deleted
  // release) is behind whatever does carry the asset.
  if (!current || Date.parse(latest.publishedAt) > Date.parse(current.publishedAt)) return latest
  return null
}

async function main() {
  const { version } = JSON.parse(readFileSync(PIN_FILE, 'utf8'))
  const pinned = /^\d+\.\d+\.\d+/.test(version) ? version : null
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'alexandria-website-verifier-check' }
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`, { headers })
  if (!res.ok) throw new Error(`GitHub releases API answered ${res.status}`)
  const newer = newerRelease(await res.json(), pinned)

  const summary = newer
    ? `A newer verifier build is released: ${newer.version} (${newer.url}). verifier.pin.json pins ${pinned ?? 'nothing yet (UNRELEASED)'}. Update its version and sha256 from the release's .sha256 asset.`
    : `verifier.pin.json is current (${pinned ?? 'UNRELEASED; no release carries the asset yet'}).`
  console.log(summary)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
  if (newer) process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`check-verifier-release: ${error.message}`)
    process.exit(1)
  })
}
