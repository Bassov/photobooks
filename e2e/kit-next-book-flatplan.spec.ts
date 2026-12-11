import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's whole book (redesign stage rd-book, item B2): Designer spec `rd-book` 3 (Flatplan, FlatplanCell),
// 4.11 (the whole book in other windows) and its B2 check line, with rd-cover-3 3.3 / 4.10.4 (the label row);
// scenarios WB01, WB08, WB09 on `#/full/spread-list-panel`. Numbers are the Studio's (`02`, out-measure.txt) and
// the Designer's (`mockup.json`); sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'spread-list-panel'
const PAGE = 'rgb(255, 255, 255)'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const OBJECT =
  'rgba(18, 19, 17, 0.16) 0px 1px 1px 0px, rgba(18, 19, 17, 0.28) 0px 14px 28px -10px'
const HOVER =
  'rgba(18, 19, 17, 0.42) 0px 0px 0px 1px, rgba(18, 19, 17, 0.16) 0px 3px 6px 0px, rgba(18, 19, 17, 0.5) 0px 22px 36px -12px'
/** The sample book `Thailand, summer 2026` (rd-demo-book 4): 55 spreads, no count at rest; 59 cells. */
const LABELS = [
  'Cover',
  'Endpaper',
  ...Array.from(
    { length: 55 },
    (_, i) => `Pages ${String(2 * i + 1)}–${String(2 * i + 2)}`,
  ),
  'Endpaper',
  'Back cover',
]
const CELLS = LABELS.length
/** The label row's count needs an empty frame: 06 out of pages 7–8 (R2). */
const ONE_EMPTY = 'Book, a frame empty'

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(cells(page).first()).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
  return b
}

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

const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const grid = (page: Page) => book(page).getByRole('list')
const cells = (page: Page) => grid(page).getByRole('listitem')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const paperOf = (c: Locator) => c.locator('.pk-fp-paper')
const onTable = (page: Page) => page.locator('.pk-ontable-paper')

/** The whole book's numbers in the window: rd-book Spec 4.11's table. */
async function measure(page: Page) {
  const t = await box(table(page))
  const g = await box(grid(page))
  const c = await box(cells(page).nth(2))
  const p = await box(paperOf(cells(page).nth(2)))
  const cols = await css(grid(page), 'grid-template-columns')
  const scrolls = await book(page).evaluate(
    (el) => el.scrollHeight > el.clientHeight + 1,
  )
  return {
    table: [t.width, t.height],
    cols: cols.split(' ').length,
    cellW: c.width,
    paper: [p.width, p.height],
    gridX: g.x - t.x,
    gridTop: g.y - t.y,
    gridH: g.height,
    scrolls,
    cells: await cells(page).count(),
    tray: (await box(page.locator('.pk-frame-tray'))).height,
  }
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

test('WB01: 02 at 1440 × 900, grid at 19, 140, five cells of 266, gaps 18 / 20, 17 cells, label 24', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Book')
  await expectBox(table(page), { x: 0, y: 56, width: 1440, height: 746 })
  // twelve rows: the grid starts 24 under the table's top and the book scrolls (rd-demo-book 4)
  await expectBox(grid(page), { x: 19, y: 80, width: 1402, height: 1705 })
  await expect(cells(page)).toHaveCount(CELLS)
  // the cover, the endpapers, the spreads and the back cover in reading order; the count is in the cell's name
  const names = await cells(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label')),
  )
  expect(names).toEqual(LABELS)
  for (let i = 0; i < 17; i++) {
    const [col, row] = [i % 5, Math.floor(i / 5)]
    await expectBox(cells(page).nth(i), {
      x: 19 + col * (266 + 18),
      y: 80 + row * (123.75 + 20),
      width: 266,
      height: 123.75,
    })
    await expectBox(cells(page).nth(i).locator('.pk-fp-label'), {
      x: 19 + col * 284,
      y: 80 + row * 143.75 + 99.75,
      width: 266,
      height: 24,
    })
  }
  // the cover and the back cover are one page: the right and the left half of their cells
  await expectBox(paperOf(cell(page, 'Cover')), {
    x: 152,
    y: 80,
    width: 133,
    height: 99.75,
  })
  // the back cover is cell 58: column 3 of row 11
  await expectBox(paperOf(cell(page, 'Back cover')), {
    x: 871,
    y: 80 + 11 * 143.75,
    width: 133,
    height: 99.75,
  })
  const spread = paperOf(cell(page, 'Pages 7–8'))
  await expectBox(spread, { x: 19, y: 223.75, width: 266, height: 99.75 })
  expect(await css(spread, 'box-shadow')).toBe(OBJECT)
  expect(await css(spread, 'background-color')).toBe(PAGE)
  expect(await css(spread, 'border-radius')).toBe('2px')
})

