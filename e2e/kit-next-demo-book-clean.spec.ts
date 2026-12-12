import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { BASE } from '../uikit/next/src/sample/thailand.data'

// Item B11 demo-book-clean (Designer Spec rd-demo-book 2, 5 check 8, 6): the series the sample book replaced leaves
// the kit whole; the components page and the credits read the sample; the Layouts sheet's Background sets the
// spread's ground, also on a spread with a ground of its own; Preview, the site's shelf and the Shelf screen wear the
// sample book (picture 91, its line, its credit).

const NEXT = '/uikit/next/'
const BOOK = 'Thailand, summer 2026'
const SLUG = 'thailand-summer-2026'
const LINE = 'Bangkok, Koh Samui, Ayutthaya and the north'
const COVER_FILE = /\/91-\d+\.webp$/

test.use({ viewport: { width: 1440, height: 900 } })

/* ───────── check 8: nothing left ───────── */

// the words are put together, so this file does not find itself
const SERIES = ['salt', 'water'].join('-')
const ISLAND = ['oa', 'hu'].join('')
const TEXT = /\.(tsx?|mjs|js|css|md|html|json|svg|txt)$/

/** Every file under `dir` (paths from the repo root). */
const filesIn = (dir: string): string[] =>
  readdirSync(resolve(dir), { recursive: true, encoding: 'utf8' }).map((f) =>
    join(dir, f),
  )

/** A line that names the series or the island: the series anywhere, the island as a word of its own (so the base64
 *  of the frozen archive's stylesheet, `…EOAhu2…`, is not a hit). */
const names = (line: string) => {
  const low = line.toLowerCase()
  return low.includes(SERIES) || low.split(/[^a-z]+/).includes(ISLAND)
}
/** A comment that cites the Studio's sources may keep the old name (Spec 5 check 8). */
const citesStudio = (line: string) =>
  /^\s*(\/\/|\/\*|\*)/.test(line) && line.includes('Studio')

test('check 8: no file and no line of the new kit or its specs names the series or the island', () => {
  const files = [
    ...filesIn('uikit/next/src'),
    ...filesIn('uikit/next/public'),
    ...readdirSync(resolve('e2e'))
      .filter((f) => f.startsWith('kit-next-'))
      .map((f) => join('e2e', f)),
  ]
  expect(files.length).toBeGreaterThan(500)
  const hits: string[] = files.filter((f) => f.toLowerCase().includes(SERIES))
  for (const f of files.filter((x) => TEXT.test(x))) {
    readFileSync(resolve(f), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (names(line) && !citesStudio(line))
          hits.push(`${f}:${String(i + 1)}`)
      })
  }
  expect(hits).toEqual([])
})

/* ───────── the components page and the credits ───────── */

test('the components page takes its photographs from the sample: tiles at 160 of 01, 03, 04, 07, 12, 15, 16', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/components`)
  const tiles = page.locator(
    '#card-photo-tiles img, #card-loading-empty img, #card-photo-bar img',
  )
  await expect(tiles.first()).toBeVisible()
  const srcs = await tiles.evaluateAll((els) =>
    els.map((e) => e.getAttribute('src') ?? ''),
  )
  expect(srcs.length).toBeGreaterThanOrEqual(10)
  const ALLOWED = ['01', '02', '03', '04', '07', '08', '11', '12', '15', '16']
  for (const src of srcs) {
    expect(src.startsWith(BASE), src).toBe(true)
    expect(ALLOWED, src).toContain(src.slice(BASE.length, BASE.length + 2))
  }
  // every picture arrived (the e2e stand-in of the host): none is drawn empty
  await expect
    .poll(() =>
      tiles.evaluateAll((els) =>
        els.every((e) => (e as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true)
})

test('#/credits: the sample book in place of the series, its cover 91, the line about the host', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/credits`)
  const photos = page.getByRole('region', {
    name: 'Photographs, from Wikimedia Commons',
  })
  const row = photos.getByRole('listitem').first()
  await expect(row.locator('.pk-li-name')).toHaveText(BOOK)
  await expect(row.locator('.pk-li-facts')).toHaveText(
    'the author, 91 photographs',
  )
  await expect(row.locator('.pk-cred-tail')).toHaveText(
    'Not licensed for reuse',
  )
  const cover = row.locator(`[data-book="${SLUG}"] img`).first()
  await expect(cover).toHaveAttribute('src', COVER_FILE)
  await expect(photos.getByRole('listitem')).toHaveCount(9)
  await expect(photos).toContainText(
    'The photographs of Thailand, summer 2026 are loaded from polka-demo-photos…workers.dev and are not in the repository.',
  )
})

