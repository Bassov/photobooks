import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt, topAt } from './fixtures/paintProbe'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// A book whose added title font did not load (redesign stage rd-cover, item C19): Designer spec rd-cover-1 3
// (`FontButton` `wrong`, the unloaded row, the foot), 4.9.5, 4.9.6, 6 C19: CV31–CV33; hand-off rd-cover-1 4.5 (the
// words, mending). Sizes ≤ 0.5 px.

const NEXT = '/uikit/'
const SAMPLE = 'uikit/public/fonts/sample/Lato-Regular.ttf'
const ZIP = {
  name: 'Lato.zip',
  mimeType: 'application/zip',
  buffer: Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.alloc(60),
  ]),
}

const UNTIL =
  'The title is set in Schibsted Grotesk until the file is added again.'
const GONE = 'Lato-Regular.ttf was not found.'
const UNREAD = 'Lato-Regular.ttf could not be read.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const list = (page: Page) => page.locator('.pk-fontlist')
const fonts = (page: Page) => page.getByRole('listbox', { name: 'Fonts' })
const row = (page: Page, name: string) =>
  fonts(page).getByRole('option', { name, exact: true })
const lato = (page: Page) => row(page, 'Lato')
const mark = (page: Page) => lato(page).locator('.pk-fontlist-lost')
/** The triangle's tooltip: pointer-only (the triangle is hidden from assistive technology, the row is described by
 *  the foot), portalled outside the open list's modal layer, so not in the accessibility tree. */
const rowTip = (page: Page) => page.locator('.pk-tip')
const tick = (r: Locator) => r.locator('.pk-list-tick')
const addRow = (page: Page) => list(page).locator('.pk-fontlist-add')
const foot = (page: Page) => list(page).locator('.pk-fontlist-warn > *')
const face = (page: Page, which: 'spine' | 'front') =>
  page.locator(`.pk-coverset-face[data-face="${which}"]`)
const title = (page: Page) => face(page, 'front').locator('.pk-cover-title')
const spineText = (page: Page) =>
  face(page, 'spine').locator('.pk-coverset-spinetext')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const family = async (loc: Locator) =>
  (await css(loc, 'font-family')).split(',')[0]?.trim().replaceAll('"', '')

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** A `box-shadow` as the page computes it for `value`. */
const shadow = (page: Page, value: string) =>
  page.evaluate((v) => {
    const el = document.body.appendChild(document.createElement('i'))
    el.style.boxShadow = v
    const c = getComputedStyle(el).boxShadow
    el.remove()
    return c
  }, value)

const INK_EDGE = 'inset 0 0 0 1.5px var(--ink)'
const REST_EDGE = 'inset 0 0 0 1px var(--edge)'

/** The list 240 wide, as tall as `height`, its bottom 10 px above the bar (728). */
async function standsOnBar(page: Page, height: number) {
  const l = await box(list(page))
  const b = await box(bar(page))
  near(l.width, 240, 'list width')
  near(l.height, height, 'list height')
  near(l.y + l.height, b.y - 10, 'list bottom above the bar')
  near(l.y + l.height, 728, 'list bottom')
}

/** The wrong button: 168 × 32, inset 1.5 px ink, the name, triangle 14 at 128, caret 11 at 148. */
async function buttonWrong(page: Page) {
  const btn = fontButton(page)
  await expect(btn).toHaveAccessibleName('Title font: Lato, did not load')
  expect(await css(btn, 'box-shadow')).toBe(await shadow(page, INK_EDGE))
  const b = await box(btn)
  near(b.width, 168, 'button width')
  near(b.height, 32, 'button height')
  const tri = await box(btn.locator('svg[data-icon="tri"]'))
  const caret = await box(btn.locator('svg[data-icon="down"]'))
  near(tri.x - b.x, 128, 'button triangle left')
  near(tri.width, 14, 'button triangle width')
  near(tri.height, 14, 'button triangle height')
  near(caret.x - b.x, 148, 'caret left')
  near(caret.width, 11, 'caret width')
  await expect(btn.locator('span').first()).toHaveText('Lato')
  expect(await css(btn, 'font-weight')).toBe('500')
  expect(await css(btn, 'font-size')).toBe('14px')
}

