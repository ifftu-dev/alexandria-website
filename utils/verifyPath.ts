/**
 * The verifier page runs under its own content security policy (see
 * nuxt.config.ts), and a policy belongs to the document. Arriving there by a
 * client-side navigation would keep the previous page's policy, which refuses
 * the WebAssembly verifier, and leave a running Plausible script recording the
 * page. So every way into it is a full page load, and app.vue leaves analytics
 * off it. The links also carry `no-prefetch`: Nuxt turns an external link into
 * an absolute address and then refuses to prefetch its payload, which logs an
 * error, and a full page load would not use the payload anyway.
 */
export const VERIFY_PATH = '/verify'

/** True for `/verify` and `/verify/`, the paths the verifier page answers on. */
export function isVerifyPath(path: string): boolean {
  return path.replace(/\/+$/, '') === VERIFY_PATH
}