/* ───────── the Layouts sheet's Background on a spread with its own ground ───────── */

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const paper = (page: Page) =>
  page.locator('.pk-demo-part .pk-ontable-paper').first()
const sheet = (page: Page) => page.locator('.pk-demo-part aside.pk-lsheet')

/** RGB of the paper at fractions of its box (one clipped screenshot). */
async function paint(loc: Locator, at: [number, number][]): Promise<string[]> {
  const b = await loc.boundingBox()
  if (!b) throw new Error('the paper is not on the table')
  const px = await pixelsAt(
    loc,
    at.map(([x, y]) => ({ x: x * b.width, y: y * b.height })),
  )
  return px.map((p) => `rgb(${p.slice(0, 3).join(', ')})`)
}

test('#/demo: Background Cream turns pages 7–8 (White of their own) cream; White brings their own White back', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/demo?scenario=Spread&still=1`)
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  await expect(paper(page)).toBeVisible()
  // on the right page, clear of 06 (x 0.6475–0.8525, y 0.09–0.91) and of the folio: two points of bare paper
  const BARE: [number, number][] = [
    [0.56, 0.5],
    [0.95, 0.5],
  ]
  expect(await paint(paper(page), BARE)).toEqual([
    'rgb(255, 255, 255)',
    'rgb(255, 255, 255)',
  ])

  await page
    .locator('.pk-demo-part .pk-spreadbar')
    .getByRole('button', { name: 'All layouts', exact: true })
    .click()
  await expect(sheet(page)).toBeVisible()
  const swatch = (c: string) =>
    sheet(page).getByRole('radio', { name: `Background ${c}` })
  // the spread's own ground is the pressed swatch
  await expect(swatch('#ffffff')).toHaveAttribute('aria-checked', 'true')
  await swatch('#f2ecdf').click()
  await expect(swatch('#f2ecdf')).toHaveAttribute('aria-checked', 'true')
  await expect
    .poll(() => paint(paper(page), BARE))
    .toEqual(['rgb(242, 236, 223)', 'rgb(242, 236, 223)'])

  await swatch('#ffffff').click()
  await expect
    .poll(() => paint(paper(page), BARE))
    .toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)'])
})

/* ───────── the pre-talk findings: the sample book's cover, line and credit ───────── */

/** The front cover's picture of the 3D book `book` (its colophon's credit is `creditOf`'s, unit-checked). */
const frontOf = (book: Locator) => book.locator('.ps-b3d-front-out img').first()

test('Preview: the 3D book wears picture 91 on its front', async ({ page }) => {
  await page.goto(`${NEXT}#/full/site-preview-mode?scenario=Preview`)
  const book = page.locator(`.ps-b3d[data-slug="${SLUG}"]`).first()
  await expect(book).toBeVisible()
  await expect(frontOf(book)).toHaveAttribute('src', COVER_FILE)
})

test('#/screen/shelf: the sample book in hand, its cover 91 drawn on top, its own line', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/screen/shelf`)
  const site = page.locator('.pk-site').first()
  await expect(site.locator('.ps-label-title')).toHaveText(BOOK)
  await expect(site.locator('.ps-label-note')).toHaveText(LINE)
  await expect(site.locator('.ps-count')).toContainText('9 books')
  const hand = site.locator(`.ps-b3d[data-slug="${SLUG}"]`).first()
  const cover = frontOf(hand)
  await expect(cover).toHaveAttribute('src', COVER_FILE)
  // painted at the middle of the front: picture 91 (its stand-in is its dominant `#181818`), not the cloth
  // (`#324249`) nor the room (the live screen stands under the head, so it is scrolled to first)
  await hand.scrollIntoViewIfNeeded()
  await expect
    .poll(async () => {
      const b = await cover.boundingBox()
      if (!b) return 255
      const [px] = await pixelsAt(cover, [{ x: b.width / 2, y: b.height / 2 }])
      return Math.max(...(px ?? [255]).slice(0, 3))
    })
    .toBeLessThanOrEqual(40)
})
