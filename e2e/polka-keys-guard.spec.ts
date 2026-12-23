import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  clickFrame,
  designFrame,
  designTable,
  inArrange,
  inDesign,
  middle,
  openBook,
  readBook,
  rect,
  spreadAt,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `settings-over-canvas` (⇧] does not act behind Settings) and `principles-select-keys` /
// `design-r2-toolbar-kitset` (keys typed in a field stay in the field) on Polka, read in the book: the editing keys
// change nothing in the book while Settings covers the editor or while a field has the focus.

const settings = (page: Page) => page.locator('.po-settings')

/** Pages 2–3 in Design, C picked, Settings opened over it by the bar's "…". Returns the book before. */
async function settingsOverDesign(page: Page) {
  await openBook(page)
  await inDesign(page, 1)
  await clickFrame(page, 'C')
  await expect(designFrame(page, 'C')).toHaveAttribute('data-selected', '')
  const before = await readBook(page)
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'More' })
    .click()
  await page.getByRole('menuitem', { name: /^Settings/ }).click()
  await expect(settings(page)).toBeVisible()
  return before
}

/** `key` pressed over Settings, a frame and a task later the book is still `before`. */
async function pressChangesNothing(
  page: Page,
  before: unknown,
  keys: readonly string[],
) {
  for (const key of keys) {
    await page.keyboard.press(key)
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 100))),
    )
    expect(await readBook(page), `${key} under the covering screen`).toEqual(
      before,
    )
  }
}

/** Design's keys that act on the picked frame or the spread. */
const EDIT_KEYS = [
  'Shift+BracketRight',
  'Delete',
  'Backspace',
  'Control+d',
  'Control+x',
  'Control+z',
  'ArrowRight',
] as const

for (const key of EDIT_KEYS)
  test(`Settings over Design with a frame picked: ${key} changes nothing in the book`, async ({
    page,
  }) => {
    // polka-keys-behind-settings: Design's keys (Delete, ⇧], Ctrl Z, an arrow) stand down behind Settings
    const before = await settingsOverDesign(page)
    await pressChangesNothing(page, before, [key])
  })

test('Settings over Design: Delete pressed, Settings closed, the picked frame is still drawn where it was', async ({
  page,
}) => {
  const before = await settingsOverDesign(page)
  await page.keyboard.press('Delete')
  await page.keyboard.press('Escape')
  await expect(settings(page)).toHaveCount(0)
  await expect(designTable(page)).toBeVisible()
  expect(await readBook(page)).toEqual(before)
  // paint: the frame's own element is what the middle of its box hits
  const at = middle(await rect(designFrame(page, 'C')))
  const hit = await page.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest('.pk-design-frame')
        ?.getAttribute('data-frame') ?? null,
    at,
  )
  expect(hit).toBe('C')
})

/** The top bar's button `name`. */
const topButton = (page: Page, name: string) =>
  page.locator('header.pk-topbar').getByRole('button', { name, exact: true })

/** Pages 2–3 in Design with C nudged once (an undo step to take back) and still picked. Returns the book after. */
async function designWithAStep(page: Page) {
  await openBook(page)
  await inDesign(page, 1)
  await clickFrame(page, 'C')
  await expect(designFrame(page, 'C')).toHaveAttribute('data-selected', '')
  const start = await readBook(page)
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => readBook(page)).not.toEqual(start)
  return readBook(page)
}

const COVER_KEYS = ['Delete', 'Control+z'] as const

test('Finish over Design with a frame picked: Delete and Ctrl Z change nothing in the book', async ({
  page,
}) => {
  const before = await designWithAStep(page)
  await topButton(page, 'Finish').click()
  await expect(page.getByRole('dialog', { name: 'Finish' })).toBeVisible()
  await pressChangesNothing(page, before, COVER_KEYS)
})

test('Preview over Design with a frame picked: Delete and Ctrl Z change nothing in the book', async ({
  page,
}) => {
  const before = await designWithAStep(page)
  await topButton(page, 'Preview').click()
  await expect(page.getByRole('dialog', { name: 'Preview' })).toBeVisible()
  await pressChangesNothing(page, before, COVER_KEYS)
})

test('All layouts open in Arrange: Delete, Ctrl Z and ⇧] from the table change nothing; Ctrl Z in the sheet undoes', async ({
  page,
}) => {
  await openBook(page)
  await inArrange(page, 1)
  const start = await readBook(page)
  // an undo step to take back: ⇧] takes the next layout
  await page.mouse.move(2, 400)
  await page.keyboard.press('Shift+BracketRight')
  await expect.poll(() => readBook(page)).not.toEqual(start)
  const before = await readBook(page)
  const bar = page.getByRole('toolbar', { name: 'Spread' })
  await bar.getByRole('button', { name: 'All layouts' }).click()
  const sheet = page.getByRole('complementary', { name: 'Layouts' })
  await expect(sheet).toBeVisible()
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await pressChangesNothing(page, before, [...COVER_KEYS, 'Shift+BracketRight'])
  // the sheet's own Undo: heard from inside it, it takes the step back
  await sheet.getByRole('radio', { name: 'Any' }).focus()
  await page.keyboard.press('Control+z')
  await expect.poll(() => readBook(page)).toEqual(start)
})

test('Settings over Design with a frame picked: Alt ↓ changes nothing in the book', async ({
  page,
}) => {
  const before = await settingsOverDesign(page)
  await pressChangesNothing(page, before, ['Alt+ArrowDown'])
})

/** The photo of frame `id` on Arrange's table. */
const photoOnTable = (page: Page, id: string) =>
  page.locator(`.pk-ontable [data-frame-id="${id}"]`).first()

test('keys typed in the Caption field stay in it: Backspace, Delete, ⇧] and V T H edit the words, never the spread', async ({
  page,
}) => {
  await openBook(page)
  await inArrange(page, 1)
  const before = await spreadAt(page, 1)
  const b = await rect(photoOnTable(page, 'C'))
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2)
  const field = page.getByRole('textbox', { name: 'Caption' })
  await expect(field).toBeFocused()
  await page.keyboard.type('vth}')
  await page.keyboard.press('Shift+BracketRight')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Delete')
  await expect(field).toHaveValue('vth')
  // the spread stands as it was: the same frames, photos and layout
  expect(await spreadAt(page, 1)).toEqual(before)
})
