import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { coverNote } from '../uikit/next/src/cover/demo/coverNote'
import type { CoverDesign } from '../uikit/next/src/cover/demo/cover'

// The whole book of a book whose title font did not load (redesign stage rd-cover, item C20): Designer specs
// rd-cover-3 3.1, 4.10.1, 6 "C20" (the Cover cell's one note) and rd-cover-1 4.9.5, 6 "C20" (the opening toast,
// `Show`, the two toasts): CV34, CV35, CV47, CV48. Sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const SAMPLE = 'uikit/next/public/fonts/sample/Lato-Regular.ttf'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const LINE = 'The title font Lato did not load'
const MORE =
  'The cover’s title is set in Schibsted Grotesk until the file is added again.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const coverCell = (page: Page) =>
  book(page).locator('.pk-fp-cell[data-kind="cover"]')
const warn = (page: Page) => coverCell(page).locator('.pk-fp-warn')
const quiet = (page: Page) => coverCell(page).locator('.pk-fp-quiet > span')
const front = (page: Page) =>
  coverCell(page).locator('.pk-cover[data-face="front"]')
const toWholeBook = (page: Page) =>
  page.getByRole('button', { name: 'Whole book' }).click()
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const fonts = (page: Page) => page.getByRole('listbox', { name: 'Fonts' })
const row = (page: Page, name: string) =>
  fonts(page).getByRole('option', { name, exact: true })
const toast = (page: Page, text: string) =>
  page.getByRole('alert').filter({ hasText: text })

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

/** The cell's name `Cover` at 134–165 in a cell of 266 (`--ink-3`, 11 px). */
async function nameAtRest(page: Page) {
  const cell = coverCell(page)
  const c = await box(cell)
  near(c.width, 266, 'cell width')
  const label = cell.locator('.pk-fp-notes > span').first()
  await expect(label).toHaveText('Cover')
  expect(await css(label, 'color')).toBe(INK_3)
  const l = await box(label)
  near(l.x - c.x, 134, 'Cover left')
  near(l.x + l.width - c.x, 165, 'Cover right')
  return c
}

/** The font's note: the triangle 11 × 11 at 177, 4 px, `font missing` 11 / 400 ink, the note 177–256; no other note;
 *  the cell described by the sentence. */
async function fontNote(page: Page, name: string) {
  const cell = coverCell(page)
  const c = await nameAtRest(page)
  await expect(cell).toHaveAttribute('aria-label', name)
  await expect(cell).toHaveAccessibleDescription(LINE)
  await expect(warn(page)).toHaveText('font missing')
  await expect(quiet(page)).toHaveCount(0)
  const w = await box(warn(page))
  near(w.x - c.x, 177, 'note left')
  near(w.x + w.width - c.x, 256, 'note right')
  const tri = await box(warn(page).locator('svg'))
  near(tri.x - c.x, 177, 'triangle left')
  near(tri.width, 11, 'triangle width')
  near(tri.height, 11, 'triangle height')
  const word = warn(page).locator('span')
  const t = await box(word)
  near(t.x - (tri.x + tri.width), 4, 'triangle to word')
  expect(await css(word, 'color')).toBe(INK)
  expect(await css(word, 'font-size')).toBe('11px')
  expect(await css(word, 'font-weight')).toBe('400')
}

