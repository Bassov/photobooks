import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 56 of rd-frame (Designer parity p2, M188 and M189) on the toolbar page, where the tray is mounted: a toast
// stands above the tray (its height + 26 on the whole book, + 76 on a spread; spec rd-frame 4.1) and the folder
// menu's `Check for new photos` runs and ends with one plain toast (hand-off 4.2, "a folder with no new photos").
// 1440 × 900, ≤ 0.5 px. The demo's timers run on Playwright's clock; presses come before `runFor`.

const NEXT = '/uikit/next/'
const SLUG = 'editor-chrome-toolbar'
const FOLDER = 'Thailand 2026'
const MAKING = `91 photos from ${FOLDER}`
const LOST = 'Polka lost the library folder'
const NONE = `No new photos in ${FOLDER}`

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const toasts = (page: Page) =>
  page.getByRole('region', { name: 'Notifications' }).locator('.pk-toast')
const toast = (page: Page, text: string) =>
  toasts(page).filter({ hasText: text })

/** The kit's door to the frame's toasts (`frame/demo/toasts.ts`). */
const knock = (page: Page, text: string) =>
  page.evaluate(
    (t) =>
      window.dispatchEvent(
        new CustomEvent('pk-frame-toast', { detail: { text: t } }),
      ),
    text,
  )

/** The toast at rest (its entry done) with its bottom `above` px over the tray's top, and covering no tile: the
 *  tile under the toast's middle is what the window paints at that tile's centre. Returns the toast's bottom. */
async function expectAboveTray(page: Page, t: Locator, above: number) {
  await expect(t).toBeVisible()
  await t.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  )
  const b = await box(t)
  const bottom = b.y + b.height
  const top = (await box(tray(page))).y
  expect(
    Math.abs(top - above - bottom),
    `toast bottom ${String(bottom)}, tray top ${String(top)}`,
  ).toBeLessThanOrEqual(0.5)
  const mid = b.x + b.width / 2
  // the tile nearest the toast's middle: on this book's strip the middle of a 1024 window falls in the gap of
  // the divider between the unplaced and the placed (x 706.6–731.6)
  const painted = await page
    .locator('.pk-tray-strip [role="row"]')
    .evaluateAll((els, x) => {
      const off = (el: Element) => {
        const r = el.getBoundingClientRect()
        return Math.max(0, r.left - x, x - r.right)
      }
      const tile = [...els].sort((a, b) => off(a) - off(b))[0]
      if (!tile) return 'no tile under the toast'
      const r = tile.getBoundingClientRect()
      const hit = document.elementsFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )[0]
      return hit !== undefined && tile.contains(hit)
        ? 'tile'
        : `covered by ${hit?.className ?? 'nothing'}`
    }, mid)
  expect(painted).toBe('tile')
  return bottom
}

/** The folder menu's `Check for new photos`, pressed through the tray's folder button. */
async function check(page: Page) {
  await tray(page).getByRole('button', { name: FOLDER }).click()
  await page.getByRole('menuitem', { name: 'Check for new photos' }).click()
}

test('Whole book: Making the book’s toast stands 26 above the tray, its bottom at y 776', async ({
  page,
}) => {
  await open(page, 'Making the book')
  await page.clock.runFor(6500)
  const bottom = await expectAboveTray(page, toast(page, MAKING), 26)
  expect(Math.abs(bottom - 776)).toBeLessThanOrEqual(0.5)
})

test('Whole book: Not saved’s toast stands 26 above the tray, its bottom at y 776', async ({
  page,
}) => {
  await open(page, 'Not saved')
  await page.getByRole('button', { name: 'Not saved' }).click()
  const bottom = await expectAboveTray(page, toast(page, LOST), 26)
  expect(Math.abs(bottom - 776)).toBeLessThanOrEqual(0.5)
})

for (const text of [MAKING, LOST])
  test(`Spread: the toast “${text.slice(0, 20)}…” stands 76 above the tray`, async ({
    page,
  }) => {
    await open(page, 'Spread')
    await knock(page, text)
    const bottom = await expectAboveTray(page, toast(page, text), 76)
    expect(Math.abs(bottom - (900 - 98 - 76))).toBeLessThanOrEqual(0.5)
  })

for (const [scenario, above] of [
  ['Whole book', 26],
  ['Spread', 76],
] as const)
  test(`${scenario}: Check for new photos ends in one toast “${NONE}” within 4 s`, async ({
    page,
  }) => {
    await open(page, scenario)
    await check(page)
    await page.clock.runFor(300)
    await expect(toasts(page)).toHaveCount(0)
    await page.clock.runFor(3700)
    await expect(toasts(page)).toHaveText([NONE])
    await expectAboveTray(page, toast(page, NONE), above)
  })

// The frame in a scenario's own window, centred on the stage (review of #892): the region is fixed to the browser
// window, so the toast's place adds the frame's gap to the window's lower edge. A10 1024 × 768 on a spread: the
// tray's top at 834 − 98 = 736, the toast's bottom at 660 (was 726, over the SpreadBar 672–720).
test('Window 1024 on a spread: Check for new photos’ toast stands 76 above the tray, its bottom at y 660', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await check(page)
  await page.clock.runFor(4000)
  await expect(toasts(page)).toHaveText([NONE])
  const bottom = await expectAboveTray(page, toast(page, NONE), 76)
  expect(Math.abs(bottom - 660)).toBeLessThanOrEqual(0.5)
})

// finish-sheet 03 (a window 1440 × 560 on the 900 page): the toast's bottom 26 over the tray's top (was 170 px low).
test('finish-sheet Short window: a toast stands 26 above the tray', async ({
  page,
}) => {
  await page.goto(
    `${NEXT}#/full/finish-sheet?scenario=${encodeURIComponent('Short window')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await knock(page, LOST)
  const t = toast(page, LOST)
  await expect(t).toBeVisible()
  await t.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  )
  const b = await box(t)
  const top = (await box(tray(page))).y
  expect(Math.abs(top - 26 - (b.y + b.height))).toBeLessThanOrEqual(0.5)
})
