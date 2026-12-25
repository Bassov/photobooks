import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The tray on the new kit's `editor-chrome-toolbar` page (redesign stage rd-frame, Designer parity M166 / tracker
// M174): the page's shared demo mounts the photo tray. Full in Whole book, Spread and Window 1024 (hand-off `02`,
// `03`, `03b`), one line in Design (`05`), the reading row while the book is made (`30` row 1 with `31` row 1).
// Numbers are the Studio's measured mock-ups (rd-frame `p/static.txt`; the tray's own spec
// kit-next-frame-tray*.spec.ts takes the same ones), ≤ 0.5 px; the paint is read from clipped screenshots.

const NEXT = '/uikit/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = [250, 251, 248]
const TABLE = [232, 234, 230]
/** The full tray's top at 1440 × 900 (02, 03): 802; the line's (05): 860. */
const TOP = 802
const LINE_TOP = 860
/** A board value of `31` in the frame (the board draws the tray without its 0.5 px hairline). */
const at = (board: number) => TOP + board + 0.5
/** The window of `03b` stands at 208, 66 on the page, 1024 × 768; its tray at 670 in it. */
const WIN = { x: 208, y: 66, width: 1024, top: 670 }
/** The sample book's tray (Designer Spec rd-demo-book 1.4): 91 photographs, 88 placed (the cover's 91 counted),
 *  3 unplaced; the reading row starts at `76 of 91` (15 to go, as the Studio's `23 of 38`). */
