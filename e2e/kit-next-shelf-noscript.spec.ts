import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item KH6 polka-kit-site-noscript-shelf (rd-prod-w8-1 §2.4, §3, §6): the kit's no-script shelf scenarios. SH22 (an
// upright phone, eight) and SH24 (the hundred at 1440 × 900) where §2.4 has them; SH23 one row; SH25 the empty
// shelf's line where SH18 has it; SH28 a long title on a phone; 19 books one column, 20 in columns; the title's
// pointer and keyboard states; a press on a title goes nowhere; a phone on its side keeps the wide footer.

const NEXT = '/uikit/'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
const PAPER = [243, 244, 242]
const INK = 'rgb(18, 19, 17)'

// §2.4, 390 × 844, eight books (Ruby's page 21 of the tallest 28)
const SH22: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 390, h: 34 },
  '.ps-ns-line': { x: 18, y: 337.6, w: 354, h: 43.5 },
  '.ps-ns-list': { x: 18, y: 395.1, w: 354, h: 352 },
  '.ps-ns-list li >> nth=0': { x: 18, y: 395.1, w: 354, h: 44 },
  '.ps-ns-list li >> nth=7': { x: 18, y: 703.1, w: 354, h: 44 },
  // the 18-tall marks; the drawn ticks stand at their foot (TICKS)
  '.ps-ns-tick >> nth=0': { x: 18, y: 405.1, w: 4, h: 18 },
  '.ps-ns-tick >> nth=1': { x: 18, y: 449.1, w: 4, h: 18 },
  '.ps-ns-list a >> nth=0': { x: 34, y: 407.1, w: 39.4, h: 20 },
  '.ps-foot': { x: 0, y: 793, w: 390, h: 51 },
}

const site = (page: Page) => page.locator('.pk-site')
const rows = (page: Page) =>
  site(page).getByRole('list', { name: 'Books' }).getByRole('listitem')
