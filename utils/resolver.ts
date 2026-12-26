/**
 * Cloudflare's DNS-over-HTTPS resolver: the one origin outside the site the
 * verify page connects to, for organisation lookups (utils/credentialCheck.ts).
 * Every verify page policy allows it in `connect-src` from here: the marketing
 * site's (nuxt.config.ts), the verifier site's and the kept file's
 * (scripts/site-target.mjs).
 */
export const DOH_ORIGIN = 'https://cloudflare-dns.com'