const PHOTOS = 91
const PLACED = '88 of 91 placed'
const READ_FROM = '76 of 91'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, { clock = false } = {}) {
  if (clock) {
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
  }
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

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const strip = (page: Page) => page.getByRole('grid', { name: 'Photo strip' })
const tiles = (page: Page) => strip(page).getByRole('row')
const fill = (page: Page) =>
  tray(page).getByRole('button', { name: 'Fill empty frames' })
const folder = (page: Page) =>
  tray(page).getByRole('button', { name: 'Thailand 2026' })
const sortChip = (page: Page) =>
  tray(page).getByRole('button', { name: /^Sort: / })
const prog = (page: Page) => tray(page).locator('.pk-prog')

/** RGB at `points` (px from the tray's corner) of one clipped screenshot of the tray. */
const rgb = async (page: Page, points: { x: number; y: number }[]) =>
  (await pixelsAt(tray(page), points)).map((p) => p.slice(0, 3))

/** The darkest channel sum along a row through the middle of `loc`, read from the tray's screenshot: words drawn
 *  in ink read far under the surface's 749. */
async function darkest(page: Page, loc: Locator) {
  const t = await box(tray(page))
  const b = await box(loc)
  const xs = Array.from({ length: Math.floor(b.width) }, (_, i) => b.x + i)
  const px = await rgb(
    page,
    xs.map((x) => ({ x: x - t.x, y: b.y - t.y + b.height / 2 })),
  )
  return Math.min(...px.map((p) => p.reduce((s, v) => s + v, 0)))
}

/** The full tray of `02` / `03` / `03b` with its words, from the frame's left edge `x0` and the tray's top `y0`,
 *  in a window `w` wide; its paint: the surface, a photograph, the words, Fill's tint. */
async function expectFullTray(page: Page, x0: number, y0: number, w: number) {
  const right = (x: number) => x0 + x - (1440 - w)
  const y = (board: number) => y0 + board + 0.5
  await expectBox(tray(page), { x: x0, y: y0, width: w, height: 98 })
  const l1 = tray(page).locator('.pk-tray-l1')
  const word = l1.getByText('Photos', { exact: true })
  await expectBox(word, { x: x0 + 16, y: y(21.05), width: 45, height: 18.89 })
  const count = l1.getByText(PLACED, { exact: true })
  // the Studio's `34 of 38 placed` was 84 wide, `3 low-res` at 165: the sample's words are 81, the button 10 on
  await expectBox(count, { x: x0 + 71, y: y(26.05), width: 81, height: 11.5 })
  const lowRes = tray(page).getByRole('button', { name: '1 low-res' })
  await expectBox(lowRes, { x: x0 + 162, y: y(26.05), width: 50 })
  await expectBox(tray(page).locator('.pk-tray-switch'), {
    x: x0 + 16,
    y: y(52.94),
    width: 90,
    height: 18,
  })
  await expect(
    tray(page).getByRole('switch', { name: 'Unplaced' }),
  ).toBeVisible()
  await expect(sortChip(page)).toHaveText('Added order')
  await expectBox(sortChip(page), {
    x: x0 + 118,
    y: y(48.94),
    width: 107,
    height: 26,
  })
  await expectBox(strip(page), {
    x: x0 + 241,
    y: y0 + 10.5,
    // the Studio's 351 at the right less 1: the sample's folder button (`Thailand 2026`) is 1 narrower
    width: w - 241 - 350,
    height: 76,
  })
  // the strip draws the tiles near its view (perf-thumb-warm-slice): the grid counts every photo
  await expect(strip(page)).toHaveAttribute('aria-rowcount', String(PHOTOS))
  await expectBox(tiles(page).first(), {
    x: x0 + 243,
    y: y(16.05),
    width: 95.83,
    height: 63.89,
  })
  await expectBox(fill(page), { x: right(1106), y: y(31), width: 143 })
  await expect(fill(page)).toBeEnabled()
  await expectBox(folder(page), { x: right(1265), y: y(31), width: 159 })
  // paint
  await expect(tiles(page).first().locator('img')).toHaveAttribute(
    'data-pic',
    'there',
  )
  const t = await box(tray(page))
  const tile = await box(tiles(page).first())
  const f = await box(fill(page))
  const [surface, photo, button] = await rgb(page, [
    { x: 8, y: t.height / 2 },
    { x: tile.x - t.x + tile.width / 2, y: tile.y - t.y + tile.height / 2 },
    { x: f.x - t.x + 4, y: f.y - t.y + f.height / 2 },
  ])
  expect(surface).toEqual(SURFACE)
  // the photograph, not the tile's --table ground nor the surface
  expect(photo).not.toEqual(TABLE)
  expect(photo).not.toEqual(SURFACE)
  // --tint (.07 ink) over the surface: 233.76, 234.76, 231.83 (±1)
  for (const [i, v] of (button ?? []).entries())
    expect(
      Math.abs(v - ([233.76, 234.76, 231.83][i] ?? 0)),
    ).toBeLessThanOrEqual(1)
  for (const loc of [word, count, fill(page).getByText('Fill empty frames')])
    expect(await darkest(page, loc)).toBeLessThan(400)
}

test('Whole book (`02`): the full tray under the book, painted', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expect(page.getByRole('main', { name: 'Table' })).toHaveCount(1)
  await expectBox(page.getByRole('main', { name: 'Table' }), {
    y: 56,
    height: 746,
  })
  await expectFullTray(page, 0, TOP, 1440)
})

test('Spread (`03`): the full tray under the spread, painted', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expectFullTray(page, 0, TOP, 1440)
})

test('Window 1024 (`03b`): the full tray across the window, painted', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await expectFullTray(page, WIN.x, WIN.y + WIN.top, WIN.width)
})

