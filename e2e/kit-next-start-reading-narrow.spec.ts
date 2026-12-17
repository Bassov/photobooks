import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Reading the folder, the scroll and a narrower Start in the new kit (redesign stage rd-start, item S8):
// spec `rd-start` 3 (`BookPlace`), 4.2 "Reading the folder", 4.3 (the scroll, the grid and the heading by
// Start's width, the wide cover), 5 (B13, B15, B16, B17) and its S8 check line; rd-foundation 3 (`Skeleton`,
// the off field, chip and yellow button). Boxes of 4.3 are the Designer's measure of the mockup
// (`out/mockup-measure.json`), relative to Start's root, ≤ 0.5 px; colours exact. D8: one interface size.

const NEXT = '/uikit/'
const INK_3 = 'rgb(142, 146, 139)'
const OFF = 'rgba(18, 19, 17, 0.035)'
const HAIR = 'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px inset'
const TABLE = 'rgb(232, 234, 230)'
const B01 = 'full/recents-home?scenario=Books&still=1'
const B13 = 'full/recents-home?scenario=Reading&still=1'
const B13_LIVE = 'full/recents-home?scenario=Reading'
const B15 = 'full/recents-home?scenario=Many%20books&still=1'
const B16 = 'full/recents-home?scenario=1024%20wide&still=1'
const B17 = 'full/recents-home?scenario=600%20wide&still=1'
/** The covers' widths at 160 tall in the order of `Last edited` (spec 3 `BookTile`: 213, 160, 120). */
const WIDTHS = [213, 120, 160, 213, 120, 213, 120, 160, 213]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Box against expected values relative to `origin` (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  origin: { x: number; y: number } = { x: 0, y: 0 },
) {
  const b = await box(loc)
  const at = { ...b, x: b.x - origin.x, y: b.y - origin.y }
  for (const [k, v] of Object.entries(want))
    near(at[k as keyof typeof at], v, `${loc.toString()} ${k}`)
}

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

