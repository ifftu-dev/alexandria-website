/**
 * The build /verify was made with, compiled into the page: the verifier
 * version, the site's commit and the SHA-256 of each verifier file
 * (`verifier.build.json`, written by scripts/fetch-verifier.mjs).
 *
 * Null when the build has no verifier (`nuxt build` without a fetch, or
 * `nuxt dev` before one): the page then loads no verifier and gives no answer.
 * The glob matches nothing rather than failing when the file is absent.
 */
import type { VerifierBuild } from './checkedBy'

const found = import.meta.glob<VerifierBuild>('/verifier.build.json', { eager: true, import: 'default' })

export const VERIFIER_BUILD: VerifierBuild | null = Object.values(found)[0] ?? null
