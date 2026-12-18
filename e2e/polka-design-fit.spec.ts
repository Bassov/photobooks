import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// M285 (Designer parity rd-prod-w3 p1, design-r96-spread-fit): Design at Fit stands the spread where the kit's
// Design does (`DESIGN_INSETS`: 42 px at each side, centred between 20 px under the table's top and the bar's zone).
// The kit's rects at a 4 : 3 page (`/uikit/#/full/frame-selection-handles`), within 0.5 px; paint by pixels.

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

const designTable = (page: Page) => page.locator('.pk-design-table')
const paper = (page: Page) => designTable(page).locator('.pk-spread').first()

/** `?ui=polka&testLibrary` at 1440 × 900: 280 × 210 mm (the kit's 4 : 3 page), pages 2–3 open in Design. */
async function openDesign(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(paper(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 450)
}

/** The spread's rect settles at `want` (the camera refits on a resize observer). */
async function expectAt(page: Page, want: Partial<Box>) {
  await expect
    .poll(async () => {
      const b = await paper(page).boundingBox()
      if (b === null) return 'not drawn'
      const off = (Object.keys(want) as (keyof Box)[]).filter(
        (k) => Math.abs(b[k] - (want[k] ?? 0)) > 0.5,
      )
      return off.length === 0 ? 'ok' : JSON.stringify(b)
    })
    .toBe('ok')
}

/** Paint: the paper's colour 2 px inside its kit corner, the table's 4 px outside it (left and above). */
async function expectPaintAt(table: Locator, at: Box) {
  const t = await table.boundingBox()
  if (t === null) throw new Error('no table')
  const [inside, left, above] = await pixelsAt(table, [
    { x: at.x + 2 - t.x, y: at.y + 2 - t.y },
    { x: at.x - 4 - t.x, y: at.y + 2 - t.y },
    { x: at.x + 2 - t.x, y: at.y - 4 - t.y },
  ])
  const far = (a: number[] | undefined, b: number[] | undefined) =>
    [0, 1, 2].reduce((s, i) => s + Math.abs((a?.[i] ?? 0) - (b?.[i] ?? 0)), 0)
  expect(far(inside, left), 'paper vs the table on the left').toBeGreaterThan(6)
  expect(far(inside, above), 'paper vs the table above').toBeGreaterThan(6)
  expect(far(left, above), 'the table on both sides').toBeLessThan(6)
}

test.describe('Design at Fit stands as the kit (M285)', () => {
  test('1440 × 900, 1024 × 768 and 880 × 768: 42 px at each side, centred over the bar', async ({
    page,
  }) => {
    await openDesign(page)
    const at1440 = { x: 42, y: 223, width: 1056, height: 396 }
    await expectAt(page, at1440)
    await expectPaintAt(designTable(page), at1440)
    await page.setViewportSize({ width: 1024, height: 768 })
    await expectAt(page, { x: 42, y: 235, width: 640, height: 240 })
    await page.setViewportSize({ width: 880, height: 768 })
    await expectAt(page, { x: 42, y: 262, width: 496, height: 186 })
  })

  test('the panel hidden (I) and the photos shown refit by the same rule', async ({
    page,
  }) => {
    await openDesign(page)
    await expectAt(page, { x: 42, y: 223, width: 1056, height: 396 })
    await designTable(page).focus()
    await page.keyboard.press('i')
    await expect(page.locator('.pk-frame-insp')).toBeHidden()
    const hidden = { x: 42, y: 166.75, width: 1356, height: 508.5 }
    await expectAt(page, hidden)
    await expectPaintAt(designTable(page), hidden)
    await designTable(page).focus()
    await page.keyboard.press('i')
    await expect(page.locator('.pk-frame-insp')).toBeVisible()
    await expectAt(page, { x: 42, y: 223, width: 1056, height: 396 })
    await page.getByRole('button', { name: 'Show photos' }).click()
    await expectAt(page, { x: 42, y: 194 })
  })
})
