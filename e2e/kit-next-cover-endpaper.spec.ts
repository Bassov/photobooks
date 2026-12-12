import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { BOOK } from '../uikit/next/src/book/demo/book'

// The Endpaper screen (redesign stage rd-cover, item C9): spec rd-cover 3 (`EndpaperSheet`, `EndpaperBar`,
// `BarSwitch`), 4.5 (pager order, the back endpaper, the switch), 4.8, 6 (C9), scenarios EP01, EP04, EP07;
// rd-cover-2 3 and 6 (the words by `wordsOn`), EP09–EP11. Colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const ON_INK = 'rgb(244, 245, 241)'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
const WORDS = 'Drop a photo here, or leave the endpaper plain'
/** The tints (the book's colour at 72 % on white): the sample book's `#324249`, the near-black, the blue. */
const TINT = {
  book: [107, 119, 124],
  dark: [92, 92, 94],
  blue: [94, 136, 154],
} as const

test.use({ viewport: { width: 1440, height: 900 } })

/** Opens a scenario of `endpapers` and lets it settle: the faces loaded, two frames drawn. */
async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/endpapers?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await settle(page)
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    )
  })
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Endpaper' })
const pager = (page: Page) => bar(page).locator('.pk-pager')
const sw = (page: Page) => bar(page).getByRole('switch')
/** The switch's row, as the pointer presses it (the input itself is visually hidden). */
const swRow = (page: Page) => bar(page).locator('.pk-bsw')
const sheet = (page: Page) => page.locator('.pk-endsheet-paper')
const words = (page: Page) => page.locator('.pk-endsheet-words')
const fold = (page: Page) => page.locator('.pk-endsheet-fold')
const notes = (page: Page) => page.locator('.pk-endsheet .pk-tnote')
const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const cells = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })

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

/** The words' place (spec 3: centred in the right half, x 720–1412, y 386, 11 / 1). */
async function wordsInPlace(page: Page) {
  await expect(words(page)).toHaveText(WORDS)
  const w = await box(words(page))
  near(w.x + w.width / 2, (720 + 1412) / 2, 'words centre x')
  near(w.y, 386, 'words y')
  near(w.height, 11, 'words height')
  expect(await css(words(page), 'font-size')).toBe('11px')
  expect(await css(words(page), 'font-weight')).toBe('400')
}

async function wordsTone(page: Page, colour: string, opacity: string) {
  expect(await css(words(page), 'color')).toBe(colour)
  expect(await css(words(page), 'opacity')).toBe(opacity)
}

/** Every pixel of the words' middle rows, from one clipped screenshot. */
async function wordPixels(page: Page) {
  const w = await box(words(page))
  const pts = []
  for (let y = 2; y < 10; y += 1)
    for (let x = 0; x < Math.floor(w.width); x += 1) pts.push({ x, y })
  return pixelsAt(words(page), pts)
}

test('EP01: the plain front endpaper: sheet, tint, fold, words, notes at 25 % and 75 %, bar 389 × 48', async ({
  page,
}) => {
  await open(page, 'Plain')

  // the sheet: a spread's size, lifted, radius 2, a button named by its side and what it holds
  await expect(
    page.getByRole('button', { name: 'Front endpaper, plain' }),
  ).toBeVisible()
  const s = await box(sheet(page))
  near(s.x, 28, 'sheet x')
  near(s.y, 132, 'sheet y')
  near(s.width, 1384, 'sheet width')
  near(s.height, 519, 'sheet height')
  expect(await css(sheet(page), 'box-shadow')).toBe(LIFTED)
  expect(await css(sheet(page), 'border-radius')).toBe('2px')

  // the engine's fold, 110.72 wide at the middle
  const f = await box(fold(page))
  near(f.width, 110.72, 'fold width')
  near(f.x + f.width / 2, 28 + 1384 / 2, 'fold centre')
  near(f.height, 519, 'fold height')

  // the words: light at full strength (ink at 62 % falls under 3 : 1 on the book's tint, light holds more than ink)
  await wordsInPlace(page)
  await wordsTone(page, ON_INK, '1')

  // the notes: 12 px --ink-2, 14 px under the sheet, centred at 25 % and 75 %
  await expect(notes(page)).toHaveText([
    'Glued inside the front cover',
    'The first leaf of the book',
  ])
  for (const [i, at] of [
    [0, 0.25],
    [1, 0.75],
  ] as const) {
    const n = await box(notes(page).nth(i))
    near(n.x + n.width / 2, 28 + 1384 * at, `note ${String(i)} centre`)
    near(n.y, 132 + 519 + 14, `note ${String(i)} y`)
    expect(await css(notes(page).nth(i), 'font-size')).toBe('12px')
    expect(await css(notes(page).nth(i), 'color')).toBe(INK_2)
  }

  // the bar: 389 × 48 at x 525.5; pager 150 (`Front endpaper`); the switch 202 × 32, on
  const b = await box(bar(page))
  near(b.x, 525.5, 'bar x')
  near(b.width, 389, 'bar width')
  near(b.height, 48, 'bar height')
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Front endpaper',
  )
  near((await box(pager(page))).width, 150, 'pager width')
  const label = bar(page).locator('.pk-bsw')
  const l = await box(label)
  near(l.width, 202, 'switch width')
  near(l.height, 32, 'switch height')
  expect(await css(label, 'padding')).toBe('0px 8px 0px 6px')
  expect(await css(label, 'font-size')).toBe('13px')
  expect(await css(label, 'font-weight')).toBe('500')
  expect(await css(label, 'color')).toBe(INK)
  expect(await css(label, 'column-gap')).toBe('10px')
  const track = label.locator('.pk-switch-track')
  near((await box(track)).width, 30, 'switch track width')
  near((await box(track)).height, 18, 'switch track height')
  await expect(sw(page)).toHaveAccessibleName('Same on back endpaper')
  await expect(sw(page)).toBeChecked()
})

