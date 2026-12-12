import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// Shuffle on the whole book's cell of a spread with an arrangement of its own (redesign rd-book-1, item B24
// rd-book-custom-cell; Designer spec rd-book-1 2.6, hand-off 4.6): on `#/demo` frames drawn in Design make the
// spread Custom; in the whole book its cell's Shuffle is on, takes the first layout that suits, the `layout-gone`
// toast stands 26 px above the tray and its Undo puts the frames and the photos back. A cell that is not Custom
// shuffles as accepted, no toast.

test.use({ viewport: { width: 1440, height: 900 } })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const part = (page: Page) => page.locator('.pk-demo-part')
const topbar = (page: Page) => part(page).locator('header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  topbar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const onTable = (page: Page) => part(page).locator('.pk-ontable-paper .pk-slot')
const filled = (page: Page) =>
  part(page).locator('.pk-ontable-paper .pk-slot:has(img)')
const designPaper = (page: Page) => page.locator('.pk-design-paper')
const over = (page: Page) => page.locator('.pk-design-over [data-frame]')
const thumbs = (page: Page) =>
  part(page)
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('radiogroup', { name: 'Layouts for this spread' })
    .getByRole('radio')
const grid = (page: Page) =>
  part(page).getByRole('region', { name: 'Whole book' }).getByRole('list')
const cellOf = (page: Page, pages: string) =>
  grid(page)
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
/** The cell's Shuffle, shown under the pointer. */
async function shuffleOf(page: Page, pages: string) {
  await cellOf(page, pages).hover()
  const b = cellOf(page, pages).locator('.pk-shuffle')
  await expect(b).toBeVisible()
  return b
}
const paperOf = (page: Page, pages: string) =>
  cellOf(page, pages).locator('.pk-fp-paper')
const toast = (page: Page) => page.locator('.pk-toast[data-key="layout-gone"]')

/** A frame drawn with the Frame tool from `(fx, fy)` of the paper, 6 % wide and 8 % tall. */
async function draw(page: Page, fx: number, fy: number) {
  const b = await box(designPaper(page))
  await page.locator('.pk-spreadbar .pk-tool[aria-label="Frame"]').click()
  const x = b.x + b.width * fx
  const y = b.y + b.height * fy
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + b.width * 0.03, y + b.height * 0.04, { steps: 4 })
  await page.mouse.move(x + b.width * 0.06, y + b.height * 0.08, { steps: 4 })
  await page.mouse.up()
}

interface Made {
  pages: string
  frames: number
  photos: number
  /** The first layout that suits (the bar's second tile). */
  first: string
  /** The pages of a spread that is not Custom. */
  other: string
}

/** `#/demo` Spread, two frames drawn in Design, Arrange (the Custom row), then the whole book. */
async function customThenWholeBook(page: Page): Promise<Made> {
  await openDemo(page, 'Spread')
  await expect(onTable(page).first()).toBeVisible()
  const before = await onTable(page).count()
  const photos = await filled(page).count()
  await mode(page, 'Design').click()
  await expect(designPaper(page)).toBeVisible()
  await expect(over(page).first()).toBeVisible()
  const all = await over(page).count()
  await draw(page, 0.08, 0.84)
  await expect(over(page)).toHaveCount(all + 1)
  await draw(page, 0.58, 0.84)
  await expect(over(page)).toHaveCount(all + 2)
  await page.keyboard.press('Escape')
  await mode(page, 'Arrange').click()
  const frames = before + 2
  await expect(onTable(page)).toHaveCount(frames)
  await expect(thumbs(page).first()).toHaveAttribute(
    'aria-label',
    `Custom, ${String(frames)} frames`,
  )
  const first = (await thumbs(page).nth(1).getAttribute('aria-label')) ?? ''
  await topbar(page).getByRole('button', { name: 'Whole book' }).click()
  await expect(grid(page)).toBeVisible()
  // the demo's spread is 7–8; 3–4 is a spread that is not Custom
  return { pages: '7–8', other: '3–4', frames, photos, first }
}

test('Shuffle on the Custom cell: the first layout that suits, the toast 26 px above the tray, Undo puts the frames back', async ({
  page,
}) => {
  const made = await customThenWholeBook(page)
  const shuffle = await shuffleOf(page, made.pages)
  await expect(shuffle).not.toHaveAttribute('aria-disabled', 'true')

  await shuffle.click()

  await expect(toast(page)).toHaveText(
    `Pages ${made.pages} use ${made.first}. The arrangement you made is goneUndo`,
  )
  await expect(toast(page)).not.toHaveAttribute('data-entering', /.*/)
  const t = await box(toast(page))
  const tray = await box(part(page).locator('.pk-frame-tray'))
  expect(Math.abs(t.height - 36)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(t.y + t.height - (tray.y - 26))).toBeLessThanOrEqual(0.5)
  // painted on top: the topmost element at its middle is the toast's
  const top = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('.pk-toast') != null,
    { x: t.x + t.width / 2, y: t.y + t.height / 2 },
  )
  expect(top).toBe(true)

  await toast(page).getByRole('button', { name: 'Undo' }).click()

  await expect(toast(page)).toHaveCount(0)
  await paperOf(page, made.pages).click()
  await expect(onTable(page)).toHaveCount(made.frames)
  await expect(filled(page)).toHaveCount(made.photos)
  await expect(thumbs(page).first()).toHaveAttribute(
    'aria-label',
    `Custom, ${String(made.frames)} frames`,
  )
  await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
})

test('Shuffle on the Custom cell, no Undo: the spread opens on the layout taken', async ({
  page,
}) => {
  const made = await customThenWholeBook(page)

  await (await shuffleOf(page, made.pages)).click()
  await expect(toast(page)).toBeVisible()
  await paperOf(page, made.pages).click()

  await expect(onTable(page)).not.toHaveCount(made.frames)
  await expect(filled(page)).toHaveCount(made.photos)
  await expect(
    thumbs(page).and(part(page).locator('[aria-checked="true"]')),
  ).toHaveAttribute('aria-label', made.first)
})

test('Shuffle on a cell that is not Custom: no toast', async ({ page }) => {
  const made = await customThenWholeBook(page)
  const { other } = made
  // every picture spread of the Thailand book is Custom (rd-demo-book 4): on the table 3–4 takes a layout of its bar
  // (its toast) and then another (which closes it); in the whole book again it is a cell that is not Custom
  await paperOf(page, other).click()
  await thumbs(page).nth(1).click()
  await expect(toast(page)).toBeVisible()
  await thumbs(page).nth(1).click()
  await expect(page.locator('.pk-toast')).toHaveCount(0)
  await topbar(page).getByRole('button', { name: 'Whole book' }).click()
  await expect(grid(page)).toBeVisible()
  await expect(page.locator('.pk-toast')).toHaveCount(0)
  const shuffle = await shuffleOf(page, other)
  await expect(shuffle).not.toHaveAttribute('aria-disabled', 'true')
  const before = await paperOf(page, other).innerHTML()

  await shuffle.click()

  await expect.poll(() => paperOf(page, other).innerHTML()).not.toBe(before)
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})