async function open(page: Page, scenario: string, slug = 'personal-site') {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page)).toHaveClass(/\bis-doc\b/)
  await page.evaluate(() => document.fonts.ready)
}
async function boxIn(page: Page, loc: Locator): Promise<Box> {
  const s = await site(page).boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, w: b.width, h: b.height }
}
function near(got: Box, want: Partial<Box>, what: string) {
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    const v = want[k]
    if (v === undefined) continue
    expect(
      Math.abs(got[k] - v),
      `${what} ${k}: ${String(got[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}
async function rects(page: Page, want: Record<string, Box>) {
  for (const [sel, box] of Object.entries(want))
    near(await boxIn(page, site(page).locator(sel)), box, sel)
}
const far = (a: number[] = [], b: number[] = []) =>
  a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)
/** The left of each column the list's rows stand in, and the rows of the first. */
const columns = (list: Locator) =>
  list.evaluate((ol) => {
    const xs = [...ol.querySelectorAll('li')].map(
      (li) => Math.round(li.getBoundingClientRect().x * 10) / 10,
    )
    const r = ol.getBoundingClientRect()
    const at = [...new Set(xs)].map((x) => Math.round((x - r.x) * 10) / 10)
    return {
      at,
      first: xs.filter((x) => x === xs[0]).length,
      widths: [
        ...new Set(
          [...ol.querySelectorAll('li')].map(
            (li) => Math.round(li.getBoundingClientRect().width * 10) / 10,
          ),
        ),
      ],
    }
  })
/** The drawn tick of row `i`: its 18-tall mark's box, the rect's `y` and `height` down from the mark's top. */
async function tickAt(page: Page, i: number): Promise<Box> {
  const mark = site(page).locator('.ps-ns-tick').nth(i)
  const b = await boxIn(page, mark)
  const [y, h] = await mark
    .locator('rect')
    .evaluate((r) => [
      Number(r.getAttribute('y')),
      Number(r.getAttribute('height')),
    ])
  return { x: b.x, y: b.y + y, w: b.w, h }
}
/** Tab until `loc` holds the focus (at most 40 presses); whether it got there. */
async function tabTo(page: Page, loc: Locator): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    if (await loc.evaluate((el) => el === document.activeElement)) return true
  }
  return false
}
/** The line boxes of an inline element, in the site's pixels. */
async function lineBoxes(page: Page, loc: Locator) {
  const s = await site(page).boundingBox()
  if (s === null) throw new Error('no site')
  return loc.evaluate((el, at) => {
    const all = [...el.getClientRects()].map((r) => ({
      x: r.x - at.x,
      y: r.y - at.y,
      w: r.width,
      h: r.height,
    }))
    const [first, last] = [all.at(0), all.at(-1)]
    if (!first || !last) throw new Error('no line box')
    return { count: all.length, first, last }
  }, s)
}

test('SH22 No script, phone: §2.4 at 390 × 844', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, phone')
  await expect(site(page).locator('.ps-ns-line')).toHaveText(
    'The books on this shelf are stood up by a script, and scripts are turned off in this browser.',
  )
  await expect(rows(page)).toHaveCount(8)
  await rects(page, SH22)
  // §2.4 tick 1 (page 21 of 28), tick 2 (28)
  near(await tickAt(page, 0), { x: 18, y: 409.1, w: 4, h: 14 }, 'tick 1')
  near(await tickAt(page, 1), { x: 18, y: 449.1, w: 4, h: 18 }, 'tick 2')
  const year = await boxIn(page, site(page).locator('.ps-ns-y').first())
  near(year, { x: 87.4, y: 411.1 }, 'year 1')
  const name = await boxIn(page, site(page).locator('.ps-who-name'))
  near(name, { x: 18 }, 'name')
  await expect(site(page).locator('.ps-ns-list')).not.toHaveClass(/\bis-long\b/)
})

test('SH24 No script, 100 books: four columns of 25, the root scrolls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, 100 books')
  const list = site(page).locator('.ps-ns-list')
  await expect(list).toHaveClass(/\bis-long\b/)
  await expect(rows(page)).toHaveCount(100)
  near(
    await boxIn(page, site(page).locator('.ps-ns-line')),
    { x: 28, y: 360, w: 1384, h: 21.75 },
    'line',
  )
  near(await boxIn(page, list), { x: 28, y: 399.8, h: 900 }, 'list')
  const cols = await columns(list)
  expect(cols.at).toEqual([0, 353, 706, 1059])
  expect(cols.first, 'rows in a column').toBe(25)
  expect(cols.widths).toEqual([325])
  near(
    await boxIn(page, site(page).locator('.ps-foot')),
    { x: 0, y: 1355.8, w: 1440, h: 63 },
    'footer',
  )
  const root = site(page)
  expect(await root.evaluate((el) => el.scrollHeight)).toBeCloseTo(1419, 0)
  expect(await root.evaluate((el) => el.scrollTop)).toBe(0)
  await page.mouse.move(700, 500)
  await page.mouse.wheel(0, 300)
  await expect
    .poll(() => root.evaluate((el) => el.scrollTop), 'a wheel turn scrolls')
    .toBeGreaterThan(0)
})

test('SH23 No script, 1 book: one row, its tick the full 18', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, 1 book')
  await expect(rows(page)).toHaveCount(1)
  const tick = site(page).locator('.ps-ns-tick rect')
  await expect(tick).toHaveAttribute('height', '18')
  await expect(tick).toHaveAttribute('y', '0')
  near(await tickAt(page, 0), { x: 28, y: 406.8, w: 4, h: 18 }, 'tick')
  await expect(rows(page).getByRole('link')).toHaveText('Ruby')
})

test("SH25 No script, no books: SH18's line, no list", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${NEXT}#/full/personal-site?scenario=No%20books`)
  const empty = site(page).locator('.ps-empty')
  await expect(empty).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const sh18 = await boxIn(page, empty)
  await open(page, 'No script, no books')
  const line = site(page).locator('.ps-ns-line')
  await expect(line).toHaveText('No books on this shelf yet.')
  near(await boxIn(page, line), sh18, "SH18's line")
  near(sh18, { x: 28, y: 360, w: 1384, h: 21.75 }, 'SH18')
  await expect(site(page).locator('ol')).toHaveCount(0)
  await expect(site(page).locator('.ps-ns > *')).toHaveCount(1)
})

