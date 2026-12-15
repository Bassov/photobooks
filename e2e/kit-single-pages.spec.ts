import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The kit's single sample on the table (KS2): Designer Spec rd-prod-w2-1 §2, §3.3–3.5 and §5's KS2 row (S1–S3), S2
// as corrected by rd-prod-w2-2 §2 (the pressed thumb is `One per page`, the second `Full bleed`). Page
// `#/full/single-pages`, 1440 × 900; the Studio's measures (`81`, `81b`, out-measure.json), sizes ≤ 0.5 px.

const SLUG = 'single-pages'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const paper = (page: Page) => page.locator('.pk-ontable-paper')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const pagerBtn = (page: Page, k: 0 | 1) =>
  bar(page).locator('.pk-pager-btn').nth(k)
const picker = (page: Page) =>
  bar(page).getByRole('radiogroup', { name: 'Layouts for this page' })

/** The middle of a box on x. */
const midX = (b: { x: number; width: number }) => b.x + b.width / 2

test('S1 Page 1: the right half of the spread’s box, the bar centred, Previous off, no picker, Shuffle off', async ({
  page,
}) => {
  await open(page, 'Page 1')
  // the spread's box is 1384 × 519 at 28, 133; page 1 is its right half
  await expectBox(paper(page), { x: 720, y: 133, width: 692, height: 519 })
  expect(midX(await box(bar(page)))).toBeCloseTo(720, 0)
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('1 / 110')
  expect(await css(pagerBtn(page, 0), 'opacity')).toBe('0.28')
  expect(await css(pagerBtn(page, 1), 'opacity')).toBe('1')
  await expect(bar(page).getByRole('radiogroup')).toHaveCount(0)
  await expect(
    bar(page).getByRole('button', { name: 'Shuffle' }),
  ).toHaveAttribute('aria-disabled', 'true')
  // the paper draws page 1 only: the title spread's right-hand page, its title, the fold's shade on its left edge
  await expect(paper(page)).toContainText('Thailand,')
  const gutter = await box(paper(page).locator('.pk-spread-gutter'))
  expect(gutter.x + gutter.width).toBeGreaterThan(720)
  expect(gutter.x).toBeLessThan(720)
  // nothing of the paper in the other half: the table shows there
  const left = await page.evaluate(() =>
    document
      .elementsFromPoint(374, 392)
      .some((el) => el.closest('.pk-ontable-paper') !== null),
  )
  expect(left).toBe(false)
})

test('S2 Last page, photo selected: the left half, the photo inside the margins, its bar, two page thumbs, Next off', async ({
  page,
}) => {
  await open(page, 'Last page, photo selected')
  await expectBox(paper(page), { x: 28, y: 133, width: 692, height: 519 })
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('110 / 110')
  expect(midX(await box(bar(page)))).toBeCloseTo(720, 0)
  // One per page: 18, 18, 241 × 174 mm of the 280 × 210 page
  const photo = page.locator('.pk-pif')
  await expect(photo).toBeVisible()
  await expectBox(photo, {
    x: 72.48,
    y: 177.47,
    width: 595.61,
    height: 430.02,
  })
  const p = await box(photo)
  const pbar = page.locator('.pk-pbar')
  await expectBox(pbar, { width: 366, height: 36 })
  const b = await box(pbar)
  expect(
    Math.abs(p.y + p.height - (b.y + b.height) - 9.97),
  ).toBeLessThanOrEqual(0.5)
  expect(Math.abs(midX(b) - midX(p))).toBeLessThanOrEqual(0.5)
  // the bar's two page thumbs, 43 × 32, 8 apart, `One per page` pressed
  await expect(picker(page)).toBeVisible()
  const thumbs = picker(page).getByRole('radio')
  await expect(thumbs).toHaveCount(2)
  await expect(thumbs.nth(0)).toHaveAccessibleName('One per page')
  await expect(thumbs.nth(1)).toHaveAccessibleName('Full bleed')
  await expect(thumbs.nth(0)).toBeChecked()
  await expect(thumbs.nth(1)).not.toBeChecked()
  const t0 = await box(thumbs.nth(0))
  const t1 = await box(thumbs.nth(1))
  for (const t of [t0, t1]) {
    expect(Math.abs(t.width - 43)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(t.height - 32)).toBeLessThanOrEqual(0.5)
  }
  expect(Math.abs(t1.x - (t0.x + t0.width) - 8)).toBeLessThanOrEqual(0.5)
  expect(await css(pagerBtn(page, 1), 'opacity')).toBe('0.28')
  expect(await css(pagerBtn(page, 0), 'opacity')).toBe('1')
})

test('S3 from the last page → does nothing, ← opens 108–109 with its fold at the same x 720', async ({
  page,
}) => {
  await open(page, 'Last page, photo selected')
  await expectBox(paper(page), { x: 28, width: 692 })
  // the keys walk the book from the table, the selected photo let go first
  await page.mouse.click(1300, 300)
  await expect(page.locator('.pk-pif')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('110 / 110')
  await expectBox(paper(page), { x: 28, width: 692 })
  await page.keyboard.press('ArrowLeft')
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('108–109 / 110')
  await expectBox(paper(page), { x: 28, y: 133, width: 1384, height: 519 })
  const fold = await box(paper(page).locator('.pk-spread-gutter'))
  expect(Math.abs(midX(fold) - 720)).toBeLessThanOrEqual(0.5)
  await expect(page.getByRole('group', { name: 'Pages 108–109' })).toBeVisible()
  await expect(
    bar(page).getByRole('radiogroup', { name: 'Layouts for this page' }),
  ).toHaveCount(0)
})
