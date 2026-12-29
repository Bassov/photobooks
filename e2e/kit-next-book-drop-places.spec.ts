import type { Locator, Page } from '@playwright/test'
import { photoOf, photoSrc } from '../uikit/src/sample/photos'
import { animationsSettled } from './fixtures/animationsSettled'
import { pixelsAt } from './fixtures/paintProbe'
import { resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'
import { drawnTile } from './fixtures/trayStrip'

// The new kit's places that take tray photos (redesign stage rd-book, item B6): Designer spec `rd-book` 3 (`DropWord`:
// yellow, ink 600 12.5 / 1, padding 6 10, radius 8, the contact shadow, 11 px / 5 7 / 6 in a cell; `InsertLine`: 3 px,
// radius 1.5, yellow, a 1 px ring of ink 12 %, as tall as the paper, centred in the 18 px gap; `PageDrop`: dashed
// 1.5 px ink 30 % 3 % in from the page's edges, the target 2 px yellow, offset −2, a wash of yellow 16 %, radius 3,
// `Add here`; the cover: 3 px yellow 3 px away), 4.3, 6 (B6) and the hand-off 4.3; scenarios DP04, DP05, DP07 on
// `#/full/drag-place-replace`. Real pointer and keys; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const YELLOW = 'rgb(255, 212, 0)'
const INK = 'rgb(18, 19, 17)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const SPRING =
  'linear(0 0%, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1 100%)'
const FROM_TRAY =
  'Drop on a photo to take its place, or on the white of a page to add it'
const IN_HAND =
  '3 photos in hand. Drop on a frame, a spread, or between two spreads'
const FULL =
  'A spread takes 6 photos at most. Drop it on a photo to swap the two.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, ready: string) {
  await page.goto(
    `${NEXT}#/full/drag-place-replace?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator(ready)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-carried')).toHaveCount(1)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** A box at rest (the cells beside the line step aside on a transition first). */
const box = (loc: Locator) => resting(loc)

/** The scenario's hand is held at `at` of `loc`'s box: the real pointer goes there first, so it takes it on. */
async function pointAt(page: Page, loc: Locator, at: { x: number; y: number }) {
  const b = await resting(loc)
  const p = { x: b.x + b.width * at.x, y: b.y + b.height * at.y }
  await page.mouse.move(p.x, p.y)
  return p
}

const carried = (page: Page) => page.locator('.pk-carried')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })
const tile = (page: Page, alt: string) =>
  page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name: alt, exact: true })

async function expectWord(word: Locator, size: 'table' | 'cell') {
  expect(await css(word, 'background-color')).toBe(YELLOW)
  expect(await css(word, 'color')).toBe(INK)
  expect(await css(word, 'font-weight')).toBe('600')
  expect(await css(word, 'box-shadow')).toBe(CONTACT)
  if (size === 'table') {
    expect(await css(word, 'font-size')).toBe('12.5px')
    expect(await css(word, 'line-height')).toBe('12.5px')
    expect(await css(word, 'padding')).toBe('6px 10px')
    expect(await css(word, 'border-radius')).toBe('8px')
  } else {
    expect(await css(word, 'font-size')).toBe('11px')
    expect(await css(word, 'padding')).toBe('5px 7px')
    expect(await css(word, 'border-radius')).toBe('6px')
  }
}

test.describe('drag-place-replace: the white of a page (DP04)', () => {
  const SPREAD = 'Pages 11–12'
  const spread = (page: Page) => page.getByRole('group', { name: SPREAD })
  const drop = (page: Page, side: 'L' | 'R') =>
    spread(page).locator(`.pk-pagedrop[data-page="${side}"]`)
  /** Points along the left page drop's left edge (its dashed outline, 1.5 px inside), in the spread's box. */
  const edge = (w: number, h: number) =>
    [-1, -0.5, 0, 0.5, 1, 1.5, 2].flatMap((dx) =>
      Array.from({ length: 40 }, (_, i) => ({
        x: w * 0.015 + dx,
        y: h * (0.1 + (0.8 * i) / 39),
      })),
    )

  test('Photo over a white page: the left page lit with Add here, its box 3 % in; the status line', async ({
    page,
  }) => {
    await open(page, 'Photo over a white page', '.pk-ontable-paper')
    await pointAt(page, spread(page), { x: 0.36, y: 0.78 })
    const d = drop(page, 'L')
    await expect(d).toHaveAttribute('data-target', '')
    // the right page holds a frame: no place there
    await expect(drop(page, 'R')).toHaveCount(0)
    const s = await resting(spread(page))
    const b = await box(d)
    near(b.x, s.x + s.width * 0.015, 'drop left')
    near(b.y, s.y + s.height * 0.03, 'drop top')
    near(b.width, s.width * 0.47, 'drop width')
    near(b.height, s.height * 0.94, 'drop height')
    expect(await css(d, 'outline-style')).toBe('solid')
    expect(await css(d, 'outline-width')).toBe('2px')
    expect(await css(d, 'outline-color')).toBe(YELLOW)
    expect(await css(d, 'outline-offset')).toBe('-2px')
    expect(await css(d, 'border-radius')).toBe('3px')
    await expect
      .poll(() => css(d, 'background-color'))
      .toBe('rgba(255, 212, 0, 0.16)')
    const word = d.locator('.pk-dropword')
    await expect(word).toHaveText('Add here')
    await expectWord(word, 'table')
    await expect.poll(() => css(word, 'opacity')).toBe('1')
    // centred on the page
    const wb = await box(word)
    near(wb.x + wb.width / 2, b.x + b.width / 2, 'word centre x')
    near(wb.y + wb.height / 2, b.y + b.height / 2, 'word centre y')
    await expect(page.locator('.pk-table-status')).toHaveText(FROM_TRAY)
  })

  test('dashed pages only while carrying: dashed off the target, none at rest (paint)', async ({
    page,
  }) => {
    await open(page, 'Photo over a white page', '.pk-ontable-paper')
    const s = await resting(spread(page))
    // off the page, over the table above the paper: the page is dashed, not lit, no word
    await page.mouse.move(s.x + s.width * 0.3, s.y - 30)
    const d = drop(page, 'L')
    await expect(d).not.toHaveAttribute('data-target', '')
    expect(await css(d, 'outline-style')).toBe('dashed')
    // 1.5 px as written; Chrome draws it on whole device pixels (1 at this DPR), as the Studio's own page
    near(parseFloat(await css(d, 'outline-width')), 1.5, 'dashed width')
    expect(await css(d, 'outline-color')).toBe('rgba(18, 19, 17, 0.3)')
    near(parseFloat(await css(d, 'outline-offset')), -1.5, 'dashed offset')
    await expect.poll(() => css(d.locator('.pk-dropword'), 'opacity')).toBe('0')
    await animationsSettled(spread(page))
    const paper = (
      await pixelsAt(spread(page), [{ x: s.width * 0.25, y: s.height * 0.5 }])
    )[0]
    const carrying = await pixelsAt(spread(page), edge(s.width, s.height))
    const differs = (px: number[]) =>
      px.some((v, i) => Math.abs(v - (paper?.[i] ?? 0)) > 6)
    expect(carrying.filter(differs).length).toBeGreaterThan(8)

    await page.keyboard.press('Escape')
    await expect(carried(page)).toHaveCount(0)
    await expect(spread(page).locator('.pk-pagedrop')).toHaveCount(0)
    await animationsSettled(spread(page))
    const rest = await pixelsAt(spread(page), edge(s.width, s.height))
    expect(rest.filter(differs)).toHaveLength(0)
  })

  test('a click lays the spread out again with the photo; the toast with Undo puts it back', async ({
    page,
  }) => {
    await open(page, 'Photo over a white page', '.pk-ontable-paper')
    await pointAt(page, spread(page), { x: 0.36, y: 0.78 })
    await expect(drop(page, 'L')).toHaveAttribute('data-target', '')
    await page.mouse.down()
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expect(spread(page)).toHaveAttribute('data-layout', 'one-per-page')
    const img = (i: number) =>
      spread(page).locator(`.pk-slot[data-slot="${String(i)}"] img`)
    // the photo on the page it was dropped on: the left one
    await expect(img(0)).toHaveAttribute('src', photoSrc('88', 1600))
    await expect(img(1)).toHaveAttribute('src', photoSrc('10', 1600))
    await expect(spread(page).locator('.pk-pagedrop')).toHaveCount(0)
    // the strip draws the tiles near its view (perf-thumb-warm-slice): 88 among the placed, scrolled to
    await drawnTile(page.locator('.pk-tray-strip'), '88')
    await expect(tile(page, photoOf('88').alt)).toHaveAttribute(
      'data-placed',
      '',
    )
    const t = toast(page, 'Added. The spread laid itself out again.')
    await expect(t).toBeVisible()
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect(spread(page)).toHaveAttribute('data-layout', 'planned-5-right')
    await expect(spread(page).locator('img')).toHaveCount(1)
    await expect(img(0)).toHaveAttribute('src', photoSrc('10', 1600))
    await drawnTile(page.locator('.pk-tray-strip'), '88')
    await expect(tile(page, photoOf('88').alt)).not.toHaveAttribute(
      'data-placed',
      '',
    )
  })
})

test.describe('drag-place-replace: the whole book (DP05, DP07)', () => {
  test.use({ reducedMotion: 'no-preference' })

  const cell = (page: Page, name: string) =>
    page.locator('.pk-fp-cell').filter({
      has: page.getByRole('group', { name, exact: true }),
    })
  const half = (page: Page, name: string) =>
    cell(page, name).locator('.pk-fp-half')
  const line = (page: Page) => page.locator('.pk-insline')

  test('Three photos carried: the line 3 × 100 at x 1144.5 with New spread; the cells beside it 5 px aside', async ({
    page,
  }) => {
    await open(page, 'Three photos carried', '.pk-fp-grid')
    const a = await resting(cell(page, 'Pages 13–14'))
    near(a.x, 871, 'cell 13–14 x')
    near((await resting(cell(page, 'Pages 15–16'))).x, 1155, 'cell 15–16 x')
    await pointAt(page, cell(page, 'Pages 13–14'), { x: 275 / 266, y: 0.95 })
    const l = line(page)
    await expect(l).toHaveCount(1)
    const lb = await box(l)
    near(lb.x, 1144.5, 'line x')
    near(lb.width, 3, 'line width')
    near(lb.height, 100, 'line height')
    near(lb.y, a.y, 'line top')
    expect(await css(l, 'background-color')).toBe(YELLOW)
    expect(await css(l, 'border-radius')).toBe('1.5px')
    expect(await css(l, 'box-shadow')).toBe(
      'rgba(18, 19, 17, 0.12) 0px 0px 0px 1px',
    )
    const word = l.locator('.pk-dropword')
    await expect(word).toHaveText('New spread')
    await expectWord(word, 'table')
    const wb = await box(word)
    near(wb.x + wb.width / 2, lb.x + 1.5, 'word centre x')
    near(wb.y + wb.height / 2, lb.y + lb.height / 2, 'word centre y')
    // the cells beside it step aside on the spring; their own boxes stay
    expect(await css(half(page, 'Pages 13–14'), 'transition-duration')).toBe(
      '0.24s',
    )
    expect(
      await css(half(page, 'Pages 13–14'), 'transition-timing-function'),
    ).toBe(SPRING)
    await animationsSettled(page.locator('.pk-fp-grid'))
    near((await box(half(page, 'Pages 13–14'))).x, 866, '13–14 aside')
    near((await box(half(page, 'Pages 15–16'))).x, 1160, '15–16 aside')
    near((await box(half(page, 'Pages 11–12'))).x, 587, '11–12 stays')
    near((await box(cell(page, 'Pages 13–14'))).x, 871, 'cell box stays')
    // what the hand may do; the hover row away
    await expect(page.locator('.pk-fp-status')).toHaveText(IN_HAND)
    await expect(page.locator('.pk-fp-end:visible')).toHaveCount(0)
  })

  test('a click makes a new spread of the three photos there; Undo takes it out', async ({
    page,
  }) => {
    await open(page, 'Three photos carried', '.pk-fp-grid')
    await pointAt(page, cell(page, 'Pages 13–14'), { x: 275 / 266, y: 0.95 })
    await expect(line(page)).toHaveCount(1)
    const spreads = page.locator('.pk-fp-cell[data-kind="spread"]')
    await expect(spreads).toHaveCount(55)
    await page.mouse.down()
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    await expect(spreads).toHaveCount(56)
    const added = page.getByRole('group', { name: 'Pages 15–16', exact: true })
    await expect(added).toHaveAttribute('data-layout', 'hero-two')
    await expect(added.locator('img')).toHaveCount(3)
    // a cell of the whole book draws its photos from the tray tiles (rd-demo M229)
    await expect(added.locator('img').first()).toHaveAttribute(
      'src',
      photoSrc('88', 640),
    )
    const t = toast(page, 'Pages 15–16 added with 3 photos.')
    await expect(t).toBeVisible()
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect(spreads).toHaveCount(55)
    await expect(
      page
        .getByRole('group', { name: 'Pages 15–16', exact: true })
        .locator('img'),
    ).not.toHaveCount(3)
  })

  test('no line beside the cover; the cover lit 3 px yellow 3 px away and a drop sets its photo', async ({
    page,
  }) => {
    await open(page, 'Three photos carried', '.pk-fp-grid')
    const cover = page.locator('.pk-fp-cell[data-kind="cover"]')
    const c = await resting(cover)
    // between the cover and the front endpaper
    await page.mouse.move(c.x + c.width + 9, c.y + 40)
    await expect(line(page)).toHaveCount(0)
    const paper = cover.locator('.pk-fp-paper')
    const p = await resting(paper)
    near(p.width, 133, 'cover paper width')
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await expect(paper).toHaveAttribute('data-target', '')
    expect(await css(paper, 'outline-style')).toBe('solid')
    expect(await css(paper, 'outline-width')).toBe('3px')
    expect(await css(paper, 'outline-color')).toBe(YELLOW)
    expect(await css(paper, 'outline-offset')).toBe('3px')
    await page.mouse.down()
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expect(paper).not.toHaveAttribute('data-target', '')
    await expect(paper.locator('img').first()).toHaveAttribute(
      'src',
      photoSrc('88', 160),
    )
  })

  test('Full spread: six photos, no mark under the photo; a drop goes back with the toast', async ({
    page,
  }) => {
    await open(page, 'Full spread', '.pk-fp-grid')
    const full = page.getByRole('group', { name: 'Pages 17–18', exact: true })
    await expect(full).toHaveAttribute('data-full', '')
    await expect(full.locator('img')).toHaveCount(6)
    await pointAt(page, cell(page, 'Pages 17–18'), { x: 0.62, y: 0.4 })
    await expect(page.locator('.pk-fp-status')).toHaveText(FROM_TRAY)
    // no place on the full spread; the white page of 11–12 is dashed meanwhile
    await expect(full.locator('.pk-pagedrop')).toHaveCount(0)
    // the sample book's white pages, 11–12's left one among them (title and text pages, the single-page frames)
    await expect(
      page
        .getByRole('group', { name: 'Pages 11–12', exact: true })
        .locator('.pk-pagedrop'),
    ).toHaveCount(1)
    await expect(page.locator('.pk-pagedrop')).toHaveCount(12)
    await expect(page.locator('[data-target]')).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    await page.mouse.down()
    await page.mouse.up()
    await expect(toast(page, FULL)).toBeVisible()
    await expect(toast(page, FULL).getByRole('button')).toHaveCount(0)
    await expect(carried(page)).toHaveCount(0)
    await expect(full.locator('img')).toHaveCount(6)
    await expect(tile(page, photoOf('88').alt)).not.toHaveAttribute(
      'data-placed',
      '',
    )
  })

  test('a white page in a cell of the whole book: Add here at the cell size; the drop lays the spread out again, Undo', async ({
    page,
  }) => {
    await open(page, 'Full spread', '.pk-fp-grid')
    const white = page.getByRole('group', { name: 'Pages 11–12', exact: true })
    const d = white.locator('.pk-pagedrop[data-page="L"]')
    const s = await resting(white)
    await page.mouse.move(s.x + s.width * 0.25, s.y + s.height * 0.5)
    await expect(d).toHaveAttribute('data-target', '')
    const b = await box(d)
    near(b.x, s.x + s.width * 0.015, 'drop left')
    near(b.width, s.width * 0.47, 'drop width')
    const word = d.locator('.pk-dropword')
    await expect(word).toHaveText('Add here')
    await expectWord(word, 'cell')
    await page.mouse.down()
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expect(white).toHaveAttribute('data-layout', 'one-per-page')
    await expect(white.locator('img').first()).toHaveAttribute(
      'src',
      photoSrc('88', 640),
    )
    await drawnTile(page.locator('.pk-tray-strip'), '88')
    await expect(tile(page, photoOf('88').alt)).toHaveAttribute(
      'data-placed',
      '',
    )
    const t = toast(page, 'Added. The spread laid itself out again.')
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect(white).toHaveAttribute('data-layout', 'planned-5-right')
    await expect(white.locator('img')).toHaveCount(1)
  })
})
