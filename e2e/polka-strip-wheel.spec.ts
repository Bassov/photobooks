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

declare global {
  interface Window {
    /** `src/editor/readHold.ts`: the folder read waits before `batch` for what this returns. */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
    /** The read is held (set by this spec's hold). */
    __pbWheelHeld?: boolean
    /** Lets the held read go on. */
    __pbWheelRelease?: () => void
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 100

let bodies: Buffer[] = []

test.beforeAll(() => {
  bodies = [0, 1].map((seed) => smoothJpeg(600, 400, seed, 80))
})

/** The strip's scrollLeft, the table's camera (its content's transform), and every scroll offset above the strip
 *  (the window's and each ancestor's). */
const whereOf = (page: Page, sel: string) =>
  page.locator(sel).evaluate((strip) => {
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

async function overStrip(page: Page, sel: string) {
  const box = await page.locator(sel).boundingBox()
  if (!box) throw new Error('no strip')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

/** A plain wheel down over the strip moves it right and back up to 0; past either end nothing else moves. */
async function wheelsSideways(page: Page, sel = STRIP, minRoom = 1000) {
  const where = (p: Page) => whereOf(p, sel)
  await overStrip(page, sel)
  const start = await where(page)
  expect(start.left).toBe(0)
  expect(start.room).toBeGreaterThan(minRoom)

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
  // the virtualized strip has drawn its tiles where the wheel brought it: a tile under its middle and its right end
  await expect
    .poll(() =>
      page.locator(sel).evaluate((strip) => {
        const r = strip.getBoundingClientRect()
        const y = r.top + r.height / 2
        return [r.left + r.width / 2, r.right - 40].every((x) =>
          document
            .elementsFromPoint(x, y)
            .some((e) => e.closest('[role="row"]') && strip.contains(e)),
        )
      }),
    )
    .toBe(true)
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

test('a strip whose few photos all fit: the wheel moves nothing, the page and the table stay', async ({
  page,
}) => {
  await stageBook(page, bodies, entries(3, 'IMG', 'jpg'))
  await chooseFolder(page)
  await settledWith(page, 3)
  await overStrip(page, STRIP)
  const start = await whereOf(page, STRIP)
  expect(start.room).toBeLessThanOrEqual(0)
  await page.mouse.wheel(0, 300)
  await page.mouse.wheel(0, -300)
  // two frames for any scroll or zoom the wheel would draw
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
  expect(await whereOf(page, STRIP)).toEqual(start)
})

test('photos still being read: the wheel moves the strip, and again once the read is done', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const all = 200
  await stageBook(
    page,
    bodies,
    entries(all, 'IMG', 'jpg').map((e, i) => ({ ...e, body: i % 2 })),
  )
  // the read waits before its sixth batch (16 files a batch): 80 photos read
  await page.evaluate(() => {
    window.__pbHoldRead = (b) => {
      if (b !== 5) return undefined
      delete window.__pbHoldRead
      window.__pbWheelHeld = true
      return new Promise<void>((resolve) => {
        window.__pbWheelRelease = resolve
      })
    }
  })
  await chooseFolder(page)
  await expect
    .poll(() => page.evaluate(() => window.__pbWheelHeld === true), {
      timeout: 90_000,
    })
    .toBe(true)
  await expect(page.locator(STRIP)).toBeVisible()
  await expect
    .poll(async () => (await whereOf(page, STRIP)).room)
    .toBeGreaterThan(300)
  await wheelsSideways(page, STRIP, 300)

  await page.evaluate(() => {
    window.__pbWheelRelease?.()
  })
  await settledWith(page, all)
  await wheelsSideways(page)
})

test('#/demo: the kit`s strip takes the wheel as the product`s does (one handler)', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('/uikit/#/demo')
  const part = page.locator(
    '.pk-demo-product > .pk-demo-part:not([data-leaving])',
  )
  // the sample trip (91 photos), its making skipped: the editor with its tray
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect(part).toContainText('Laying out', { timeout: 90_000 })
  await part
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Skip', exact: true })
    .click()
  const strip =
    '.pk-demo-product > .pk-demo-part:not([data-leaving]) .pk-tray-strip'
  await expect(page.locator(strip)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  await wheelsSideways(page, strip, 300)
})