/** After the font is mended or another picked: the photo's note as C4 draws it, or none; no description. */
async function photoNoteBack(page: Page, state: 'none' | 'missing' | 'there') {
  const cell = coverCell(page)
  const c = await nameAtRest(page)
  await expect(cell).not.toHaveAttribute('aria-describedby', /.*/)
  if (state === 'none') {
    await expect(cell).toHaveAttribute('aria-label', 'Cover, no photo')
    await expect(warn(page)).toHaveCount(0)
    await expect(quiet(page)).toHaveText('no photo')
    const q = await box(quiet(page))
    near(q.x - c.x, 177, 'no photo left')
    near(q.x + q.width - c.x, 223, 'no photo right')
  } else if (state === 'missing') {
    await expect(cell).toHaveAttribute('aria-label', 'Cover, photo missing')
    await expect(warn(page)).toHaveText('missing')
    await expect(quiet(page)).toHaveCount(0)
    const w = await box(warn(page))
    near(w.x - c.x, 177, 'missing left')
    near(w.x + w.width - c.x, 232, 'missing right')
  } else {
    await expect(cell).toHaveAttribute('aria-label', 'Cover')
    await expect(warn(page)).toHaveCount(0)
    await expect(quiet(page)).toHaveCount(0)
  }
}

/** A cover for `coverNote`: its design and, when given, the photo's state. */
const at = (design: CoverDesign, photoState?: 'none' | 'missing') =>
  photoState ? { design, photoState } : { design }

/** On the Cover: the sample file added in the Title font list mends the font. */
async function mend(page: Page) {
  await fontButton(page).click()
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.pk-fontlist .pk-fontlist-add').click()
  await (await chooser).setFiles(SAMPLE)
  await expect(page.locator('.pk-fontlist-lost')).toHaveCount(0)
  await page.keyboard.press('Escape')
}

/** On the Cover: another title font picked from the list. */
async function pickAnother(page: Page) {
  await fontButton(page).click()
  await row(page, 'Newsreader').click()
  await expect(fonts(page)).toHaveCount(0)
}

test('coverNote: one note, the font`s first whatever the photo; Type only with and without the font', () => {
  const lost = {
    font: 'Lato',
    fonts: [
      {
        name: 'Lato',
        family: 'pk-added-1',
        file: 'Lato-Regular.ttf',
        state: 'gone' as const,
      },
    ],
  }
  expect(coverNote({ ...at('A'), ...lost })).toEqual({
    kind: 'warning',
    text: 'font missing',
    name: 'font missing',
    lost: 'Lato',
  })
  expect(coverNote({ ...at('A', 'none'), ...lost })?.name).toBe(
    'font missing, no photo',
  )
  expect(coverNote({ ...at('B', 'missing'), ...lost })?.name).toBe(
    'font missing, photo missing',
  )
  expect(coverNote({ ...at('C', 'none'), ...lost })?.name).toBe('font missing')
  expect(coverNote(at('A', 'missing'))).toEqual({
    kind: 'warning',
    text: 'missing',
    name: 'photo missing',
  })
  expect(coverNote(at('A', 'none'))).toEqual({
    kind: 'quiet',
    text: 'no photo',
    name: 'no photo',
  })
  expect(coverNote(at('C', 'none'))).toBeNull()
  expect(coverNote(at('A'))).toBeNull()
  // an added font that did not load but is not the title's: no note; a loaded title font: none
  expect(coverNote({ ...at('A'), fonts: lost.fonts })).toBeNull()
  expect(
    coverNote({
      ...at('A'),
      font: 'Lato',
      fonts: [{ name: 'Lato', family: 'pk-added-1', file: 'Lato-Regular.ttf' }],
    }),
  ).toBeNull()
})

test('CV35 the Cover cell: `Cover` ▲ `font missing`, its name and description; a click opens the Cover', async ({
  page,
}) => {
  await open(page, 'Whole book: font missing')
  await fontNote(page, 'Cover, font missing')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Lato, did not load',
  )
})

test('CV35 by paint: the note`s triangle is drawn in ink in the Cover cell', async ({
  page,
}) => {
  await open(page, 'Whole book: font missing')
  const tri = warn(page).locator('svg')
  await expect(tri).toBeVisible()
  const pts = Array.from({ length: 11 * 11 }, (_, i) => ({
    x: i % 11,
    y: Math.floor(i / 11),
  }))
  const lum = (await pixelsAt(tri, pts)).map(
    ([r = 0, g = 0, b = 0]) => (r + g + b) / 3,
  )
  expect(Math.min(...lum), 'ink in the triangle').toBeLessThan(90)
  expect(
    lum.filter((v) => v < 90).length,
    'more than a speck of ink',
  ).toBeGreaterThan(6)
})

