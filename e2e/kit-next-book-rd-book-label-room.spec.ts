import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's spread label row with both notes (redesign stage rd-book, item B21): Designer spec rd-cover-3 3.3
// (page numbers, ▲ `1 missing`, `1 empty`, 12 px apart), 4.10.4 (the quiet count gives way to `Shuffle` and "…"
// under the pointer and with focus, by the row's CSS alone) and the B21 check line of its section 6. Scenarios
// MF07, MF08 on `#/full/missing-files`; WB02, WB05 on `#/full/spread-list-panel`. Cell-relative x; sizes ≤ 0.5 px,
// colours exact. The count's stepping out is read from the hit stack and the paint, not from styles alone.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const NAME = 'Pages 7–8, 1 missing, 1 empty'
const MF07 = 'Spread with a missing and an empty frame'
const MF08 = 'The same under the pointer, narrow cell'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(grid(page).getByRole('listitem').first()).toBeVisible()
}

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const label = (c: Locator) => c.locator('.pk-fp-label')
const numbersOf = (c: Locator) =>
  label(c).locator('.pk-fp-notes > span').first()
const warnOf = (c: Locator) => label(c).locator('.pk-fp-warn')
const countOf = (c: Locator) => label(c).locator('.pk-fp-quiet > span')
const endOf = (c: Locator) => label(c).locator('.pk-fp-end')

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const box = (loc: Locator): Promise<Box> =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Real keys: Tab into the book's one stop (B4), then → until `c` has the focus. */
async function tabTo(page: Page, c: Locator) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    const inBook = await page.evaluate(
      () => document.activeElement?.matches('.pk-fp-cell') ?? false,
    )
    if (inBook) break
  }
  for (let i = 0; i < 12; i++) {
    if (await c.evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press('ArrowRight')
  }
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** The row's parts, x relative to the cell, and the row's own box. */
async function row(c: Locator) {
  const [cb, lb, n, w, q, e] = await Promise.all([
    box(c),
    box(label(c)),
    box(numbersOf(c)),
    box(warnOf(c)),
    box(countOf(c)),
    box(endOf(c)),
  ])
  const rel = (b: Box) => ({ ...b, x: b.x - cb.x, right: b.x - cb.x + b.width })
  return {
    cell: cb,
    label: lb,
    numbers: rel(n),
    warn: rel(w),
    count: rel(q),
    end: rel(e),
  }
}

/** Whether the count is hit at the centre of its own box: clipped out of the row, nothing of it is there. */
const countHit = (c: Locator) =>
  countOf(c).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return document
      .elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      .some((h) => h === el || el.contains(h))
  })

/** Ink pixels on the row's text line between `from` and `to` (label-relative x): dark paint means text is there. */
async function inkBetween(c: Locator, from: number, to: number) {
  const pts = Array.from({ length: Math.floor(to - from) }, (_, i) => [
    { x: from + i, y: 11 },
    { x: from + i, y: 13 },
  ]).flat()
  const px = await pixelsAt(label(c), pts)
  return px.filter(
    ([r, g, b]) => (r ?? 255) + (g ?? 255) + (b ?? 255) < 3 * 128,
  ).length
}

/** How much narrower the run's `7–8` is than the Studio's 20.19 (its wide dash between digits; here the plain one,
 *  as `kit-next-book-flatplan` notes): every Studio x after the numbers moves left by it, free room grows by it. */
const dash = (r: { numbers: Box }) => 20.19 - r.numbers.width

/** The rest-row pins of 3.3: numbers, warning, count in this order, 12 px apart; the right end takes no room. */
async function expectRest(c: Locator) {
  const r = await row(c)
  near(r.numbers.x, 1, 'numbers x')
  near(r.warn.x, r.numbers.right + 12, 'warning x')
  near(r.count.x, r.warn.right + 12, 'count x')
  expect(r.end.width).toBe(0)
  // the Studio's measure (`42` 3.1): `7–8` 1–21.19, ▲ `1 missing` 33.19–95.19, `1 empty` 107.19–146.19; the
  // warning (62) and the count (39) as wide here, the numbers by the run's own dash (see `dash`)
  near(r.warn.width, 62, 'warning width')
  near(r.count.width, 39, 'count width')
  near(r.warn.right, 95.19 - dash(r), 'warning right')
  near(r.count.right, 146.19 - dash(r), 'count right')
  // all three on the row's one line
  for (const b of [r.numbers, r.warn, r.count])
    near(b.y + b.height / 2, r.label.y + r.label.height / 2, 'text line')
  return r
}