/** A pixel against an `rgb(…)` colour, each channel within 3. */
function expectPixel(px: readonly number[] | undefined, rgb: string) {
  const want = (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  const got = (px ?? []).slice(0, 3)
  expect(
    got.every((v, i) => Math.abs(v - (want[i] ?? -99)) <= 3),
    `pixel ${got.join(',')} vs ${rgb}`,
  ).toBe(true)
}

const start = (page: Page) => page.locator('.pk-start')
const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const places = (page: Page) => page.locator('.pk-bookplace')
const tiles = (page: Page) => grid(page).getByRole('listitem')
const search = (page: Page) => page.locator('.pk-bookshead-search .pk-fld')
const sortChip = (page: Page) => page.locator('.pk-bookshead > .pk-chip')
const newBook = (page: Page) => page.getByRole('button', { name: 'New book…' })
const scroller = (page: Page) => page.locator('.pk-books-scroll')

/** The computed value of a token, read through a probe inside Start's root. */
async function token(page: Page, prop: string, value: string) {
  return start(page).evaluate(
    (root, [p, v]) => {
      const probe = document.createElement('i')
      probe.style.setProperty(p, v)
      root.append(probe)
      const got = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return got
    },
    [prop, value] as const,
  )
}

test.describe('Reading the folder (B13)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the search, the sort and New book… are off in the foundation’s colours; the folder’s name stays live', async ({
    page,
  }) => {
    await open(page, B13)
    await expect(
      page.getByRole('searchbox', { name: 'Search books' }),
    ).toBeDisabled()
    await expect(page.getByRole('button', { name: /^Sort: / })).toBeDisabled()
    await expect(newBook(page)).toBeDisabled()
    expect(
      await css(search(page), ['background-color', 'box-shadow', 'color']),
    ).toEqual({ 'background-color': OFF, 'box-shadow': HAIR, color: INK_3 })
    expect(await css(sortChip(page), ['box-shadow', 'color'])).toEqual({
      'box-shadow': HAIR,
      color: INK_3,
    })
    expect(await css(newBook(page), ['background-color', 'color'])).toEqual({
      'background-color': await token(
        page,
        'background-color',
        'var(--yellow-off)',
      ),
      color: 'rgba(18, 19, 17, 0.42)',
    })
    // the folder's name is a live button still
    await expect(page.locator('.pk-foldername')).toBeEnabled()
    await page.locator('.pk-foldername').click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('a place at each book’s place: its width, 160 tall, lines 116 and 148, 16 and 37 px under; aria-busy, aria-hidden, no shimmer', async ({
    page,
  }) => {
    await open(page, B13)
    await expect(grid(page)).toHaveAttribute('aria-busy', 'true')
    await expect(tiles(page)).toHaveCount(0)
    await expect(places(page)).toHaveCount(WIDTHS.length)
    const first = await box(places(page).first())
    near(first.x, 104, 'first place x')
    for (const [i, w] of WIDTHS.entries()) {
      const place = places(page).nth(i)
      await expect(place).toHaveAttribute('aria-hidden', 'true')
      const block = place.locator('.pk-skel:not([data-line])')
      const b = await box(block)
      near(b.width, w, `place ${String(i)} width`)
      near(b.height, 160, `place ${String(i)} height`)
      const [l1, l2] = [
        place.locator('[data-line]').nth(0),
        place.locator('[data-line]').nth(1),
      ]
      const [r1, r2] = [await box(l1), await box(l2)]
      near(r1.width, 116, 'line 1 width')
      near(r2.width, 148, 'line 2 width')
      near(r1.height, 9, 'line 1 height')
      near(r2.height, 9, 'line 2 height')
      near(r1.y - (b.y + b.height), 16, 'line 1 under the block')
      near(r2.y - (b.y + b.height), 37, 'line 2 under the block')
      near(r1.x, b.x, 'line 1 x')
    }
    const block = places(page).first().locator('.pk-skel:not([data-line])')
    expect(
      await css(block, ['background-color', 'border-radius', 'animation-name']),
    ).toEqual({
      'background-color': TABLE,
      'border-radius': '2px',
      'animation-name': 'none',
    })
    expect(
      await css(places(page).first().locator('[data-line]').first(), [
        'background-color',
        'border-radius',
      ]),
    ).toEqual({ 'background-color': TABLE, 'border-radius': '3px' })
    // no shimmer: nothing in the grid runs an animation
    expect(
      await grid(page).evaluate(
        (el) => el.getAnimations({ subtree: true }).length,
      ),
    ).toBe(0)
  })

  test('painted: the places in the table colour, the off yellow button, the off field', async ({
    page,
  }) => {
    await open(page, B13)
    const s = await box(start(page))
    const p = await box(
      places(page).first().locator('.pk-skel:not([data-line])'),
    )
    const l = await box(places(page).first().locator('[data-line]').nth(1))
    const n = await box(newBook(page))
    const f = await box(search(page))
    const [place, line, gap, yellow, field] = await pixelsAt(start(page), [
      { x: p.x - s.x + p.width / 2, y: p.y - s.y + p.height / 2 },
      { x: l.x - s.x + l.width - 4, y: l.y - s.y + 4.5 },
      { x: l.x - s.x + l.width - 4, y: l.y - s.y - 6 },
      { x: n.x - s.x + 4, y: n.y - s.y + 4 },
      { x: f.x - s.x + f.width - 6, y: f.y - s.y + f.height / 2 },
    ])
    expectPixel(place, TABLE)
    expectPixel(line, TABLE)
    // between the two lines: the screen's own ground, lighter than the table
    expect((gap ?? [])[0]).toBeGreaterThan(236)
    // --yellow-off: the yellow 36 % on the surface
    expectPixel(yellow, 'rgb(252, 237, 159)')
    // the off field: --off on the screen's ground, no ink
    expect((field ?? [])[0]).toBeGreaterThan(225)
  })

  test('at 1280 two rows of four places', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await open(page, B13)
    await expect(places(page)).toHaveCount(8)
  })

  test('the books of B01 fade in together over 240 ms', async ({ page }) => {
    await open(page, B13_LIVE)
    await expect(places(page)).toHaveCount(WIDTHS.length)
    const frames = await page.evaluate(
      () =>
        new Promise<{ t: number; ops: number[]; runs: string[] }[]>((done) => {
          const out: { t: number; ops: number[]; runs: string[] }[] = []
          const tick = (t: number) => {
            const ts = [
              ...document.querySelectorAll<HTMLElement>(
                '.pk-bookgrid > .pk-booktile',
              ),
            ]
            if (ts.length > 0)
              out.push({
                t,
                ops: ts.map((el) => Number(getComputedStyle(el).opacity)),
                // each tile's running animations: name and duration
                runs: ts.flatMap((el) =>
                  el
                    .getAnimations()
                    .map(
                      (a) =>
                        `${(a as CSSAnimation).animationName} ${String(a.effect?.getTiming().duration)}`,
                    ),
                ),
              })
            if (out.length > 0 && out.at(-1)?.ops.every((o) => o === 1))
              done(out)
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
    )
    // sampled per animation frame: at least three on the way up
    expect(frames.length).toBeGreaterThanOrEqual(3)
    expect(frames[0]?.ops[0]).toBeLessThan(0.5)
    // every tile runs the one fade of --t-move (240 ms) from the start
    expect(frames[0]?.runs).toEqual(
      Array.from({ length: WIDTHS.length }, () => 'pk-books-in 240'),
    )
    let was = 0
    for (const f of frames) {
      expect(f.ops).toHaveLength(WIDTHS.length)
      // together: every tile at the same opacity in a frame, never going back
      expect(Math.max(...f.ops) - Math.min(...f.ops)).toBeLessThan(0.001)
      expect(f.ops[0]).toBeGreaterThanOrEqual(was)
      was = f.ops[0] ?? 0
    }
    // it takes the time of the fade: not at once (a loaded machine draws its frames later, so no upper bound)
    const ms = (frames.at(-1)?.t ?? 0) - (frames[0]?.t ?? 0)
    expect(ms).toBeGreaterThan(150)
    await expect(grid(page)).not.toHaveAttribute('aria-busy')
    await expect(places(page)).toHaveCount(0)
    await expect(newBook(page)).toBeEnabled()
  })
})

test.describe('many books (B15)', () => {
  test('the part under the bar scrolls as a whole, the bar stays, 48 px under the last row', async ({
    page,
  }) => {
    await open(page, B15)
    await expect(tiles(page)).toHaveCount(23)
    await expect(tiles(page).nth(9)).toContainText('Thailand, summer 2026 2')
    await expect(tiles(page).nth(22)).toContainText('Tyrol, March 3')
    const sc = scroller(page)
    expect(
      await css(sc, [
        'overflow-x',
        'overflow-y',
        'scrollbar-width',
        'scrollbar-color',
      ]),
    ).toEqual({
      'overflow-x': 'hidden',
      'overflow-y': 'auto',
      'scrollbar-width': 'thin',
      // no track: transparent
      'scrollbar-color': 'rgba(18, 19, 17, 0.2) rgba(0, 0, 0, 0)',
    })
    const bar = page.locator('.pk-startbar')
    const barBefore = await box(bar)
    const h1Before = await box(
      page.getByRole('heading', { level: 1, name: 'Your books' }),
    )
    const sizes = await sc.evaluate((el) => ({
      sh: el.scrollHeight,
      ch: el.clientHeight,
      sw: el.scrollWidth,
      cw: el.clientWidth,
    }))
    expect(sizes.sh).toBeGreaterThan(sizes.ch)
    expect(sizes.sw).toBe(sizes.cw)
    // the scroller is the whole part under the bar
    const scBox = await box(sc)
    near(scBox.y, barBefore.y + barBefore.height, 'scroller top')
    near(scBox.height, 900 - barBefore.height, 'scroller height')
    await sc.hover()
    await page.mouse.wheel(0, 5000)
    await expect
      .poll(() =>
        sc.evaluate((el) => el.scrollTop + el.clientHeight - el.scrollHeight),
      )
      .toBe(0)
    expect(await box(bar)).toEqual(barBefore)
    const h1After = await box(
      page.getByRole('heading', { level: 1, name: 'Your books' }),
    )
    expect(h1After.y).toBeLessThan(h1Before.y - 100)
    // 48 px under the last row
    const last = await box(tiles(page).last())
    near(
      scBox.y + scBox.height - (last.y + last.height),
      48,
      'under the last row',
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(1440)
  })
})

/** The grid's columns as computed. */
const columns = (page: Page) =>
  grid(page).evaluate((el) =>
    getComputedStyle(el).gridTemplateColumns.split(' '),
  )

/** Start's root box and the grid's columns. */
async function layout(page: Page) {
  const s = await box(start(page))
  const cols = await columns(page)
  return { s, cols }
}

const H1 = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Your books' })

test.describe('a narrower Start (4.3)', () => {
  test('1280: side padding 104 stays, four columns of 244, the drop sentence stays', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await open(page, B01)
    const { s, cols } = await layout(page)
    expect(cols).toHaveLength(4)
    for (const c of cols) near(parseFloat(c), 244, 'column')
    await expectBox(H1(page), { x: 104, y: 76 }, s)
    await expectBox(
      search(page),
      { x: 673, y: 89.3, width: 220, height: 34 },
      s,
    )
    await expectBox(
      sortChip(page),
      { x: 905, y: 89.3, width: 125, height: 34 },
      s,
    )
    await expectBox(
      newBook(page),
      { x: 1050, y: 89.3, width: 126, height: 34 },
      s,
    )
    await expectBox(page.locator('.pk-foldername'), { x: 155, y: 112.6 }, s)
    await expectBox(tiles(page).first(), { x: 104, width: 244 }, s)
    await expect(page.locator('.pk-bookshead-drop')).toBeVisible()
  })

  test('B16 1024 wide: side padding 32, four columns of 216, the drop sentence not shown', async ({
    page,
  }) => {
    await open(page, B16)
    const { s, cols } = await layout(page)
    expect([s.width, s.height]).toEqual([1024, 768])
    expect(cols).toHaveLength(4)
    for (const c of cols) near(parseFloat(c), 216, 'column')
    await expectBox(H1(page), { x: 32, y: 76 }, s)
    await expectBox(
      search(page),
      { x: 489, y: 89.3, width: 220, height: 34 },
      s,
    )
    await expectBox(
      sortChip(page),
      { x: 721, y: 89.3, width: 125, height: 34 },
      s,
    )
    await expectBox(
      newBook(page),
      { x: 866, y: 89.3, width: 126, height: 34 },
      s,
    )
    await expectBox(page.locator('.pk-foldername'), { x: 83, y: 112.6 }, s)
    await expectBox(tiles(page).first(), { x: 32, width: 216 }, s)
    await expect(page.locator('.pk-bookshead-drop')).toBeHidden()
    expect(await css(grid(page), ['column-gap', 'row-gap'])).toEqual({
      'column-gap': '32px',
      'row-gap': '46px',
    })
  })

  test('B17 600 wide: two lines of heading 14 apart, 28 under; two columns of 272, gaps 16 / 36', async ({
    page,
  }) => {
    await open(page, B17)
    const { s, cols } = await layout(page)
    expect([s.width, s.height]).toEqual([600, 800])
    expect(cols).toHaveLength(2)
    for (const c of cols) near(parseFloat(c), 272, 'column')
    expect(await css(grid(page), ['column-gap', 'row-gap'])).toEqual({
      'column-gap': '16px',
      'row-gap': '36px',
    })
    // the mockup's y less 4: under 760 Start's bar is 52, not 56 (spec 3 `StartScreen`, `StartBar`)
    const up = 56 - 52
    await expectBox(H1(page), { x: 20, y: 76 - up }, s)
    await expectBox(
      newBook(page),
      { x: 454, y: 76 - up, width: 126, height: 34 },
      s,
    )
    await expectBox(page.locator('.pk-foldername'), { x: 71, y: 112.6 - up }, s)
    await expectBox(
      search(page),
      { x: 20, y: 150.6 - up, width: 423, height: 34 },
      s,
    )
    await expectBox(
      sortChip(page),
      { x: 455, y: 150.6 - up, width: 125, height: 34 },
      s,
    )
    const head = await box(page.locator('.pk-bookshead-t'))
    near(
      (await box(search(page))).y - (head.y + head.height),
      14,
      'the two lines apart',
    )
    const g = await box(grid(page))
    near(g.y - s.y, 150.6 - up + 34 + 28, 'the grid under the heading')
    await expectBox(tiles(page).first(), { x: 20, width: 272 }, s)
    await expectBox(tiles(page).nth(1), { x: 20 + 272 + 16 }, s)
    await expect(page.locator('.pk-bookshead-drop')).toBeHidden()
  })

  test('a wide cover keeps inside its column, its proportions, on the covers’ line', async ({
    page,
  }) => {
    await open(page, B01)
    // a panorama book (2 : 1, 320 wide at 160 tall), wider than a column of 220.8
    const cover = tiles(page).first().locator('.pk-book-cover')
    await cover.evaluate((el: HTMLElement) => {
      el.style.width = '320px'
      el.style.aspectRatio = '2 / 1'
    })
    const tile = await box(tiles(page).first())
    const c = await box(cover)
    near(tile.width, 220.8, 'column')
    near(c.width, tile.width, 'cover width')
    near(c.height, tile.width / 2, 'cover height')
    expect(c.height).toBeLessThan(160)
    const next = await box(tiles(page).nth(1).locator('.pk-book-cover'))
    near(c.y + c.height, next.y + next.height, 'the covers’ line')
  })

  test('no sideways scroll at 360', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await open(page, B01)
    const sc = scroller(page)
    expect(await sc.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360)
    const cols = await columns(page)
    expect(cols).toHaveLength(1)
    for (const el of [
      H1(page),
      search(page),
      sortChip(page),
      newBook(page),
      tiles(page).first(),
    ]) {
      const b = await box(el)
      expect(b.x).toBeGreaterThanOrEqual(20 - 0.5)
      expect(b.x + b.width).toBeLessThanOrEqual(340 + 0.5)
    }
    // New book… stands at the right of `Your books`, not over it
    const h = await page.locator('.pk-bookshead-t h1').evaluate((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      return r.getBoundingClientRect().right
    })
    expect(h).toBeLessThan((await box(newBook(page))).x)
  })
})
