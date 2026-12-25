import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

/** Import the verifier glue and instantiate the module, as loadVerifierModule does. */
async function instantiate(page: Page): Promise<string> {
  return page.evaluate(async () => {
    try {
      // A runtime URL, served by the site rather than resolved by the compiler.
      const url: string = '/verifier/alexandria_verify_wasm.js'
      const glue = await import(url) as {
        default: (init: { module_or_path: URL }) => Promise<unknown>
        inspect: (input: string) => string
      }
      await glue.default({ module_or_path: new URL('/verifier/alexandria_verify_wasm_bg.wasm', location.href) })
      const inspected = JSON.parse(glue.inspect('[]')) as Record<string, unknown>
      return 'kind' in inspected ? 'instantiated' : 'unexpected inspect output'
    }
    catch (error) {
      return `refused: ${String(error)}`
    }
  })
}

test('/verify is served one policy that allows the verifier and no analytics', async ({ page }) => {
  const response = await page.goto('/verify')
  const csp = (await response?.allHeaders())?.['content-security-policy'] ?? ''
  expect(csp).toContain("'wasm-unsafe-eval'")
  expect(csp).toContain('connect-src \'self\' https://cloudflare-dns.com;')
  expect(csp).not.toContain('plausible')
  await expect(page.locator('script[src*="plausible"]')).toHaveCount(0)
  expect(await instantiate(page)).toBe('instantiated')
})

test('other pages keep a policy that refuses the module', async ({ page }) => {
  const response = await page.goto('/')
  expect((await response?.allHeaders())?.['content-security-policy']).toContain('https://plausible.io')
  await expect(page.locator('script[src*="plausible"]')).toHaveCount(1)
  expect(await instantiate(page)).toMatch(/^refused/)
})

test('a link to /verify loads a new document under the verify policy', async ({ page }) => {
  await page.goto('/learners')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => { (window as unknown as { previousDocument: boolean }).previousDocument = true })
  await page.locator('main a[href="/verify"]').first().click()
  await page.waitForURL('**/verify')
  await page.waitForLoadState('networkidle')
  expect(await page.evaluate(() => 'previousDocument' in window)).toBe(false)
  expect(await instantiate(page)).toBe('instantiated')
})

test('the command palette reaches /verify with a full load', async ({ page }) => {
  await page.goto('/technology')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => { (window as unknown as { previousDocument: boolean }).previousDocument = true })
  await page.keyboard.press('/')
  await page.keyboard.type('Verify a credential')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/verify')
  await page.waitForLoadState('networkidle')
  expect(await page.evaluate(() => 'previousDocument' in window)).toBe(false)
})

test('links to /verify leave no Nuxt error in the console', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(String(error)))
  for (const path of ['/', '/learners', '/technology', '/why-recognition', '/verify']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await page.locator('footer a[href="/verify"]').first().scrollIntoViewIfNeeded()
    await page.waitForLoadState('networkidle')
  }
  expect(errors.filter(text => text.includes('NUXT_'))).toEqual([])
})