test.describe('MF07 at 1440', () => {
  test('at rest: numbers, ▲ 1 missing, 1 empty, 12 px apart; colours; the name', async ({
    page,
  }) => {
    await open(page, 'missing-files', MF07)
    const c = cell(page, NAME)
    await expect(c).toBeVisible()
    near((await box(c)).width, 266, 'cell width')
    await expectRest(c)
    await expect(numbersOf(c)).toHaveText('7–8')
    await expect(warnOf(c)).toHaveText('1 missing')
    await expect(countOf(c)).toHaveText('1 empty')
    expect(await css(numbersOf(c), 'color')).toBe(INK_3)
    expect(await css(warnOf(c), 'color')).toBe(INK)
    expect(await css(countOf(c), 'color')).toBe(INK)
    expect(await countHit(c)).toBe(true)
    // no opening toast over the grid
    await expect(page.getByText(/photos? (is|are) not in/)).toHaveCount(0)
  })

  test('pointer on the cell: buttons 167–265, the count shown 20.81 px before them; the name the same', async ({
    page,
  }) => {
    await open(page, 'missing-files', MF07)
    const c = cell(page, NAME)
    const rest = await row(c)
    await c.locator('.pk-fp-paper').hover()
    await expect(endOf(c)).toBeVisible()
    const r = await row(c)
    near(r.end.x, 167, 'buttons x')
    near(r.end.right, 265, 'buttons right')
    near(r.end.x - r.count.right, 20.81 + dash(r), 'free before the buttons')
    // numbers, warning and count where they stood at rest, on the same line
    for (const k of ['numbers', 'warn', 'count'] as const) {
      near(r[k].x, rest[k].x, `${k} x`)
      near(r[k].y, rest[k].y, `${k} y`)
    }
    expect(await countHit(c)).toBe(true)
    await expect(c).toHaveAttribute('aria-label', NAME)
  })
})

test.describe('MF08: its own 1280 × 800 window at 1440', () => {
  test('under the pointer the count steps out under the row; buttons 135–233, 39.81 px free', async ({
    page,
  }) => {
    await open(page, 'missing-files', MF08)
    const win = page.locator('.pk-frame-win')
    near((await box(win)).width, 1280, 'window width')
    near((await box(win)).height, 800, 'window height')
    const c = cell(page, NAME)
    await expect(endOf(c)).toBeVisible()
    const r = await row(c)
    near(r.cell.width, 234, 'cell width')
    near(r.end.x, 135, 'buttons x')
    near(r.end.right, 233, 'buttons right')
    near(r.end.x - r.warn.right, 39.81 + dash(r), 'free before the buttons')
    near(r.numbers.x, 1, 'numbers x')
    near(r.warn.x, r.numbers.right + 12, 'warning x')
    near(r.warn.right, 95.19 - dash(r), 'warning right')
    // the count's box is under the row's 24 px: out of sight, not hit, no ink between warning and buttons
    expect(r.count.y).toBeGreaterThanOrEqual(r.label.y + 24 - 0.5)
    expect(await countHit(c)).toBe(false)
    expect(await inkBetween(c, r.warn.right + 2, r.end.x - 2)).toBe(0)
    // still in the DOM and in the name
    await expect(countOf(c)).toHaveText('1 empty')
    await expect(c).toHaveAttribute('aria-label', NAME)
  })
})