test('WB01: the label row of rd-cover-3 4.10.4: notes, the count`s box with `1 empty`, no right end yet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, ONE_EMPTY)
  const c = cell(page, 'Pages 7–8, 1 empty')
  const label = c.locator('.pk-fp-label')
  const notes = label.locator('.pk-fp-notes')
  const quiet = label.locator('.pk-fp-quiet')
  const count = quiet.locator('span')
  // `7–8` 1–21.19, `1 empty` 33.19–72.19, cell-relative (rd-cover-3 3.3; Studio `02`: 20, 390 and 52.19, 390).
  // `7–8` is 20.19 wide with the wide digit dash (rd-book M202, pinned in kit-next-book-r64-dash), so the row
  // is pinned by its own text: the numbers at 1, the count 12 after them, at the row's y.
  const cx = (await box(c)).x
  const cy = (await box(label)).y
  const n = await box(notes)
  near(n.x - cx, 1, '7–8 left')
  near(n.y - cy, 6.5, '7–8 top (11 px text centred in 24)')
  near(n.height, 11, '7–8 height')
  const k = await box(count)
  near(k.x - (n.x + n.width), 12, '1 empty after 7–8')
  near(k.y - cy, 0, '1 empty line box top')
  near(k.height, 24, '1 empty line box (24 px, its text on the row`s line)')
  await expect(count).toHaveText('1 empty')
  // the count's box fills the row after the notes; the right end (B3: Shuffle and "…") is away at rest and takes
  // no room
  const q = await box(quiet)
  near(q.x, n.x + n.width, 'count box left')
  near(q.x + q.width - cx, 265, 'count box right')
  near(q.height, 24, 'count box height')
  await expect(label.locator('.pk-fp-end')).toBeHidden()
  // type: 11 / 400; the page numbers --ink-3, the count ink, the face the interface's
  for (const [el, colour] of [
    [notes, INK_3],
    [count, INK],
  ] as const) {
    expect(await css(el, 'font-size')).toBe('11px')
    expect(await css(el, 'font-weight')).toBe('400')
    expect(await css(el, 'color')).toBe(colour)
  }
  expect(await css(notes, 'font-family')).toContain('Schibsted Grotesk')
  // every spread keeps the count's box, empty without a count; the cover's name starts half a cell + 1 in
  await expect(grid(page).locator('.pk-fp-quiet')).toHaveCount(CELLS)
  await expect(
    cell(page, 'Pages 1–2').locator('.pk-fp-quiet > span'),
  ).toHaveCount(0)
  const cover = cell(page, 'Cover')
  near(
    (await box(cover.locator('.pk-fp-notes'))).x - (await box(cover)).x,
    134,
    'Cover left',
  )
  await expect(cover.locator('.pk-fp-notes')).toHaveText('Cover')
})

