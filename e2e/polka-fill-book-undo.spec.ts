import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  IDS,
  inDesign,
  middle,
  openBook,
  placedIds,
  placements,
  rect,
  designFrame,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `fill-book` (Fill fills the book in photo order, one Ctrl+Z restores it) and `placed-badge`
// (a photo carried in from the tray; Ctrl+Z undoes the drop) on Polka. `polka-design-photos` P2 checks Fill's
// sentence and its toast's Undo on one frame; here the whole book: the order, one step back, one step forward.

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const show = (page: Page) =>
  page
    .locator('footer.pk-frame-tray')
    .getByRole('button', { name: 'Show photos' })
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)

test('Fill empty frames fills the book in the tray order; one Ctrl Z empties it, one Ctrl Shift Z fills it again', async ({
  page,
}) => {
  await openBook(page, false)
  await inDesign(page, 1)
  await show(page).click()
  const empty = await placements(page)
  expect(await placedIds(page)).toEqual([])

  await tray(page).locator('.pk-tray-fill').click()
  await expect.poll(async () => (await placedIds(page)).length).toBe(IDS.length)
  // the book's frames in spread and frame order take the tray's photos in the tray's order, each once
  expect(await placedIds(page)).toEqual(IDS)
  const filled = await placements(page)

  // one step back: every frame empty again, the frames themselves as they were
  await page.keyboard.press('Control+z')
  await expect.poll(() => placements(page)).toEqual(empty)
  // one step forward: the same photos in the same frames
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(() => placements(page)).toEqual(filled)
})

test('a tray photo carried onto an empty frame: Ctrl Z takes the drop back, Ctrl Shift Z drops it again', async ({
  page,
}) => {
  await openBook(page, false)
  await inDesign(page, 1)
  await show(page).click()
  const from = middle(await rect(tile(page, 'e2e-d')))
  const to = middle(await rect(designFrame(page, 'B')))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => placedIds(page)).toEqual(['e2e-d'])
  await expect
    .poll(async () => (await placements(page))[1])
    .toEqual(['A=', 'B=e2e-d', 'C='])

  await page.keyboard.press('Control+z')
  await expect.poll(() => placedIds(page)).toEqual([])
  // the photo is still the book's: back in the tray, not gone
  await expect(tile(page, 'e2e-d')).toBeVisible()
  await page.keyboard.press('Control+Shift+z')
  await expect
    .poll(async () => (await placements(page))[1])
    .toEqual(['A=', 'B=e2e-d', 'C='])
})
