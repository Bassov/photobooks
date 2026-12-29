import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { photoOf } from '../uikit/src/sample/photos'

/* Round 74 of rd-cover (Designer parity p4 2026-12-08): M237 the cover's missing file is the file's, not the
   cover's. On the sample book (Designer Spec rd-demo-book 4, R2: the missing-files scenarios' `06.webp`) the cover's
   photo in these scenarios is 06, which also stands in a frame on pages 7–8: while missing, that frame is rd-book
   4.8's missing frame and its label reads `7–8` ▲ `1 missing`; the tray says `1 missing` and the review has one row,
   `cover`. The row's cross asks rd-book 4.9's question; `Remove photo` takes the tile out (91 → 90), empties the
   frame (`1 empty`) and bares the cover. `Relink 1 photo` brings it back on the cover and in the frame. */

const NEXT = '/uikit/'
const GROUND = [238, 240, 236]
const INK = [18, 19, 17]
const WHOLE = [
  'Whole book: cover photo missing',
  'Whole book: font missing, photo missing',
]
const COVER_SCREEN = 'File missing'
const ASK = 'Remove this photo from the book?'
const WHY =
  'It is in a frame on pages 7–8. That frame will be empty. The file is not in Thailand 2026.'
/** The tray's tiles: the sample book's 91 photographs, 90 once the missing one is taken out. */
const ALL = 91
const FILE = '06.webp'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const link = (page: Page, n: number) =>
  page.getByRole('button', { name: `${String(n)} missing`, exact: true })
const anyLink = (page: Page) =>
  page.locator('.pk-tray').getByRole('button', { name: /^\d+ missing$/ })
const review = (page: Page) =>
  page.getByRole('dialog', { name: 'Missing files' })
const rows = (page: Page) => review(page).locator('.pk-missrow')
/** The tray's strip: virtualized, it draws the tiles near its view and counts all of them in `aria-rowcount`. */
const strip = (page: Page) =>
  page.locator('.pk-tray').getByRole('grid', { name: 'Photo strip' })
const tileCount = (page: Page, n: number) =>
  expect(strip(page)).toHaveAttribute('aria-rowcount', String(n))
const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const cell = (page: Page, name: string | RegExp) =>
  book(page)
    .getByRole('list')
    .getByRole('listitem', { name, exact: typeof name === 'string' })
const missingSlot = (root: Locator) =>
  root.locator('.pk-slot[data-kind="missing"]')

/** A 7 × 7 grid of pixels inside `loc`, 2 px in from its edges. */
async function grid(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('no box')
  const points = Array.from({ length: 49 }, (_, i) => ({
    x: 2 + ((i % 7) / 6) * (b.width - 4),
    y: 2 + (Math.floor(i / 7) / 6) * (b.height - 4),
  }))
  return pixelsAt(loc, points)
}

const close = (got: readonly number[], want: readonly number[]) =>
  [0, 1, 2].every((k) => Math.abs((got[k] ?? -99) - (want[k] ?? 0)) <= 14)

/** The missing frame paints no photo: every pixel of the grid is its ground or its triangle's ink. */
async function paintsNoPhoto(slot: Locator) {
  await expect(slot).toBeVisible()
  const px = await grid(slot)
  const photo = px.filter((p) => !close(p, GROUND) && !close(p, INK))
  expect(
    photo.length,
    `photo pixels in the missing frame: ${String(photo)}`,
  ).toBe(0)
}

/** Photo 06 (the relinked file) is painted: most of the grid is off the missing frame's ground and is 06's picture
 *  (its e2e stand-in: the dominant colour; the stand-in's corner lies within `close` of it). */
async function paintsPhoto(loc: Locator) {
  await expect(loc).toBeVisible()
  const px = await grid(loc)
  const off = px.filter((p) => !close(p, GROUND))
  const six = [1, 3, 5].map((i) =>
    parseInt(photoOf('06').dominant.slice(i, i + 2), 16),
  )
  const picture = px.filter((p) => close(p, six))
  expect(off.length, 'pixels off the missing ground').toBeGreaterThan(30)
  expect(picture.length, `06's pixels: ${JSON.stringify(px)}`).toBeGreaterThan(
    30,
  )
}

/** While missing: the 7–8 frame is the missing frame, painted; its label `7–8` ▲ `1 missing`, no empty frame. */
async function frameMissing(page: Page) {
  const c = cell(page, 'Pages 7–8, 1 missing')
  await expect(c).toBeVisible()
  await paintsNoPhoto(missingSlot(c))
  const label = c.locator('.pk-fp-label')
  await expect(label.locator('.pk-fp-notes > span').first()).toHaveText('7–8')
  await expect(label.locator('.pk-fp-warn')).toHaveText('1 missing')
  await expect(label.locator('.pk-fp-warn svg')).toHaveCount(1)
  await expect(label).not.toContainText('empty')
}

/** The tray says `1 missing` and the review lists one row: the file, `cover`. */
async function oneCoverRow(page: Page) {
  await expect(anyLink(page)).toHaveCount(1)
  await link(page, 1).click()
  await expect(review(page)).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).locator('.pk-leftout-file')).toHaveText(FILE)
  await expect(rows(page).locator('.pk-missrow-where')).toHaveText('cover')
  return (await rows(page).locator('.pk-leftout-file').textContent()) ?? ''
}