test('EP01 by paint: the sheet`s tint on both halves and the words drawn light on it', async ({
  page,
}) => {
  await open(page, 'Plain')
  const tint = await pixelsAt(sheet(page), [
    { x: 100, y: 100 },
    { x: 1284, y: 100 },
    { x: 346, y: 400 },
    { x: 900, y: 450 },
  ])
  for (const px of tint) expect(px.slice(0, 3)).toEqual([...TINT.book])
  // light at full strength over the tint: the stems are far lighter than the tint
  const px = await wordPixels(page)
  const greens = px.map((c) => c[1] ?? 0)
  expect(Math.max(...greens)).toBeGreaterThan(180)
})

test('EP04: the back endpaper: its notes, the words in the right half, `Same as front endpaper`, the forward arrow off', async ({
  page,
}) => {
  await open(page, 'Back endpaper')
  await expect(
    page.getByRole('button', { name: 'Back endpaper, plain' }),
  ).toBeVisible()
  await expect(notes(page)).toHaveText([
    'The last leaf of the book',
    'Glued inside the back cover',
  ])
  await wordsInPlace(page)
  await wordsTone(page, ON_INK, '1')
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Back endpaper',
  )
  await expect(
    bar(page).getByRole('button', { name: 'Next spread' }),
  ).toBeDisabled()
  await expect(sw(page)).toHaveAccessibleName('Same as front endpaper')
  await expect(sw(page)).toBeChecked()
  const b = await box(bar(page))
  near(b.height, 48, 'bar height')
  near(b.x + b.width / 2, 720, 'bar centre')
})

test('EP07: the switch off on the back; the front`s switch is the same setting', async ({
  page,
}) => {
  await open(page, 'Switch off: the back differs')
  await expect(sw(page)).not.toBeChecked()
  await swRow(page).click()
  await expect(sw(page)).toBeChecked()

  // switched off on the front, the back endpaper shows it off too
  await open(page, 'Plain')
  await swRow(page).click()
  await expect(sw(page)).not.toBeChecked()
  await page.getByRole('button', { name: 'Whole book' }).click()
  await cells(page, 'Endpaper').nth(1).locator('.pk-fp-paper').click()
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Back endpaper',
  )
  await expect(sw(page)).toHaveAccessibleName('Same as front endpaper')
  await expect(sw(page)).not.toBeChecked()
})

