import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

/**
 * The built-in plugin index at /plugins.
 *
 * Against a deploy the page may reflect a newer release than the committed
 * fallback, so the exact plugin list is only compared when the page says it was
 * built from the committed release. To check a local `npm run generate`, serve
 * dist/ and set PLUGINS_PATH=/plugins.html: a plain static server answers
 * /plugins with the directory that holds the page payload.
 */
const PATH = process.env.PLUGINS_PATH ?? '/plugins'

interface Committed {
  release: string
  plugins: { plugin_id: string, name: string }[]
}
const committed = JSON.parse(readFileSync(new URL('../../data/plugin-index.json', import.meta.url), 'utf8')) as Committed

/** What public/app-open.html rebuilds when the OS does not hand the link to the app. */
const interstitialTarget = (href: string) => {
  const url = new URL(href)
  return `alexandria://${url.pathname.replace(/^\/+/, '')}${url.search}`
}

test('lists every plugin with an Open link to its page in the app', async ({ page }) => {
  await page.goto(PATH)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every plugin built into the app.')
  const release = (await page.locator('[data-release]').textContent())?.trim()
  expect(release).toBeTruthy()

  const cards = page.locator('article[data-plugin-id]')
  const count = await cards.count()
  expect(count).toBeGreaterThan(0)
  if (release === committed.release) expect(count).toBe(committed.plugins.length)

  const names: string[] = []
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i)
    const id = await card.getAttribute('data-plugin-id')
    expect(id).toBeTruthy()
    names.push((await card.locator('h3').textContent())?.trim() ?? '')

    const href = await card.getByRole('link', { name: /in Alexandria$/ }).getAttribute('href')
    expect(href).toBeTruthy()
    const link = new URL(href!)
    expect(link.origin).toBe('https://alexandria.ifftu.dev')
    expect(link.pathname).toBe('/open')

    const route = new URL(interstitialTarget(href!)).searchParams.get('route')
    expect(route).toBe(`/plugins/browse?plugin=${encodeURIComponent(id!)}`)
    expect(route).toMatch(/^\/(?!\/)/)
    expect(new URL(route!, 'alexandria://app').searchParams.get('plugin')).toBe(id)
  }

  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
  if (release === committed.release) {
    expect(new Set(names)).toEqual(new Set(committed.plugins.map(p => p.name)))
  }
  await expect(page.getByText('Plugins download on first use.')).toBeVisible()
})

test('fits a phone screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(PATH)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