/** The row's cross asks rd-book 4.9's question; `Remove photo` takes the photo out of the book. */
async function removeByCross(page: Page, file: string) {
  await review(page)
    .getByRole('button', { name: `Remove ${file} from the book` })
    .click()
  const ask = page.getByRole('alertdialog')
  await expect(ask).toContainText(ASK)
  await expect(ask).toContainText(WHY)
  await tileCount(page, ALL)
  await ask.getByRole('button', { name: 'Remove photo' }).click()
  await expect(ask).toHaveCount(0)
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: '1 photo removed from the book' }),
  ).toBeVisible()
  await tileCount(page, ALL - 1)
  await expect(review(page)).toHaveCount(0)
  await expect(anyLink(page)).toHaveCount(0)
}

/** `Look in another folder…` finds the file; `Relink 1 photo` brings it back. */
async function relink(page: Page) {
  await review(page)
    .getByRole('button', { name: 'Look in another folder…' })
    .click()
  const r = review(page).getByRole('button', { name: 'Relink 1 photo' })
  await expect(r).toBeVisible({ timeout: 5000 })
  await r.click()
  await expect(
    page.getByRole('status').filter({ hasText: '1 photo relinked' }),
  ).toBeVisible()
  await expect(anyLink(page)).toHaveCount(0)
}

const coverCell = (page: Page) => cell(page, /^Cover/)
const front = (page: Page) => page.locator('.pk-cover.pk-face-front').first()
const toWholeBook = (page: Page) =>
  page.getByRole('button', { name: 'Whole book', exact: true }).click()

/** In the whole book after the cover's file was removed: frame 7–8 empty, no missing slot or link, 90 tiles. */
async function frameEmptied(page: Page) {
  const c = cell(page, 'Pages 7–8, 1 empty')
  await expect(c).toBeVisible()
  await expect(missingSlot(book(page))).toHaveCount(0)
  await expect(c.locator('.pk-fp-label')).toContainText('1 empty')
  await expect(anyLink(page)).toHaveCount(0)
  await tileCount(page, ALL - 1)
}

for (const scenario of WHOLE) {
  test(`M237: \`${scenario}\` — the 7–8 frame is missing too; the cross asks, Remove photo empties it`, async ({
    page,
  }) => {
    await open(page, scenario)
    await frameMissing(page)
    await tileCount(page, ALL)
    const file = await oneCoverRow(page)
    await removeByCross(page, file)
    // the frame is empty, the cover bare
    const c = cell(page, 'Pages 7–8, 1 empty')
    await expect(c).toBeVisible()
    await expect(missingSlot(c)).toHaveCount(0)
    await expect(c.locator('.pk-fp-label')).toContainText('1 empty')
    await expect(coverCell(page)).toHaveAttribute('aria-label', /no photo/)
    await expect(
      coverCell(page).locator('.pk-cover.pk-face-front'),
    ).toHaveAttribute('data-photo', 'none')
    // the cover every screen shares carries the removal: the Cover screen is bare, its tray 90 tiles (M237)
    await coverCell(page).click()
    await expect(front(page)).toHaveAttribute('data-photo', 'none')
    await tileCount(page, ALL - 1)
    await expect(anyLink(page)).toHaveCount(0)
  })

  test(`M237: \`${scenario}\` — Relink brings the photo back on the cover and in the frame`, async ({
    page,
  }) => {
    await open(page, scenario)
    await oneCoverRow(page)
    await relink(page)
    const c = cell(page, 'Pages 7–8')
    await expect(c).toBeVisible()
    await expect(missingSlot(book(page))).toHaveCount(0)
    await paintsPhoto(
      c.locator('.pk-slot').filter({ has: page.locator('img[src*="/06-"]') }),
    )
    const front = coverCell(page).locator('.pk-cover.pk-face-front')
    await expect(front).not.toHaveAttribute('data-photo', /.+/)
    await expect(coverCell(page).locator('.pk-cover-miss')).toHaveCount(0)
    await paintsPhoto(front)
  })
}

test('M237: `File missing` (Cover screen) — one `cover` row; the cross asks; Remove photo: 90 tiles, cover bare', async ({
  page,
}) => {
  await open(page, COVER_SCREEN)
  await tileCount(page, ALL)
  const file = await oneCoverRow(page)
  await removeByCross(page, file)
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  // the whole book follows the Cover screen: the file is out of the book, its frame empty (M237)
  await toWholeBook(page)
  await frameEmptied(page)
  await expect(coverCell(page)).toHaveAttribute('aria-label', /no photo/)
})

test('M237: `File missing` (Cover screen) — the whole book shows the 7–8 frame missing; Relink on the Cover brings the photo back', async ({
  page,
}) => {
  await open(page, COVER_SCREEN)
  // the Cover's missing file is missing in the whole book's frame too
  await toWholeBook(page)
  await frameMissing(page)
  await expect(link(page, 1)).toBeVisible()
  // back on the Cover screen (its cell), relinked there
  await coverCell(page).click()
  await expect(book(page)).toHaveCount(0)
  await oneCoverRow(page)
  await relink(page)
  await expect(front(page)).not.toHaveAttribute('data-photo', /.+/)
  await expect(page.locator('.pk-cover-miss')).toHaveCount(0)
  await paintsPhoto(front(page))
  // relinked on the Cover screen, the photo is back in the whole book's 7–8 frame too (M237)
  await toWholeBook(page)
  const c = cell(page, 'Pages 7–8')
  await expect(c).toBeVisible()
  await expect(missingSlot(book(page))).toHaveCount(0)
  await expect(anyLink(page)).toHaveCount(0)
  await tileCount(page, ALL)
  await paintsPhoto(
    c.locator('.pk-slot').filter({ has: page.locator('img[src*="/06-"]') }),
  )
})