test('CV33`s book: an unloaded font the title does not use gives no note', async ({
  page,
}) => {
  await open(page, "Unloaded font that is not the title's")
  await page.keyboard.press('Escape')
  await toWholeBook(page)
  await photoNoteBack(page, 'there')
})

test('CV47: the font`s note alone over the bare front; `no photo` back once the font is mended', async ({
  page,
}) => {
  await open(page, 'Whole book: font missing, no photo')
  await fontNote(page, 'Cover, font missing, no photo')
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  await expect(
    front(page).locator('.pk-cover-drop, .pk-cover-miss'),
  ).toHaveCount(0)
  await coverCell(page).locator('.pk-fp-paper').click()
  await mend(page)
  await toWholeBook(page)
  await photoNoteBack(page, 'none')
})

test('CV48: the font`s note over the front with the 11 px triangle; ▲ `missing` back once the font is mended', async ({
  page,
}) => {
  await open(page, 'Whole book: font missing, photo missing')
  await fontNote(page, 'Cover, font missing, photo missing')
  const cellMark = await box(front(page).locator('.pk-cover-miss > svg'))
  near(cellMark.width, 11, 'cell mark width')
  near(cellMark.height, 11, 'cell mark height')
  await coverCell(page).locator('.pk-fp-paper').click()
  await mend(page)
  await toWholeBook(page)
  await photoNoteBack(page, 'missing')
})

test('CV35 mended: no note', async ({ page }) => {
  await open(page, 'Whole book: font missing')
  await coverCell(page).locator('.pk-fp-paper').click()
  await mend(page)
  await toWholeBook(page)
  await photoNoteBack(page, 'there')
})

test('another title font picked: the photo`s note, or none', async ({
  page,
}) => {
  const cases = [
    ['Whole book: font missing, no photo', 'none'],
    ['Whole book: font missing, photo missing', 'missing'],
    ['Whole book: font missing', 'there'],
  ] as const
  for (const [scenario, state] of cases) {
    await open(page, scenario)
    await coverCell(page).locator('.pk-fp-paper').click()
    await pickAnother(page)
    await toWholeBook(page)
    await photoNoteBack(page, state)
  }
})

test('CV34 the opening toast: two lines, the triangle, `Show` → the Cover, the list open, focus on Lato; no second toast', async ({
  page,
}) => {
  await open(page, 'Book opens: the title font did not load')
  await expect(page.getByRole('alert')).toHaveCount(1)
  const t = toast(page, LINE)
  await expect(t.locator('b')).toHaveText(LINE)
  await expect(t.locator('.pk-toast-words > span')).toHaveText(MORE)
  await expect(t.locator('svg[data-icon="triInk"]')).toHaveCount(1)
  near((await box(t)).width, 380, 'toast width')
  await fontNote(page, 'Cover, font missing')

  await t.getByRole('button', { name: 'Show', exact: true }).click()
  await expect(fonts(page)).toBeVisible()
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(toast(page, LINE)).toHaveCount(0)

  await page.keyboard.press('Escape')
  await toWholeBook(page)
  await expect(coverCell(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('CV34 with missing photos: both toasts stand, the photos` above', async ({
  page,
}) => {
  await open(page, 'Book opens: photos missing, title font did not load')
  await expect(page.getByRole('alert')).toHaveCount(2)
  const photos = page.getByRole('alert').filter({ hasText: /not in/ })
  const font = toast(page, LINE)
  await expect(photos.getByRole('button', { name: 'Review' })).toBeVisible()
  await expect(font.getByRole('button', { name: 'Show' })).toBeVisible()
  const p = await box(photos)
  const f = await box(font)
  expect(p.y + p.height, 'the photos` toast above').toBeLessThanOrEqual(f.y)
})
