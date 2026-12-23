import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  assetIn,
  bookNow,
  dispatch,
  openTestLibraryBook,
  placeFromTray,
  toDesign,
  topBar,
  twoEmptyFrames,
} from './fixtures/polkaSaving'

/* polka-saving-history: the old `document-history` and `principles-cover-delete-hidden` on Polka. Undo and Redo are
   off on an untouched book; a placement is one step, taken back and again by the bar's buttons and by the keys.
   Frames picked on a spread, then the cover or an endpaper opened: Delete does not reach the frames left behind,
   and the cover keeps its photo. */

const undo = (page: Page) => topBar(page).getByRole('button', { name: 'Undo' })
const redo = (page: Page) => topBar(page).getByRole('button', { name: 'Redo' })
const designFrame = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const picked = (page: Page) => page.locator('.pk-design-frame[data-selected]')
const previous = (page: Page) =>
  page.getByRole('button', { name: 'Previous spread' })
const next = (page: Page) => page.getByRole('button', { name: 'Next spread' })
const endsheet = (page: Page) => page.locator('.pk-endsheet-paper')
const coverScreen = (page: Page) => page.locator('.pk-coverset')

test.use({ viewport: { width: 1440, height: 900 } })

test('Undo and Redo are off on an untouched book', async ({ page }) => {
  await openTestLibraryBook(page)
  await expect(undo(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(redo(page)).toHaveAttribute('aria-disabled', 'true')
  // off: a press or the keys change nothing
  const before = JSON.stringify(await bookNow(page))
  // aria-disabled: Playwright waits for an enabled button, the press is forced
  await undo(page).click({ force: true })
  await page.keyboard.press('Control+z')
  expect(JSON.stringify(await bookNow(page))).toBe(before)
})

test('a placement is one step: the bar and the keys take it back and again', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  await twoEmptyFrames(page, ['e2e-a'])
  await placeFromTray(page, 'e2e-a', 'r1')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-a')
  await expect(redo(page)).toHaveAttribute('aria-disabled', 'true')

  await undo(page).click()
  await expect.poll(() => assetIn(page, 1, 'r1')).toBeUndefined()
  // one step: the frames made before stay
  expect((await bookNow(page)).spreads[1]?.frames.map((f) => f.id)).toEqual([
    'r1',
    'r2',
  ])
  await expect(redo(page)).not.toHaveAttribute('aria-disabled')
  await redo(page).click()
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-a')

  await page.mouse.move(2, 450)
  await page.keyboard.press('Control+z')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBeUndefined()
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-a')
})

test.describe('Delete after leaving picked frames for the cover', () => {
  /** Pages 2–3 with photos in `r1`, `r2`, `r3`; the cover's photo `e2e-d`; the spread in Design. */
  async function setUp(page: Page) {
    await openTestLibraryBook(page)
    const spreadId = await twoEmptyFrames(page, [
      'e2e-a',
      'e2e-b',
      'e2e-c',
      'e2e-d',
    ])
    await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
    await dispatch(page, {
      type: 'addFrame',
      spreadId,
      id: 'r3',
      rect: { x: 180, y: 40, width: 100, height: 100 },
    })
    for (const [frameId, assetId] of [
      ['r1', 'e2e-a'],
      ['r2', 'e2e-b'],
      ['r3', 'e2e-c'],
    ] as const)
      await dispatch(page, { type: 'place', spreadId, frameId, assetId })
    await dispatch(page, { type: 'setCoverPhoto', assetId: 'e2e-d' })
    await dispatch(page, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: 'e2e-c',
    })
    await toDesign(page)
    await expect(designFrame(page, 'r3')).toBeVisible()
  }

  const framesOnSpread = async (page: Page) =>
    (await bookNow(page)).spreads[1]?.frames.map((f) => [f.id, f.assetId])
  const cover = async (page: Page) =>
    JSON.stringify(((await bookNow(page)) as { cover?: unknown }).cover)
  const frontEndpaper = async (page: Page) =>
    (
      (await bookNow(page)) as {
        endpapers?: { front?: { assetId?: string } }
      }
    ).endpapers?.front?.assetId

  async function pickTwo(page: Page) {
    await designFrame(page, 'r1').click()
    await designFrame(page, 'r2').click({ modifiers: ['Shift'] })
    await expect(picked(page)).toHaveCount(2)
  }

  /** The pager's arrow pressed (at most 4 times) until `target` is shown. */
  async function stepUntil(arrow: Locator, target: Locator) {
    for (let i = 0; i < 4; i += 1) {
      if (await target.isVisible()) break
      await arrow.click()
    }
    await expect(target).toBeVisible()
  }

  /** Back from the cover's side to pages 2–3 in Design. */
  const backToSpread = (page: Page) =>
    stepUntil(next(page), designFrame(page, 'r3'))

  test('the endpaper, then the cover, then Delete: the picked frames stay; the cover keeps its photo', async ({
    page,
  }) => {
    await setUp(page)
    const before = await framesOnSpread(page)
    const coverBefore = await cover(page)
    expect(coverBefore).toContain('e2e-d')
    expect(await frontEndpaper(page)).toBe('e2e-c')
    await pickTwo(page)

    // back past page 1 (if the pager shows it alone) to the front endpaper
    await stepUntil(previous(page), endsheet(page))
    await page.keyboard.press('Delete')
    await page.keyboard.press('Backspace')
    expect(await framesOnSpread(page)).toEqual(before)
    // the endpaper's photo is not picked: the keys leave it, and the endpaper screen stays
    expect(await frontEndpaper(page)).toBe('e2e-c')
    await expect(endsheet(page)).toBeVisible()

    await previous(page).click()
    await expect(coverScreen(page)).toBeVisible()
    await page.keyboard.press('Delete')
    await page.keyboard.press('Backspace')
    expect(await cover(page)).toBe(coverBefore)
    expect(await frontEndpaper(page)).toBe('e2e-c')
    expect(await framesOnSpread(page)).toEqual(before)
    await expect(coverScreen(page)).toBeVisible()

    await backToSpread(page)
    expect(await framesOnSpread(page)).toEqual(before)
    await expect(designFrame(page, 'r1')).toBeVisible()
    await expect(designFrame(page, 'r2')).toBeVisible()
  })

  test('the way back: the old picks do not return; two picked again, Delete removes only those', async ({
    page,
  }) => {
    await setUp(page)
    const coverBefore = await cover(page)
    await pickTwo(page)
    await stepUntil(previous(page), coverScreen(page))
    await backToSpread(page)
    await expect(picked(page)).toHaveCount(0)

    await pickTwo(page)
    await page.keyboard.press('Delete')
    await expect.poll(() => framesOnSpread(page)).toEqual([['r3', 'e2e-c']])
    await expect(designFrame(page, 'r1')).toHaveCount(0)
    expect(await cover(page)).toBe(coverBefore)
  })
})
