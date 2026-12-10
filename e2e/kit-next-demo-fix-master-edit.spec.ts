import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// `#/demo` of the new kit (Owner review 2026-12-10, dead controls): on a master being edited the bar's `Rulers`
// shows rulers over the master's table as in Design, and with `Same on all sides` off the four margin fields
// (Top, Bottom, Inside, Outside) each move only their own edge of the master's margin guide.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const masterEdit = (page: Page) => page.locator('.pk-master-edit')
const rowCell = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const rulersToggle = (page: Page) =>
  masterEdit(page).getByRole('button', { name: 'Rulers' })
const ruler = (page: Page, axis: 'h' | 'v') =>
  masterEdit(page).locator(`[data-ruler="${axis}"]`)
const tableView = (page: Page) => masterEdit(page).locator('.pk-table-view')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const same = (page: Page) =>
  panel(page).getByRole('switch', { name: 'Same on all sides' })
const field = (page: Page, label: string) =>
  panel(page).getByRole('textbox', { name: label, exact: true })
/** The right page's margin box: its left edge is the Inside margin. */
const rightMargin = (page: Page) =>
  masterEdit(page).locator('.pk-grid-under .pk-grid-margin').nth(1)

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

/** `#/demo` › Masters, master A opened from the row (`still=1`: no cross-fade). */
async function openMaster(page: Page) {
  await page.goto(`${NEXT}#/demo?scenario=Masters&still=1`)
  await expect(demo(page)).toHaveAttribute('data-place', 'Masters')
  await expect(part(page)).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
  await rowCell(page, 'A').click()
  await expect(masterEdit(page)).toBeVisible()
}

async function box(el: Locator) {
  const b = await el.boundingBox()
  if (b === null) throw new Error('no box')
  return b
}

/** The hit at the middle of a ruler is the ruler itself: painted on top of the master, not only in the DOM. */
async function rulerOnTop(page: Page, axis: 'h' | 'v') {
  const hits = await ruler(page, axis).evaluate((node) => {
    const r = node.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit?.closest('[data-ruler]')?.getAttribute('data-ruler') ?? null
  })
  return hits
}

test('master: Rulers on paints a top and a left ruler over the master; off takes them away', async ({
  page,
}) => {
  await openMaster(page)
  await expect(rulersToggle(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(ruler(page, 'h')).toHaveCount(0)
  await expect(ruler(page, 'v')).toHaveCount(0)

  await rulersToggle(page).click()
  await expect(rulersToggle(page)).toHaveAttribute('aria-pressed', 'true')
  for (const axis of ['h', 'v'] as const) {
    await expect(ruler(page, axis)).toBeVisible()
    await expect.poll(() => rulerOnTop(page, axis)).toBe(axis)
    // ticks drawn: the ruler measures the master in mm
    await expect
      .poll(() => ruler(page, axis).locator('line').count())
      .toBeGreaterThan(5)
  }
  // the rulers lie along the top (under the band) and the left of the master's table
  const table = await box(tableView(page))
  const band = await box(masterEdit(page).locator('.pk-band'))
  const h = await box(ruler(page, 'h'))
  const v = await box(ruler(page, 'v'))
  expect(Math.abs(h.y - (band.y + band.height))).toBeLessThanOrEqual(1)
  expect(h.width).toBeGreaterThan(table.width / 2)
  expect(Math.abs(v.x - table.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(v.y - (h.y + h.height))).toBeLessThanOrEqual(1)
  expect(v.height).toBeGreaterThan(table.height / 2)
  // they measure the master: each ruler's 0 mark stands at the paper's top left corner
  const paper = await box(masterEdit(page).locator('.pk-design-paper'))
  const zero = (axis: 'h' | 'v') =>
    box(
      ruler(page, axis)
        .locator('g')
        .filter({ has: page.locator('text', { hasText: /^0$/ }) })
        .locator('line'),
    )
  expect(Math.abs((await zero('h')).x - paper.x)).toBeLessThanOrEqual(1.5)
  expect(Math.abs((await zero('v')).y - paper.y)).toBeLessThanOrEqual(1.5)

  await rulersToggle(page).click()
  await expect(rulersToggle(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(ruler(page, 'h')).toHaveCount(0)
  await expect(ruler(page, 'v')).toHaveCount(0)
})

test('master: Same on all sides off shows four margin fields; Inside moves only the inner edge of the margin guide', async ({
  page,
}) => {
  await openMaster(page)
  await expect(same(page)).toBeChecked()
  await panel(page)
    .locator('.pk-insp-switch', { hasText: 'Same on all sides' })
    .click()
  await expect(same(page)).not.toBeChecked()
  for (const label of ['Top', 'Bottom', 'Inside', 'Outside']) {
    await expect(field(page, label)).toBeVisible()
  }
  await expect(field(page, 'Inside')).toHaveValue('18')

  await expect(rightMargin(page)).toBeVisible()
  const before = await box(rightMargin(page))

  await field(page, 'Inside').fill('40')
  await field(page, 'Inside').press('Enter')
  await expect(field(page, 'Inside')).toHaveValue('40')
  // the others keep theirs: the sides are apart
  await expect(field(page, 'Top')).toHaveValue('18')
  await expect(field(page, 'Bottom')).toHaveValue('18')
  await expect(field(page, 'Outside')).toHaveValue('18')

  // the right page's margin box: its inner (left) edge moves out, its outer (right) edge and top stay
  await expect
    .poll(async () => (await box(rightMargin(page))).x)
    .toBeGreaterThan(before.x + 5)
  const after = await box(rightMargin(page))
  expect(
    Math.abs(after.x + after.width - (before.x + before.width)),
  ).toBeLessThanOrEqual(1)
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1)

  // painted: the margin line (cyan) is drawn at the box's new inner edge
  const [line = []] = await pixelsAt(rightMargin(page), [
    { x: 0, y: after.height / 2 },
  ])
  const [r = 0, , b = 0] = line
  expect(b - r).toBeGreaterThan(40)
})
