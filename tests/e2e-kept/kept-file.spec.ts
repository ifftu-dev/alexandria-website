import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
// Plain JS helpers shared with the Node tests (typed in vector-support.d.mts).
import { inputFor, shareFragment, vector, vectors } from '../vector-support.mjs'

/**
 * The verifier file you keep, opened from disk with the network off
 * (playwright.kept.config.ts). It must reach the reference decision for the
 * published vectors, make no request while checking, and say an organisation
 * was not checked when the lookup cannot run.
 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const FILE = join(ROOT, 'verify-site/kept/dist/alexandria-verifier.html')
const KEPT = pathToFileURL(FILE).href
const LIST = join(ROOT, 'verify-site/dist/build-files.json')
const RESOLVER = 'https://cloudflare-dns.com'
const NO_ANSWER = 'This page could not load its checker, so it gives no answer.'

/** The page's verdict class for each acceptance decision (utils/verdict.ts). */
const STATE = { accept: 'valid', pending: 'cannot-confirm', reject: 'not-valid' } as const
/** The page applies the default policy; these two vectors set another (tests/verifier-vectors.test.mjs). */
const NON_DEFAULT_POLICY = ['09-expired-permissive-policy', '10-type-not-allowed']

/** Every request the page makes, as URLs. */
function record(page: Page): string[] {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  return requests
}

/** Requests other than the file itself and the blob the page runs the verifier glue from. */
const outside = (requests: string[]) => requests.filter(url => !/^(file|blob|data):/.test(url))

/** Open the file at `time`, check `input` as pasted, and return each verdict's state. */
async function checkAt(page: Page, input: string, time: string): Promise<string[]> {
  await page.clock.setFixedTime(new Date(time))
  await page.goto(KEPT)
  await page.locator('#vc-input').fill(input)
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page.locator('article.vb').first()).toBeVisible()
  return page.locator('article.vb').evaluateAll(els => els.map(el => ['valid', 'not-valid', 'cannot-confirm'].find(s => el.classList.contains(s)) ?? 'none'))
}

