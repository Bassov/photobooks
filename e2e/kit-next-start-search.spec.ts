import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's search on Start (redesign stage rd-start, item S4): spec `rd-start` 3 (`BooksHead`'s
// search, `NoMatch`), 4.2 (Search), 5 (B07, B08, B14) and its S4 check line. Numbers are the Designer's
// measure of the Studio's 01d at 1440 × 900 (`out/measure.txt`), ≤ 0.5 px; colours exact. D8: one size.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'
const TYPING = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'
const B01 = 'full/recents-home?scenario=Books&still=1'
const B07 = 'full/recents-home?scenario=Search&still=1'
const B08 = 'full/recents-home?scenario=Search%3A%20no%20match&still=1'
const B14 = 'full/recents-home?scenario=One%20book&still=1'

/** The nine under `Last edited` (the Studio's 01-start). */
const NINE = [
  'Thailand, summer 2026',
  'Japan, in the rain',
  'Ruby',
  'Utah, by Beetle',
  'Tyrol, March',
  'Iceland, ring road',
  'The garden year',
  'October',
  'Dublin, on foot',
]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // covers are pictures: wait until those shown are decoded (none while nothing matches)
  await expect
    .poll(() =>
      page
        .locator('.pk-book-cover img')
        .evaluateAll((els) =>
          els.every(
            (el) =>
              (el as HTMLImageElement).complete &&
              (el as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true)
}

const search = (page: Page) =>
  page.getByRole('searchbox', { name: 'Search books' })
const titles = (page: Page) => page.locator('.pk-book-title').allInnerTexts()
const isFocused = (loc: Locator) =>
  loc.evaluate((el) => el === document.activeElement)

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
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

/** A clipped screenshot of `loc`, read in the page: the share of its pixels within 40 of ink on every
 *  channel, and the share far (> 12) from the table's ground `ground`. */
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
      let ink = 0
      let off = 0
      for (let i = 0; i < d.length; i += 4) {
        const px = [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0]
        if (px.every((v, k) => Math.abs(v - (k === 2 ? 17 : 18 + k)) <= 40))
          ink++
        if (px.some((v, k) => Math.abs(v - (g[k] ?? 0)) > 12)) off++
      }
      const n = d.length / 4
      return { ink: ink / n, off: off / n }
    },
    [png.toString('base64'), ground] as const,
  )
}

test('B07: `in` typed shows the three books with it, in the sort’s order, from the first place', async ({
  page,
}) => {
  await open(page, B07)
  await expect(search(page)).toHaveValue('in')
  expect(await titles(page)).toEqual([
    'Japan, in the rain',
    'Iceland, ring road',
    'Dublin, on foot',
  ])
  // they close up from the first place: the first match stands where B01's first book stands
  const first = page.locator('.pk-booktile').first()
  const at = await box(first)
  await open(page, B01)
  await expectBox(page.locator('.pk-booktile').first(), { x: at.x, y: at.y })
  // nothing is highlighted: a title is plain text
  await open(page, B07)
  await expect(page.locator('.pk-book-title mark')).toHaveCount(0)
  // typing: the field has the caret, the 1.5 px ink outline on --surface and the × (`Clear`, 20 × 20)
  await expect(search(page)).toBeFocused()
  const field = page.locator('.pk-bookshead-search .pk-search')
  expect(await css(field, ['box-shadow', 'background-color'])).toEqual({
    'box-shadow': TYPING,
    'background-color': SURFACE,
  })
  const x = page.getByRole('button', { name: 'Clear' })
  await expectBox(x, { x: 1026, y: 96.3, width: 20, height: 20 })
})

test('it narrows on every keystroke, capitals and small letters alike, keeping the order', async ({
  page,
}) => {
  await open(page, B01)
  expect(await titles(page)).toEqual(NINE)
  await search(page).click()
  const steps: [string, string[]][] = [
    [
      'r',
      [
        'Thailand, summer 2026',
        'Japan, in the rain',
        'Ruby',
        'Tyrol, March',
        'Iceland, ring road',
        'The garden year',
        'October',
      ],
    ],
    ['o', ['Tyrol, March', 'Iceland, ring road']],
    ['a', ['Iceland, ring road']],
  ]
  for (const [key, want] of steps) {
    await page.keyboard.press(key)
    await expect.poll(() => titles(page)).toEqual(want)
  }
  // the trimmed text, case-blind: `  RING ` is `ring`
  await search(page).fill('  RING ')
  await expect.poll(() => titles(page)).toEqual(['Iceland, ring road'])
  await search(page).fill('OCT')
  await expect.poll(() => titles(page)).toEqual(['October'])
  // only spaces: every book
  await search(page).fill('   ')
  await expect.poll(() => titles(page)).toEqual(NINE)
})

