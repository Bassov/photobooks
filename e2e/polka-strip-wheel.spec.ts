import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  chooseFolder,
  entries,
  settledWith,
  smoothJpeg,
  stageBook,
  STRIP,
} from './fixtures/polkaPhotoPipeline'

// strip-follows-the-wheel (spec filmstrip "Mouse wheel scrolls the filmstrip sideways"): a plain mouse wheel over
// the photo strip moves it sideways, in Arrange and in Design; the table's zoom and the page's scroll stay, at
// either end of the strip too. Shift and Ctrl with the wheel are not the strip's.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 100

let bodies: Buffer[] = []

test.beforeAll(() => {
  bodies = [0, 1].map((seed) => smoothJpeg(600, 400, seed, 80))
})

/** The strip's scrollLeft, the table's camera (its content's transform), and every scroll offset above the strip
 *  (the window's and each ancestor's). */
const where = (page: Page) =>
  page.locator(STRIP).evaluate((strip) => {
    const ups: number[] = []
    for (let e = strip.parentElement; e; e = e.parentElement)
      ups.push(e.scrollTop, e.scrollLeft)
    const content = document.querySelector('.pk-table-view > *')
    return {
      left: strip.scrollLeft,
      room: strip.scrollWidth - strip.clientWidth,
      camera: content ? getComputedStyle(content).transform : null,
      page: [window.scrollX, window.scrollY, ...ups],
    }
  })

async function overStrip(page: Page) {
  const box = await page.locator(STRIP).boundingBox()
  if (!box) throw new Error('no strip')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

/** A plain wheel down over the strip moves it right and back up to 0; past either end nothing else moves. */
async function wheelsSideways(page: Page) {
  await overStrip(page)
  const start = await where(page)
  expect(start.left).toBe(0)
  expect(start.room).toBeGreaterThan(1000)

  await page.mouse.wheel(0, 300)
  await expect.poll(async () => (await where(page)).left).toBeGreaterThan(0)
  const down = await where(page)
  expect(down.left).toBeLessThanOrEqual(300)
  expect(down.camera).toBe(start.camera)
  expect(down.page).toEqual(start.page)

  // past the left end: the strip stays at 0, the page and the table too
  await page.mouse.wheel(0, -2000)
  await expect.poll(async () => (await where(page)).left).toBe(0)
  await page.mouse.wheel(0, -300)
  const back = await where(page)
  expect(back.left).toBe(0)
  expect(back.camera).toBe(start.camera)
  expect(back.page).toEqual(start.page)

  // past the right end the same
  await page.mouse.wheel(0, start.room + 2000)
  await expect
    .poll(async () => (await where(page)).left)
    .toBeGreaterThanOrEqual(start.room - 1)
  await page.mouse.wheel(0, 300)
  const end = await where(page)
  expect(end.camera).toBe(start.camera)
  expect(end.page).toEqual(start.page)

  // a sideways wheel still moves it (the browser's own scroll)
  await page.mouse.wheel(-400, 0)
  await expect
    .poll(async () => (await where(page)).left)
    .toBeLessThan(start.room - 100)

  // Ctrl with the wheel is not the strip's
  const before = (await where(page)).left
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, 300)
  await page.keyboard.up('Control')
  expect((await where(page)).left).toBe(before)

  // home again for the next mode
  await page.mouse.wheel(0, -(start.room + 2000))
  await expect.poll(async () => (await where(page)).left).toBe(0)
}

test('a plain wheel over the strip of 100 photos scrolls it sideways, in Arrange and in Design', async ({
  page,
}) => {
  await stageBook(
    page,
    bodies,
    entries(COUNT, 'IMG', 'jpg').map((e, i) => ({ ...e, body: i % 2 })),
  )
  await chooseFolder(page)
  await settledWith(page, COUNT)
  await expect(page.locator(STRIP)).toBeVisible()

  await wheelsSideways(page)

  const design = page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
  await design.click()
  await expect(design).toBeChecked()
  await expect(page.locator(STRIP)).toBeVisible()

  await wheelsSideways(page)
})
