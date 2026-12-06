import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's missing files in the book (redesign stage rd-book, item B13): Designer spec `rd-book` 3
// (`SpreadPaper` `Slot` `missing`: `rgb(238,240,236)`, inset 1 px ink 18 %, the triangle 18 px on a spread and 11 px
// in the whole book, centred, no words), 4.8 (a missing photo's frame can be selected: the ring, its bar `Replace`
// and `Remove` only), 6 (B13) and the hand-off 4.8; rd-cover-3 3.3 / B13 (the warning `1 missing` with the 11 px
// triangle, 4 px before its word, right after the page numbers and before the quiet count, 12 px each).
// Scenarios MF01, MF06 on `#/full/missing-files`. Real pointer; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'missing-files'
const MF01 = 'Book opens, two files gone'
const MF06 = 'Missing photo on a spread, selected'
const INK = 'rgb(18, 19, 17)'
const GROUND = 'rgb(238, 240, 236)'
const INSET = 'rgba(18, 19, 17, 0.18) 0px 0px 0px 1px inset'
const RING = `${INK} 0px 0px 0px 2px`

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const cell = (page: Page, name: string) =>
  book(page).getByRole('list').getByRole('listitem', { name, exact: true })
const paperOf = (c: Locator) => c.locator('.pk-fp-paper')
const missingSlots = (root: Locator | Page) =>
  root.locator('.pk-slot[data-kind="missing"]')

/** The missing slot's look, and its triangle `size` px, ink, centred in the frame, with no words. */
async function expectMissingSlot(slot: Locator, size: number) {
  expect(await css(slot, 'background-color')).toBe(GROUND)
  expect(await css(slot, 'box-shadow')).toBe(INSET)
  await expect(slot).toHaveText('')
  expect(
    await slot.evaluate((el) => getComputedStyle(el, '::after').content),
  ).toMatch(/^(none|normal)$/)
  const tri = slot.locator('svg')
  await expect(tri).toHaveCount(1)
  expect(await css(tri, 'color')).toBe(INK)
  const s = await box(slot)
  const t = await box(tri)
  near(t.width, size, 'triangle width')
  near(t.height, size, 'triangle height')
  near(t.x + t.width / 2, s.x + s.width / 2, 'triangle centre x')
  near(t.y + t.height / 2, s.y + s.height / 2, 'triangle centre y')
}

/** Paint: inside the triangle (left of its bang, low in it) the pixel is ink; the frame's corner is the ground. */
async function expectTrianglePainted(slot: Locator) {
  const tri = slot.locator('svg')
  const t = await box(tri)
  const [inTri = []] = await pixelsAt(tri, [
    { x: (5 / 16) * t.width, y: (12 / 16) * t.height },
  ])
  const [ground = []] = await pixelsAt(slot, [{ x: 4, y: 4 }])
  for (const [got, want] of [
    [inTri, [18, 19, 17]],
    [ground, [238, 240, 236]],
  ] as const)
    for (let k = 0; k < 3; k++)
      expect(
        Math.abs((got[k] ?? -99) - (want[k] ?? 0)),
        `pixel ${String(got)} want ${String(want)}`,
      ).toBeLessThanOrEqual(12)
}

