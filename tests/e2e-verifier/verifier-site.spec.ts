import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
// Plain JS helpers shared with the Node tests (typed in vector-support.d.mts).
import { shareFragment, vector } from '../vector-support.mjs'

/**
 * The verifier site under its own policy: the page's inline scripts are named
 * by hash and nothing else inline may run, so a missing hash shows here as a
 * refused script and a page that never reaches a verdict.
 */
const RESOLVER = 'https://cloudflare-dns.com'

/** Every policy violation the page reports, as `directive blocked-uri`. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = []
    ;(window as unknown as { violations: string[] }).violations = seen
    document.addEventListener('securitypolicyviolation', e => seen.push(`${e.effectiveDirective} ${e.blockedURI}`))
  })
  return () => page.evaluate(() => (window as unknown as { violations: string[] }).violations)
}

test('a share link reaches a verdict with no policy violation and no other origin', async ({ page, baseURL }) => {
  const violations = await watchViolations(page)
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  const { bundle } = vector('bundles/01-signed-lists-clear')

  const response = await page.goto(`/verify#${shareFragment(bundle)}`)
  const csp = (await response?.allHeaders())?.['content-security-policy'] ?? ''
  expect(csp).toMatch(/^default-src 'none'; script-src 'self' 'wasm-unsafe-eval' 'sha256-/)
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await page.waitForLoadState('networkidle')

  expect(await violations()).toEqual([])
  const origin = new URL(baseURL!).origin
  for (const url of requests) {
    const { origin: to, protocol } = new URL(url)
    if (protocol === 'data:' || protocol === 'blob:') continue
    expect([origin, RESOLVER], url).toContain(to)
  }
})

test('the pre-paint theme script runs under the policy', async ({ page }) => {
  const violations = await watchViolations(page)
  await page.goto('/verify')
  await page.waitForLoadState('networkidle')
  // The pre-paint theme script is inline; under the policy it runs only by hash.
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  expect(await violations()).toEqual([])
})

test('an injected inline script is refused', async ({ page }) => {
  const violations = await watchViolations(page)
  await page.goto('/verify')
  await page.waitForLoadState('networkidle')
  const ran = await page.evaluate(() => {
    const s = document.createElement('script')
    s.textContent = 'window.injected = true'
    document.body.append(s)
    return 'injected' in window
  })
  expect(ran).toBe(false)
  expect((await violations()).some(v => v.startsWith('script-src'))).toBe(true)
})

test('a link to another page leaves this site with a full load', async ({ page }) => {
  // The host redirects that path to the main site (verify-site/dist/_redirects);
  // this local server answers it with the not-found page instead.
  await page.goto('/verify')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => { (window as unknown as { previousDocument: boolean }).previousDocument = true })
  await page.locator('main a[href="/technology"]').first().click()
  await page.waitForURL('**/technology')
  await page.waitForLoadState('networkidle')
  expect(await page.evaluate(() => 'previousDocument' in window)).toBe(false)
})
