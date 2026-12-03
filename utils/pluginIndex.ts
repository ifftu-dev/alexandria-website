/**
 * The built-in plugin index behind /plugins.
 *
 * Each app release attaches `plugin-index.json`, generated from the bundled
 * plugin manifests. At build time `modules/plugin-index.ts` asks GitHub for the
 * newest release carrying that file and falls back to the committed copy in
 * `data/plugin-index.json` on any failure: no network, a rate limit, a timeout,
 * or a file that does not pass `parsePluginIndex`. The page never fetches at
 * runtime; the site's CSP would block it anyway.
 *
 * No imports on purpose: `tests/plugin-index.test.mjs` transpiles this file on
 * its own and runs it under node:test.
 */

export const PLUGIN_INDEX_REPO = 'ifftu-dev/alexandria'
export const PLUGIN_INDEX_ASSET = 'plugin-index.json'
export const PLUGIN_KINDS = ['interactive', 'graded'] as const
export const PLUGIN_PLATFORMS = ['macos', 'windows', 'linux', 'ios', 'android'] as const

export type PluginKind = typeof PLUGIN_KINDS[number]
export type PluginPlatform = typeof PLUGIN_PLATFORMS[number]

export interface PluginIndexEntry {
  plugin_id: string
  slug: string
  name: string
  description: string
  version: string
  kinds: PluginKind[]
  platforms: PluginPlatform[]
  subject_tags: string[]
  scope: 'course' | 'global'
  download_bytes: number
}

export interface PluginIndex {
  format: 1
  release: string
  plugins: PluginIndexEntry[]
}

const MAX_BYTES = 1_000_000
const RELEASE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/
const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}(?:[-+][0-9A-Za-z.-]{1,64})?$/
// Control characters have no place in a name, description or id.
const hasControl = (s: string) => [...s].some(c => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function text(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.trim().length > 0 && v.length <= max && !hasControl(v)
}

function enumList<T extends string>(v: unknown, allowed: readonly T[]): T[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > allowed.length) return null
  if (!v.every(x => typeof x === 'string' && (allowed as readonly string[]).includes(x))) return null
  return new Set(v).size === v.length ? (v as T[]) : null
}

function parseEntry(v: unknown): PluginIndexEntry | null {
  if (!isRecord(v)) return null
  const { plugin_id, slug, name, description, version, scope, download_bytes, subject_tags } = v
  if (!text(plugin_id, 512) || !text(name, 120) || !text(description, 2000)) return null
  if (typeof slug !== 'string' || !SLUG.test(slug)) return null
  if (typeof version !== 'string' || !VERSION.test(version)) return null
  if (scope !== 'course' && scope !== 'global') return null
  if (typeof download_bytes !== 'number' || !Number.isSafeInteger(download_bytes) || download_bytes < 0) return null
  if (!Array.isArray(subject_tags) || subject_tags.length > 50 || !subject_tags.every(t => text(t, 64))) return null
  const kinds = enumList(v.kinds, PLUGIN_KINDS)
  const platforms = enumList(v.platforms, PLUGIN_PLATFORMS)
  if (!kinds || !platforms) return null
  // Only the known fields go through, so nothing unexpected reaches the page.
  return { plugin_id, slug, name, description, version, kinds, platforms, subject_tags: [...subject_tags], scope, download_bytes }
}

/** Returns the index if every field has the expected type and shape, otherwise null. */
export function parsePluginIndex(raw: unknown): PluginIndex | null {
  if (!isRecord(raw) || raw.format !== 1) return null
  if (typeof raw.release !== 'string' || !RELEASE.test(raw.release)) return null
  if (!Array.isArray(raw.plugins) || raw.plugins.length === 0 || raw.plugins.length > 200) return null
  const plugins: PluginIndexEntry[] = []
  for (const item of raw.plugins) {
    const entry = parseEntry(item)
    if (!entry) return null
    plugins.push(entry)
  }
  if (new Set(plugins.map(p => p.plugin_id)).size !== plugins.length) return null
  if (new Set(plugins.map(p => p.slug)).size !== plugins.length) return null
  return { format: 1, release: raw.release, plugins }
}

interface FetchOptions {
  fetch?: typeof globalThis.fetch
  /** Covers both requests together. */
  timeoutMs?: number
}

/**
 * The index attached to the newest release that has one, prereleases included.
 * Unauthenticated, so it shares GitHub's 60-requests-an-hour limit per IP. Throws
 * on any failure; the caller decides what to fall back to.
 */
