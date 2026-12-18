import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct } from './fixtures/polkaBookSettings'

// Designer parity rd-prod-w5 p1, M289: in the new editor's whole book one click or Enter on the front and on the
// back endpaper cell opens that endpaper's sheet (`openEndpaper(side)`, as the pager does), as the kit's
// "Whole book: endpaper cells" does. Space opens nothing on either side (the kit's cell opens on Enter only).
// Focus lands where the kit's lands. 1440 × 900, the kit's sample book (280 × 210, 110 pages).

test.use({ viewport: { width: 1440, height: 900 } })

const KIT =
  '/uikit/#/full/endpapers?scenario=Whole%20book%3A%20endpaper%20cells'
const SIDES = { front: 'Front endpaper', back: 'Back endpaper' } as const
type Side = keyof typeof SIDES

const plan = (page: Page) => page.locator('section.pk-flatplan')
/** The whole book's endpaper cell of `side`: the front's first, the back's last. */
const endCell = (page: Page, side: Side) => {
  const cells = page.locator('.pk-fp-cell[data-kind="endpaper"]')
  return side === 'front' ? cells.first() : cells.last()
}
const sheet = (page: Page) => page.locator('.pk-endsheet-paper')

/** The focused element as a line: tag, role, name. */
const focusOf = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    if (el === null) return 'none'
    return [
      el.tagName,
      el.getAttribute('role') ?? '',
      el.getAttribute('aria-label') ?? '',
    ].join('|')
  })

/** The sheet of `side` is on screen: its name, and it is the top element at its middle (painted, not covered). */
async function sheetShown(page: Page, side: Side) {
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page)).toHaveAttribute('data-side', side)
  await expect(sheet(page)).toHaveAccessibleName(new RegExp(`^${SIDES[side]}`))
  await expect(plan(page)).toHaveCount(0)
  const box = await sheet(page).boundingBox()
  if (box === null) throw new Error('no sheet box')
  const top = await page.evaluate(
    ([x, y]) =>
      document
        .elementsFromPoint(x ?? 0, y ?? 0)
        .some((el) => el.closest('.pk-endsheet-paper') !== null),
    [box.x + box.width * 0.2, box.y + box.height * 0.3],
  )
  expect(top).toBe(true)
}

async function openKit(page: Page) {
  await page.goto(KIT)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-fp-cell[data-kind="endpaper"]')).toHaveCount(2)
}

async function openBook(page: Page) {
  await openProduct(page)
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
  if (!(await plan(page).isVisible())) await page.keyboard.press('Escape')
  await expect(plan(page)).toBeVisible()
  await expect(page.locator('.pk-fp-cell[data-kind="endpaper"]')).toHaveCount(2)
}

const paperOf = (cell: Locator) => cell.locator('.pk-fp-paper')

/** One click on the cell's paper; the focus after it. */
async function click(page: Page, side: Side) {
  await paperOf(endCell(page, side)).click()
  return focusOf(page)
}

/** Space (nothing), then Enter on the focused cell; the focus after it. */
async function enter(page: Page, side: Side) {
  const cell = endCell(page, side)
  await cell.focus()
  await page.keyboard.press('Space')
  await expect(cell).toBeVisible()
  await expect(sheet(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  return focusOf(page)
}

test('M289: one click on the front endpaper cell opens the front sheet; focus as the kit', async ({
  page,
}) => {
  await openKit(page)
  const kitFocus = await click(page, 'front')
  await sheetShown(page, 'front')
  await openBook(page)
  const focus = await click(page, 'front')
  await sheetShown(page, 'front')
  expect(focus).toBe(kitFocus)
})

test('M289: Enter on the back endpaper cell opens the back sheet; Space nothing; focus as the kit', async ({
  page,
}) => {
  await openKit(page)
  const kitFocus = await enter(page, 'back')
  await sheetShown(page, 'back')
  await openBook(page)
  const focus = await enter(page, 'back')
  await sheetShown(page, 'back')
  expect(focus).toBe(kitFocus)
})

test('M289: one click on the back and Enter on the front open their sheets', async ({
  page,
}) => {
  await openBook(page)
  await click(page, 'back')
  await sheetShown(page, 'back')
  await openBook(page)
  await enter(page, 'front')
  await sheetShown(page, 'front')
})
