import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { OPFS_MID_WRITE, readOpfsText } from './fixtures/opfsText'

// Review finding 13: two tabs on one library (each adopts its own session
// book into the OPFS test library). A library.json change made in one tab
// must survive a change made in the other, and the other tab picks it up.

const saved = (page: Page) =>
  expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })

/**
 * Two tabs on the OPFS test library: tab 1 adopts its session book (A); tab 2
 * restores the library and creates book B from the library screen. Tab 2
 * forgets the shared "last open book" first, else it would reopen book A and
 * stop at the lock banner.
 */
async function twoTabs(context: BrowserContext): Promise<[Page, Page]> {
  const one = await context.newPage()
  await one.setViewportSize({ width: 1440, height: 900 })
  await one.goto('/?testLibrary=1')
  await saved(one)
  const two = await context.newPage()
  await two.setViewportSize({ width: 1440, height: 900 })
  await two.addInitScript(() => {
    window.localStorage.removeItem('photobooks.activeBookId')
  })
  await two.goto('/')
  await expect(two.getByTestId('book-count')).toHaveText('1 book', {
    timeout: 15_000,
  })
  await two.getByTestId('new-book').click()
  await two.getByTestId('create-title').fill('Book B')
  await two.getByTestId('create-book').click()
  await expect(two.getByTestId('editor-shell')).toBeVisible({
    timeout: 15_000,
  })
  return [one, two]
}

/** Closes tab 2 (its book lock goes) and reloads tab 1 from disk. */
async function reloadOne(one: Page, two: Page): Promise<void> {
  await two.close()
  await one.reload()
  await saved(one)
}

/**
 * `library.json` of the OPFS test library. `null` mid-save (the file is being
 * swapped in, or reads empty / cut short): the poll tries again.
 */
async function libraryJson(
  page: Page,
): Promise<Record<string, unknown> | null> {
  const text = await readOpfsText(page, [
    'photobooks-e2e-library',
    'library.json',
  ])
  if (text === OPFS_MID_WRITE) return null
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return null
  }
}

async function storedNames(
  page: Page,
  field: 'templates' | 'printProfiles',
): Promise<string[] | null> {
  const json = await libraryJson(page)
  if (json === null) return null
  const list = (json[field] ?? []) as { name: string }[]
  return list.map((entry) => entry.name).sort()
}

async function storedSite(page: Page): Promise<unknown> {
  const json = await libraryJson(page)
  return json === null ? null : (json.site ?? {})
}

/** Spread 0 = page 1 (one-page templates), 1 = pages 2–3 (two-page ones). */
async function selectSpread(page: Page, index: 0 | 1): Promise<void> {
  await page.bringToFront()
  await page.locator('[data-testid^="spread-list-item-"]').nth(index).click()
  await expect(page.getByTestId('inspector-spread-summary')).toHaveText(
    index === 0 ? /^Page 1 · \d+ empty$/ : /^Pages 2–3 · \d+ empty$/,
  )
  await page.mouse.move(0, 899)
}

async function saveTemplate(page: Page, name: string): Promise<void> {
  await page.getByTestId('tpl-save').click()
  const input = page.getByTestId('tpl-rename-input')
  await input.fill(name)
  await input.press('Enter')
  await expect(input).toHaveCount(0)
}

// Tab 1 saves spread 2–3 (a two-page template), tab 2 page 1 (a one-page
// one): "My templates N" counts the templates that fit the selected spread.
test('templates saved in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  await selectSpread(one, 1)
  await saveTemplate(one, 'T1')
  await expect.poll(() => storedNames(one, 'templates')).toEqual(['T1'])
  await selectSpread(two, 0)
  await saveTemplate(two, 'T2')
  await expect.poll(() => storedNames(two, 'templates')).toEqual(['T1', 'T2'])
  // Each tab learns of the other's save without a reload.
  await selectSpread(two, 1)
  await expect(two.getByTestId('tab-mine')).toHaveText('My templates 1')
  await selectSpread(one, 0)
  await expect(one.getByTestId('tab-mine')).toHaveText('My templates 1')
  await reloadOne(one, two)
  await selectSpread(one, 0)
  await expect(one.getByTestId('tab-mine')).toHaveText('My templates 1')
  await selectSpread(one, 1)
  await expect(one.getByTestId('tab-mine')).toHaveText('My templates 1')
})

async function openPrintPresets(page: Page): Promise<void> {
  await page.bringToFront()
  await page.getByTestId('editor-settings-open').click()
  await page.getByTestId('settings-nav-print').click()
  await expect(page.locator('h1')).toHaveText('Print presets')
}

async function saveGenericCopy(page: Page, name: string): Promise<void> {
  await openPrintPresets(page)
  await page.getByTestId('print-duplicate-generic').click()
  const form = page.getByTestId('print-profile-dialog')
  await form.getByLabel('Name').fill(name)
  await page.getByTestId('pp-save').click()
  await expect(form).toHaveCount(0)
  await expect(page.getByTestId('print-custom')).toContainText(name)
}

test('print presets saved in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  await saveGenericCopy(one, 'P1')
  await expect.poll(() => storedNames(one, 'printProfiles')).toEqual(['P1'])
  await saveGenericCopy(two, 'P2')
  await expect
    .poll(() => storedNames(two, 'printProfiles'))
    .toEqual(['P1', 'P2'])
  // Tab 1's open list follows without a reload.
  await expect(one.getByTestId('print-custom')).toContainText('P2')
  await reloadOne(one, two)
  await openPrintPresets(one)
  await expect(one.getByTestId('print-custom')).toContainText('P1')
  await expect(one.getByTestId('print-custom')).toContainText('P2')
})

async function openSite(page: Page): Promise<void> {
  await page.bringToFront()
  await page.getByTestId('editor-settings-open').click()
  await page.getByTestId('settings-nav-site').click()
  await expect(page.getByTestId('site-settings')).toBeVisible()
}

test('site settings set in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  await openSite(one)
  await one.getByTestId('site-title').fill('Alps')
  await one.getByTestId('site-title').press('Enter')
  await expect.poll(() => storedSite(one)).toEqual({ title: 'Alps' })
  await openSite(two)
  await two.getByTestId('site-author').fill('Ann Lee')
  await two.getByTestId('site-author').press('Tab')
  await expect
    .poll(() => storedSite(two))
    .toEqual({ title: 'Alps', author: 'Ann Lee' })
  // Tab 2 shows tab 1's title without a reload.
  await expect(two.getByTestId('site-title')).toHaveValue('Alps')
  await reloadOne(one, two)
  await openSite(one)
  await expect(one.getByTestId('site-title')).toHaveValue('Alps')
  await expect(one.getByTestId('site-author')).toHaveValue('Ann Lee')
})
