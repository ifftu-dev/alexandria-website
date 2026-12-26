// Types for scripts/site-target.mjs, which nuxt.config.ts and verify-site/kept/vite.config.ts import.
export const SITE_ENV: 'ALEXANDRIA_SITE'
export const VERIFIER_SITE: 'verifier'
export const VERIFY_ORIGIN_ENV: 'ALEXANDRIA_VERIFY_ORIGIN'
export const SITE_ORIGIN: string
export const SITE_OUT_DIR: string
export const VERIFIER_OUT_DIR: string
export const VERIFY_PATH: string
export const VERIFIER_PUBLIC_FILES: string[]
export const VERIFIER_PUBLIC_DIR: string
export function siteTarget(env?: Record<string, string | undefined>): { verifier: boolean, outDir: string, verifyOrigin: string | null }
export function verifyPageUrl(target: { verifyOrigin: string | null }): string
export function verifyRedirectRules(origin: string): string
export function verifierRedirectRules(): string
export function stageVerifierPublic(root: string): string
export const KEPT_FILE_DIR: string
export const KEPT_FILE_NAME: string
export function keptFilePolicy(scriptHashes: string[]): string
