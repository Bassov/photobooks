import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { type CoverDesign, DESIGNS } from '../uikit/next/src/cover/demo/cover'

/* C4 rd-cover-no-photo (Designer spec rd-cover 3 `CoverFace`, the cells' row, 4.2, 4.6, 6 "C4:"; rd-cover-3 3.1):
   the bare front per design, the words' place, the missing mark, the bar's bare designs, the Cover cell's one note. */

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const GROUND = 'rgb(238, 240, 236)'
const EDGE = 'rgba(18, 19, 17, 0.18) 0px 0px 0px 1px inset'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const designs = (page: Page) =>
  bar(page).getByRole('group', { name: 'Design', exact: true })
const pick = (page: Page, design: CoverDesign) =>
  designs(page)
    .getByRole('button', {
      name: DESIGNS.find((d) => d.id === design)?.name ?? design,
      exact: true,
    })
    .click()
const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const words = (page: Page) => front(page).locator('.pk-cover-drop')
const mark = (page: Page) => front(page).locator('.pk-cover-miss > svg')
const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const coverCell = (page: Page) =>
  book(page).locator('.pk-fp-cell[data-kind="cover"]')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The centre of `loc` against the front: x from its middle, y as a share of its height. */
async function centreOn(page: Page, loc: Locator, share: number, what: string) {
  const f = await box(front(page))
  const b = await box(loc)
  near(b.x + b.width / 2, f.x + f.width / 2, `${what} centre x`)
  near(b.y + b.height / 2, f.y + share * f.height, `${what} centre y`)
}

/** The bar's four designs: drawn bare, never with the words or the triangle. */
async function barBare(page: Page, state: 'none' | 'missing') {
  const faces = designs(page).locator('.pk-cover')
  await expect(faces).toHaveCount(4)
  for (const f of await faces.all())
    await expect(f).toHaveAttribute('data-photo', state)
  await expect(
    designs(page).locator('.pk-cover-drop, .pk-cover-miss'),
  ).toHaveCount(0)
  await expect(designs(page).locator('img')).toHaveCount(0)
}

test('CV03 no photo: the whole front is the ground and edge, the words at 50 %, the title in ink; the bar bare', async ({
  page,
}) => {
  await open(page, 'No photo')
  await expect(front(page)).toHaveAttribute('data-design', 'A')
  await expect(front(page).locator('img')).toHaveCount(0)
  expect(await css(front(page), 'background-color')).toBe(GROUND)
  expect(await css(front(page), 'box-shadow')).toBe(EDGE)
  expect(await css(front(page).locator('.pk-cover-title'), 'color')).toBe(INK)
  await expect(words(page)).toHaveText('Drop a photo')
  expect(await css(words(page), 'font-size')).toBe('11px')
  expect(await css(words(page), 'line-height')).toBe('11px')
  expect(await css(words(page), 'color')).toBe(INK_2)
  await centreOn(page, words(page), 0.5, 'words')
  await expect(front(page).locator('.pk-cover-miss')).toHaveCount(0)
  await barBare(page, 'none')
})

test('CV10 cloth with a photo, no photo: the plate is the ground, the words at 38 %', async ({
  page,
}) => {
  await open(page, 'Cloth with a photo, no photo')
  const plate = front(page).locator('.pk-cover-plate')
  await expect(plate.locator('img')).toHaveCount(0)
  expect(await css(plate, 'background-color')).toBe(GROUND)
  const p = await box(plate)
  // the plate keeps its size: 3 : 2 (spec 3: 194.39 × 129.61 on a 320 × 240 front)
  near(p.width / p.height, 1.5, 'plate w / h')
  await centreOn(page, words(page), 0.38, 'words')
  await barBare(page, 'none')
})

test('CV11 title band, no photo: the part above the band is the ground and edge, the words at 39 %', async ({
  page,
}) => {
  await open(page, 'Title band, no photo')
  const top = front(page).locator('.pk-cover-top')
  await expect(top.locator('img')).toHaveCount(0)
  expect(await css(top, 'background-color')).toBe(GROUND)
  expect(await css(top, 'box-shadow')).toBe(EDGE)
  const f = await box(front(page))
  near((await box(top)).height, 0.78 * f.height, 'place height')
  await centreOn(page, words(page), 0.39, 'words')
})

test('CV12 type only: no place, no words; a pick keeps the cover bare and Type only never says the words', async ({
  page,
}) => {
  await open(page, 'Type only')
  await expect(front(page)).toHaveAttribute('data-design', 'C')
  await expect(words(page)).toHaveCount(0)
  // from no photo: Type only draws no ground and no words; another design draws them again
  await open(page, 'No photo')
  await pick(page, 'C')
  await expect(front(page)).toHaveAttribute('data-design', 'C')
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  await expect(words(page)).toHaveCount(0)
  expect(await css(front(page), 'background-color')).not.toBe(GROUND)
  await barBare(page, 'none')
  await pick(page, 'D')
  await expect(words(page)).toHaveText('Drop a photo')
  await centreOn(page, words(page), 0.39, 'words')
})