test('SH28 No script, long titles: two lines from 34, the year after the last word, nothing cut', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, long titles')
  await expect(rows(page)).toHaveCount(2)
  const link = site(page).locator('.ps-ns-list a').first()
  await expect(link).toHaveText(
    'Scotland, the north coast, with the tent and both dogs',
  )
  await expect(site(page).locator('.ps-ns-list a').nth(1)).toHaveText(
    'Камчатка, август',
  )
  const { count, first, last: two } = await lineBoxes(page, link)
  expect(count, 'title 1 on two lines').toBe(2)
  near(first, { x: 34, y: 407.1 }, 'line 1')
  near(two, { x: 34, y: 429.1 }, 'line 2')
  // the tick stands at the first line (its 18-tall mark from the row's top, the drawn tick at its foot)
  // (§6: 18, 409.1, SH22's tick 1 of 14. Scotland is the kit's portrait, 28 of 28, so its tick is the full 18 from
  // the mark's top; its foot stands where SH22's tick 1 stands, 423.1, by the first line and not the row's middle)
  const tick = await tickAt(page, 0)
  near(tick, { x: 18, y: 405.1, w: 4, h: 18 }, 'tick')
  near({ ...tick, y: tick.y + tick.h }, { y: 409.1 + 14 }, 'tick foot')
  expect(tick.y + tick.h).toBeLessThanOrEqual(first.y + first.h)
  const year = await boxIn(page, site(page).locator('.ps-ns-y').first())
  await expect(site(page).locator('.ps-ns-y').first()).toHaveText('2017')
  expect(year.x, 'the year after the last word').toBeGreaterThanOrEqual(
    two.x + two.w + 13.5,
  )
  expect(year.y).toBeGreaterThanOrEqual(two.y)
  expect(year.y + year.h).toBeLessThanOrEqual(two.y + two.h + 0.5)
  // nothing cut: the year inside the list's 354, the row tall enough, no sideways overflow
  expect(year.x + year.w).toBeLessThanOrEqual(372)
  const row = await boxIn(page, rows(page).first())
  expect(row.y + row.h).toBeGreaterThanOrEqual(two.y + two.h)
  expect(
    await site(page).evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBe(0)
  // painted: ink across the last digits of the year and the end of line two, paper past the year
  const probe = (b: Box, fx: number) =>
    Array.from({ length: Math.floor(b.h) }, (_, i) => ({
      x: b.x + b.w * fx,
      y: b.y + i + 0.5,
    }))
  const lastDigit = await pixelsAt(site(page), [
    ...probe(year, 0.8),
    ...probe(year, 0.9),
  ])
  expect(
    Math.max(...lastDigit.map((p) => far(p, PAPER))),
    'the year painted to its last digit',
  ).toBeGreaterThan(120)
  const endOfTitle = await pixelsAt(site(page), probe(two, 0.95))
  expect(
    Math.max(...endOfTitle.map((p) => far(p, PAPER))),
    'line two painted to its end',
  ).toBeGreaterThan(120)
  const past = await pixelsAt(
    site(page),
    probe({ ...year, x: year.x + year.w + 4, w: 1 }, 0),
  )
  expect(Math.max(...past.map((p) => far(p, PAPER)))).toBeLessThan(6)
})

test('19 books with scripts off stand in one column, 20 in columns (is-long)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '19 books, no script', 'shelf-limit')
  const list = site(page).locator('.ps-ns-list')
  await expect(rows(page)).toHaveCount(19)
  await expect(list).not.toHaveClass(/\bis-long\b/)
  near(await boxIn(page, list), { x: 28, w: 640 }, '19: list')
  expect((await columns(list)).at).toEqual([0])
  near(
    await boxIn(page, site(page).locator('.ps-foot')),
    { y: 1139.8 },
    '19: footer',
  )
  expect(await site(page).evaluate((el) => el.scrollHeight)).toBeCloseTo(
    1203,
    0,
  )
  await open(page, '20 books, no script', 'shelf-limit')
  await expect(rows(page)).toHaveCount(20)
  await expect(list).toHaveClass(/\bis-long\b/)
  const cols = await columns(list)
  expect(cols.at).toEqual([0, 353, 706, 1059])
  expect(cols.first).toBe(5)
  expect(cols.widths).toEqual([325])
})

