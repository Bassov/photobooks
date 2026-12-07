import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Round 61 of the redesign stage rd-foundation (parity p3 2026-12-07, Must M197): the Components
// cards draw the Studio's wide dash between two digits (kit.js `ranges()`, `.k-nd`: 1.45× wide,
// 0.1em each side) through `ui/NumRange`, as the frame does. Dash boxes 8.7 at 11.5–12 px type and
// 10.15 at 13 px (±0.3); text widths within 0.5 of the mock-ups (Studio 19, 19b, 21, 22).

const NEXT = '/uikit/next/'
/** A pixel of the glyph: this far off the background on some channel (ink on paper, on-ink on the toast). */
const INKED = 40

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page) {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('.pk-kit')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
}

async function box(loc: Locator) {
  await loc.scrollIntoViewIfNeeded()
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string, tol = 0.5) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(tol)
}

/** The width of the text the element holds (its glyphs, not its padding). */
const textWidth = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect().width
  })

/** The text has one wide dash of the given box width. */
async function expectDash(text: Locator, want: string, dashWidth: number) {
  await expect(text).toHaveText(want)
  const dash = text.locator('.pk-nd')
  await expect(dash).toHaveCount(1)
  await expect(dash).toHaveText('–')
  near((await box(dash)).width, dashWidth, `dash of "${want}"`, 0.3)
  return dash
}

/** The painted width of the dash in px: each column of its box counts by its strongest pixel's distance
 *  from the background (the box's top-left pixel), against the strongest in the box; an anti-aliased
 *  edge column counts in part. */
async function inkWidth(dash: Locator) {
  const d = await box(dash)
  // whole columns only: a part column past the box picks up the next digit
  const w = Math.floor(d.width)
  const h = Math.floor(d.height)
  const points = Array.from({ length: w * h }, (_, i) => ({
    x: (i % w) + 0.5,
    y: Math.floor(i / w) + 0.5,
  }))
  const px = await pixelsAt(dash, points)
  const bg = (px[0] ?? []).slice(0, 3)
  const off = points.map((_, i) =>
    Math.max(
      ...(px[i] ?? []).slice(0, 3).map((c, k) => Math.abs(c - (bg[k] ?? c))),
    ),
  )
  const peak = Math.max(...off)
  expect(peak, 'the dash is painted').toBeGreaterThan(INKED)
  const columns = Array.from({ length: w }, (_, x) =>
    Math.max(...off.filter((_, i) => i % w === x)),
  )
  return columns.reduce((sum, c) => sum + c / peak, 0)
}

test('M197: the Toolbars pager 7–8 / 26 draws the wide dash, text 46.38', async ({
  page,
}) => {
  await open(page)
  const labels = page.locator('#card-toolbars .pk-pager-label')
  await expect(labels).toHaveCount(2)
  for (const label of await labels.all()) {
    const dash = await expectDash(label, '7–8 / 26', 8.7)
    near(await textWidth(label), 46.38, 'pager text')
    // paint: the wide glyph inks 6–6.7 px at 12 px type, the plain one ~4.4 (6.4 / 1.45)
    expect(await inkWidth(dash), 'inked dash width').toBeGreaterThanOrEqual(5.4)
  }
})

test('M197: the Lists facts 20–120 draw the wide dash, text 207.28', async ({
  page,
}) => {
  await open(page)
  const facts = page
    .locator('#card-lists .pk-li-facts')
    .filter({ hasText: '20–120' })
  await expectDash(facts, 'Bleed 3 mm, safe 5 mm, 20–120 pages', 8.7)
  near(await textWidth(facts), 207.28, 'facts text')
})

test('M197: the toast Pages 9–10 deleted draws the wide dash, text 122.59, toast 203.59', async ({
  page,
}) => {
  await open(page)
  const toast = page
    .locator('#card-toasts-stacked .pk-toasts[data-static] .pk-toast')
    .filter({ hasText: 'Pages 9–10 deleted' })
  const words = toast.locator(':scope > span').first()
  const dash = await expectDash(words, 'Pages 9–10 deleted', 10.15)
  near(await textWidth(words), 122.59, 'toast text')
  near((await box(toast)).width, 203.59, 'toast')
  // paint: the wide glyph lights ~7.3 px at 13 px type, the plain one ~5 (7.3 / 1.45)
  expect(await inkWidth(dash), 'lit dash width').toBeGreaterThanOrEqual(6.2)
})

test('M197: the menu heading Master of pages 7–8 draws the wide dash, text 111.28', async ({
  page,
}) => {
  await open(page)
  const head = page
    .locator('#card-menus .pk-menu')
    .filter({ has: page.locator('.pk-mi', { hasText: 'A Default' }) })
    .first()
    .locator('.pk-mh')
  await expectDash(head, 'Master of pages 7–8', 8.7)
  near(await textWidth(head), 111.28, 'heading text')
})

test('M197: the menu button Pages 60–61 and its rows draw the wide dash', async ({
  page,
}) => {
  await open(page)
  // the names stay the plain string (the inline-block dash would read "Pages 60 – 61")
  const trigger = page.getByRole('button', {
    name: 'Pages 60–61',
    exact: true,
  })
  await expectDash(trigger, 'Pages 60–61', 10.15)
  await trigger.click()
  const row = page
    .getByRole('menu', { name: 'Pages 60–61', exact: true })
    .getByRole('menuitemradio', { name: 'Pages 60–61', exact: true })
  await expect(row).toBeVisible()
  await expect(row).toHaveAttribute('aria-checked', 'true')
  await expectDash(row.locator('.pk-mi-label'), 'Pages 60–61', 10.15)
})

test('M197: texts without a digit range keep the same DOM text, no wide dash', async ({
  page,
}) => {
  await open(page)
  const facts = page
    .locator('#card-lists .pk-li')
    .filter({ hasText: 'Generic copy' })
    .locator('.pk-li-facts')
  const factsHtml = await facts.evaluate((el) => [el.innerHTML, el.textContent])
  expect(factsHtml[0]).toBe(factsHtml[1])
  const label = page
    .locator('#card-menus .pk-mi', { hasText: 'A Default' })
    .first()
    .locator('.pk-mi-label')
  expect(await label.evaluate((el) => el.innerHTML)).toBe('A Default')
  await expect(page.locator('#card-lists .pk-li-name .pk-nd')).toHaveCount(0)
})
