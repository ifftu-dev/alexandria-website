/**
 * The "Checked by" line under a verdict's Details: which build checked the
 * credential, so anyone can compare it with the published release.
 *
 * The verifier version and the site's commit are compiled into the page
 * (utils/verifierBuild.ts). The file list, `/build-files.json`, names every
 * file the build published with its SHA-256; it cannot be compiled into the
 * page it lists, so the page fetches it from its own origin and shows the
 * first characters of its hash, with the full value on request. Every
 * verifier site build serves one; the marketing site's own build of the page
 * has none, and the hash is left out. The verifier file you keep carries the
 * hash of its release's list instead (verify-site/kept/source.ts).
 *
 * Pure apart from the `fetch` it is given, so tests stub it.
 */
import { sha256Hex } from '../composables/useVerifierModule.ts'
import type { VerifierHashes } from '../composables/useVerifierModule.ts'

export const BUILD_FILES_PATH = '/build-files.json'
/** Characters of the commit and the list hash shown before "Show full". */
export const CHECKED_BY_SHORT = 12

/** What scripts/fetch-verifier.mjs records in `verifier.build.json`. */
export interface VerifierBuild {
  version: string
  commit: string | null
  files: VerifierHashes
}

export interface CheckedBy {
  version: string
  commit: string | null
  commitShort: string | null
  listHash: string | null
  listHashShort: string | null
}

export function checkedBy(build: VerifierBuild, listHash: string | null): CheckedBy {
  return {
    version: build.version,
    commit: build.commit,
    commitShort: build.commit?.slice(0, CHECKED_BY_SHORT) ?? null,
    listHash,
    listHashShort: listHash?.slice(0, CHECKED_BY_SHORT) ?? null,
  }
}

type Fetch = (input: string) => Promise<Response>

/** The SHA-256 of the served file list, or null when there is none. */
export async function buildFilesHash({ fetch }: { fetch: Fetch }): Promise<string | null> {
  try {
    const res = await fetch(BUILD_FILES_PATH)
    if (!res.ok) return null
    return await sha256Hex(await res.arrayBuffer())
  }
  catch {
    return null
  }
}
