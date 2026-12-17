import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Start screen with books (redesign stage rd-start, item S3): spec `rd-start` 3 (BooksHead,
// FolderName, BookGrid, BookTile), 4.2 (the tile and its menu, opening, the line under a title, a long
// title, the sort), 5 (B01, B02, B06, B09) and its S3 check line. Numbers are the Designer's measure of
// the Studio's 01-start and 27-start-states at 1440 × 900 (`out/measure.txt`), ≤ 0.5 px; colours exact.
// D8: one interface size.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
const EDGE = 'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px inset'
const EDGE_HOVER = 'rgba(18, 19, 17, 0.3) 0px 0px 0px 1px inset'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const SHADOW_OBJECT =
  'rgba(18, 19, 17, 0.16) 0px 1px 1px 0px, rgba(18, 19, 17, 0.28) 0px 14px 28px -10px'
const SHADOW_LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
const OPEN_BOOK = /#\/feature\/editor-chrome-toolbar\?scenario=Whole%20book$/
const B01 = 'full/recents-home?scenario=Books&still=1'
const B01_LIVE = 'full/recents-home?scenario=Books'
const B02 = 'full/recents-home?scenario=Tile%20menu&still=1'
const B06 = 'full/recents-home?scenario=Long%20title&still=1'
const B09 = 'full/recents-home?scenario=Sort&still=1'

/** `Last edited`, newest first: the Studio's 01-start. */
const BY_EDITED = [
  // the sample: last opened as today (Designer Spec rd-demo-book 4)
  ['Thailand, summer 2026', '110 pages, edited just now'],
  ['Japan, in the rain', '16 pages, edited 3 weeks ago'],
  ['Ruby', '14 pages, edited in May'],
  ['Utah, by Beetle', '12 pages, edited in March'],
  ['Tyrol, March', '14 pages, edited in March'],
  ['Iceland, ring road', '14 pages, edited last year'],
  ['The garden year', '12 pages, edited last year'],
  ['October', '14 pages, edited last year'],
  ['Dublin, on foot', '16 pages, edited in 2024'],
] as const
const BY_TITLE = [
  'Dublin, on foot',
  'Iceland, ring road',
  'Japan, in the rain',
  'October',
  'Ruby',
  'Thailand, summer 2026',
  'The garden year',
  'Tyrol, March',
  'Utah, by Beetle',
]
const BY_CREATED = [
  'Japan, in the rain',
  'Thailand, summer 2026',
  'Ruby',
  'Tyrol, March',
  'Utah, by Beetle',
  'Iceland, ring road',
  'October',
  'The garden year',
  'Dublin, on foot',
]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the covers are pictures: wait until all are decoded
  await expect
    .poll(() =>
      page
        .locator('.pk-book-cover img')
        .evaluateAll(
          (els) =>
            els.length > 0 &&
            els.every(
              (el) =>
                (el as HTMLImageElement).complete &&
                (el as HTMLImageElement).naturalWidth > 0,
            ),
        ),
    )
    .toBe(true)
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
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} vs ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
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

/** A clipped screenshot of `loc`, read in the page: how many colours it has (each channel to 16 levels)
 *  and how many of its pixels are far from `ground`. */
async function paint(page: Page, loc: Locator, ground: readonly number[]) {
  const png = await loc.screenshot()
  return page.evaluate(
    async ([b64, g]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height)
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, img.width, img.height).data
      const kinds = new Set<number>()
      let off = 0
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] ?? 0
        const gg = d[i + 1] ?? 0
        const b = d[i + 2] ?? 0
        kinds.add((r >> 4) * 256 + (gg >> 4) * 16 + (b >> 4))
        if (
          Math.abs(r - (g[0] ?? 0)) > 12 ||
          Math.abs(gg - (g[1] ?? 0)) > 12 ||
          Math.abs(b - (g[2] ?? 0)) > 12
        )
          off++
      }
      return { kinds: kinds.size, off: off / (d.length / 4) }
    },
    [png.toString('base64'), ground] as const,
  )
}

interface Frame {
  t: number
  y: number
  shadow: string
}

/** A lift sampled per animation frame: where it ends, its highest point, how long from the first
 *  frame that moved to the frame after which nothing moves, and the frames between. */
