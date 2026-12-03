/**
 * utils/verifySource.ts for the verifier file you keep: the verifier, the
 * file-list hash and the sample come from inside the file (embedded.ts), so a
 * check makes no request. vite.config.ts aliases `~/utils/verifySource` here.
 */
import sample from '../../public/sample-share.json'
import { VERIFIER_BUILD } from '../../utils/verifierBuild.ts'
import { keptVerifySource, readEmbedded } from './embedded.ts'

export type { VerifySource } from '../../utils/verifySource.ts'

export const verifySource = keptVerifySource({
  embedded: readEmbedded(document),
  expected: VERIFIER_BUILD?.files ?? null,
  sample,
})
