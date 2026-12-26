/**
 * Where /verify sends someone who wants to check a credential without this
 * website: the guarantees doc on the repository host, which covers the
 * verifier file you keep and the Alexandria app. Absolute, so the links work
 * wherever the page is served.
 */
const DOC = 'https://github.com/ifftu-dev/alexandria-website/blob/main/docs/verify-guarantees.md'

export const VERIFY_DOCS = {
  withoutSite: `${DOC}#check-without-this-website`,
  keptFile: `${DOC}#the-verifier-file-you-keep`,
  app: `${DOC}#the-alexandria-app`,
} as const