function lift(samples: readonly Frame[], restY: number) {
  const moving = samples.filter((s) => Math.abs(s.y - restY) > 0.01)
  const start = moving.at(0) ?? { t: 0, y: restY, shadow: '' }
  const last = samples.at(-1) ?? start
  const still = samples.filter(
    (s) =>
      s.t > start.t &&
      samples.every((o) => o.t < s.t || Math.abs(o.y - last.y) < 0.05),
  )
  const between = moving.filter((s) => s.t < start.t + 200)
  return {
    frames: moving.length,
    end: last.y,
    endShadow: last.shadow,
    top: Math.min(...moving.map((s) => s.y)),
    took: (still.at(0)?.t ?? Infinity) - start.t,
    distinct: new Set(between.map((s) => s.y.toFixed(2))).size,
    shadowBetween: between.some(
      (s) => s.shadow !== SHADOW_OBJECT && s.shadow !== SHADOW_LIFTED,
    ),
  }
}

const start = (page: Page) => page.getByRole('region', { name: 'Start' })
const head = (page: Page) => page.locator('.pk-bookshead')
const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const tiles = (page: Page) => grid(page).getByRole('listitem')
const tile = (page: Page, title: string) =>
  tiles(page).filter({
    has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
  })
const cover = (page: Page, title: string) =>
  page.getByRole('button', { name: `Open ${title}`, exact: true })
const more = (t: Locator) => t.getByRole('button', { name: 'More' })
const sortChip = (page: Page) => page.getByRole('button', { name: /^Sort: / })
const folder = (page: Page) =>
  page.getByRole('button', {
    name: 'Pictures / Polka. Change the library folder…',
  })

async function titles(page: Page) {
  return tiles(page).locator('.pk-book-title').allInnerTexts()
}