test('the file opens from disk and checks the sample, a share link and a pasted link with no request', async ({ page }) => {
  const requests = record(page)
  await page.goto(KEPT)
  await expect(page.getByRole('heading', { name: 'Check a credential yourself.' })).toBeVisible()
  // Every component the page uses is registered (an unknown one renders as its own tag).
  expect(await page.evaluate(() => document.querySelectorAll('meshgradient, statuschip, verdictblock, verdictdetails, verifierunavailable, uithemetoggle, nuxtlink').length)).toBe(0)
  await expect(page.locator('a', { hasText: 'the credential format and how it is signed' })).toHaveAttribute('href', 'https://alexandria.ifftu.dev/technology')

  await page.getByRole('button', { name: 'Load a sample' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await page.getByRole('button', { name: 'Alter it' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/✕\s*Not valid/)

  const { bundle } = vector('bundles/01-signed-list-clear')
  const fragment = shareFragment(bundle)
  await page.goto(`${KEPT}#${fragment}`)
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  await expect(page.getByText(/From the share link you opened/)).toBeVisible()
  expect(await page.evaluate(() => location.hash)).toBe('')

  await page.goto(KEPT)
  await page.locator('#vc-input').fill(`https://verify.example.org/verify#${fragment}`)
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)

  expect(outside(requests)).toEqual([])
})

test('every credential vector reaches its reference decision in the file', async ({ page }) => {
  const requests = record(page)
  const all = vectors()
  expect(all.length).toBe(35)
  for (const [name, v] of all) {
    if (NON_DEFAULT_POLICY.includes(name)) continue
    const decision = v.expect.acceptanceDecision as keyof typeof STATE
    expect(await checkAt(page, inputFor(name, v).input, v.verificationTime), `${name}: ${v.description}`).toEqual([STATE[decision]])
  }
  // Only a credential that names an organisation asks the resolver, and offline that fails.
  expect(outside(requests).every(url => url.startsWith(`${RESOLVER}/`))).toBe(true)
})

test('every bundle vector reaches its reference decision for each credential in the file', async ({ page }) => {
  const requests = record(page)
  const all = vectors('bundles')
  expect(all.length).toBe(12)
  for (const [name, v] of all) {
    const want = (v.expect as { acceptanceDecision: keyof typeof STATE }[]).map(e => STATE[e.acceptanceDecision])
    expect(await checkAt(page, JSON.stringify(v.bundle), v.verificationTime), `${name}: ${v.description}`).toEqual(want)
  }
  expect(outside(requests)).toEqual([])
})

test('the verifier inside the file gives the reference result for every vector, attestation included', async ({ page }) => {
  await page.goto(KEPT)
  const runs = [
    ...vectors().map(([name, v]) => ({ kind: 'credential', name, v, input: inputFor(name, v), trust: null })),
    ...vectors('bundles').map(([name, v]) => ({ kind: 'bundle', name, v, input: { input: JSON.stringify(v.bundle), statusValidFrom: undefined }, trust: null })),
    ...vectors('attestation').map(([name, v]) => ({ kind: 'attestation', name, v, input: { input: JSON.stringify(v.credential), statusValidFrom: undefined }, trust: JSON.stringify(v.trust) })),
  ]
  expect(runs.length).toBe(60)
  // The same bytes the page loads: the data block, through a blob URL, under the file's policy.
  const outputs = await page.evaluate(async (calls) => {
    const block = JSON.parse(document.getElementById('alexandria-verifier-files')!.textContent!) as { files: Record<string, string> }
    const bytes = (name: string) => Uint8Array.from(atob(block.files[name]!), c => c.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([bytes('alexandria_verify_wasm.js')], { type: 'text/javascript' }))
    const glue = await import(url) as { default: (o: { module_or_path: Uint8Array }) => Promise<unknown>, verify: (...args: (string | null)[]) => string }
    await glue.default({ module_or_path: bytes('alexandria_verify_wasm_bg.wasm') })
    return calls.map(([input, now, trust]) => glue.verify(input!, now!, null, trust))
  }, runs.map(r => [r.input.input, r.v.verificationTime, r.trust]))

  runs.forEach(({ kind, name, v, input }, i) => {
    const credentials = JSON.parse(outputs[i]!).credentials as { result: Record<string, unknown> }[]
    if (kind === 'credential') {
      const { acceptanceDecision: want, ...flags } = { ...v.expect, ...(input.statusValidFrom ? { statusValidFrom: input.statusValidFrom } : {}) }
      const { acceptanceDecision: got, ...gotFlags } = credentials[0]!.result
      expect(gotFlags, name).toEqual(flags)
      if (NON_DEFAULT_POLICY.includes(name)) expect(got, `${name}: listed as an exception but agrees`).not.toBe(want)
      else expect(got, name).toBe(want)
    }
    else if (kind === 'bundle') {
      expect(credentials.map(({ result: r }) => ({
        credentialId: r.credentialId,
        acceptanceDecision: r.acceptanceDecision,
        pendingReasons: r.pendingReasons,
        revoked: r.revoked,
        suspended: r.suspended,
        ...(r.statusValidFrom ? { statusValidFrom: r.statusValidFrom } : {}),
      })), name).toEqual(v.expect)
    }
    else {
      const { attestation, verifiedAssuranceLevel, acceptanceDecision } = credentials[0]!.result
      expect({ attestation, verifiedAssuranceLevel, acceptanceDecision }, name).toEqual(v.expect)
    }
  })
})

test('offline, a credential naming an organisation says the organisation was not checked', async ({ page }) => {
  const requests = record(page)
  const v = vector('20-organisation-backing-verified')
  await page.clock.setFixedTime(new Date(v.verificationTime))
  await page.goto(`${KEPT}#${shareFragment(v.credential)}`)
  await expect(page.locator('.vb-verdict')).toHaveText(/✓\s*Valid/)
  const line = page.locator('.vb-prov')
  await expect(line).toHaveText(/^Signed by did:peer:4\S+\. It names .+; that could not be checked\.$/)
  await expect(page.getByText(v.organisationDescriptor.name)).toHaveCount(0)
  await expect(page.getByText(/Issued by/)).toHaveCount(0)
  // The one request it tries is the lookup, and only for the name.
  expect(outside(requests)).toEqual([`${RESOLVER}/dns-query?name=_alexandria.org.example&type=TXT`])
})

test('Checked by names the verifier, the commit and the file list of the release build', async ({ page }) => {
  const stamp = JSON.parse(readFileSync(join(ROOT, 'verifier.build.json'), 'utf8')) as { version: string, commit: string }
  const hash = createHash('sha256').update(readFileSync(LIST)).digest('hex')
  await page.goto(KEPT)
  await page.getByRole('button', { name: 'Load a sample' }).click()
  await page.locator('.vd summary').click()
  const line = page.locator('.vd-build')
  await expect(line).toContainText(`Verifier ${stamp.version}`)
  await expect(line).toContainText(`commit ${stamp.commit.slice(0, 12)}`)
  await expect(line).toContainText(`file list ${hash.slice(0, 12)}…`)
})

test('a file whose verifier bytes were changed gives no answer', async ({ page }) => {
  const html = readFileSync(FILE, 'utf8')
  const changed = html.replace(/(<script type="application\/json" id="alexandria-verifier-files">)([^<]+)(<\/script>)/, (_, open: string, json: string, close: string) => {
    const block = JSON.parse(json) as { files: Record<string, string> }
    block.files['trust.json'] = Buffer.from(`${Buffer.from(block.files['trust.json']!, 'base64').toString()} `).toString('base64')
    return `${open}${JSON.stringify(block)}${close}`
  })
  expect(changed).not.toBe(html)
  const copy = join(mkdtempSync(join(tmpdir(), 'kept-file-')), 'alexandria-verifier.html')
  writeFileSync(copy, changed)
  await page.goto(pathToFileURL(copy).href)
  await page.getByRole('button', { name: 'Load a sample' }).click()
  await expect(page.getByText(NO_ANSWER)).toBeVisible()
  await expect(page.locator('.vb-verdict')).toHaveCount(0)
})