/** The button at rest: the title's font named plainly, no triangle, the 1 px edge when closed. */
async function buttonAtRest(page: Page, name: string) {
  const btn = fontButton(page)
  await expect(btn).toHaveAccessibleName(`Title font: ${name}`)
  await expect(btn.locator('svg[data-icon="tri"]')).toHaveCount(0)
  await expect(btn).not.toHaveAttribute('data-wrong', /.*/)
}

/** The unloaded row: the interface face, 17 px, 500; the triangle 13 at `at` px from the row's left. */
async function rowUnloaded(page: Page, at: number) {
  const r = lato(page)
  expect(await css(r, 'font-family')).toBe(
    await css(addRow(page), 'font-family'),
  )
  expect(await css(r, 'font-size')).toBe('17px')
  expect(await css(r, 'font-weight')).toBe('500')
  const rb = await box(r)
  const t = await box(mark(page).locator('svg'))
  near(t.x - rb.x, at, 'row triangle left')
  near(t.width, 13, 'row triangle width')
  near(t.height, 13, 'row triangle height')
  await expect(mark(page)).toHaveAttribute('aria-hidden', 'true')
}

/** The standing foot: a note with the words, 86 tall; the list 467, its bottom at 728; the title's row described. */
async function footSays(page: Page, lead: string) {
  const note = list(page).getByRole('note')
  await expect(note).toHaveText(`${lead} ${UNTIL}`)
  await expect(note.locator('b')).toHaveText(lead)
  expect(await css(note.locator('b'), 'font-weight')).toBe('600')
  const n = await box(note)
  near(n.width, 224, 'foot width')
  near(n.height, 86, 'foot height')
  await standsOnBar(page, 467)
  const id = await note.getAttribute('id')
  expect(id).toBeTruthy()
  expect(await lato(page).getAttribute('aria-describedby')).toBe(id)
  await expect(list(page).getByRole('alert')).toHaveCount(0)
}

/** The title and the spine in the first built-in face at the design's weight. */
async function titleFallsBack(page: Page) {
  for (const [loc, what] of [
    [title(page), 'title'],
    [spineText(page), 'spine'],
  ] as const) {
    expect(await family(loc), `${what} family`).toBe('Schibsted Grotesk')
    expect(await css(loc, 'font-weight'), `${what} weight`).toBe('600')
    expect(await css(loc, 'font-style'), `${what} style`).toBe('normal')
  }
}

test('CV31: the wrong button closed and open, the unloaded row with triangle and tick, the foot, the title in Schibsted Grotesk 600', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  await expect(list(page)).toBeVisible()
  await buttonWrong(page)
  await rowUnloaded(page, 182)
  const rb = await box(lato(page))
  near((await box(tick(lato(page)))).x - rb.x, 205, 'tick left')
  await expect(lato(page)).toHaveAttribute('aria-selected', 'true')
  await footSays(page, GONE)
  await titleFallsBack(page)
  // nothing is fetched for a font whose file did not load
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .some((e) => e.name.includes('Lato-Regular.ttf')),
    ),
  ).toBe(false)

  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await buttonWrong(page)
  // hover does not take the ink edge away
  await fontButton(page).hover()
  expect(await css(fontButton(page), 'box-shadow')).toBe(
    await shadow(page, INK_EDGE),
  )
})

test('CV31: the triangle`s tooltip is the first sentence, above it, after the pointer stays', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  await page.mouse.move(0, 0)
  await mark(page).hover()
  const tip = rowTip(page)
  await expect(tip).toHaveText(GONE)
  const t = await box(tip)
  const m = await box(mark(page))
  expect(t.y + t.height, 'tooltip above the triangle').toBeLessThan(m.y)
  near(t.x + t.width / 2, m.x + m.width / 2, 'tooltip centred on the triangle')
  await page.mouse.move(0, 0)
  await expect(tip).toHaveCount(0)
})

test('CV31 by paint: the row`s triangle is drawn on top in ink', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  const tri = mark(page).locator('svg')
  await expect(tri).toBeVisible()
  const top = await tri.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(
      r.x + r.width / 2,
      r.y + r.height * 0.7,
    )
    return hit !== null && (el.contains(hit) || el.parentElement?.contains(hit))
  })
  expect(top, 'the triangle is topmost').toBe(true)
  expect((await topAt(tri)).length).toBeGreaterThan(0)
  const pts = Array.from({ length: 13 * 13 }, (_, i) => ({
    x: i % 13,
    y: Math.floor(i / 13),
  }))
  const lum = (await pixelsAt(tri, pts)).map(
    ([r = 0, g = 0, b = 0]) => (r + g + b) / 3,
  )
  expect(Math.min(...lum), 'ink in the triangle').toBeLessThan(90)
  expect(
    lum.filter((v) => v < 90).length,
    'more than a speck of ink',
  ).toBeGreaterThan(8)
})

