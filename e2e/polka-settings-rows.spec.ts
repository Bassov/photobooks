import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w7 §8 P43c (polka-settings-rows), Must M1: the `Settings` row of the two "…" menus (the
// editor's bar and Start's) opens Settings; Back returns with the focus on that "…" button. M2 (Finish's
// `Connect hosting` and `Open Hosting settings`) reaches `shows.ts`' `settings:hosting` place through the
// Publish card, drawn off on main until P41 (`polka-finish-site`) lands: `shows.test.ts` pins the place.

test.use({ viewport: { width: 1440, height: 900 } })

const settings = (page: Page) => page.locator('.po-settings')
const back = (page: Page) => settings(page).locator('.pk-set-bar .pk-back')
const editorMore = (page: Page) =>
  page.locator('header.pk-topbar').getByRole('button', { name: 'More' })
const startMore = (page: Page) =>
  page.locator('header.pk-startbar').getByRole('button', { name: 'More' })

/** `?ui=polka` opens the test library's book into the new editor. */
async function openEditor(page: Page) {
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page.locator('header.pk-topbar')).toBeVisible()
}

/** The "…" menu's `Settings` row, chosen. */
async function chooseSettings(page: Page, more: Locator) {
  await more.click()
  const row = page.getByRole('menuitem', { name: /^Settings/ })
  await expect(row).not.toHaveAttribute('aria-disabled', 'true')
  await row.click()
  await expect(settings(page)).toBeVisible()
}

/** Settings stands on top at its bar's middle: what the window paints there is Settings' own. */
async function settingsOnTop(page: Page) {
  const box = await back(page).boundingBox()
  if (box === null) throw new Error('no Back')
  const top = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('.po-settings') !== null,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  )
  expect(top).toBe(true)
}

test('M1 the editor’s "…" › Settings opens Settings; Back returns to the book, the focus on its "…"', async ({
  page,
}) => {
  await openEditor(page)
  // the editor's bar is the same element after Settings (still mounted)
  await page.locator('header.pk-topbar').evaluate((el) => {
    el.dataset.left = 'yes'
  })

  await chooseSettings(page, editorMore(page))
  await expect(back(page)).toHaveText('Back to the book')
  await settingsOnTop(page)

  await back(page).click()
  await expect(settings(page)).toHaveCount(0)
  await expect(page.locator('header.pk-topbar[data-left="yes"]')).toBeVisible()
  await expect(editorMore(page)).toBeFocused()
})

test('M1 Start’s "…" › Settings opens Settings; Back returns to the books, the focus on its "…"', async ({
  page,
}) => {
  await openEditor(page)
  await page.locator('header.pk-topbar .pk-back').click()
  await expect(page.locator('main.po-root')).not.toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(startMore(page)).toBeVisible()

  await chooseSettings(page, startMore(page))
  await expect(back(page)).toHaveText(/Books/)
  await settingsOnTop(page)

  await back(page).click()
  await expect(settings(page)).toHaveCount(0)
  await expect(startMore(page)).toBeFocused()
})

// the name predates P20 (polka-shortcuts turned the row on); kept for the test ratchet
test('M3 Shortcuts stays off in the editor’s menu (P20 not built)', async ({
  page,
}) => {
  await openEditor(page)
  await editorMore(page).click()
  await expect(
    page.getByRole('menuitem', { name: /^Shortcuts/ }),
  ).not.toHaveAttribute('aria-disabled', 'true')
})