test('a title: underline in ink under the pointer, the ring on Tab, a press goes nowhere', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script')
  const link = site(page).locator('.ps-ns-list a').first()
  const css = (prop: string) =>
    link.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
  expect(await css('text-decoration-color')).toBe('rgba(18, 19, 17, 0.16)')
  await link.hover()
  await expect.poll(() => css('text-decoration-color')).toBe(INK)
  await page.mouse.move(700, 150)
  // Tab from the page's top reaches the first title
  await page.locator('body').focus()
  expect(await tabTo(page, link), 'Tab reaches the first title').toBe(true)
  expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  expect(await css('outline-style')).toBe('solid')
  expect(await css('outline-width')).toBe('2px')
  expect(await css('outline-color')).toBe(INK)
  expect(await css('outline-offset')).toBe('3px')
  expect(await css('border-radius')).toBe('4px')
  // a press on a title: its default (`#`) is prevented, the address stays as it was
  const url = page.url()
  await page.evaluate(() => {
    window.addEventListener('click', (e) => {
      document.body.dataset.pressed = String(e.defaultPrevented)
    })
  })
  await link.click()
  await expect(page.locator('body')).toHaveAttribute('data-pressed', 'true')
  expect(page.url()).toBe(url)
  await expect(link).toBeVisible()
})

// Item KH7 polka-kit-site-noscript-book (rd-prod-w8-1 §2.4 book row, §3, §6): a book's own address with scripts
// off. SH26 (1440 × 900) and SH27 (390 × 844) `Dublin, on foot` of the eight; SH29 the hundred's `Scotland, the
// north coast` on a phone, its title on two lines; `Shelf`'s pointer and keyboard states; the facts as SH16's label.

// §2.4 the book row: title, facts, line, `Shelf`; the header and the footer (with `Make your own`)
const SH26: Record<string, Partial<Box>> = {
  '.ps-top': { x: 0, y: 0, w: 1440, h: 71.1 },
  '.ps-ns-title': { x: 28, y: 360, w: 624, h: 43.2 },
  '.ps-label-meta': { x: 28, y: 413.2, h: 16.8 },
  '.ps-ns-line': { x: 28, y: 448 },
  '.ps-ns-back': { x: 28, y: 493.7, w: 100.6, h: 44 },
  '.ps-foot': { x: 0, y: 837, w: 1440, h: 63 },
}
const SH27: Record<string, Partial<Box>> = {
  '.ps-top': { x: 0, y: 0, w: 390, h: 34 },
  '.ps-ns-title': { x: 18, y: 337.6, w: 354, h: 31.2 },
  '.ps-label-meta': { x: 18, y: 375.8, h: 15.4 },
  '.ps-ns-line': { x: 18, y: 405.1 },
  '.ps-ns-back': { x: 18, y: 468.6, w: 100.6, h: 42 },
  '.ps-foot': { x: 0, y: 793, w: 390, h: 51 },
}
const DUBLIN = 'Dublin, on foot'
const NO_SCRIPT_BOOK =
  'This book is opened by a script, and scripts are turned off in this browser.'

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}
/** The boxes of `sels` in the site's pixels, read by selector. */
async function bookParts(page: Page, sels: string[]) {
  const out = new Map<string, Box>()
  for (const sel of sels)
    out.set(sel, await boxIn(page, site(page).locator(sel)))
  return (sel: string) => need(out.get(sel), sel)
}
/** The line boxes of a block's text, in the site's pixels (one box per line, by a Range over its text). */
async function textLines(page: Page, loc: Locator) {
  const s = await site(page).boundingBox()
  if (s === null) throw new Error('no site')
  return loc.evaluate((el, at) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const byTop = new Map<number, DOMRect[]>()
    for (const r of range.getClientRects()) {
      if (r.width === 0) continue
      const top = Math.round(r.top)
      byTop.set(top, [...(byTop.get(top) ?? []), r])
    }
    return [...byTop.values()].map((rs) => {
      const x = Math.min(...rs.map((r) => r.left))
      const right = Math.max(...rs.map((r) => r.right))
      const y = Math.min(...rs.map((r) => r.top))
      const bottom = Math.max(...rs.map((r) => r.bottom))
      return { x: x - at.x, y: y - at.y, w: right - x, h: bottom - y }
    })
  }, s)
}