test.describe('Books (B01)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the heading row: BooksHead and FolderName (spec 3)', async ({
    page,
  }) => {
    await open(page, B01)
    await expectBox(start(page), { x: 0, y: 0, width: 1440, height: 900 })
    expect(await css(page.locator('.pk-books'), ['padding'])).toEqual({
      padding: '20px 104px 0px',
    })
    const h = head(page)
    await expectBox(h, { x: 104, y: 76, width: 1232, height: 60.59 })
    expect(await css(h, ['column-gap', 'margin-bottom'])).toEqual({
      'column-gap': '12px',
      'margin-bottom': '36px',
    })
    const h1 = start(page).getByRole('heading', { level: 1 })
    await expect(h1).toHaveText('Your books')
    await expectBox(h1, { x: 104, y: 76, height: 28.59 })
    expect(
      await css(h1, [
        'font-weight',
        'font-size',
        'line-height',
        'letter-spacing',
        'color',
      ]),
    ).toEqual({
      'font-weight': '800',
      'font-size': '26px',
      'line-height': '28.6px',
      'letter-spacing': '-0.52px',
      color: INK,
    })
    const kept = h.locator('.pk-bookshead-t p')
    await expectBox(kept, { x: 104, y: 112.59, height: 24 })
    expect(
      await css(kept, ['font-size', 'color', 'column-gap', 'margin-top']),
    ).toEqual({
      'font-size': '13.5px',
      color: INK_2,
      'column-gap': '8px',
      'margin-top': '8px',
    })
    await expect(kept).toHaveText(
      'Kept inPolkaTo start another, drop a folder of photos anywhere in this window.',
    )

    // the folder's name: 68 × 24 with Polka, at 155
    const f = folder(page)
    await expect(f).toHaveText('Polka')
    await expectBox(f, { x: 155, y: 112.59, width: 68, height: 24 })
    expect(
      await css(f, [
        'padding',
        'border-radius',
        'box-shadow',
        'font-weight',
        'font-size',
        'color',
        'column-gap',
        'margin-right',
      ]),
    ).toEqual({
      padding: '0px 9px 0px 7px',
      'border-radius': '6px',
      'box-shadow': EDGE,
      'font-weight': '500',
      'font-size': '12.5px',
      color: INK,
      'column-gap': '6px',
      'margin-right': '6px',
    })
    const mark = f.locator('svg')
    await expectBox(mark, { width: 13, height: 13 })
    expect((await css(mark, ['color'])).color).toBe(INK_2)

    // the search 220 × 34, the sort 125 × 34, New book… 126 × 34 (8 px more to its left)
    const search = h.locator('.pk-search')
    await expectBox(search, { x: 833, y: 89.3, width: 220, height: 34 })
    await expect(
      page.getByRole('searchbox', { name: 'Search books' }),
    ).toHaveAttribute('placeholder', 'Search books')
    const sort = sortChip(page)
    await expect(sort).toHaveText('Last edited')
    await expectBox(sort, { x: 1065, y: 89.3, width: 125, height: 34 })
    expect(
      await css(sort, [
        'padding',
        'font-size',
        'font-weight',
        'border-radius',
        'color',
        'box-shadow',
      ]),
    ).toEqual({
      padding: '0px 12px',
      'font-size': '13px',
      'font-weight': '500',
      'border-radius': '10px',
      color: INK_2,
      'box-shadow': EDGE,
    })
    const nb = page.getByRole('button', { name: 'New book…' })
    await expectBox(nb, { x: 1210, y: 89.3, width: 126, height: 34 })
    expect(await css(nb, ['background-color', 'color', 'margin-left'])).toEqual(
      {
        'background-color': YELLOW,
        color: INK,
        'margin-left': '8px',
      },
    )
    await expectBox(nb.locator('svg'), { width: 13, height: 13 })
  })

  test('the grid and the tiles: BookGrid and BookTile (spec 3); covers painted', async ({
    page,
  }) => {
    await open(page, B01)
    const g = grid(page)
    await expectBox(g, { x: 104, y: 172.59, width: 1232 })
    const cols = String(
      (await css(g, ['grid-template-columns']))['grid-template-columns'],
    )
      .split(' ')
      .map((w) => parseFloat(w))
    expect(cols).toHaveLength(5)
    for (const w of cols) expect(Math.abs(w - 220.8)).toBeLessThanOrEqual(0.5)
    expect(await css(g, ['column-gap', 'row-gap', 'align-items'])).toEqual({
      'column-gap': '32px',
      'row-gap': '46px',
      'align-items': 'end',
    })
    await expect(tiles(page)).toHaveCount(9)
    expect(await titles(page)).toEqual(BY_EDITED.map(([t]) => t))
    await expect(tiles(page).locator('.pk-book-line')).toHaveText(
      BY_EDITED.map(([, l]) => l),
    )

    // the first tile: a 28 × 21 book, cover 213 × 159.75, standing on the row's line
    const t1 = tile(page, 'Thailand, summer 2026')
    await expectBox(t1, { x: 104, y: 172.84, width: 220.8, height: 207.84 })
    const c1 = cover(page, 'Thailand, summer 2026')
    await expectBox(c1, { x: 104, y: 172.84, width: 213, height: 159.75 })
    expect(
      await css(c1, ['box-shadow', 'border-radius', 'outline-style']),
    ).toEqual({
      'box-shadow': SHADOW_OBJECT,
      'border-radius': '2px',
      'outline-style': 'none',
    })
    // the gloss along the spine
    expect(
      await c1.evaluate(
        (el) => getComputedStyle(el, '::after').backgroundImage,
      ),
    ).toContain('linear-gradient(90deg, rgba(0, 0, 0, 0.16)')
    const title1 = t1.locator('.pk-book-title')
    await expectBox(title1, {
      x: 104,
      y: 344.59,
      width: 184.8,
      height: 19.59,
    })
    expect(
      await css(title1, [
        'font-weight',
        'font-size',
        'line-height',
        'letter-spacing',
        'color',
        'white-space',
        'text-overflow',
      ]),
    ).toEqual({
      'font-weight': '600',
      'font-size': '14px',
      'line-height': '19.6px',
      'letter-spacing': '-0.14px',
      color: INK,
      'white-space': 'nowrap',
      'text-overflow': 'ellipsis',
    })
    const line1 = t1.locator('.pk-book-line')
    await expectBox(line1, { x: 104, y: 369.19, width: 184.8, height: 11.5 })
    expect(
      await css(line1, ['font-weight', 'font-size', 'line-height', 'color']),
    ).toEqual({
      'font-weight': '400',
      'font-size': '11.5px',
      'line-height': '11.5px',
      color: INK_2,
    })
    // the "…": 28 × 28, 8 px after the text column, centred on the two lines; its word in the title
    const m1 = more(t1)
    await expectBox(m1, { x: 296.8, y: 348.64, width: 28, height: 28 })
    const described = await m1.getAttribute('aria-describedby')
    expect(described).toBeTruthy()
    await expect(page.locator(`[id="${String(described)}"]`)).toHaveText(
      'Thailand, summer 2026',
    )

    // the fifth: 21 × 28, cover 120 × 160 at the row's top
    const t5 = tile(page, 'Tyrol, March')
    await expectBox(t5, {
      x: 1115.19,
      y: 172.59,
      width: 220.81,
      height: 208.09,
    })
    await expectBox(cover(page, 'Tyrol, March'), {
      x: 1115.19,
      y: 172.59,
      width: 120,
      height: 160,
    })
    await expectBox(more(t5), { x: 1308, y: 348.64 })
    await expect(more(t5)).toHaveAttribute('aria-expanded', 'false')
    expect(
      (await css(more(t5), ['background-color']))['background-color'],
    ).toBe('rgba(0, 0, 0, 0)')
    // the second row: the sixth cover under the first
    await expectBox(cover(page, 'Iceland, ring road'), {
      x: 104,
      y: 426.94,
      width: 213,
      height: 159.75,
    })
    // a square book: 160 × 160
    await expectBox(cover(page, 'Ruby'), { width: 160, height: 160 })

    // covers by paint: a photograph, not the table's ground (clipped screenshot)
    const p = await paint(page, c1, [232, 234, 230])
    expect(p.kinds).toBeGreaterThan(60)
    expect(p.off).toBeGreaterThan(0.6)
  })

  test('a cover under the pointer lifts 3 px with the lifted shadow over 240 ms; pressed it is back down', async ({
    page,
  }) => {
    await open(page, B01_LIVE)
    const c = cover(page, 'Utah, by Beetle')
    expect(
      await css(c, ['transition-duration', 'transition-property']),
    ).toEqual({
      'transition-duration': '0.24s, 0.24s',
      'transition-property': 'translate, box-shadow',
    })
    expect(
      (await css(c, ['transition-timing-function']))[
        'transition-timing-function'
      ],
    ).toMatch(/^linear\(/)
    const rest = await box(c)
    // sample the cover's top and shadow on every animation frame while the pointer comes in
    const sampling = c.evaluate(
      (el) =>
        new Promise<{ t: number; y: number; shadow: string }[]>((done) => {
          const out: { t: number; y: number; shadow: string }[] = []
          const t0 = performance.now()
          const tick = () => {
            out.push({
              t: performance.now() - t0,
              y: el.getBoundingClientRect().top,
              shadow: getComputedStyle(el).boxShadow,
            })
            if (performance.now() - t0 < 700) requestAnimationFrame(tick)
            else done(out)
          }
          requestAnimationFrame(tick)
        }),
    )
    await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2)
    const run = lift(await sampling, rest.y)
    expect(run.frames).toBeGreaterThan(5)
    // it ends 3 px up with the lifted shadow
    expect(Math.abs(run.end - (rest.y - 3))).toBeLessThanOrEqual(0.05)
    expect(run.endShadow).toBe(SHADOW_LIFTED)
    // on the way: several frames between, the spring passes 3 px, the shadow between the two
    expect(run.distinct).toBeGreaterThan(3)
    expect(run.top).toBeLessThan(rest.y - 3.05)
    expect(run.shadowBetween).toBe(true)
    // settled within the 240 ms (plus two frames)
    expect(run.took).toBeLessThanOrEqual(240 + 34)
    expect(run.took).toBeGreaterThan(100)
    // no ring under the pointer
    expect((await css(c, ['outline-style']))['outline-style']).toBe('none')

    // pressed: back down with the object's shadow
    await page.mouse.down()
    await expect
      .poll(async () => (await box(c)).y - rest.y, { timeout: 2000 })
      .toBeCloseTo(0, 1)
    await expect
      .poll(async () => (await css(c, ['box-shadow']))['box-shadow'])
      .toBe(SHADOW_OBJECT)
    // a press with the pointer shows no ring either
    expect((await css(c, ['outline-style']))['outline-style']).toBe('none')
    // leave without opening: the press is let go off the cover
    await page.mouse.move(rest.x + rest.width / 2, 860)
    await page.mouse.up()
    await expect(page).not.toHaveURL(OPEN_BOOK)
  })

  test('focus from the keyboard: the ring 2 px, 3 px away; Tab order; Enter opens', async ({
    page,
  }) => {
    await open(page, B01)
    // from the bar's "…": the folder's name, the search, the sort, New book…, then each cover and its "…"
    await start(page)
      .locator('.pk-startbar')
      .getByRole('button', { name: 'More' })
      .focus()
    const order: string[] = []
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      order.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('aria-label') ??
            document.activeElement?.textContent ??
            '',
        ),
      )
    }
    expect(order).toEqual([
      'Pictures / Polka. Change the library folder…',
      'Search books',
      'Sort: Last edited',
      'New book…',
      'Open Thailand, summer 2026',
      'More',
      'Open Japan, in the rain',
      'More',
    ])
    const c = cover(page, 'Japan, in the rain')
    await page.keyboard.press('Shift+Tab')
    await expect(c).toBeFocused()
    expect(
      await css(c, [
        'outline-style',
        'outline-width',
        'outline-color',
        'outline-offset',
        'border-radius',
      ]),
    ).toEqual({
      'outline-style': 'solid',
      'outline-width': '2px',
      'outline-color': INK,
      'outline-offset': '3px',
      'border-radius': '2px',
    })
    // the ring is not a lift: the cover stays where it was
    await expectBox(c, { y: 172.59 })
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(OPEN_BOOK)
  })

  test('the folder’s name under the pointer: --edge-hover and its tooltip 8 px under, left edges in line; pressed --tint-on', async ({
    page,
  }) => {
    await open(page, B01)
    const f = folder(page)
    const fb = await box(f)
    // React Aria opens a tooltip on hover only once the pointer has moved on the page
    await page.mouse.move(1, 1)
    await f.hover()
    await expect
      .poll(async () => (await css(f, ['box-shadow']))['box-shadow'])
      .toBe(EDGE_HOVER)
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText('Pictures / Polka. Change the library folder…')
    await expectBox(tip, {
      x: fb.x,
      y: fb.y + fb.height + 8,
      width: 271,
      height: 28,
    })
    expect(await css(tip, ['background-color', 'color', 'font-size'])).toEqual({
      'background-color': INK,
      color: 'rgb(244, 245, 241)',
      'font-size': '12.5px',
    })
    await page.mouse.down()
    await expect
      .poll(
        async () => (await css(f, ['background-color']))['background-color'],
      )
      .toBe(TINT_ON)
    await page.mouse.move(700, 860)
    await page.mouse.up()
  })
})