test('Design (`05`): the one line with Show photos, painted; Show photos opens the full tray', async ({
  page,
}) => {
  await open(page, 'Design')
  await expectBox(tray(page), { x: 0, y: LINE_TOP, width: 1440, height: 40 })
  await expect(strip(page)).toHaveCount(0)
  const word = tray(page).locator('.pk-trayline-word')
  await expect(word).toHaveText('Photos')
  await expectBox(word, { x: 16, y: LINE_TOP + 11.05, width: 45 })
  const counts = tray(page).locator('.pk-trayline-counts > span')
  await expect(counts).toHaveText([PLACED, '3 unplaced'])
  await expectBox(counts.first(), {
    x: 71,
    y: LINE_TOP + 14.75,
    width: 81,
    height: 11.5,
  })
  // the Studio's `4 unplaced` stood at 167 behind its 84 wide count: 12 behind the count
  await expectBox(counts.nth(1), { x: 164, width: 60 })
  const show = tray(page).getByRole('button', { name: 'Show photos' })
  await expectBox(show, {
    x: 1304,
    y: LINE_TOP + 6.5,
    width: 120,
    height: 28,
  })
  const [surface] = await rgb(page, [{ x: 8, y: 20 }])
  expect(surface).toEqual(SURFACE)
  for (const loc of [word, counts.first(), show.getByText('Show photos')])
    expect(await darkest(page, loc)).toBeLessThan(400)
  await show.click()
  await expect(
    page.getByRole('radiogroup', { name: 'Mode' }).getByRole('radio', {
      name: 'Arrange',
    }),
  ).toBeChecked()
  await expectBox(tray(page), { y: TOP, height: 98 })
  await expect(strip(page)).toBeVisible()
})

test('Making the book (`30` / `31` row 1): the reading row from 23 of 38, painted; when the book is made, the tray at rest', async ({
  page,
}) => {
  await open(page, 'Making the book', { clock: true })
  await expectBox(tray(page), { x: 0, y: TOP, width: 1440, height: 98 })
  // line 1 is the word alone; line 2 the reading row, 272 wide, in place of the filter and the sort
  await expect(tray(page).locator('.pk-tray-l1')).toHaveText('Photos')
  await expect(sortChip(page)).toHaveCount(0)
  await expectBox(prog(page), { x: 16, y: at(48.94), width: 272, height: 26 })
  const label = prog(page).getByText('Reading photos', { exact: true })
  await expectBox(label, { x: 16, y: at(49.03), width: 87, height: 16.8 })
  await expect(prog(page).locator('code')).toHaveText(/^\d{2}\.webp$/)
  // the sample's file name (`77.webp`) is 49 wide where the Studio's `IMG_4844.jpg` was 84
  await expectBox(prog(page).locator('code'), { x: 111, width: 49 })
  const count = prog(page).locator('.pk-prog-count')
  await expect(count).toHaveText(READ_FROM)
  // right-aligned at 288 as the Studio's `23 of 38` (243 + 45): `76 of 91` is 41 wide
  await expectBox(count, { x: 247, y: at(51.69), width: 41, height: 11.5 })
  const bar = prog(page).locator('.pk-prog-t')
  await expectBox(bar, { x: 16, y: at(71.94), width: 272, height: 3 })
  await expectBox(strip(page), { x: 304, y: 812.5, width: 786, height: 76 })
  await expect(fill(page)).toBeDisabled()
  await expectBox(fill(page), { x: 1106, width: 143, height: 34 })
  await expectBox(folder(page), { x: 1265, width: 159 })
  // paint: the words; the line ink where read (61 %), ink 12 % past it
  for (const loc of [label, count])
    expect(await darkest(page, loc)).toBeLessThan(400)
  const t = await box(tray(page))
  const b = await box(bar)
  const [read, rest] = await rgb(page, [
    { x: b.x - t.x + 20, y: b.y - t.y + 1.5 },
    { x: b.x - t.x + 260, y: b.y - t.y + 1.5 },
  ])
  expect((read ?? []).reduce((s, v) => s + v, 0)).toBeLessThan(200)
  // .12 ink over the surface: 222.2, 223.08, 220.32 (±2: the 3 px track sits on a half pixel, the compositor
  // blends its edge row)
  for (const [i, v] of (rest ?? []).entries())
    expect(Math.abs(v - ([222.2, 223.08, 220.32][i] ?? 0))).toBeLessThanOrEqual(
      2,
    )
  // the folder is read as the book is made: 6 s, then the full tray at rest
  await page.clock.runFor(3000)
  await expect(count).not.toHaveText(READ_FROM)
  await page.clock.runFor(3100)
  await expect(prog(page)).toHaveCount(0)
  await expect(sortChip(page)).toHaveText('Added order')
  await expect(fill(page)).toBeEnabled()
  await expect(strip(page)).toHaveAttribute('aria-rowcount', String(PHOTOS))
})