test('C9: pager order Cover, Front endpaper, 1–2 … Back endpaper; the off arrows; the cells open the screens', async ({
  page,
}) => {
  await open(page, 'Plain')
  // back to the Cover: its back arrow is off
  await bar(page).getByRole('button', { name: 'Previous spread' }).click()
  const cover = page.getByRole('toolbar', { name: 'Cover' })
  await expect(cover.locator('.pk-pager-label')).toHaveText('Cover')
  await expect(
    cover.getByRole('button', { name: 'Previous spread' }),
  ).toBeDisabled()
  // forward from the Cover: the front endpaper; forward again: pages 1–2
  await cover.getByRole('button', { name: 'Next spread' }).click()
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Front endpaper',
  )
  await bar(page).getByRole('button', { name: 'Next spread' }).click()
  const spread = page.getByRole('toolbar', { name: 'Spread' })
  const first = BOOK.spreads[0]?.pages ?? ''
  await expect(spread.locator('.pk-pager-label')).toContainText(`${first} / `)
  // its Whole book is the whole book, where the back endpaper's cell opens the back endpaper
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(cells(page, 'Endpaper')).toHaveCount(2)
  await cells(page, 'Endpaper').nth(1).locator('.pk-fp-paper').click()
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Back endpaper',
  )
  // before the back endpaper: the last pages
  await bar(page).getByRole('button', { name: 'Previous spread' }).click()
  const last = BOOK.spreads.at(-1)?.pages ?? ''
  await expect(spread.locator('.pk-pager-label')).toContainText(`${last} / `)
  // the front endpaper's cell opens the front endpaper
  await page.getByRole('button', { name: 'Whole book' }).click()
  await cells(page, 'Endpaper').first().locator('.pk-fp-paper').click()
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Front endpaper',
  )
  // Enter on the Cover cell opens the Cover screen (C2's), the cells stay as they were
  await page.getByRole('button', { name: 'Whole book' }).click()
  await grid(page).getByRole('link', { name: 'Cover', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(cover.locator('.pk-pager-label')).toHaveText('Cover')
})

test('EP09: a dark book: tint #5c5c5e, the words light at full strength in EP01`s place, the notes unchanged; the back the same', async ({
  page,
}) => {
  await open(page, 'Plain, dark book')
  await wordsInPlace(page)
  await wordsTone(page, ON_INK, '1')
  for (let i = 0; i < 2; i += 1)
    expect(await css(notes(page).nth(i), 'color')).toBe(INK_2)
  const [t] = await pixelsAt(sheet(page), [{ x: 100, y: 100 }])
  expect(t?.slice(0, 3)).toEqual([...TINT.dark])
  // light words on the dark tint: the stems far lighter than the tint
  const greens = (await wordPixels(page)).map((c) => c[1] ?? 0)
  expect(Math.max(...greens)).toBeGreaterThan(180)

  // the back endpaper of the same book: the same words' tone
  await page.getByRole('button', { name: 'Whole book' }).click()
  await cells(page, 'Endpaper').nth(1).locator('.pk-fp-paper').click()
  await expect(pager(page).locator('.pk-pager-label')).toHaveText(
    'Back endpaper',
  )
  await wordsTone(page, ON_INK, '1')
})

test('EP09 live: the blue picked in the Cover bar turns the endpaper`s words ink; the book`s own colour brings them light again', async ({
  page,
}) => {
  await open(page, 'Plain')
  await wordsTone(page, ON_INK, '1')
  await bar(page).getByRole('button', { name: 'Previous spread' }).click()
  const cover = page.getByRole('toolbar', { name: 'Cover' })
  await cover.getByRole('button', { name: '#1f5a73' }).click()
  await cover.getByRole('button', { name: 'Next spread' }).click()
  await wordsTone(page, INK, '1')
  await bar(page).getByRole('button', { name: 'Previous spread' }).click()
  await cover.getByRole('button', { name: '#324249' }).click()
  await cover.getByRole('button', { name: 'Next spread' }).click()
  await wordsTone(page, ON_INK, '1')
})

test('EP10: the blue book: the words ink at full strength', async ({
  page,
}) => {
  await open(page, 'Plain, the blue book')
  await wordsInPlace(page)
  await wordsTone(page, INK, '1')
  const [t] = await pixelsAt(sheet(page), [{ x: 1284, y: 100 }])
  expect(t?.slice(0, 3)).toEqual([...TINT.blue])
})

test('EP11: the whole book of a dark book: the endpaper cells in the dark tint without words; the back cover`s text', async ({
  page,
}) => {
  await open(page, 'Whole book: cells of a dark book')
  const ends = cells(page, 'Endpaper')
  await expect(ends).toHaveCount(2)
  for (let i = 0; i < 2; i += 1) {
    const paper = ends.nth(i).locator('.pk-fp-paper')
    await expect(paper).toHaveText('')
    await expect(paper.locator('.pk-endsheet-words')).toHaveCount(0)
    const [t] = await pixelsAt(paper, [{ x: 30, y: 30 }])
    expect(t?.slice(0, 3)).toEqual([...TINT.dark])
  }
  const text = cells(page, 'Back cover').locator('.pk-cover-backtext')
  await expect(text).toHaveText('Bangkok, Koh Samui, Ayutthaya and the north')
  expect(await css(text, 'color')).toBe('rgb(229, 229, 230)')
  near(parseFloat(await css(text, 'font-size')), 4.2, 'back text size')
})
