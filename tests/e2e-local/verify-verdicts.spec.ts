import type { Page, Request } from '@playwright/test'
import { expect, test } from '@playwright/test'
// Plain JS helpers shared with the Node tests (typed in vector-support.d.mts).
import { appExport, shareFragment, txtValue, vector } from '../vector-support.mjs'

/**
 * /verify in a browser, under the headers dist/_headers gives it: share links,
 * verdicts, the cleared address, and the requests the page makes. Every request
 * is recorded; only the site itself and the DNS resolver may be asked, and no
 * request may carry the credential.
 */
const RESOLVER = 'https://cloudflare-dns.com'

interface Recorded { url: string, body: string | null }

function record(page: Page): Recorded[] {
  const requests: Recorded[] = []
  page.on('request', (request: Request) => requests.push({ url: request.url(), body: request.postData() }))
  return requests
}

/** Assert every request went to the site or the resolver, and none carries `secrets`. */
function expectOnlyOwnRequests(requests: Recorded[], origin: string, secrets: string[]) {
  expect(requests.length).toBeGreaterThan(0)
  for (const { url, body } of requests) {
    const { origin: to, protocol } = new URL(url)
    if (protocol === 'data:' || protocol === 'blob:') continue
    expect([origin, RESOLVER], url).toContain(to)
    for (const secret of secrets) {
      expect(url.includes(secret), `${url} carries the credential`).toBe(false)
      expect(body?.includes(secret) ?? false, `${url} body carries the credential`).toBe(false)
    }
  }
}

/** Long, distinctive pieces of a share: the fragment itself and each proof value in it. */
function secretsOf(fragment: string, file: unknown): string[] {
  const proofs = JSON.stringify(file).match(/"proofValue":"([zu][A-Za-z0-9_-]+)"/g) ?? []
  return [fragment, fragment.slice(3, 60), ...proofs.map(p => p.slice(14, 60))]
}

async function openShare(page: Page, file: unknown) {
  const fragment: string = shareFragment(file)
  const requests = record(page)
  await page.goto(`/verify#${fragment}`)
  await expect(page.locator('.vb-verdict')).toBeVisible()
  await page.waitForLoadState('networkidle')
  return { fragment, requests }
}

test('a share link shows Valid and leaves the address without the data', async ({ page, baseURL }) => {
  const { bundle } = vector('bundles/01-signed-list-clear')
  const { fragment, requests } = await openShare(page, bundle)
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await expect(page.getByText('Issuer’s status as of May 15, 2026', { exact: true })).toBeVisible()
  await expect(page.getByText(/From the share link you opened/)).toBeVisible()
  expect(page.url()).toBe(`${baseURL}/verify`)
  expect(await page.evaluate(() => location.hash)).toBe('')
  expectOnlyOwnRequests(requests, new URL(baseURL!).origin, secretsOf(fragment, bundle))
  expect(requests.some(r => r.url.startsWith(RESOLVER))).toBe(false)
})

test('a revoked share shows Not valid', async ({ page, baseURL }) => {
  const { bundle } = vector('bundles/02-signed-revocation-set')
  const { fragment, requests } = await openShare(page, bundle)
  await expect(page.locator('.vb-verdict')).toHaveText(/✕\s*Not valid/)
  await expect(page.locator('.vb-line').getByText('Revoked by its issuer.', { exact: true })).toBeVisible()
  expect(page.url()).toBe(`${baseURL}/verify`)
  expectOnlyOwnRequests(requests, new URL(baseURL!).origin, secretsOf(fragment, bundle))
})

test('a bare credential naming status lists shows Can’t confirm yet', async ({ page, baseURL }) => {
  const { credential } = vector('11-missing-status-list')
  const requests = record(page)
  await page.goto('/verify')
  await page.locator('#vc-input').fill(JSON.stringify(credential))
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/\?\s*Can’t confirm yet/)
  await expect(page.getByText('Status information is missing.', { exact: true })).toBeVisible()
  await expect(page.getByText('Ask the holder for a new share link.', { exact: true })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expectOnlyOwnRequests(requests, new URL(baseURL!).origin, secretsOf(shareFragment(credential), credential))
})

test('a credential naming an organization asks only the resolver, for the name alone', async ({ page, baseURL }) => {
  const v = vector('20-organisation-backing-verified')
  const fragment: string = shareFragment(v.credential)
  const asked: string[] = []
  await page.route(`${RESOLVER}/**`, async (route) => {
    asked.push(route.request().url())
    await route.fulfill({
      contentType: 'application/dns-json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ Status: 0, Answer: [{ name: '_alexandria.org.example', type: 16, TTL: 300, data: `"${txtValue(v.organisationDescriptor)}"` }] }),
    })
  })
  const requests = record(page)
  await page.goto(`/verify#${fragment}`)
  await expect(page.locator('.vb-verdict')).toHaveText(/Valid/)
  await expect(page.getByText('Issued by Vector Organisation Ltd (org.example)')).toBeVisible()
  expect(asked).toEqual([`${RESOLVER}/dns-query?name=_alexandria.org.example&type=TXT`])
  expectOnlyOwnRequests(requests, new URL(baseURL!).origin, secretsOf(fragment, v.credential))
})

test('the sample shows Valid, and altering it shows Not valid', async ({ page }) => {
  await page.goto('/verify')
  await page.getByRole('button', { name: 'Load a sample' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await page.getByRole('button', { name: 'Alter it' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/✕\s*Not valid/)
  await expect(page.getByText('The signature does not match the issuer’s key.', { exact: true })).toBeVisible()
})

test('a share file with several credentials shows one row each and three counts', async ({ page }) => {
  const { bundle } = vector('bundles/08-one-bad-list-among-several')
  await page.goto(`/verify#${shareFragment(bundle)}`)
  await expect(page.locator('.vb-verdict')).toHaveCount(3)
  await expect(page.locator('.v-counts .valid dd')).toHaveText('2')
  await expect(page.locator('.v-counts .cannot-confirm dd')).toHaveText('1')
  await expect(page.locator('.v-counts .not-valid dd')).toHaveText('0')
})

for (const [name, verdict] of [
  ['share-valid', /✓\s*Valid/],
  ['share-revoked', /✕\s*Not valid/],
  ['share-status-missing', /\?\s*Can’t confirm yet/],
] as const) {
  test(`an app export opened as a file on a phone: ${name}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.emulateMedia({ colorScheme: 'dark' })
    const requests = record(page)
    await page.goto('/verify')
    await page.locator('input[type=file]').setInputFiles({ name: `${name}.json`, mimeType: 'application/json', buffer: Buffer.from(appExport(name)) })
    await expect(page.locator('.vb-verdict')).toHaveText(verdict)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expectOnlyOwnRequests(requests, new URL(baseURL!).origin, secretsOf(shareFragment(appExport(name)), JSON.parse(appExport(name))))
  })
}