test('CV09 file missing: the ground with the 18 px triangle in the place, no words, per design', async ({
  page,
}) => {
  await open(page, 'File missing')
  expect(await css(front(page), 'background-color')).toBe(GROUND)
  expect(await css(front(page), 'box-shadow')).toBe(EDGE)
  await expect(words(page)).toHaveCount(0)
  const m = await box(mark(page))
  near(m.width, 18, 'mark width')
  near(m.height, 18, 'mark height')
  expect(await css(mark(page), 'color')).toBe(INK)
  await centreOn(page, mark(page), 0.5, 'mark')
  await barBare(page, 'missing')
  for (const [design, share] of [
    ['B', 0.38],
    ['D', 0.39],
  ] as const) {
    await pick(page, design)
    await expect(front(page)).toHaveAttribute('data-design', design)
    await expect(words(page)).toHaveCount(0)
    await centreOn(page, mark(page), share, `${design} mark`)
  }
  await pick(page, 'C')
  await expect(front(page).locator('.pk-cover-miss')).toHaveCount(0)
})

test('by paint: the bare front shows its ground and the missing mark', async ({
  page,
}) => {
  await open(page, 'File missing')
  const f = await box(front(page))
  const m = await box(mark(page))
  const [x0, y0] = [m.x - f.x, m.y - f.y]
  // the ground: the front's upper right quarter, clear of the hinge, the title and the mark
  const ground = await pixelsAt(front(page), [
    { x: f.width * 0.75, y: f.height * 0.25 },
    { x: f.width * 0.25, y: f.height * 0.2 },
  ])
  for (const [r, g, b] of ground) expect([r, g, b]).toEqual([238, 240, 236])
  // the mark: a grid over its 18 px box shows ink; the same grid 60 px to the right, on the ground, none
  const grid = (dx: number) =>
    Array.from({ length: 36 }, (_, i) => ({
      x: x0 + dx + 1.5 + (i % 6) * 3,
      y: y0 + 1.5 + Math.floor(i / 6) * 3,
    }))
  const inked = async (dx: number) =>
    (await pixelsAt(front(page), grid(dx))).filter(
      ([r = 255, g = 255, b = 255]) => r < 60 && g < 60 && b < 60,
    ).length
  expect(await inked(0)).toBeGreaterThanOrEqual(5)
  expect(await inked(60)).toBe(0)
})

test('CV18 the Cover cell: the bare front and `no photo`; `missing` with the 11 px triangle; never `no photo` for Type only', async ({
  page,
}) => {
  await open(page, 'Whole book: cover with no photo')
  const cell = coverCell(page)
  await expect(cell).toHaveAttribute('aria-label', 'Cover, no photo')
  const c = await box(cell)
  near(c.width, 266, 'cell width')
  const paper = cell.locator('.pk-cover[data-face="front"]')
  await expect(paper).toHaveAttribute('data-photo', 'none')
  expect(await css(paper, 'background-color')).toBe(GROUND)
  await expect(paper.locator('.pk-cover-drop, .pk-cover-miss')).toHaveCount(0)
  const quiet = cell.locator('.pk-fp-quiet > span')
  await expect(quiet).toHaveText('no photo')
  expect(await css(quiet, 'color')).toBe(INK)
  expect(await css(quiet, 'font-size')).toBe('11px')
  const q = await box(quiet)
  near(q.x - c.x, 177, 'no photo left')
  near(q.x + q.width - c.x, 223, 'no photo right')
  await expect(cell.locator('.pk-fp-warn')).toHaveCount(0)

  // Type only: the cell has no note
  await cell.locator('.pk-fp-paper').click()
  await pick(page, 'C')
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(coverCell(page)).toHaveAttribute('aria-label', 'Cover')
  await expect(coverCell(page).locator('.pk-fp-quiet > span')).toHaveCount(0)

  // the file missing: ▲ `missing`, 11 px triangle on the front
  await open(page, 'File missing')
  await page.getByRole('button', { name: 'Whole book' }).click()
  const missing = coverCell(page)
  await expect(missing).toHaveAttribute('aria-label', 'Cover, photo missing')
  const m = await box(missing)
  const warn = missing.locator('.pk-fp-warn')
  await expect(warn).toHaveText('missing')
  expect(await css(warn, 'color')).toBe(INK)
  const w = await box(warn)
  near(w.x - m.x, 177, 'missing left')
  near(w.x + w.width - m.x, 232, 'missing right')
  const tri = await box(warn.locator('svg'))
  near(tri.width, 11, 'note triangle')
  await expect(missing.locator('.pk-fp-quiet > span')).toHaveCount(0)
  const cellMark = await box(missing.locator('.pk-cover-miss > svg'))
  near(cellMark.width, 11, 'cell mark width')
  near(cellMark.height, 11, 'cell mark height')
})
