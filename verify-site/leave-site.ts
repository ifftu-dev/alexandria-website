/**
 * The verifier site has one page. A link from it to any other path is handed
 * to the browser as a full load, and the host's `_redirects` sends that path to
 * the main site (scripts/finish-output.mjs). Registered only when
 * ALEXANDRIA_SITE=verifier (nuxt.config.ts).
 */
export default defineNuxtPlugin(() => {
  addRouteMiddleware('leave-verifier-site', (to, from) => {
    if (import.meta.server || useNuxtApp().isHydrating) return
    // The first navigation, or one from a path this site does not have.
    if (!from.matched.length || isVerifyPath(to.path)) return
    window.location.assign(to.fullPath)
    return abortNavigation()
  }, { global: true })
})
