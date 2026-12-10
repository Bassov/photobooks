import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The tray's `Fill empty frames` in the new kit's `#/demo` acts on the whole book and on a spread in Arrange
// (roadmap demo-fill-empty; Design's fill, rd-design hand-off 4.8): each empty frame takes an unplaced photo of the
// tray, the photos leave the unplaced count, and with nothing left to fill the button is off with its reason.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const tray = (page: Page) => page.locator('.pk-demo-part footer.pk-frame-tray')
const fillButton = (page: Page) =>
  tray(page).getByRole('button', { name: 'Fill empty frames' })
const placedLine = (page: Page) =>
  tray(page).locator('.pk-tray-l1 .pk-tray-mono').first()

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toHaveAttribute(
    'data-place',
    place,
  )
  await expect(part(page)).toHaveCount(1)
  await expect(fillButton(page)).toBeVisible()
}

/** The tray's unplaced count: all the photos less the placed ones of `N of M placed`. */
async function unplacedCount(page: Page): Promise<number> {
  const text = (await placedLine(page).textContent()) ?? ''
  const m = /(\d+)\s+of\s+(\d+)\s+placed/.exec(text)
  if (!m) throw new Error(`no count in "${text}"`)
  return Number(m[2]) - Number(m[1])
}

/** Points about the frame's centre, clear of its `Drop a photo` line. */
async function centre(slot: Locator) {
  const b = await slot.boundingBox()
  if (!b) throw new Error('frame not visible')
  const [w, h] = [b.width, b.height]
  return [
    { x: w / 2, y: h * 0.25 },
    { x: w * 0.3, y: h * 0.7 },
    { x: w * 0.7, y: h * 0.7 },
  ]
}

const diff = (a: number[][], b: number[][]) =>
  a.reduce(
    (sum, px, i) =>
      sum +
      px.slice(0, 3).reduce((s, v, k) => s + Math.abs(v - (b[i]?.[k] ?? 0)), 0),
    0,
  ) / a.length

/** Fill pressed: each empty frame of `slots` (by its place among them) holds a photo, painted, and the
 *  unplaced count drops by as many. */
async function fillsEveryEmptyFrame(page: Page, slots: Locator) {
  const kinds = await slots.evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-kind')),
  )
  const empty = kinds.flatMap((k, i) => (k === 'empty' ? [i] : []))
  expect(empty.length).toBeGreaterThan(0)
  const before = await Promise.all(
    empty.map(async (i) => {
      const slot = slots.nth(i)
      const pts = await centre(slot)
      return { slot, pts, rgba: await pixelsAt(slot, pts) }
    }),
  )
  // the empty frame's fill is one flat colour at every probe
  for (const b of before)
    expect(
      diff(
        b.rgba,
        b.rgba.map(() => b.rgba[0] ?? []),
      ),
    ).toBeLessThan(3)
  const unplaced = await unplacedCount(page)
  expect(unplaced).toBeGreaterThanOrEqual(empty.length)

  await expect(fillButton(page)).not.toHaveAttribute('aria-disabled', 'true')
  await fillButton(page).click()

  for (const b of before) {
    await expect(b.slot).toHaveAttribute('data-kind', 'photo')
    await expect
      .poll(async () => diff(await pixelsAt(b.slot, b.pts), b.rgba))
      .toBeGreaterThan(12)
  }
  await expect.poll(() => unplacedCount(page)).toBe(unplaced - empty.length)
  // nothing left to fill: the button says so instead of doing nothing
  await expect(fillButton(page)).toHaveAttribute('aria-disabled', 'true')
}

test('Spread: Fill empty frames fills the spread’s empty frames from the tray', async ({
  page,
}) => {
  await open(page, 'Spread')
  await fillsEveryEmptyFrame(
    page,
    page.locator('.pk-demo-part .pk-ontable-paper .pk-slot'),
  )
  await expect(
    page.locator('.pk-toasts .pk-toast').filter({ hasText: 'placed' }),
  ).toBeVisible()
})

test('Whole book: Fill empty frames fills the book’s empty frames from the tray', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await fillsEveryEmptyFrame(
    page,
    page.getByRole('region', { name: 'Whole book' }).locator('.pk-slot'),
  )
})
