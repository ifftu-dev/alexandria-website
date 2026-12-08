/**
 * A share link is the verify page’s address with a credential after `#`. The
 * fragment never reaches the server, but it sits in the address bar, where a
 * screenshot, a copied URL or any script that reads `location` would take it.
 *
 * So /verify reads it and rewrites the address without it before anything else
 * runs: SHARE_FRAGMENT_SCRIPT is an inline script at the top of the page’s
 * <head> (pages/verify.vue), ahead of the app’s own module scripts. It parks
 * the fragment on `window` for the page to take once it mounts.
 */
const GLOBAL = '__alexandriaShareFragment'

export const SHARE_FRAGMENT_SCRIPT = `(function(){try{var h=location.hash;if(h.length>1){window.${GLOBAL}=h.slice(1);history.replaceState(history.state,'',location.pathname+location.search)}}catch(e){}})()`

/** Clear the fragment from the address, keeping the router’s history state. */
function clearAddress(): void {
  history.replaceState(history.state, '', location.pathname + location.search)
}

/**
 * The fragment the head script parked, once; or one still in the address
 * (a later `hashchange`, or a dev server that served no head script), which is
 * then cleared. `null` when there is none.
 */
export function takeShareFragment(): string | null {
  const w = window as unknown as Record<string, unknown>
  const parked = w[GLOBAL]
  if (typeof parked === 'string' && parked) {
    delete w[GLOBAL]
    return parked
  }
  if (location.hash.length > 1) {
    const fragment = location.hash.slice(1)
    clearAddress()
    return fragment
  }
  return null
}