test('MF01: the book opens with two files gone: the frames, the labels, the toast with Review, the tray', async ({
  page,
}) => {
  await open(page, MF01)
  // two frames in the whole book, on pages 1–2 and 5–6 (rd-frame's two missing photos), 11 px triangles
  const slots = missingSlots(book(page))
  await expect(slots).toHaveCount(2)
  for (const name of ['Pages 1–2, 1 missing', 'Pages 5–6, 1 missing']) {
    const c = cell(page, name)
    await expect(c).toBeVisible()
    await expectMissingSlot(missingSlots(c), 11)
  }
  await expectTrianglePainted(missingSlots(cell(page, 'Pages 1–2, 1 missing')))

  // the label: `1–2`, then the warning 12 px after it: the 11 px triangle, 4 px, `1 missing`, ink 11 / 400
  const label = cell(page, 'Pages 1–2, 1 missing').locator('.pk-fp-label')
  const numbers = label.locator('.pk-fp-notes > span').first()
  const warn = label.locator('.pk-fp-warn')
  await expect(numbers).toHaveText('1–2')
  await expect(warn).toHaveText('1 missing')
  const n = await box(numbers)
  const w = await box(warn)
  near(w.x - (n.x + n.width), 12, 'warning after the page numbers')
  const tri = warn.locator('svg')
  const t = await box(tri)
  near(t.width, 11, 'label triangle width')
  near(t.height, 11, 'label triangle height')
  near(t.x, w.x, 'triangle first')
  const word = await box(warn.locator('span'))
  near(word.x - (t.x + t.width), 4, 'triangle to its word')
  for (const el of [warn, tri]) expect(await css(el, 'color')).toBe(INK)
  expect(await css(warn, 'font-size')).toBe('11px')
  expect(await css(warn, 'font-weight')).toBe('400')
  // a spread with no missing frame has no warning
  await expect(
    cell(page, 'Pages 7–8, 1 empty').locator('.pk-fp-warn'),
  ).toHaveCount(0)

  // the toast: the triangle, two lines and `Review` (hand-off 4.8; Studio `33` row 2)
  const toast = page.getByRole('alert')
  await expect(toast).toHaveCount(1)
  await expect(toast.locator('b')).toHaveText(
    '2 photos are not in 2026-02 Oahu',
  )
  await expect(toast.locator('.pk-toast-words > span')).toHaveText(
    'Their frames are empty until the files are found.',
  )
  await expect(toast.locator('svg[data-icon="triInk"]')).toHaveCount(1)
  const review = toast.getByRole('button', { name: 'Review', exact: true })
  await expect(review).toBeVisible()

  // the tray: the two tiles with the triangle and its link `2 missing` (rd-frame R6, as they are)
  await expect(page.locator('.pk-tile[data-status="missing"]')).toHaveCount(2)
  await expect(page.getByText('2 missing', { exact: true })).toBeVisible()

  // Review: the review itself is B14's; here it closes the toast and nothing blocks the book
  await review.click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(slots).toHaveCount(2)
})

test('MF01: the order of the label row: page numbers, the warning, then the quiet count, 12 px each', async ({
  page,
}) => {
  await open(page, MF01)
  // pages 1–2 on the table: its missing frame at the spread's size, 18 px
  await paperOf(cell(page, 'Pages 1–2, 1 missing')).click()
  const paper = page.locator('.pk-ontable-paper')
  await expect(paper).toBeVisible()
  await expectMissingSlot(missingSlots(paper), 18)
  // the other photo of the spread removed: the spread now has a missing and an empty frame
  await paper.locator('.pk-slot[data-kind="photo"]').first().click()
  await page
    .getByRole('toolbar', { name: 'Photo' })
    .getByRole('button', { name: 'Remove', exact: true })
    .click()
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  const c = cell(page, 'Pages 1–2, 1 missing, 1 empty')
  await expect(c).toBeVisible()
  const label = c.locator('.pk-fp-label')
  const n = await box(label.locator('.pk-fp-notes > span').first())
  const w = await box(label.locator('.pk-fp-warn'))
  const count = label.locator('.pk-fp-quiet > span')
  await expect(count).toHaveText('1 empty')
  const k = await box(count)
  near(w.x - (n.x + n.width), 12, 'warning 12 px after the page numbers')
  near(k.x - (w.x + w.width), 12, 'count 12 px after the warning')
  near(w.y + w.height / 2, n.y + n.height / 2, 'warning on the row`s line')
})

test('MF06: a missing photo selected on a spread: the ring and a bar of Replace and Remove only', async ({
  page,
}) => {
  await open(page, MF06)
  const paper = page.locator('.pk-ontable-paper')
  await expect(paper).toBeVisible()
  const slot = missingSlots(paper)
  await expect(slot).toHaveCount(1)
  await expectMissingSlot(slot, 18)
  await expectTrianglePainted(slot)

  const ring = page.locator('.pk-pif')
  expect(await css(ring, 'box-shadow')).toBe(RING)
  await expect(ring).toHaveAccessibleName(/, file missing, selected$/)
  const s = await box(slot)
  const r = await box(ring)
  for (const k of ['x', 'y', 'width', 'height'] as const)
    near(r[k], s[k], `ring ${k}`)

  const bar = page.getByRole('toolbar', { name: 'Photo' })
  await expect(bar).toBeVisible()
  await expect(bar.getByRole('button')).toHaveText(['Replace', 'Remove'])
  await expect(bar.getByRole('slider')).toHaveCount(0)
  const b = await box(bar)
  near(b.x + b.width / 2, s.x + s.width / 2, 'bar centred on the frame')
  near(b.height, 36, 'bar height')

  // Esc lets it go; a click on the missing frame selects it again; Remove leaves the frame empty
  await page.keyboard.press('Escape')
  await expect(bar).toHaveCount(0)
  await slot.click()
  await expect(bar.getByRole('button')).toHaveText(['Replace', 'Remove'])
  await bar.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(missingSlots(paper)).toHaveCount(0)
  await expect(paper.locator('.pk-slot[data-slot="1"]')).toHaveAttribute(
    'data-kind',
    'empty',
  )
})