test('CV32: the file cannot be read: the second sentence', async ({ page }) => {
  await open(page, 'Font did not load: the file cannot be read')
  await buttonWrong(page)
  await rowUnloaded(page, 182)
  await footSays(page, UNREAD)
  await titleFallsBack(page)
  await page.mouse.move(0, 0)
  await mark(page).hover()
  await expect(rowTip(page)).toHaveText(UNREAD)
})

test('CV33: an unloaded font the title does not use: the triangle where the tick stands, no tick, button at rest, no foot', async ({
  page,
}) => {
  await open(page, "Unloaded font that is not the title's")
  await rowUnloaded(page, 205)
  await expect(tick(lato(page))).toHaveCount(0)
  await expect(lato(page)).toHaveAttribute('aria-selected', 'false')
  await expect(foot(page)).toHaveCount(0)
  await expect(lato(page)).not.toHaveAttribute('aria-describedby', /.*/)
  await standsOnBar(page, 375)
  await buttonAtRest(page, 'Schibsted Grotesk')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  expect(await css(fontButton(page), 'box-shadow')).toBe(
    await shadow(page, REST_EDGE),
  )
})

test('mending: the sample added makes the row whole, the title set in Lato, every mark gone', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  const chooser = page.waitForEvent('filechooser')
  await addRow(page).click()
  await (await chooser).setFiles(SAMPLE)
  await expect(mark(page)).toHaveCount(0)
  await expect(lato(page)).toBeFocused()
  await expect(lato(page)).toHaveAttribute('aria-selected', 'true')
  expect(await family(lato(page))).toMatch(/^pk-added-\d+$/)
  // one row, not a second Lato
  await expect(row(page, 'Lato')).toHaveCount(1)
  await expect(foot(page)).toHaveCount(0)
  await standsOnBar(page, 375)
  await buttonAtRest(page, 'Lato')
  expect(await family(title(page))).toMatch(/^pk-added-\d+$/)
  expect(await family(spineText(page))).toMatch(/^pk-added-\d+$/)
  expect(await css(title(page), 'font-weight')).toBe('400')
  expect(
    await page.evaluate(() =>
      [...document.fonts].some(
        (f) => f.family.startsWith('pk-added-') && f.status === 'loaded',
      ),
    ),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  expect(await css(fontButton(page), 'box-shadow')).toBe(
    await shadow(page, REST_EDGE),
  )
})

test('another font picked: button at rest, no foot, the row keeps its triangle without tick', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  await row(page, 'Newsreader').click()
  await expect(list(page)).toHaveCount(0)
  await buttonAtRest(page, 'Newsreader')
  expect(await css(fontButton(page), 'box-shadow')).toBe(
    await shadow(page, REST_EDGE),
  )
  expect(await family(title(page))).toBe('Newsreader')
  await fontButton(page).click()
  await expect(list(page)).toBeVisible()
  await expect(foot(page)).toHaveCount(0)
  await rowUnloaded(page, 205)
  await expect(tick(lato(page))).toHaveCount(0)
  await expect(tick(row(page, 'Newsreader'))).toHaveCount(1)
  await standsOnBar(page, 375)
})

test('a refused file`s warning takes the standing foot`s place until the list closes', async ({
  page,
}) => {
  await open(page, 'Font did not load')
  const chooser = page.waitForEvent('filechooser')
  await addRow(page).click()
  await (await chooser).setFiles([ZIP])
  const alert = list(page).getByRole('alert')
  await expect(alert).toHaveText(
    'Lato.zip is a zip archive. Unzip it and add a .ttf or .otf file from inside.',
  )
  await expect(list(page).getByRole('note')).toHaveCount(0)
  await expect(foot(page)).toHaveCount(1)
  await standsOnBar(page, 375 + 68.5 + 6)
  await buttonWrong(page)
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await fontButton(page).click()
  await expect(list(page)).toBeVisible()
  await expect(list(page).getByRole('alert')).toHaveCount(0)
  await footSays(page, GONE)
})
