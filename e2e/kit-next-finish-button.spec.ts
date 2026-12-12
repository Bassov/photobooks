import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's Finish button while a run is hidden (redesign stage rd-finish, item N7): Designer spec `rd-finish`
// 3 (FinishButton), 4.5, 5 (FS07–FS10) and its N7 check line; Studio hand-off `rd-finish` 4.5 (`13d`, `44` figs
// 6–10). At 1440 × 900 the button stands at x 1355 (16 px from the right), y 11; sizes ≤ 0.5 px; clocks with
// `page.clock`.

const NEXT = '/uikit/next/'
const PDF_TIP = 'Saving the PDF, page 59 of 110'
const WHY =
  'Polka cannot write to “Polka”. Allow access to the folder and try again.'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

test.beforeEach(async ({ page }) => {
  const t0 = new Date('2026-12-06T10:00:00Z')
  await page.clock.install({ time: t0 })
  await page.clock.pauseAt(new Date(t0.getTime() + 1000))
})

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/finish-sheet?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const box = async (loc: Locator) => {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const finish = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-finish')
const preview = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-preview')
const pct = (page: Page) => finish(page).locator('.pk-topbar-finish-pct')
const ring = (page: Page) => finish(page).locator('.pk-spinner')
const tri = (page: Page) => finish(page).locator('.pk-topbar-finish-tri')
const tip = (page: Page) => page.getByRole('tooltip')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const toasts = (page: Page) => page.locator('.pk-toasts .pk-toast')

async function hover(page: Page, loc: Locator) {
  const b = await box(loc)
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  await page.clock.runFor(400)
}

/** The ring and the number centred in the 69 px button, 6 px apart, the number `w` wide. */
async function expectRunLayout(page: Page, label: string, w: number) {
  await expect(pct(page)).toHaveText(label)
  await expectBox(finish(page), { x: 1355, y: 11, width: 69, height: 34 })
  const [b, r, p] = await Promise.all([
    box(finish(page)),
    ringBox(page),
    box(pct(page)),
  ])
  expect(Math.abs(r.width - 12)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(p.width - w),
    `${label} width ${String(p.width)}`,
  ).toBeLessThanOrEqual(0.5)
  expect(Math.abs(p.x - (r.x + r.width) - 6)).toBeLessThanOrEqual(0.5)
  const left = r.x - b.x
  const right = b.x + b.width - (p.x + p.width)
  expect(
    Math.abs(left - right),
    `left ${String(left)} right ${String(right)}`,
  ).toBeLessThanOrEqual(0.5)
  return { left, right }
}

/** The ring's layout box: its centre and its 12 px (it stands turned 40° under reduced motion). */
const ringBox = (page: Page) =>
  ring(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const w = (el as HTMLElement).offsetWidth
    return { x: r.x + r.width / 2 - w / 2, width: w }
  })

/** A toast that leaves fades out on the page's clock: move it until none stands. */
async function expectNoToast(page: Page) {
  await expect
    .poll(async () => {
      await page.clock.runFor(50)
      return toasts(page).count()
    })
    .toBe(0)
}