for (const [id, scenario, size, want, line] of [
  [
    'SH26',
    'No script, a book’s address',
    { width: 1440, height: 900 },
    SH26,
    { fs: '40px', lines: 1 },
  ],
  [
    'SH27',
    'No script, a book’s address, phone',
    { width: 390, height: 844 },
    SH27,
    { fs: '28.86px', lines: 2 },
  ],
] as const) {
  test(`${id} ${scenario}: §2.4's book row`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, scenario)
    const box = await boxIn(page, site(page))
    near(box, { w: size.width, h: size.height }, 'root')
    const title = site(page).locator('.ps-ns-title')
    await expect(title).toHaveText(DUBLIN)
    await expect(title).toHaveCSS('font-size', line.fs)
    await expect(site(page).locator('.ps-label-meta span')).toHaveCount(3)
    await expect(site(page).locator('.ps-ns-line')).toHaveText(NO_SCRIPT_BOOK)
    expect(
      (await textLines(page, site(page).locator('.ps-ns-line'))).length,
      'the line',
    ).toBe(line.lines)
    const back = site(page).getByRole('link', { name: 'Shelf' })
    await expect(back).toHaveClass(/\bps-ns-back\b/)
    await expect(back).toHaveAttribute('href', '#')
    for (const [sel, box] of Object.entries(want))
      near(await boxIn(page, site(page).locator(sel)), box, sel)
    await expect(site(page).locator('ol')).toHaveCount(0)
    await expect(
      site(page).getByRole('link', { name: 'Make your own' }),
    ).toBeVisible()
  })
}

test('SH26: the facts are SH16’s label for the same book', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${NEXT}#/full/personal-site?scenario=Link%20to%20a%20book`)
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  const label = site(page).locator('.ps-label-title')
  await expect(label).toHaveText('Japan, in the rain')
  // Dublin stands left of Japan (data-i 3 of the eight): Enter on its spine puts it in hand
  const dublin = site(page).locator('.ps-hit[data-i="3"]')
  await dublin.focus()
  await page.keyboard.press('Enter')
  await expect(label).toHaveText(DUBLIN)
  const facts = await site(page)
    .locator('.ps-label-meta span')
    .allTextContents()
  expect(facts).toHaveLength(3)
  await open(page, 'No script, a book’s address')
  await expect(site(page).locator('.ps-label-meta span')).toHaveText(facts)
})