test.describe('MF07 at 1280 × 800: the real pointer and Tab', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the real pointer: out under it, back in the frame the buttons leave, no transition', async ({
    page,
  }) => {
    await open(page, 'missing-files', MF07)
    const c = cell(page, NAME)
    const rest = await expectRest(c)
    expect(
      await inkBetween(c, rest.count.x + 2, rest.count.right - 2),
    ).toBeGreaterThan(0)
    for (const el of [countOf(c), endOf(c)])
      expect(await css(el, 'transition-duration')).toBe('0s')

    await c.locator('.pk-fp-paper').hover()
    await expect(endOf(c)).toBeVisible()
    const r = await row(c)
    near(r.end.x, 135, 'buttons x')
    for (const k of ['numbers', 'warn'] as const) {
      near(r[k].x, rest[k].x, `${k} x`)
      near(r[k].y, rest[k].y, `${k} y`)
    }
    expect(await countHit(c)).toBe(false)
    await expect(c).toHaveAttribute('aria-label', NAME)

    // pointer away: in one frame the buttons are gone and the count is back on its line
    await page.mouse.move(2, 2)
    const back = await c.evaluate(
      (el) =>
        new Promise<{ end: string; countY: number; rowY: number }>((done) => {
          requestAnimationFrame(() => {
            const end = el.querySelector('.pk-fp-end')
            const count = el.querySelector('.pk-fp-quiet > span')
            const lab = el.querySelector('.pk-fp-label')
            done({
              end: end ? getComputedStyle(end).display : '',
              countY: count?.getBoundingClientRect().y ?? -1,
              rowY: lab?.getBoundingClientRect().y ?? -1,
            })
          })
        }),
    )
    expect(back.end).toBe('none')
    expect(back.countY).toBeLessThan(back.rowY + 24)
    expect(await countHit(c)).toBe(true)
    near((await box(countOf(c))).x, rest.count.x + rest.cell.x, 'count back x')
  })

  test('the same by Tab (B4 focus): the count out while the cell has the focus', async ({
    page,
  }) => {
    await open(page, 'missing-files', MF07)
    const c = cell(page, NAME)
    await tabTo(page, c)
    await expect(c).toBeFocused()
    await expect(endOf(c)).toBeVisible()
    const r = await row(c)
    near(r.end.x, 135, 'buttons x')
    expect(await countHit(c)).toBe(false)
    await expect(c).toHaveAttribute('aria-label', NAME)
  })
})

test('the threshold by the run’s own widths: stays at the whole-pixel cell that fits, out at the one below', async ({
  page,
}) => {
  // MF07 under a real pointer: the viewport resize changes its cell (MF08's cell is fixed by its own window)
  await open(page, 'missing-files', MF07)
  const c = cell(page, NAME)
  await c.locator('.pk-fp-paper').hover()
  await expect(endOf(c)).toBeVisible()
  const r = await row(c)
  // numbers + warning + count + 36 + the right end, against the row (the cell less 2 px)
  const need = r.numbers.width + r.warn.width + r.count.width + 36 + r.end.width
  // the two whole-pixel cells either side of it (the Studio's widths: 258 stays at 1400, 257 out at 1395); five
  // columns, so a cell px is 5 window px from 266 at 1440
  const stays = Math.ceil(need + 2)
  for (const [cw, shown] of [
    [stays, true],
    [stays - 1, false],
  ] as const) {
    await page.setViewportSize({ width: 1440 + 5 * (cw - 266), height: 900 })
    await expect.poll(async () => (await box(c)).width).toBe(cw)
    await c.locator('.pk-fp-paper').hover()
    await expect(endOf(c)).toBeVisible()
    expect(await countHit(c), `cell ${String(cw)}, need ${String(need)}`).toBe(
      shown,
    )
  }
})

test.describe('WB02 and WB05 unchanged', () => {
  for (const vw of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
  ]) {
    test(`at ${String(vw.width)}: 1 empty and 2 empty stay beside the buttons`, async ({
      page,
    }) => {
      await page.setViewportSize(vw)
      for (const [scenario, name, count] of [
        // R2 (rd-demo-book 4): 06 out of its frame on pages 7–8 (spread-list-panel nn 10)
        ['Book, a frame empty', 'Pages 7–8, 1 empty', '1 empty'],
        ['Spread added', 'Pages 13–14, 2 empty', '2 empty'],
      ] as const) {
        await open(page, 'spread-list-panel', scenario)
        const c = cell(page, name)
        await c.locator('.pk-fp-paper').hover()
        await expect(endOf(c)).toBeVisible()
        await expect(countOf(c)).toHaveText(count)
        expect(await countHit(c)).toBe(true)
        const [q, l] = await Promise.all([box(countOf(c)), box(label(c))])
        near(q.y, l.y, 'count on the row')
      }
    })
  }
})