export async function fetchReleasePluginIndex(options: FetchOptions = {}): Promise<PluginIndex> {
  // A ref'd timer, not AbortSignal.timeout(): that one is unref'd, so a stalled
  // request with nothing else pending lets Node exit before the abort fires.
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new DOMException('plugin index request timed out', 'TimeoutError')),
    options.timeoutMs ?? 8000,
  )
  try {
    return await fetchWithSignal(options.fetch ?? globalThis.fetch, controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

async function fetchWithSignal(get: typeof globalThis.fetch, signal: AbortSignal): Promise<PluginIndex> {
  const headers = { 'User-Agent': 'alexandria-website-build' }

  const list = await get(`https://api.github.com/repos/${PLUGIN_INDEX_REPO}/releases?per_page=10`, {
    headers: { ...headers, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal,
  })
  if (!list.ok) throw new Error(`GitHub releases returned ${list.status}`)
  const releases: unknown = await list.json()
  if (!Array.isArray(releases)) throw new Error('GitHub releases response is not a list')

  for (const release of releases) {
    if (!isRecord(release) || release.draft === true || !Array.isArray(release.assets)) continue
    const asset: unknown = release.assets.find(a => isRecord(a) && a.name === PLUGIN_INDEX_ASSET)
    if (!isRecord(asset)) continue

    const url = asset.browser_download_url
    if (typeof url !== 'string' || !url.startsWith(`https://github.com/${PLUGIN_INDEX_REPO}/releases/download/`)) {
      throw new Error('plugin-index.json has an unexpected download URL')
    }
    if (typeof asset.size === 'number' && asset.size > MAX_BYTES) throw new Error('plugin-index.json is too large')
    const file = await get(url, { headers: { ...headers, Accept: 'application/octet-stream' }, signal })
    if (!file.ok) throw new Error(`plugin-index.json download returned ${file.status}`)
    const body = await file.text()
    if (body.length > MAX_BYTES) throw new Error('plugin-index.json is too large')
    const index = parsePluginIndex(JSON.parse(body))
    if (!index) throw new Error(`plugin-index.json on ${String(release.tag_name)} failed validation`)
    return index
  }
  throw new Error(`none of the latest ${releases.length} releases has ${PLUGIN_INDEX_ASSET}`)
}

export interface ResolvedPluginIndex {
  index: PluginIndex
  source: 'release' | 'committed'
  /** Why the committed copy was used, when it was. */
  reason?: string
}

/** The release's index when it can be fetched and validated, otherwise the committed one. */
export async function resolvePluginIndex(committed: unknown, options: FetchOptions = {}): Promise<ResolvedPluginIndex> {
  const fallback = parsePluginIndex(committed)
  if (!fallback) throw new Error('data/plugin-index.json does not pass validation')
  try {
    return { index: await fetchReleasePluginIndex(options), source: 'release' }
  } catch (error) {
    return { index: fallback, source: 'committed', reason: error instanceof Error ? error.message : String(error) }
  }
}

// ─── What the page shows ────────────────────────────────────────────────────

const KIND_WORDS: Record<PluginKind, string> = { interactive: 'interactive', graded: 'graded' }
const PLATFORM_NAMES: Record<PluginPlatform, string> = {
  macos: 'macOS', windows: 'Windows', linux: 'Linux', ios: 'iOS', android: 'Android',
}

/** "macOS, Windows and Linux" — the site lists without a serial comma. */
function joinWords(words: string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Decimal units, as app stores show download sizes. */
export function formatDownloadSize(bytes: number): string {
  if (bytes < 1000) return 'Under 1 KB'
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

/**
 * A universal link the app claims through `/open*` in the site's
 * apple-app-site-association file. Without the app, `public/app-open.html`
 * turns it into `alexandria://open?route=…`. The route is encoded as one
 * parameter, and the plugin id inside it is encoded again, so the `#` and `:`
 * in a did:key id survive both hops.
 */
export function pluginOpenUrl(pluginId: string): string {
  const route = `/plugins/browse?plugin=${encodeURIComponent(pluginId)}`
  return `https://alexandria.ifftu.dev/open?route=${encodeURIComponent(route)}`
}

export function releaseUrl(release: string): string {
  return `https://github.com/${PLUGIN_INDEX_REPO}/releases/tag/${encodeURIComponent(release)}`
}

export interface PluginListing {
  id: string
  slug: string
  name: string
  description: string
  version: string
  kinds: string
  platforms: string
  download: string
  openUrl: string
}

/** One listing per plugin, sorted by name. */
export function pluginListings(index: PluginIndex): PluginListing[] {
  return [...index.plugins]
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map(p => ({
      id: p.plugin_id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      version: p.version,
      kinds: capitalize(joinWords(PLUGIN_KINDS.filter(k => p.kinds.includes(k)).map(k => KIND_WORDS[k]))),
      platforms: joinWords(PLUGIN_PLATFORMS.filter(k => p.platforms.includes(k)).map(k => PLATFORM_NAMES[k])),
      download: p.scope === 'global' ? 'Included with the app' : formatDownloadSize(p.download_bytes),
      openUrl: pluginOpenUrl(p.plugin_id),
    }))
}