test.describe('rd-finish N7: the Finish button', () => {
  test('FS07 Hidden: 46 %, the tooltip under it, a press opens the sheet', async ({
    page,
  }) => {
    await open(page, 'Hidden')
    await expect(sheet(page)).toHaveCount(0)
    await expectRunLayout(page, '46 %', 30)
    const style = await pct(page).evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.fontWeight, s.fontSize, s.fontVariantNumeric]
    })
    expect(style).toEqual(['600', '13.5px', 'tabular-nums'])
    await expect(finish(page)).toHaveAttribute('data-form', 'main')
    await expect(finish(page)).not.toHaveAttribute('data-pending')
    await expect(finish(page)).toHaveAccessibleName(`Finish. ${PDF_TIP}`)

    // the percent label is painted: ink pixels across its box
    const b = await box(finish(page))
    const p = await box(pct(page))
    const pts = Array.from({ length: 40 }, (_, i) => ({
      x: p.x - b.x + ((i % 20) + 0.5) * (p.width / 20),
      y: p.y - b.y + (Math.floor(i / 20) + 1) * (p.height / 3),
    }))
    const px = await pixelsAt(finish(page), pts)
    expect(
      px.filter(([r = 255, g = 255, bl = 255]) => r + g + bl < 200).length,
    ).toBeGreaterThan(3)

    await hover(page, finish(page))
    await expect(tip(page)).toHaveText(PDF_TIP)
    await expectBox(tip(page), { x: 1230, y: 57, width: 194, height: 28 })

    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expect(
      sheet(page).getByRole('progressbar', { name: 'Print-ready PDF' }),
    ).toHaveAttribute('aria-valuenow', '46')
  })

  test('A run started in the sheet shows 5 % closed; 100 % keeps 69 with 6 px at each side', async ({
    page,
  }) => {
    await open(page, 'At rest')
    await expectBox(finish(page), { x: 1355, y: 11, width: 69, height: 34 })
    await expect(finish(page)).toHaveText('Finish')
    await sheet(page).getByRole('button', { name: 'Save PDF' }).click()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await page.clock.runFor(600)
    await expectRunLayout(page, '5 %', 21)
    await expect(finish(page)).toHaveAccessibleName(
      'Finish. Saving the PDF, page 7 of 110',
    )
    // the widest number: the clock stands still, so the label is set in place
    await pct(page).evaluate((el) => {
      el.textContent = '100 %'
    })
    const { left } = await expectRunLayout(page, '100 %', 39)
    expect(Math.abs(left - 6)).toBeLessThanOrEqual(0.5)

    // the run ends with the sheet closed: `Finish` again and the toast
    await page.clock.runFor(12_000)
    await expect(finish(page)).toHaveText('Finish')
    await expect(toasts(page)).toHaveCount(1)
    await expect(toasts(page)).toContainText('The PDF is ready')
  })

  test('FS08 Hidden, two runs: the lower number, both sentences', async ({
    page,
  }) => {
    await open(page, 'Hidden, two runs')
    await expectRunLayout(page, '46 %', 30)
    const both = `${PDF_TIP}. Publishing, uploading changed files`
    await expect(finish(page)).toHaveAccessibleName(`Finish. ${both}`)
    await hover(page, finish(page))
    await expect(tip(page)).toHaveText(both)
    const t = await box(tip(page))
    expect(Math.abs(t.x + t.width - 1424)).toBeLessThanOrEqual(0.5)
    await expectBox(tip(page), { y: 57, height: 28 })
    expect(t.x).toBeGreaterThanOrEqual(12)
  })

  test('FS09 Done while hidden: Finish, the toast stands 8 s, stopped under the pointer', async ({
    page,
  }) => {
    await open(page, 'Done while hidden')
    await expect(finish(page)).toHaveText('Finish')
    await expectBox(finish(page), { x: 1355, y: 11, width: 69, height: 34 })
    await expect(tip(page)).toHaveCount(0)
    const toast = toasts(page)
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveAttribute('role', 'status')
    await expect(toast.locator(':scope > span')).toHaveText('The PDF is ready')
    await expect(toast.getByRole('button', { name: 'Show' })).toBeVisible()
    await expectBox(toast, { height: 36 })

    // the pointer in the column stops the clock
    await page.clock.runFor(3000)
    await hover(page, toast)
    await page.clock.runFor(10_000)
    await expect(toast).toHaveCount(1)
    await page.mouse.move(700, 400)
    await page.clock.runFor(4600)
    await expect(toast).toHaveCount(1)
    await page.clock.runFor(1000)
    await expectNoToast(page)
  })

  test('FS09: the toast leaves 8 s after it appeared; opening the sheet takes it', async ({
    page,
  }) => {
    await open(page, 'Done while hidden')
    await page.clock.runFor(7800)
    await expect(toasts(page)).toHaveCount(1)
    await page.clock.runFor(400)
    await expectNoToast(page)

    // the scenario anew (another one between: the same address does not reload)
    await open(page, 'At rest')
    await open(page, 'Done while hidden')
    await expect(toasts(page)).toHaveCount(1)
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expectNoToast(page)
    await expect(sheet(page).getByRole('list', { name: 'Files' })).toBeVisible()
  })

  test('FS10 Failed while hidden: the triangle, 89 wide, the two-line toast; gone after the sheet', async ({
    page,
  }) => {
    await open(page, 'Done while hidden')
    const restPreview = await box(preview(page))
    await open(page, 'Failed while hidden')
    await expect(finish(page)).toHaveText('Finish')
    await expect(finish(page)).toHaveAttribute('data-state', 'warn')
    await expectBox(finish(page), { x: 1335, y: 11, width: 89, height: 34 })
    await expectBox(tri(page), { width: 13, height: 13 })
    const pv = await box(preview(page))
    expect(Math.abs(restPreview.x - pv.x - 20)).toBeLessThanOrEqual(0.5)
    const tip2 = 'The PDF was not saved. Open Finish to see why'
    await expect(finish(page)).toHaveAccessibleName(`Finish. ${tip2}`)

    // the triangle is painted in ink on the yellow
    const [b, t] = await Promise.all([box(finish(page)), box(tri(page))])
    const [mid] = await pixelsAt(finish(page), [
      { x: t.x - b.x + t.width / 2, y: t.y - b.y + t.height * 0.8 },
    ])
    expect(mid?.slice(0, 3)).toEqual([18, 19, 17])

    await hover(page, finish(page))
    await expect(tip(page)).toHaveText(tip2)
    const tb = await box(tip(page))
    expect(Math.abs(tb.x + tb.width - 1424)).toBeLessThanOrEqual(0.5)

    const toast = page
      .getByRole('alert')
      .filter({ hasText: 'The PDF was not saved' })
    await expect(toast).toHaveCount(1)
    await expect(toast).toContainText(WHY)
    await page.clock.runFor(20_000)
    await expect(toast).toHaveCount(1)
    await expect(tri(page)).toHaveCount(1)

    await toast.getByRole('button', { name: 'Show' }).click()
    await expect(sheet(page)).toBeVisible()
    await expectNoToast(page)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(tri(page)).toHaveCount(0)
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
    await expectBox(finish(page), { x: 1355, width: 69 })
  })
})
