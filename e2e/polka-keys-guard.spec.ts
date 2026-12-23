import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  clickFrame,
  designFrame,
  inArrange,
  inDesign,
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
    expect(await readBook(page), `${key} behind Settings`).toEqual(before)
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
    // Gap (PR body, e2e-old-audit): today Design's keys still act behind Settings — Delete takes the picked frame
    // away, ⇧] takes the next layout, Ctrl Z undoes, an arrow nudges — on a spread the user cannot see. The old
    // `settings-over-canvas` pinned ⇧] off. Marked to fail until the product guards them; then drop the mark.
    test.fail()
    const before = await settingsOverDesign(page)
    await pressChangesNothing(page, before, [key])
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
