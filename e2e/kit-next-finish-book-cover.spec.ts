import type { Locator, Page } from '@playwright/test'
import { COVER } from '../uikit/src/sample/thailand.data'
import { photoSrc } from '../uikit/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Finish sheet, round 50 of rd-finish (Designer parity 2026-12-07, Musts M164 and M165).
// M164: the book on the sheet is the cover of the Studio's screen 13, drawn by rd-cover's CoverFace: the title in
// ink, 10.5 / 600 / 13.125, letter-spacing 1.68 px, at 275.5, 499.94; the photo the 640 px rendition.
// M165: an en dash between two digits is drawn the Studio way (kit.css `.k-nd`): 1.45× wide, 0.1em at each side;
// the check row `110 pages, within Generic's 20–120` is 217.69 wide, its dash 10.15. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const ROW = "110 pages, within Generic's 20–120"

test.use({ viewport: { width: 1440, height: 900 } })

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(sheet(page)).toBeVisible()
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

/** Every whole-px point of a w × h box, row by row. */
const grid = (w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) }))

/** A painted point that is dark: the ink's type, not the photo's foam or the paper. */
const dark = (p: number[] | undefined) =>
  p !== undefined && Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255) < 90

/** A painted point that is white: the title's type on the sample's cover. */
const white = (p: number[] | undefined) =>
  p !== undefined && Math.min(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0) > 200

// every scenario with the book's side: FS01 and one of each other page
const WITH_BOOK = [
  ['finish-sheet', 'At rest'],
  ['pdf-export', 'No problems'],
  ['in-app-publish', 'At rest'],
  ['static-export', 'No folder'],
] as const

for (const [slug, scenario] of WITH_BOOK)
  test(`M164 ${slug} / ${scenario}: the book is rd-cover's CoverFace, the cover of 13`, async ({
    page,
  }) => {
    await open(page, slug, scenario)
    const book = sheet(page).locator('.pk-finish-book-cover')
    await expectBox(book, { x: 250, y: 314.75, width: 300, height: 225 })
    const face = book.locator('.pk-cover')
    await expect(face).toHaveAttribute('data-design', 'A')
    await expect(face).toHaveAttribute('data-face', 'front')
    await expectBox(face, { x: 250, y: 314.75, width: 300, height: 225 })
    // the photo: the 640 px rendition of photo 07, all over the face, no stand-in
    const photo = face.locator('img')
    await expect(photo).toHaveCount(1)
    await expect(photo).toHaveJSProperty('complete', true)
    expect(await photo.getAttribute('src')).toBe(photoSrc(COVER, 640))
    expect(await photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(
      640,
    )
    await expectBox(photo, { x: 250, y: 314.75, width: 300, height: 225 })
    await expect(sheet(page).locator('img[src*="covers/"]')).toHaveCount(0)
    // the title: ink, 10.5 / 600 / 13.125, 1.68 px, uppercase, set low at 275.5, 499.94
    const title = face.locator('.pk-cover-title')
    await expect(title).toHaveText('Thailand, summer 2026')
    await expectBox(title, { x: 275.5, y: 499.94, height: 13.125 })
    expect(
      await css(title, [
        'color',
        'font-size',
        'font-weight',
        'line-height',
        'letter-spacing',
        'text-transform',
      ]),
    ).toEqual({
      // the sample's title is white (Designer Spec rd-demo-book 1.3)
      color: 'rgb(255, 255, 255)',
      'font-size': '10.5px',
      'font-weight': '600',
      'line-height': '13.125px',
      'letter-spacing': '1.68px',
      'text-transform': 'uppercase',
    })
    expect((await css(title, ['font-family']))['font-family']).toMatch(
      /^"Schibsted Grotesk"/,
    )
  })

// M292 (round 98): the book's side box takes the book's proportion at height 225, at most 300 wide, centred where
// the sample's 300 × 225 stands: A5 portrait 14.8 × 21 is 158.57 × 225, its cover face filling it.
test('M292 FS12: an A5 portrait book is 158.57 × 225, centred where the sample stands', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'A5 portrait')
  const width = (225 * 14.8) / 21
  const want = { x: 400 - width / 2, y: 314.75, width, height: 225 }
  const book = sheet(page).locator('.pk-finish-book-cover')
  await expectBox(book, want)
  await expectBox(book.locator('.pk-cover'), want)
  await expect(
    sheet(page).locator('.pk-finish-book-facts > :first-child'),
  ).toHaveText('14.8 × 21 cm')
})

test('M164 FS01: the title is painted in white over the photo', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'At rest')
  const face = sheet(page).locator('.pk-finish-book-cover .pk-cover')
  await expect(face.locator('img')).toHaveJSProperty('complete', true)
  // the title's line, 160 × 13 from its left edge: its capitals are white (the sample's cover, Designer Spec
  // rd-demo-book 1.3), over the photo's dark stand-in
  const pixels = await pixelsAt(face.locator('.pk-cover-title'), grid(160, 13))
  expect(pixels.filter(white).length).toBeGreaterThan(150)
})

for (const [slug, scenario] of [
  ['finish-sheet', 'At rest'],
  ['pdf-export', 'No problems'],
] as const)
  test(`M165 ${slug} / ${scenario}: the range's en dash is 1.45× wide with 0.1em each side`, async ({
    page,
  }) => {
    await open(page, slug, scenario)
    const row = sheet(page)
      .locator('.pk-out')
      .nth(0)
      .locator('.pk-finish-check li', { hasText: ROW })
    // the words read and copy unchanged
    await expect(row.locator('.pk-finish-check-t')).toHaveText(ROW)
    await expectBox(row.locator('.pk-finish-check-t'), { width: 217.69 })
    const dash = row.locator('.pk-nd')
    await expect(dash).toHaveCount(1)
    await expect(dash).toHaveText('–')
    await expectBox(dash, { width: 10.15 })
    expect(
      await css(dash, [
        'display',
        'transform',
        'margin-left',
        'margin-right',
        'font-size',
      ]),
    ).toEqual({
      display: 'inline-block',
      transform: 'matrix(1.45, 0, 0, 1, 0, 0)',
      'margin-left': '1.35px',
      'margin-right': '1.35px',
      'font-size': '13.5px',
    })
    // painted: the dash's dark stroke covers at least 6 of its 10.15 px
    const pixels = await pixelsAt(dash, grid(10, 18))
    const columns = new Set(
      pixels
        .map((p, i) => ({ p, x: i % 10 }))
        .filter(({ p }) => dark(p))
        .map(({ x }) => x),
    )
    expect(columns.size).toBeGreaterThanOrEqual(6)
  })