test.describe('Tile menu (B02)', () => {
  test('176 wide, 8 px under its button, right edges in line; the rows; --tint-on while open', async ({
    page,
  }) => {
    await open(page, B02)
    const t5 = tile(page, 'Tyrol, March')
    const m5 = more(t5)
    await expect(m5).toHaveAttribute('aria-expanded', 'true')
    expect((await css(m5, ['background-color']))['background-color']).toBe(
      TINT_ON,
    )
    // named by its button
    const menu = page.getByRole('menu', { name: 'More' })
    await expect(menu).toBeVisible()
    const mb = await box(m5)
    await expectBox(menu, {
      x: 1160,
      y: mb.y + mb.height + 8,
      width: 176,
      height: 135,
    })
    expect(Math.abs((await box(menu)).y - 385)).toBeLessThanOrEqual(0.5)
    const right = (await box(menu)).x + 176
    expect(Math.abs(right - (mb.x + mb.width))).toBeLessThanOrEqual(0.5)
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Open',
      'Rename',
      'Duplicate',
      'Remove…',
    ])
    // the rule stands between Duplicate and Remove…: the losing row last
    await expect(menu.getByRole('separator')).toHaveCount(1)
    const rows = menu.getByRole('menuitem')
    await expectBox(rows.nth(0), {
      x: 1166,
      y: mb.y + mb.height + 14,
      width: 164,
      height: 28,
    })
    await expectBox(rows.nth(3), { y: mb.y + mb.height + 8 + 101, height: 28 })
    expect(
      await css(rows.nth(3), ['color', 'font-size', 'font-weight']),
    ).toEqual({ color: INK, 'font-size': '13px', 'font-weight': '500' })
    // Esc closes it
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(m5).toHaveAttribute('aria-expanded', 'false')
    // from the keyboard: Enter opens it on its first row; Esc closes and the focus goes back to the "…"
    await m5.focus()
    await page.keyboard.press('Enter')
    await expect(menu.getByRole('menuitem', { name: 'Open' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(m5).toBeFocused()
  })

  test('from B01: the "…" of the first book opens its menu under it; Open opens the book', async ({
    page,
  }) => {
    await open(page, B01)
    const t1 = tile(page, 'Thailand, summer 2026')
    await more(t1).click()
    const menu = page.getByRole('menu', { name: 'More' })
    const mb = await box(more(t1))
    // the menu keeps inside the window less 8: at the first column it still hangs right-aligned
    await expectBox(menu, {
      x: mb.x + mb.width - 176,
      y: mb.y + mb.height + 8,
      width: 176,
    })
    await menu.getByRole('menuitem', { name: 'Open' }).click()
    await expect(page).toHaveURL(OPEN_BOOK)
  })
})

test.describe('Long title (B06)', () => {
  test('cut with an ellipsis, whole in the tooltip; a short title has none', async ({
    page,
  }) => {
    await open(page, B06)
    const long = 'Grandmother Vera’s ninetieth at Lake Garda'
    const t = tile(page, long)
    const title = t.locator('.pk-book-title')
    await expect(title).toHaveText(long)
    await expect(t.locator('.pk-book-line')).toHaveText(
      '64 pages, edited last year',
    )
    await expectBox(title, { width: 184.8, height: 19.59 })
    expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    )
    expect(
      await css(title, ['text-overflow', 'overflow-x', 'white-space']),
    ).toEqual({
      'text-overflow': 'ellipsis',
      'overflow-x': 'hidden',
      'white-space': 'nowrap',
    })
    // the tile keeps its height: one line
    await expectBox(t, { height: 207.84 })
    await page.mouse.move(1, 1)
    await title.hover()
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText(long)
    await expect(tip).toBeVisible()
    await page.mouse.move(700, 860)
    await expect(tip).toHaveCount(0)

    // a short title: not cut, no tooltip
    const short = tile(page, 'Ruby').locator('.pk-book-title')
    expect(await short.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      false,
    )
    await short.hover()
    // past the tooltip's 300 ms delay
    await page.evaluate(() => new Promise((r) => setTimeout(r, 700)))
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })
})