test('WB01 by paint: white paper, the endpaper`s tint, the count`s ink in the label row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, ONE_EMPTY)
  const endpaper = paperOf(cells(page).nth(1))
  const tint = await endpaper.locator('.pk-fp-endpaper').evaluate((el) => {
    const c = document.createElement('canvas').getContext('2d')
    if (!c) return []
    c.fillStyle = getComputedStyle(el).backgroundColor
    c.fillRect(0, 0, 1, 1)
    return [...c.getImageData(0, 0, 1, 1).data]
  })
  const [e] = await pixelsAt(endpaper, [{ x: 40, y: 50 }])
  expect(e?.slice(0, 3)).toEqual(tint.slice(0, 3))
  // a spread's paper is white at its top-left margin
  const spread = paperOf(cell(page, 'Pages 1–2'))
  const [w] = await pixelsAt(spread, [{ x: 200, y: 3 }])
  expect(w?.slice(0, 3)).toEqual([255, 255, 255])
  // `1 empty` paints ink inside its box (the darkest pixel of its line is near ink, the table is light)
  const count = cell(page, 'Pages 7–8, 1 empty').locator('.pk-fp-quiet > span')
  const k = await box(count)
  const xs = Array.from({ length: Math.floor(k.width) }, (_, i) => ({
    x: i + 0.5,
    y: k.height / 2,
  }))
  const line = await pixelsAt(count, xs)
  const darkest = Math.min(...line.map((p) => (p[0] ?? 255) + (p[1] ?? 255)))
  expect(darkest).toBeLessThan(160)
})

test('WB01: a spread lifts 4 px under the pointer on the hover shadow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Book')
  const p = paperOf(cell(page, 'Pages 3–4'))
  const b = await box(p)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await expect.poll(() => css(p, 'transform')).toBe('matrix(1, 0, 0, 1, 0, -4)')
  await expect.poll(() => css(p, 'box-shadow')).toBe(HOVER)
  // the cover lifts as a spread does (rd-cover C1, hand-off 4.6); the spread settles
  const cover = paperOf(cell(page, 'Cover'))
  const cb = await box(cover)
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2)
  await expect.poll(() => css(p, 'transform')).toBe('none')
  await expect
    .poll(() => css(cover, 'transform'))
    .toBe('matrix(1, 0, 0, 1, 0, -4)')
})

test('WB01: a click opens the spread, Whole book returns; another spread opens on its own pages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Book')
  // the cover and an endpaper do nothing until rd-cover
  await paperOf(cell(page, 'Cover')).click()
  await paperOf(cells(page).nth(1)).click()
  await expect(onTable(page)).toHaveCount(0)
  await expect(cells(page)).toHaveCount(CELLS)

  await paperOf(cell(page, 'Pages 7–8')).click()
  await expectBox(onTable(page), { x: 28, y: 133, width: 1384, height: 519 })
  await expect(page.locator('.pk-pager-label')).toHaveText('7–8 / 110')
  await expect(book(page)).toHaveCount(0)
  const back = page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
  await back.click()
  await expect(onTable(page)).toHaveCount(0)
  await expect(cells(page)).toHaveCount(CELLS)
  await expectBox(grid(page), { x: 19, y: 80 })
  await expect(
    page.locator('header.pk-topbar').getByRole('button', { name: 'Books' }),
  ).toBeVisible()

  await paperOf(cell(page, 'Pages 13–14')).click()
  await expect(page.locator('.pk-pager-label')).toHaveText('13–14 / 110')
  await expect(page.getByRole('group', { name: 'Pages 13–14' })).toBeVisible()
  await back.click()
  await expect(cells(page)).toHaveCount(CELLS)
})

const WINDOWS = [
  {
    vw: 1440,
    vh: 900,
    table: [1440, 746],
    cols: 5,
    cellW: 266,
    paper: [266, 99.75],
    top: 24,
    gridH: 1705,
    scrolls: true,
  },
  {
    vw: 1280,
    vh: 800,
    table: [1280, 646],
    cols: 5,
    cellW: 234,
    paper: [234, 87.75],
    top: 24,
    gridH: 1561,
    scrolls: true,
  },
  {
    vw: 1024,
    vh: 768,
    table: [1024, 614],
    cols: 4,
    cellW: 233,
    paper: [233, 87.38],
    top: 24,
    gridH: 1950.63,
    scrolls: true,
  },
  {
    vw: 880,
    vh: 768,
    table: [880, 614],
    cols: 3,
    cellW: 268.66,
    paper: [268.66, 100.73],
    top: 24,
    gridH: 2875,
    scrolls: true,
  },
  {
    vw: 1920,
    vh: 1080,
    table: [1920, 926],
    cols: 5,
    cellW: 362,
    paper: [362, 135.75],
    top: 24,
    gridH: 2137,
    scrolls: true,
  },
] as const