test('SH29 a book’s address, long title: two lines, never cut, the rest one line lower', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, a book’s address, phone')
  const below = ['.ps-label-meta', '.ps-ns-line', '.ps-ns-back']
  const at = () => bookParts(page, ['.ps-ns-title', ...below])
  const short = await at()
  await open(page, 'No script, a book’s address, long title')
  const title = site(page).locator('.ps-ns-title')
  // the hundred's `Scotland, the north coast` fits one line at 390 (339 of 354; designer-port.txt `book-long` h2 31.2
  // too), so SH29 retitles it by value to the start of SH28's long title, two lines at 28.86 px
  await expect(title).toHaveText('Scotland, the north coast, with the tent')
  await expect(title).toHaveCSS('font-size', '28.86px')
  const long = await at()
  const box = long('.ps-ns-title')
  const lines = await textLines(page, title)
  expect(lines, 'the title on two lines').toHaveLength(2)
  // one line of the title is its font size (line-height 1)
  const step = box.h - short('.ps-ns-title').h
  expect(
    Math.abs(step - 28.86),
    `the title grows by one line: ${String(step)}`,
  ).toBeLessThanOrEqual(0.5)
  near(box, { x: 18, y: 337.6, w: 354 }, 'title')
  for (const sel of below)
    near(
      long(sel),
      { ...short(sel), y: short(sel).y + step },
      `${sel} one line lower`,
    )
  // never cut: both lines inside the block's 354, the title's box holds them, no sideways overflow
  for (const l of lines) {
    expect(l.x).toBeGreaterThanOrEqual(18 - 0.5)
    expect(l.x + l.w).toBeLessThanOrEqual(372 + 0.5)
  }
  // the glyphs' boxes stand a line (28.86, line-height 1) apart; they reach past the 1 / 1 line box, so the paint
  // below, not the box, says they are whole
  const [one, two] = [
    need(lines.at(0), 'line one'),
    need(lines.at(-1), 'line two'),
  ]
  near(two, { y: one.y + 28.86 }, 'line two one line under line one')
  expect(await title.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  expect(
    await site(page).evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBe(0)
  // painted: ink at the end of each line, paper past the end of line two
  const probe = (b: Box, fx: number) =>
    Array.from({ length: Math.floor(b.h) }, (_, i) => ({
      x: b.x + b.w * fx,
      y: b.y + i + 0.5,
    }))
  for (const [k, l] of lines.entries()) {
    const ink = await pixelsAt(site(page), [
      ...probe(l, 0.93),
      ...probe(l, 0.97),
    ])
    expect(
      Math.max(...ink.map((p) => far(p, PAPER))),
      `line ${String(k + 1)} painted to its end`,
    ).toBeGreaterThan(120)
  }
  const past = await pixelsAt(
    site(page),
    probe({ ...two, x: two.x + two.w + 4, w: 1 }, 0),
  )
  expect(Math.max(...past.map((p) => far(p, PAPER)))).toBeLessThan(6)
  await expect(site(page).locator('.ps-label-meta span').first()).toHaveText(
    '2017',
  )
})

test('Shelf: the tint under the pointer, the ring on Tab (radius 10), a press goes nowhere', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script, a book’s address')
  const back = site(page).locator('.ps-ns-back')
  const css = (prop: string) =>
    back.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
  expect(await css('background-color')).toBe('rgba(18, 19, 17, 0.07)')
  expect(await css('border-radius')).toBe('10px')
  await back.hover()
  await expect
    .poll(() => css('background-color'))
    .toBe('rgba(18, 19, 17, 0.11)')
  await page.mouse.move(700, 150)
  await expect
    .poll(() => css('background-color'))
    .toBe('rgba(18, 19, 17, 0.07)')
  await page.locator('body').focus()
  expect(await tabTo(page, back), 'Tab reaches Shelf').toBe(true)
  expect(await back.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  expect(await css('outline-style')).toBe('solid')
  expect(await css('outline-width')).toBe('2px')
  expect(await css('outline-color')).toBe(INK)
  expect(await css('outline-offset')).toBe('3px')
  expect(await css('border-radius')).toBe('10px')
  const url = page.url()
  await page.evaluate(() => {
    window.addEventListener('click', (e) => {
      document.body.dataset.pressed = String(e.defaultPrevented)
    })
  })
  await back.click()
  await expect(page.locator('body')).toHaveAttribute('data-pressed', 'true')
  expect(page.url()).toBe(url)
  await expect(back).toBeVisible()
})

test('a phone on its side (844 × 390) is the wide form: the footer is 63 tall', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await open(page, 'No script')
  const foot = await boxIn(page, site(page).locator('.ps-foot'))
  near(foot, { w: 844, h: 63 }, 'footer')
  near(
    await boxIn(page, site(page).locator('.ps-ns-line')),
    { x: 28, y: 156 },
    'line',
  )
})
