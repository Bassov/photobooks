import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  editorOpen,
  expectSaved,
  libraryJson,
  openSpread,
  topBar,
} from './fixtures/polkaSaving'

/* polka-saving-two-tabs: the old `library-two-tabs` on Polka. Two tabs on one library, each with its own book: a
   template, a print shop or a site setting written in one tab stays when the other writes its own, the other tab
   shows it without a reload, and a reload keeps both. */

const settings = (page: Page) => page.locator('.po-settings')

/**
 * Tab 1 opens the test library's book; tab 2 forgets the shared "last open book" (else it would open the same book
 * and meet its lock), duplicates it on Books and opens the copy.
 */
async function twoTabs(context: BrowserContext): Promise<[Page, Page]> {
  const one = await context.newPage()
  await one.setViewportSize({ width: 1440, height: 900 })
  await one.goto('/?ui=polka&testLibrary')
  await editorOpen(one)
  await expectSaved(one)
  const title = (await topBar(one).locator('.pk-title').textContent()) ?? ''

  const two = await context.newPage()
  await two.setViewportSize({ width: 1440, height: 900 })
  await two.addInitScript(() => {
    window.localStorage.removeItem('photobooks.activeBookId')
  })
  await two.goto('/?ui=polka')
  const grid = two.getByRole('list', { name: 'Your books' })
  const tile = (name: string) =>
    grid.getByRole('listitem').filter({
      has: two.getByRole('button', { name: `Open ${name}`, exact: true }),
    })
  await expect(tile(title)).toHaveCount(1, { timeout: 20_000 })
  await tile(title).getByRole('button', { name: 'More' }).click()
  await two.getByRole('menuitem', { name: 'Duplicate' }).click()
  await two
    .getByRole('button', { name: `Open ${title} (copy)`, exact: true })
    .click()
  await editorOpen(two)
  await expectSaved(two)
  return [one, two]
}

/** Tab 2 closed (its book's lock goes), tab 1 loaded again from the folder. */
async function reloadOne(one: Page, two: Page) {
  await two.close()
  await one.reload()
  await editorOpen(one)
}

async function storedNames(
  page: Page,
  field: 'templates' | 'printProfiles',
): Promise<string[] | null> {
  const json = await libraryJson(page)
  if (json === null) return null
  return ((json[field] ?? []) as { name: string }[]).map((e) => e.name).sort()
}

async function storedSite(page: Page): Promise<unknown> {
  const json = await libraryJson(page)
  return json === null ? null : (json.site ?? {})
}

/** A one-frame template `name` of `pages` kept in My templates (the layouts' seam stands in for the sheet's Save). */
async function addTemplate(page: Page, name: string, pages: 1 | 2) {
  await page.bringToFront()
  await page.evaluate(
    ([n, p]) => {
      const api = (
        window as unknown as {
          __polkaLayouts?: {
            addTemplate: (
              name: string,
              slots: { x: number; y: number; w: number; h: number }[],
              pages: 1 | 2,
            ) => string
          }
        }
      ).__polkaLayouts
      if (!api) throw new Error('no layouts seam')
      api.addTemplate(n, [{ x: 10, y: 10, w: 40, h: 80 }], p)
    },
    [name, pages] as const,
  )
}

/** The count My templates shows for spread `index` (0: page 1, one-page templates; 1: pages 2–3, two-page ones). */
async function expectMine(page: Page, index: 0 | 1, text: string) {
  await page.bringToFront()
  await openSpread(page, index)
  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'All layouts' })
    .click()
  const sheet = page.getByRole('complementary', { name: 'Layouts' })
  await expect(sheet).toBeVisible()
  await expect(
    sheet
      .getByRole('radiogroup', { name: 'Layouts or my templates' })
      .getByRole('radio', { name: /^My templates/ }),
  ).toHaveText(text)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
}

test('templates kept in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  await addTemplate(one, 'T1', 2)
  await expect.poll(() => storedNames(one, 'templates')).toEqual(['T1'])
  await addTemplate(two, 'T2', 1)
  await expect.poll(() => storedNames(two, 'templates')).toEqual(['T1', 'T2'])

  // each tab learns of the other's template without a reload
  await expectMine(two, 1, 'My templates1')
  await expectMine(one, 0, 'My templates1')

  await reloadOne(one, two)
  await expectMine(one, 0, 'My templates1')
  await expectMine(one, 1, 'My templates1')
  expect(await storedNames(one, 'templates')).toEqual(['T1', 'T2'])
})

async function openSection(page: Page, section: 'Print shops' | 'Site') {
  await page.bringToFront()
  await page.evaluate((s) => {
    window.__polkaSettings?.open(s, 'book')
  }, section)
  await expect(settings(page).locator('.pk-set-title')).toHaveText(section)
}

const ownShops = (page: Page) =>
  settings(page)
    .getByRole('grid', { name: 'Your print shops' })
    .locator('.pk-li-name')

async function duplicateGeneric(page: Page) {
  await settings(page)
    .getByRole('grid', { name: 'Built-in print shops' })
    .getByRole('button', { name: 'Duplicate Generic' })
    .click()
}

test('print shops made in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  await openSection(one, 'Print shops')
  await duplicateGeneric(one)
  await expect(ownShops(one)).toHaveText(['Generic copy'])
  await expect
    .poll(() => storedNames(one, 'printProfiles'))
    .toEqual(['Generic copy'])

  // tab 2 knows tab 1's shop: its copy is the second
  await openSection(two, 'Print shops')
  await expect(ownShops(two)).toHaveText(['Generic copy'])
  await duplicateGeneric(two)
  await expect(ownShops(two)).toHaveText(['Generic copy', 'Generic copy 2'])
  await expect
    .poll(() => storedNames(two, 'printProfiles'))
    .toEqual(['Generic copy', 'Generic copy 2'])
  // tab 1's open list follows without a reload
  await expect(ownShops(one)).toHaveText(['Generic copy', 'Generic copy 2'])

  await reloadOne(one, two)
  await openSection(one, 'Print shops')
  await expect(ownShops(one)).toHaveText(['Generic copy', 'Generic copy 2'])
})

test('site settings set in two tabs on one library both stay', async ({
  context,
}) => {
  const [one, two] = await twoTabs(context)
  const field = (page: Page, name: string) =>
    settings(page).getByRole('textbox', { name })
  await openSection(one, 'Site')
  await field(one, 'Site title').fill('Alps')
  await field(one, 'Site title').press('Enter')
  await expect.poll(() => storedSite(one)).toEqual({ title: 'Alps' })

  await openSection(two, 'Site')
  // tab 2 shows tab 1's title without a reload
  await expect(field(two, 'Site title')).toHaveValue('Alps')
  await field(two, 'Author').fill('Ann Lee')
  await field(two, 'Author').press('Tab')
  await expect
    .poll(() => storedSite(two))
    .toEqual({ title: 'Alps', author: 'Ann Lee' })
  await expect(field(one, 'Author')).toHaveValue('Ann Lee')

  await reloadOne(one, two)
  await openSection(one, 'Site')
  await expect(field(one, 'Site title')).toHaveValue('Alps')
  await expect(field(one, 'Author')).toHaveValue('Ann Lee')
})