test.describe('Sort (B09)', () => {
  test('the list: 168 wide, 8 px under, left edges in line, the tick; the open chip', async ({
    page,
  }) => {
    await open(page, B09)
    const chip = sortChip(page)
    await expect(chip).toHaveAttribute('aria-expanded', 'true')
    expect(await css(chip, ['box-shadow', 'color'])).toEqual({
      'box-shadow': 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset',
      color: INK,
    })
    const cb = await box(chip)
    const list = page.getByRole('menu', { name: /^Sort: / })
    await expect(list).toBeVisible()
    await expectBox(list, {
      x: cb.x,
      y: cb.y + cb.height + 8,
      width: 168,
      height: 96,
    })
    expect((await box(list)).x).toBeCloseTo(1065, 0)
    const rows = list.getByRole('menuitemradio')
    await expect(rows).toHaveText(['Last edited', 'Title', 'Created'])
    await expect(rows.nth(0)).toHaveAttribute('aria-checked', 'true')
    await expect(rows.nth(1)).toHaveAttribute('aria-checked', 'false')
    await expect(list.locator('.pk-mi-tick')).toHaveCount(1)
    await expect(rows.nth(0).locator('.pk-mi-tick svg')).toBeVisible()
    await expectBox(rows.nth(0).locator('.pk-mi-tick svg'), {
      width: 13,
      height: 13,
    })
  })

  test('each order: Title A to Z, Created newest first, Last edited back', async ({
    page,
  }) => {
    await open(page, B09)
    const list = page.getByRole('menu', { name: /^Sort: / })
    await list.getByRole('menuitemradio', { name: 'Title' }).click()
    await expect(list).toHaveCount(0)
    await expect(sortChip(page)).toHaveText('Title')
    expect(await titles(page)).toEqual(BY_TITLE)

    await sortChip(page).click()
    await expect(
      list.getByRole('menuitemradio', { name: 'Title' }),
    ).toHaveAttribute('aria-checked', 'true')
    await list.getByRole('menuitemradio', { name: 'Created' }).click()
    await expect(sortChip(page)).toHaveText('Created')
    expect(await titles(page)).toEqual(BY_CREATED)
    // the list has gone (its fade too) before the keyboard opens it again
    await expect(list).toHaveCount(0)

    // from the keyboard: Enter opens, arrows move, Enter chooses
    await sortChip(page).focus()
    await expect(sortChip(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(list).toBeVisible()
    await expect(list.locator('[role="menuitemradio"]:focus')).toHaveCount(1)
    await page.keyboard.press('Home')
    await page.keyboard.press('Enter')
    await expect(sortChip(page)).toHaveText('Last edited')
    await expect(sortChip(page)).toBeFocused()
    expect(await titles(page)).toEqual(BY_EDITED.map(([t]) => t))
    // the line under each title goes with its book
    await expect(tiles(page).locator('.pk-book-line')).toHaveText(
      BY_EDITED.map(([, l]) => l),
    )
  })
})

test.describe('the page', () => {
  test('feature page: the four scenarios from the files, in their order; notes; the index row and the screen are built', async ({
    page,
  }) => {
    await open(page, 'feature/recents-home')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Your books' }).first(),
    ).toBeVisible()
    // S3's four; S4 (rd-start-search) added Search, Search: no match and One book;
    // S5 (rd-start-rename) Rename and Duplicate; S7 (rd-start-drop) Drop a folder;
    // S10 The “…” menu; S6 (rd-start-questions) Remove, Change folder and Folder changed:
    // fourteen are more than the strip's seven
    // segments, so the switch is the Select with its place
    await expect(page.locator('.pk-pg-switch')).toHaveAttribute(
      'data-mode',
      'select',
    )
    // rd-demo-book-1 L3 (demo-wait-cover-start) Cover arriving, L4 (demo-wait-toast) Cover did not load
    await expect(page.locator('.pk-pg-place')).toHaveText('1 of 20')
    await page.locator('.pk-pg-select .pk-select-btn').click()
    const list = page.getByRole('listbox')
    await expect(list.getByRole('option')).toHaveText([
      'Books',
      'Tile menu',
      'Rename',
      'Remove',
      'Duplicate',
      'Long title',
      'Search',
      'Search: no match',
      'Sort',
      'Change folder',
      'Folder changed',
      'Drop a folder',
      'Reading',
      'One book',
      'Many books',
      '1024 wide',
      '600 wide',
      'The “…” menu',
      'Cover arriving',
      'Cover did not load',
    ])
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    await expect(page.getByText('Not built yet')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Notes' })).toBeVisible()
    const demo = page.getByRole('region', { name: 'Demo' })
    await expect(demo.getByRole('list', { name: 'Your books' })).toBeVisible()
    await expect(demo.locator('.pk-start')).not.toHaveAttribute('data-still')

    await page.goto(`${NEXT}#/`)
    const row = page.locator('.pk-idx-row[href="#/feature/recents-home"]')
    await expect(row).toHaveAttribute('data-built', 'true')
    await expect(row.locator('.pk-idx-row-cell')).toHaveText('20 scenarios')
    // the screen's index shot is B01
    const shot = page.locator('.pk-idx-shot[href="#/screen/start"] img')
    await expect
      .poll(() =>
        shot.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth),
      )
      .toBe(300)

    // the screen page: built, its live demo is Start with books
    await page.goto(`${NEXT}#/screen/start`)
    await expect(page.getByText('Not built yet')).toHaveCount(0)
    await expect(
      page
        .getByRole('region', { name: 'Demo' })
        .getByRole('list', { name: 'Your books' }),
    ).toBeVisible()
  })

  test('New book… makes a book: the frame’s page, Making the book', async ({
    page,
  }) => {
    await open(page, B01)
    await page.getByRole('button', { name: 'New book…' }).click()
    await expect(page).toHaveURL(
      /#\/feature\/editor-chrome-toolbar\?scenario=Making%20the%20book$/,
    )
  })
})
