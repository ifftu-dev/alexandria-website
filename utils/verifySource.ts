/**
 * Where /verify gets the three things it does not compile in: the verifier
 * (checked against the hashes built into the page), the hash of the build's
 * file list for "Checked by", and the sample share file.
 *
 * On the site all three come from the page's own origin. The verifier file you
 * keep is built with this module swapped for verify-site/kept/source.ts, which
 * reads them from inside the file, so checking a credential there makes no
 * request.
 */
import { loadVerifierModule } from '../composables/useVerifierModule.ts'
import type { VerifierModule } from '../composables/useVerifierModule.ts'
import { buildFilesHash } from './checkedBy.ts'
import { VERIFIER_BUILD } from './verifierBuild.ts'

export interface VerifySource {
  /** The verifier, or a rejection when it could not be loaded as built. */
  loadVerifier: () => Promise<VerifierModule>
  /** The SHA-256 of the build's file list, or null when there is none. */
  listHash: () => Promise<string | null>
  /** The sample share file, parsed. */
  sample: () => Promise<unknown>
}

export const SAMPLE_PATH = '/sample-share.json'

export const verifySource: VerifySource = {
  loadVerifier: () => loadVerifierModule({ expected: VERIFIER_BUILD?.files ?? null }),
  listHash: () => buildFilesHash({ fetch: url => fetch(url) }),
  sample: async () => (await fetch(SAMPLE_PATH)).json(),
}