function expectWindow(
  m: Awaited<ReturnType<typeof measure>>,
  w: {
    table: readonly [number, number]
    cols: number
    cellW: number
    paper: readonly [number, number]
    top: number
    gridH: number
    scrolls: boolean
  },
  cellsWanted: number,
) {
  // The Designer's table took rd-frame's tray at 98 everywhere (Spec 8: the frame's narrow rules not applied);
  // under 1300 the live frame's tray is 91 (rd-frame), so the table is 7 taller and the room above follows
  // the rule from the table as it is (1280 × 800: 653, 64 instead of 646, 61).
  const tableH = w.table[1] + 98 - m.tray
  const free = tableH - w.gridH
  const top = free >= 48 ? Math.max(24, Math.round(free * 0.44)) : 24
  if (m.tray === 98) expect(top).toBe(w.top)
  near(m.table[0] ?? 0, w.table[0], 'table width')
  near(m.table[1] ?? 0, tableH, 'table height')
  expect(m.cols).toBe(w.cols)
  near(m.cellW, w.cellW, 'cell width')
  near(m.paper[0] ?? 0, w.paper[0], 'paper width')
  near(m.paper[1] ?? 0, w.paper[1], 'paper height')
  near(m.gridX, 19, 'grid x')
  near(m.gridTop, top, 'grid top')
  near(m.gridH, w.gridH, 'grid height')
  expect(m.scrolls).toBe(w.scrolls)
  expect(m.cells).toBe(cellsWanted)
}

test('4.11: the whole book at its five windows, the cells shared, the room above by the rule', async ({
  page,
}) => {
  for (const w of WINDOWS) {
    await page.setViewportSize({ width: w.vw, height: w.vh })
    await open(page, 'Book')
    await expect(async () => {
      expectWindow(await measure(page), w, CELLS)
    }).toPass()
  }
})

test('4.11: a window resized live re-sets the columns and the room above', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Book')
  await expectBox(grid(page), { y: 80 })
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(async () => {
    expectWindow(await measure(page), WINDOWS[1], CELLS)
  }).toPass()
})

test('WB09: a book of 78 pages at 1440 × 900, 43 cells, room above 24, it scrolls inside the table', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Book of 78 pages')
  const m = await measure(page)
  expectWindow(m, { ...WINDOWS[0], top: 24, gridH: 1273.75, scrolls: true }, 43)
  await expect(cells(page).nth(40)).toHaveAccessibleName('Pages 77–78')
  // the last cell is reached by scrolling the book, not the page; 24 under the grid
  await book(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const t = await box(table(page))
  const g = await box(grid(page))
  near(t.y + t.height - (g.y + g.height), 24, 'room under the grid')
  await paperOf(cells(page).nth(40)).click()
  await expect(page.locator('.pk-pager-label')).toHaveText('77–78 / 78')
})

test('WB08: the window 1024 × 768 on the stage: four columns of 233, the book scrolls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'Window 1024')
  await expectBox(page.locator('.pk-frame-win'), { width: 1024, height: 768 })
  const m = await measure(page)
  expectWindow(m, WINDOWS[2], CELLS)
})

test('the manifest: Whole book is built by its scenario file, no edit of pages/rd-book.ts', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  await expect(
    page.locator('.pk-idx-row[data-built="true"] .pk-idx-row-name', {
      hasText: /^Whole book$/,
    }),
  ).toHaveCount(1)
  await page.goto(`${NEXT}#/feature/${SLUG}`)
  await expect(page.locator('main[data-page]')).toHaveAttribute(
    'data-page',
    'feature',
  )
  await expect(page.getByText('Not built yet')).toHaveCount(0)
})
