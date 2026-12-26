import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

/**
 * /verify runs the verifier only when its files match the hashes built into the
 * page, and names the build that checked a credential under Details.
 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const stamp = JSON.parse(readFileSync(join(ROOT, 'verifier.build.json'), 'utf8')) as { version: string, commit: string | null }
const LIST = join(ROOT, 'dist/build-files.json')

const NO_ANSWER = 'This page could not load its checker, so it gives no answer.'

async function loadSample(page: Page) {
  await page.goto('/verify')
  await page.getByRole('button', { name: 'Load a sample' }).click()
}

test('Details names the verifier version and commit that checked the credential', async ({ page }) => {
  await loadSample(page)
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await page.locator('.vd summary').click()
  const line = page.locator('.vd-build')
  await expect(line).toContainText(`Verifier ${stamp.version}`)
  if (stamp.commit) await expect(line).toContainText(`commit ${stamp.commit.slice(0, 12)}`)
  if (existsSync(LIST)) {
    const hash = createHash('sha256').update(readFileSync(LIST)).digest('hex')
    await expect(line).toContainText(`file list ${hash.slice(0, 12)}…`)
    await line.getByRole('button', { name: 'Show full' }).click()
    await expect(line).toContainText(hash)
  }
  else {
    await expect(line).not.toContainText('file list')
  }
})

test('a changed trust file gives no answer and offers other ways to check', async ({ page }) => {
  await page.route('**/verifier/trust.json', async (route) => {
    const res = await route.fetch()
    await route.fulfill({ response: res, body: `${await res.text()} ` })
  })
  await loadSample(page)
  await expect(page.getByText(NO_ANSWER)).toBeVisible()
  await expect(page.locator('.vb-verdict')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Use the verifier file you keep' })).toHaveAttribute('href', /#the-verifier-file-you-keep$/)
  await expect(page.getByRole('link', { name: 'Use the Alexandria app' })).toHaveAttribute('href', /#the-alexandria-app$/)
})

test('a module that fails to load gives no answer', async ({ page }) => {
  await page.route('**/verifier/alexandria_verify_wasm_bg.wasm', route => route.abort())
  await loadSample(page)
  await expect(page.getByText(NO_ANSWER)).toBeVisible()
  await expect(page.locator('.vb-verdict')).toHaveCount(0)
})

test('the page links to checking without this website', async ({ page }) => {
  await page.goto('/verify')
  await expect(page.getByRole('link', { name: 'Check without this website' })).toHaveAttribute('href', /docs\/verify-guarantees\.md#check-without-this-website$/)
})
