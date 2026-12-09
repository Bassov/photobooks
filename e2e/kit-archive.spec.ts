import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The frozen old kit (switch-archive-freeze, Spec switch §3 SW1.4): the static copy under
// uikit/next/public/archive/ opens as it did at /uikit/, with no response >= 400 and no page error.
// SW3 moves it to /uikit/archive/.

test.use({ viewport: { width: 1440, height: 900 } })

const ARCHIVE = '/uikit/next/archive/'

/** every response >= 400 and every page error, as text */
function collectFailures(page: Page): string[] {
  const failures: string[] = []
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${String(r.status())} ${r.url()}`)
  })
  page.on('pageerror', (e) => failures.push(`pageerror ${e.message}`))
  return failures
}

test('a: the archive index opens: h1 "UI kit", title "Photobooks UI kit"', async ({
  page,
}) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/`)
  await expect(page.locator('h1')).toHaveText('UI kit')
  await expect(page).toHaveTitle('Photobooks UI kit')
  expect(failures).toEqual([])
})

test('b: #/demo exposes window.__demo', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/demo`)
  await expect
    .poll(() =>
      page.evaluate(() => typeof (window as { __demo?: unknown }).__demo),
    )
    .toBe('object')
  expect(failures).toEqual([])
})

test('c: #/feature/personal-site draws one canvas', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/feature/personal-site`)
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(failures).toEqual([])
})

test('d: #/guide is the walkthrough', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/guide`)
  await expect(page).toHaveTitle('Walkthrough · Photobooks UI kit')
  expect(failures).toEqual([])
})

test('e: the folder address without index.html opens the same index', async ({
  page,
}) => {
  const failures = collectFailures(page)
  await page.goto(ARCHIVE)
  await expect(page.locator('h1')).toHaveText('UI kit')
  await expect(page).toHaveTitle('Photobooks UI kit')
  expect(failures).toEqual([])
})
