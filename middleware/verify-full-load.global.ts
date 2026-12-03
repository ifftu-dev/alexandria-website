/**
 * Turn any client-side navigation into /verify into a full page load.
 *
 * Links to /verify are already plain `<a>` (`external` on NuxtLink) and the
 * command palette assigns `location` for it; this catches whatever is added
 * later without that. See utils/verifyPath.ts for why.
 */
export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server || useNuxtApp().isHydrating) return
  if (!isVerifyPath(to.path) || isVerifyPath(from.path)) return
  window.location.assign(to.fullPath)
  return abortNavigation()
})
