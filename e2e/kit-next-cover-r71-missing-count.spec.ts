import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

/* Round 71 of rd-cover (Designer parity p3 2026-12-08): M232 the cover's missing file is among the book's missing
   files (rd-cover 4.2, rd-cover-3 4.1, rd-book 4.8): the tray's line carries `1 missing` with the cover counted,
   and the review lists the cover's file as a row with `cover` where `pages 1–2` stands (11.5 `--ink-2`). */

const NEXT = '/uikit/next/'
const INK_2 = 'rgb(91, 95, 89)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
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

/** The link is on top at its centre and its words paint dark pixels across its middle line. */
async function painted(l: Locator) {
  await expect(l).toBeVisible()
  const top = await l.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })
  expect(top, 'the link is the topmost element at its centre').toBe(true)
  const b = await l.boundingBox()
  if (b === null) throw new Error('no box')
  const points = Array.from({ length: Math.floor(b.width) - 2 }, (_, i) => ({
    x: i + 1,
    y: b.height / 2,
  }))
  const px = await pixelsAt(l, points)
  const dark = px.filter(
    (p) => Math.min(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255) < 140,
  )
  expect(dark.length, 'ink pixels of the link words').toBeGreaterThan(4)
}

/** The review's cover row: its file, and `cover` in the pages' place at 11.5 `--ink-2`. */
async function coverRow(page: Page) {
  const row = rows(page).filter({
    has: page.locator('.pk-missrow-where', { hasText: /^cover$/ }),
  })
  await expect(row).toHaveCount(1)
  await expect(row.locator('.pk-leftout-file')).toHaveText(/^IMG_\d+\.jpg$/)
  const where = row.locator('.pk-missrow-where')
  await expect(where).toBeVisible()
  const style = await where.evaluate((el) => {
    const s = getComputedStyle(el)
    return { size: parseFloat(s.fontSize), color: s.color }
  })
  expect(Math.abs(style.size - 11.5)).toBeLessThanOrEqual(0.1)
  expect(style.color).toBe(INK_2)
  return row
}

test('M232: `Whole book: cover photo missing` — the tray line shows `1 missing`, painted; the review lists `cover`', async ({
  page,
}) => {
  await open(page, 'cover-editor', 'Whole book: cover photo missing')
  const l = link(page, 1)
  await painted(l)
  await l.click()
  await expect(review(page)).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  await coverRow(page)
})

test('M232: `Whole book: font missing, photo missing` and `File missing` count the cover', async ({
  page,
}) => {
  for (const scenario of [
    'Whole book: font missing, photo missing',
    'File missing',
  ]) {
    await open(page, 'cover-editor', scenario)
    const l = link(page, 1)
    await painted(l)
    await l.click()
    await expect(review(page), scenario).toBeVisible()
    await coverRow(page)
  }
})

test('M232: no regression — without a missing cover file the count is the frames’ as before', async ({
  page,
}) => {
  // a cover with no photo has no missing file: no link
  await open(page, 'cover-editor', 'Whole book: cover with no photo')
  await expect(page.locator('.pk-tray')).toBeVisible()
  await expect(anyLink(page)).toHaveCount(0)
  // frames' files only: the count as before (MF01: two)
  await open(page, 'missing-files', 'Book opens, two files gone')
  await expect(link(page, 2)).toBeVisible()
  await expect(anyLink(page)).toHaveCount(1)
})

test('M232: removing the cover row bares the cover and the link leaves the tray', async ({
  page,
}) => {
  await open(page, 'cover-editor', 'File missing')
  await link(page, 1).click()
  const row = await coverRow(page)
  await row.getByRole('button', { name: /^Remove .* from the book$/ }).click()
  // M237 (round 74): the cover's photo also stands in a frame on pages 7–8, so the cross asks B15's question first
  // (hand-off 4.9); confirmed, the plain toast; the review and its link leave the tray
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove photo' })
    .click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(
    page.getByRole('status').filter({ hasText: /removed/ }),
  ).toBeVisible()
  await expect(review(page)).toHaveCount(0)
  await expect(anyLink(page)).toHaveCount(0)
  // the cover is bare: its photo's place has no missing mark
  await expect(page.locator('.pk-cover-miss')).toHaveCount(0)
})