test('× and Esc clear the search; the focus stays in the field', async ({
  page,
}) => {
  await open(page, B07)
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(search(page)).toHaveValue('')
  await expect.poll(() => titles(page)).toEqual(NINE)
  await expect(search(page)).toBeFocused()
  await expect(page.getByRole('button', { name: 'Clear' })).toHaveCount(0)

  await search(page).fill('in')
  await expect.poll(() => titles(page)).toHaveLength(3)
  await page.keyboard.press('Escape')
  await expect(search(page)).toHaveValue('')
  await expect.poll(() => titles(page)).toEqual(NINE)
  expect(await isFocused(search(page))).toBe(true)
})

test('B08: NoMatch stands where the first book stood, 6 px lower, with the words as typed', async ({
  page,
}) => {
  await open(page, B08)
  await expect(search(page)).toHaveValue('norway')
  await expect(page.getByRole('list', { name: 'Your books' })).toHaveCount(0)
  const none = page.locator('.pk-nomatch')
  const title = none.locator('.pk-empty-title')
  const text = none.locator('.pk-empty-text')
  const link = none.getByRole('link', { name: 'Clear the search' })
  await expect(title).toHaveText('No book is called “norway”')
  await expect(text).toHaveText(
    'The search looks through the titles of your 9 books.',
  )
  // boxes of 01d: the title at 104, 178.59; the text 6 px under it; the link 12 px under the text
  await expectBox(none, { x: 104, y: 172.59, width: 1232 })
  await expectBox(title, { x: 104, y: 178.59, height: 22.39 })
  await expectBox(text, { x: 104, y: 206.98, height: 19.56 })
  await expectBox(link, { x: 104, y: 238.55 })
  expect(
    await css(title, ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '16px',
    'font-weight': '600',
    'line-height': '22.4px',
    color: INK,
  })
  expect(await css(text, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '13.5px',
    'font-weight': '400',
    color: INK_2,
  })
  expect(await css(link, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '13.5px',
    'font-weight': '500',
    color: INK,
  })
  // the live region holds the no-match words only (the grid is not in it)
  const live = page.locator('[aria-live="polite"]')
  await expect(live).toHaveCount(1)
  await expect(live).toContainText('No book is called “norway”')
  await expect(live.locator('.pk-booktile')).toHaveCount(0)
  // the heading row stays live: the field keeps the typing look, the sort and `New book…` are enabled
  await expect(search(page)).toBeFocused()
  await expect(page.getByRole('button', { name: /^Sort:/ })).toBeEnabled()

  // paint: the words are drawn in ink on the table (one clipped screenshot); no cover is painted there
  const ground = await page.locator('.pk-books').evaluate((el) => {
    let n: Element | null = el
    while (n) {
      const c = getComputedStyle(n).backgroundColor
      if (c !== 'rgba(0, 0, 0, 0)') return c
      n = n.parentElement
    }
    return 'rgb(255, 255, 255)'
  })
  const rgb = (ground.match(/\d+/g) ?? []).slice(0, 3).map(Number)
  // the title and the link are inked; the whole box is mostly the table's ground (words, no cover)
  expect((await paint(page, title, rgb)).ink).toBeGreaterThan(0.05)
  expect((await paint(page, link, rgb)).ink).toBeGreaterThan(0.05)
  const whole = await paint(page, none, rgb)
  expect(whole.off).toBeGreaterThan(0.001)
  expect(whole.off).toBeLessThan(0.05)
})

test('`Clear the search` clears and puts the focus back into the field', async ({
  page,
}) => {
  await open(page, B08)
  const link = page.getByRole('link', { name: 'Clear the search' })
  await link.click()
  await expect(search(page)).toHaveValue('')
  await expect.poll(() => titles(page)).toEqual(NINE)
  await expect(search(page)).toBeFocused()
  await expect(page.locator('.pk-nomatch')).toHaveCount(0)

  // from the keyboard: the link in focus, Enter
  await search(page).fill('norway')
  await expect(link).toBeVisible()
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(search(page)).toHaveValue('')
  await expect(search(page)).toBeFocused()
})

test('the one-book line: a library with one book says “the title of your one book”', async ({
  page,
}) => {
  await open(page, B14)
  expect(await titles(page)).toEqual(['Ruby'])
  await search(page).fill('norway')
  await expect(page.locator('.pk-nomatch .pk-empty-text')).toHaveText(
    'The search looks through the title of your one book.',
  )
  await search(page).fill('RUB')
  await expect.poll(() => titles(page)).toEqual(['Ruby'])
})
