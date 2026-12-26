/**
 * Runs before first paint so the theme is right on the first frame. An inline
 * script in the head of every page (nuxt.config.ts) and of the verifier file
 * you keep (verify-site/kept/vite.config.ts).
 *
 * Unset means `system`, and the test is for LIGHT rather than dark on purpose:
 * `prefers-color-scheme` has a third state, `no-preference`, and asking "is it
 * light?" makes dark the answer for both dark and no-preference. Keep this in
 * step with `getSystemTheme` in composables/useTheme.ts — the two encode the
 * same rule in different languages, and only this one runs before first paint.
 */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('alexandria-theme')||'system';if(t==='dark'||(t==='system'&&!matchMedia('(prefers-color-scheme:light)').matches))d.classList.add('dark')}catch(e){}})()`
