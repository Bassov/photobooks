import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  inWholeBook,
  modeSide,
  need,
  openBook,
  openSpread,
  readBook,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `parent-spreads` (a master on two spreads paints its item on both; None removes it on one
// only) on Polka, read in the book and on Design's table. `polka-master-tags` T6 checks the menu's tick after None;
// here what None leaves on the other spreads and that one Ctrl Z gives the master back.

const items = (page: Page) => page.locator('.po-master-items .pk-master-item')
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)

/** Master A's one text, `head`, on every spread that takes it. */
async function openMaster(page: Page): Promise<string> {
  await openBook(page)
  const book = await page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: { parents?: { id: string }[]; defaultParentId?: string }
      }
    }
    return api.getBookStoreSnapshot().book
  })
  const parent = need(book.defaultParentId ?? book.parents?.[0]?.id, 'master')
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: parent,
    rect: { x: 20, y: 10, width: 120, height: 14 },
    id: 'head',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId: parent,
    frameId: 'head',
    text: 'Chapter',
  })
  return parent
}

/** Master items Design draws on spread `index`. */
async function itemsOn(page: Page, index: number) {
  await openSpread(page, index)
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await page.mouse.move(2, 450)
  return items(page)
}

test('None on pages 4–5: their master goes there only; every other spread keeps master A and its text; Ctrl Z gives it back', async ({
  page,
}) => {
  await openMaster(page)
  await inWholeBook(page)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  const before = await readBook(page)

  await tagOf(page, '4–5').click()
  await page.getByRole('menu').getByRole('menuitem', { name: 'None' }).click()
  await expect(tagOf(page, '4–5')).toHaveText('None')
  await expect
    .poll(async () => (await readBook(page)).spreads[2]?.parentId)
    .toBeNull()
  const after = await readBook(page)
  // nothing else moved: the master itself and every other spread's link are as they were
  expect(after.parents).toEqual(before.parents)
  expect(after.spreads.map((s, i) => (i === 2 ? 'none' : s.parentId))).toEqual(
    before.spreads.map((s, i) => (i === 2 ? 'none' : s.parentId)),
  )
  await expect(tagOf(page, '6–7')).toHaveText(/^A/)

  // Design draws master A's text on pages 6–7, not on pages 4–5
  await expect(await itemsOn(page, 3)).toHaveCount(1)
  await expect(await itemsOn(page, 2)).toHaveCount(0)

  await page.keyboard.press('Control+z')
  await expect.poll(() => readBook(page)).toEqual(before)
  await expect(items(page)).toHaveCount(1)
})
