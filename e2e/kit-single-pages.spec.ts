import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The kit's single sample on the table (KS2): Designer Spec rd-prod-w2-1 §2, §3.3–3.5 and §5's KS2 row (S1–S3), S2
// as corrected by rd-prod-w2-2 §2 (the pressed thumb is `One per page`, the second `Full bleed`). Page
// `#/full/single-pages`, 1440 × 900; the Studio's measures (`81`, `81b`, out-measure.json), sizes ≤ 0.5 px.
// The Layouts sheet on a single page (KS6): rd-prod-w2-2 §3–§6, §7's S14–S22 (scenarios 12–20).

const SLUG = 'single-pages'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const paper = (page: Page) => page.locator('.pk-ontable-paper')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const pagerBtn = (page: Page, k: 0 | 1) =>
  bar(page).locator('.pk-pager-btn').nth(k)
const picker = (page: Page) =>
  bar(page).getByRole('radiogroup', { name: 'Layouts for this page' })

/** The middle of a box on x. */
const midX = (b: { x: number; width: number }) => b.x + b.width / 2

test('S1 Page 1: the right half of the spread’s box, the bar centred, Previous off, no picker, Shuffle off', async ({
  page,
}) => {
  await open(page, 'Page 1')
  // the spread's box is 1384 × 519 at 28, 133; page 1 is its right half
  await expectBox(paper(page), { x: 720, y: 133, width: 692, height: 519 })
  expect(midX(await box(bar(page)))).toBeCloseTo(720, 0)
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('1 / 110')
  expect(await css(pagerBtn(page, 0), 'opacity')).toBe('0.28')
  expect(await css(pagerBtn(page, 1), 'opacity')).toBe('1')
  await expect(bar(page).getByRole('radiogroup')).toHaveCount(0)
  await expect(
    bar(page).getByRole('button', { name: 'Shuffle' }),
  ).toHaveAttribute('aria-disabled', 'true')
  // the paper draws page 1 only: the title spread's right-hand page, its title, the fold's shade on its left edge
  await expect(paper(page)).toContainText('Thailand,')
  const gutter = await box(paper(page).locator('.pk-spread-gutter'))
  expect(gutter.x + gutter.width).toBeGreaterThan(720)
  expect(gutter.x).toBeLessThan(720)
  // nothing of the paper in the other half: the table shows there
  const left = await page.evaluate(() =>
    document
      .elementsFromPoint(374, 392)
      .some((el) => el.closest('.pk-ontable-paper') !== null),
  )
  expect(left).toBe(false)
})

test('S2 Last page, photo selected: the left half, the photo inside the margins, its bar, two page thumbs, Next off', async ({
  page,
}) => {
  await open(page, 'Last page, photo selected')
  await expectBox(paper(page), { x: 28, y: 133, width: 692, height: 519 })
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('110 / 110')
  expect(midX(await box(bar(page)))).toBeCloseTo(720, 0)
  // One per page: 18, 18, 241 × 174 mm of the 280 × 210 page
  const photo = page.locator('.pk-pif')
  await expect(photo).toBeVisible()
  await expectBox(photo, {
    x: 72.48,
    y: 177.47,
    width: 595.61,
    height: 430.02,
  })
  const p = await box(photo)
  const pbar = page.locator('.pk-pbar')
  await expectBox(pbar, { width: 366, height: 36 })
  const b = await box(pbar)
  expect(
    Math.abs(p.y + p.height - (b.y + b.height) - 9.97),
  ).toBeLessThanOrEqual(0.5)
  expect(Math.abs(midX(b) - midX(p))).toBeLessThanOrEqual(0.5)
  // the bar's two page thumbs, 43 × 32, 8 apart, `One per page` pressed
  await expect(picker(page)).toBeVisible()
  const thumbs = picker(page).getByRole('radio')
  await expect(thumbs).toHaveCount(2)
  await expect(thumbs.nth(0)).toHaveAccessibleName('One per page')
  await expect(thumbs.nth(1)).toHaveAccessibleName('Full bleed')
  await expect(thumbs.nth(0)).toBeChecked()
  await expect(thumbs.nth(1)).not.toBeChecked()
  const t0 = await box(thumbs.nth(0))
  const t1 = await box(thumbs.nth(1))
  for (const t of [t0, t1]) {
    expect(Math.abs(t.width - 43)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(t.height - 32)).toBeLessThanOrEqual(0.5)
  }
  expect(Math.abs(t1.x - (t0.x + t0.width) - 8)).toBeLessThanOrEqual(0.5)
  expect(await css(pagerBtn(page, 1), 'opacity')).toBe('0.28')
  expect(await css(pagerBtn(page, 0), 'opacity')).toBe('1')
})

test('S3 from the last page → does nothing, ← opens 108–109 with its fold at the same x 720', async ({
  page,
}) => {
  await open(page, 'Last page, photo selected')
  await expectBox(paper(page), { x: 28, width: 692 })
  // the keys walk the book from the table, the selected photo let go first
  await page.mouse.click(1300, 300)
  await expect(page.locator('.pk-pif')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('110 / 110')
  await expectBox(paper(page), { x: 28, width: 692 })
  await page.keyboard.press('ArrowLeft')
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('108–109 / 110')
  await expectBox(paper(page), { x: 28, y: 133, width: 1384, height: 519 })
  const fold = await box(paper(page).locator('.pk-spread-gutter'))
  expect(Math.abs(midX(fold) - 720)).toBeLessThanOrEqual(0.5)
  await expect(page.getByRole('group', { name: 'Pages 108–109' })).toBeVisible()
  await expect(
    bar(page).getByRole('radiogroup', { name: 'Layouts for this page' }),
  ).toHaveCount(0)
})

// ---- KS6: the Layouts sheet on a single page ----

const INK = 'rgb(18, 19, 17)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const TILE_HOVER = `rgba(18, 19, 17, 0.3) 0px 0px 0px 1px, ${CONTACT}`
const TILE_ON = `${INK} 0px 0px 0px 2px`
/** The page's ten layouts in the sheet's order (rd-prod-w2-2 §4): by the number of frames. */
const PAGE_TEN = [
  'Full bleed',
  'One per page',
  'Panorama',
  'Framed single',
  'Offset pair',
  'Two portraits',
  'Hero + two',
  'Three across',
  'Landscape + two portraits',
  'Hero + grid',
]
const ROWS = [173, 271.19, 369.38, 480.75]
const COLS = [1102, 1212, 1322]
const PAGE_TEXT =
  'Save as template keeps this page’s frames for the first or the last page of any book.'

const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const sheetTab = (page: Page, name: RegExp) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Layouts or my templates' })
    .getByRole('radio', { name })
const sheetChip = (page: Page, group: string, name: string) =>
  sheet(page)
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name, exact: true })
const sheetTiles = (page: Page) => sheet(page).locator('.pk-lsheet-tile')
const sheetTile = (page: Page, name: string) =>
  sheet(page).getByRole('radio', { name, exact: true })
const save = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Save as template' })
const contactBtn = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Contact sheet' })
const slots = (page: Page) => paper(page).locator('.pk-slot')
const after = (loc: Locator, prop: string) =>
  loc.evaluate(
    (el, p) => getComputedStyle(el, '::after').getPropertyValue(p),
    prop,
  )

/** S14's sheet: the ten page tiles three a row, 100 × 75, no fold; `Save as template` and the next line. */
async function expectPageTiles(page: Page) {
  await expectBox(sheet(page), { x: 1084, y: 56, width: 356, height: 746 })
  await expectBox(sheet(page).locator('.pk-lsheet-tiles'), {
    x: 1084,
    y: 173,
    width: 356,
    height: 407.94,
  })
  await expect(sheetTiles(page)).toHaveCount(10)
  expect(
    await sheetTiles(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-label')),
    ),
  ).toEqual(PAGE_TEN)
  for (const [i, t] of (await sheetTiles(page).all()).entries())
    await expectBox(t, {
      x: COLS[i % 3] ?? NaN,
      y: ROWS[Math.floor(i / 3)] ?? NaN,
      width: 100,
      height: 75,
    })
  expect(await after(sheetTiles(page).first(), 'content')).toBe('none')
  await expectBox(save(page), { x: 1102, y: 580.94 })
  await expectBox(contactBtn(page), { y: 614.94 })
}

test.describe('KS6 the Layouts sheet on a single page', () => {
  test('S14 All layouts, last page: ten page tiles, One per page pressed, the paper beside', async ({
    page,
  }) => {
    await open(page, 'All layouts, last page')
    await expectPageTiles(page)
    const cells = sheet(page).locator('.pk-lsheet-cell')
    for (const i of [0, 1, 2, 3, 4, 5, 9])
      await expectBox(cells.nth(i), { height: 92.19 })
    for (const i of [6, 7, 8])
      await expectBox(cells.nth(i), { y: 369.38, height: 105.38 })
    const wrapped = cells.nth(8).locator('.pk-lsheet-name')
    await expect(wrapped).toHaveText('Landscape + two portraits')
    await expectBox(wrapped, { height: 26.38 })
    // One per page pressed, no other
    const on = sheetTile(page, 'One per page')
    await expect(on).toHaveAttribute('aria-checked', 'true')
    await expect(
      sheet(page).locator('.pk-lsheet-tile[aria-checked="true"]'),
    ).toHaveCount(1)
    expect(await css(on, 'box-shadow')).toBe(TILE_ON)
    expect(await css(on.locator('i').first(), 'background-color')).toBe(INK)
    const onName = cells.nth(1).locator('.pk-lsheet-name')
    expect(await css(onName, 'font-weight')).toBe('600')
    expect(await css(onName, 'color')).toBe(INK)
    await expect(
      sheet(page).getByRole('radiogroup', { name: 'Photos on the page' }),
    ).toBeVisible()
    // the page beside the sheet, the bar centred under it
    await expectBox(paper(page), { x: 28, y: 198, width: 514, height: 385.5 })
    expect(Math.abs(midX(await box(bar(page))) - 542)).toBeLessThanOrEqual(0.5)
    await expect(
      bar(page).getByRole('button', { name: 'All layouts' }),
    ).toHaveAttribute('aria-pressed', 'true')
    const thumbs = picker(page).getByRole('radio')
    await expect(thumbs).toHaveCount(2)
    for (const t of await thumbs.all())
      await expectBox(t, { width: 43, height: 32 })
  })

  test('S15 All layouts, page 1: no tile pressed, Save as template off and drawn off', async ({
    page,
  }) => {
    await open(page, 'All layouts, page 1')
    await expectBox(paper(page), { x: 542, y: 198 })
    await expect(sheetTiles(page)).toHaveCount(10)
    await expect(
      sheet(page).locator('.pk-lsheet-tile[data-selected]'),
    ).toHaveCount(0)
    const off = save(page)
    await expect(off).toHaveAttribute('aria-disabled', 'true')
    expect(await css(off, 'background-color')).toBe('rgba(18, 19, 17, 0.035)')
    expect(await css(off, 'color')).toBe('rgb(142, 146, 139)')
    await expectBox(off, { x: 1102, y: 580.94, width: 125, height: 28 })
    // what is seen: the ground a hair darker than the sheet, the words grey (no ink pixel in the button)
    const b = await box(off)
    const row = Array.from({ length: Math.floor(b.width) - 4 }, (_, i) => ({
      x: i + 2,
      y: b.height / 2,
    }))
    const px = await pixelsAt(off, row)
    const darkest = Math.min(
      ...px.map((p) => Math.min(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0)),
    )
    expect(darkest).toBeGreaterThan(110)
    expect(darkest).toBeLessThan(200)
    const [ground] = await pixelsAt(off, [{ x: 3, y: 3 }])
    expect(Math.abs((ground?.[0] ?? 0) - 242)).toBeLessThanOrEqual(2)
    // a press adds no template
    await off.click({ force: true })
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
    await expect(sheetTab(page, /^All/)).toHaveAttribute('aria-checked', 'true')
  })

  test('S16 a tile under the pointer lifts and shows on the page; a click keeps it; Tab rings a tile', async ({
    page,
  }) => {
    await open(page, 'Layout under the pointer, single page')
    const own = await box(slots(page).first())
    const t = sheetTile(page, 'Framed single')
    await t.hover()
    await expect
      .poll(() => css(t, 'transform'))
      .toBe('matrix(1, 0, 0, 1, 0, -2)')
    await expect.poll(() => css(t, 'box-shadow')).toBe(TILE_HOVER)
    // the page shows Framed single: its frame from 141 of the page's 280 mm
    await expect(slots(page)).toHaveCount(1)
    await expect
      .poll(async () => (await box(slots(page).first())).x)
      .toBeCloseTo(28 + (514 * 141) / 280, 0)
    // what is seen: the page's left column is the page's paper now, no photo
    const [left] = await pixelsAt(paper(page), [{ x: 120, y: 190 }])
    expect(Math.min(...(left ?? []).slice(0, 3))).toBeGreaterThan(235)
    // pointer away: the page's own layout again
    await page.mouse.move(600, 860)
    await expect
      .poll(async () => (await box(slots(page).first())).x)
      .toBeCloseTo(own.x, 0)
    // a click keeps it and presses the tile, with no lift
    await t.click()
    await expect(t).toHaveAttribute('aria-checked', 'true')
    await expect(sheetTile(page, 'One per page')).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await expect.poll(() => css(t, 'box-shadow')).toBe(TILE_ON)
    await page.mouse.move(600, 860)
    await expect
      .poll(async () => (await box(slots(page).first())).x)
      .toBeCloseTo(28 + (514 * 141) / 280, 0)
    // the keyboard: a tile's ring, 2 px ink 2 px out, clear of the next tile (4 < 10)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    const focused = sheet(page).locator('.pk-lsheet-tile:focus-visible')
    await expect(focused).toHaveCount(1)
    await expect(focused).toHaveAccessibleName('Framed single')
    expect(await css(focused, 'outline-style')).toBe('solid')
    expect(await css(focused, 'outline-width')).toBe('2px')
    expect(await css(focused, 'outline-color')).toBe(INK)
    expect(await css(focused, 'outline-offset')).toBe('2px')
    const fb = await box(focused)
    // the ring's outer edge (2 out + 2 wide) stops short of the next tile in the row, 10 away
    const nextX = (await box(sheetTile(page, 'Offset pair'))).x
    expect(fb.x + fb.width + 4).toBeLessThan(nextX)
    expect(Math.abs(nextX - (fb.x + fb.width) - 10)).toBeLessThanOrEqual(0.5)
  })

  test('S17 Chip 2, single page: Offset pair and Two portraits; 4+ → Hero + grid', async ({
    page,
  }) => {
    await open(page, 'Chip 2, single page')
    await expect(sheetTiles(page)).toHaveCount(2)
    await expect(sheetTiles(page).nth(0)).toHaveAccessibleName('Offset pair')
    await expect(sheetTiles(page).nth(1)).toHaveAccessibleName('Two portraits')
    for (const [i, x] of [1102, 1212].entries())
      await expectBox(sheetTiles(page).nth(i), {
        x,
        y: 173,
        width: 100,
        height: 75,
      })
    await expect(sheetTab(page, /^All/)).toHaveText('All10')
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
    await sheetChip(page, 'Photos on the page', '4+').click()
    await expect(sheetTiles(page)).toHaveCount(1)
    await expect(sheetTiles(page).first()).toHaveAccessibleName('Hero + grid')
  })

  test('S18 Contact sheet on a single page: six frames of 77 × 84.5 mm, the photo in the first, nothing pressed', async ({
    page,
  }) => {
    await open(page, 'Contact sheet on a single page')
    await expect(slots(page)).toHaveCount(6)
    const xs = [61.04, 211.57, 362.1]
    const ys = [231.04, 395.34]
    for (let k = 0; k < 6; k++)
      await expectBox(slots(page).nth(k), {
        x: xs[k % 3] ?? NaN,
        y: ys[Math.floor(k / 3)] ?? NaN,
        width: 141.35,
        height: 155.12,
      })
    await expect(slots(page).nth(0)).toHaveAttribute('data-kind', 'photo')
    await expect(slots(page).nth(1)).not.toHaveAttribute('data-kind', 'photo')
    await expect(
      sheet(page).locator('.pk-lsheet-tile[data-selected]'),
    ).toHaveCount(0)
    await expect(picker(page).locator('[aria-checked="true"]')).toHaveCount(0)
    await expect(
      page
        .locator('footer.pk-frame-tray')
        .getByRole('button', { name: 'Fill empty frames' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  })

  test('S19 My templates, single page: the page’s two, the menu of Title strip under its button', async ({
    page,
  }) => {
    await open(page, 'My templates, single page')
    const cells = sheet(page).locator('.pk-tcell')
    await expect(cells).toHaveCount(2)
    await expect(cells.locator('.pk-tcell-name')).toHaveText([
      'Last page',
      'Title strip',
    ])
    for (const c of await cells.all()) {
      const cb = await box(c)
      expect(Math.abs(cb.height - 98)).toBeLessThanOrEqual(0.5)
      const tb = await box(c.locator('.pk-lsheet-tile'))
      await expectBox(c.locator('.pk-tcell-row'), {
        y: tb.y + 76,
        width: 100,
        height: 22,
      })
      const more = c.locator('.pk-iconbtn')
      await expectBox(more, { width: 24, height: 22 })
      const mb = await box(more)
      expect(
        Math.abs(mb.x + mb.width - (tb.x + tb.width) - 4),
      ).toBeLessThanOrEqual(0.5)
    }
    const menu = page.locator('.pk-menu-pop')
    await expect(menu).toBeVisible()
    await expectBox(menu, { x: 1140, y: 277, width: 176 })
    await expectBox(sheet(page).locator('.pk-lsheet-tiles'), { height: 106 })
    await expectBox(save(page), { y: 279 })
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
  })

  test('S20 Template name typed: the field, all of it selected; a long name ends in an ellipsis', async ({
    page,
  }) => {
    await open(page, 'Template name typed')
    const field = sheet(page).getByRole('textbox', { name: 'Template name' })
    await expect(field).toBeFocused()
    await expectBox(field, { width: 100, height: 22 })
    expect(await css(field, 'border-top-left-radius')).toBe('6px')
    expect(await css(field, 'box-shadow')).toBe(
      `${INK} 0px 0px 0px 1.5px inset`,
    )
    expect(await css(field, 'font-size')).toBe('12px')
    expect(await css(field, 'padding')).toBe('0px 6px')
    expect(
      await field.evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
        el.value.length,
      ]),
    ).toEqual([0, 9, 9])
    const first = sheet(page).locator('.pk-tcell').first()
    await expect(first.locator('.pk-iconbtn')).toBeHidden()
    await page.keyboard.type('Closing photo with a caption')
    await page.keyboard.press('Enter')
    const name = first.locator('.pk-tcell-name')
    await expect(name).toHaveText('Closing photo with a caption')
    await expectBox(name, { width: 80 })
    expect(await css(name, 'text-overflow')).toBe('ellipsis')
    expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    )
    await expect(first.locator('.pk-iconbtn')).toBeVisible()
  })

  test('S21 No templates for a single page: the page’s words; one template and chip 3: none for 3 photos', async ({
    page,
  }) => {
    await open(page, 'No templates for a single page')
    await expect(sheetTiles(page)).toHaveCount(0)
    const none = sheet(page).locator('.pk-lsheet-none')
    expect(await css(none, 'padding')).toBe('4px 18px 14px')
    await expect(none).toContainText('No templates for a single page yet')
    await expect(none).toContainText(PAGE_TEXT)
    const title = none.getByText('No templates for a single page yet')
    expect(await css(title, 'font-size')).toBe('13.5px')
    expect(await css(title, 'font-weight')).toBe('600')
    const text = none.getByText(PAGE_TEXT)
    expect(await css(text, 'font-size')).toBe('12.5px')
    expect(await css(text, 'color')).toBe('rgb(91, 95, 89)')
    // one one-page template, then chip 3
    await save(page).click()
    await page.keyboard.press('Enter')
    await expect(sheet(page).locator('.pk-tcell')).toHaveCount(1)
    await sheetChip(page, 'Photos on the page', '3').click()
    await expect(none).toContainText('No templates for 3 photos')
    await expect(none).toContainText(PAGE_TEXT)
  })

  test('S22 Custom on a single page: the 37 × 28 picture, Custom, 4 frames; Save as template → Template 3', async ({
    page,
  }) => {
    await open(page, 'Custom on a single page')
    const line = sheet(page).locator('.pk-lsheet-acts').first()
    const own = line.locator('.pk-lsheet-own')
    await expectBox(own, { width: 37, height: 28 })
    expect(await css(own, 'box-shadow')).toBe(TILE_ON)
    expect(await css(own, 'border-top-left-radius')).toBe('3px')
    await expect(own.locator('i')).toHaveCount(4)
    expect(await css(own.locator('i').first(), 'background-color')).toBe(INK)
    expect(await after(own, 'content')).toBe('none')
    await expect(line.locator('.pk-lsheet-ownname b')).toHaveText('Custom')
    await expect(line.locator('.pk-lsheet-ownname span')).toHaveText('4 frames')
    await expect(
      sheet(page).locator('.pk-lsheet-tile[data-selected]'),
    ).toHaveCount(0)
    const [lb, sb] = [await box(line), await box(save(page))]
    expect(
      Math.abs(sb.x + sb.width - (lb.x + lb.width - 18)),
    ).toBeLessThanOrEqual(0.5)
    await save(page).click()
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates3')
    await expect(
      sheet(page).getByRole('textbox', { name: 'Template name' }),
    ).toHaveValue('Template 3')
    const t3 = sheet(page)
      .locator('.pk-tcell')
      .nth(2)
      .locator('.pk-lsheet-tile')
    await expect(t3).toHaveAttribute('data-selected', /.*/)
    await expect(t3.locator('i')).toHaveCount(4)
  })

  test('S22 the pager turns with the sheet open: the pair’s tiles at once, the list at its top; back to S14', async ({
    page,
  }) => {
    await open(page, 'All layouts, last page')
    await expectPageTiles(page)
    const body = sheet(page).locator('.pk-lsheet-body')
    await body.evaluate((el) => {
      el.scrollTop = 120
    })
    // the frame after the press: the sheet open, the pair's tiles, the list at its top
    await pagerBtn(page, 0).click()
    const next = await page.evaluate(
      () =>
        new Promise<{ open: boolean; w: number; h: number; top: number }>(
          (done) =>
            requestAnimationFrame(() => {
              const t = document.querySelector('.pk-lsheet-tile')
              const b = document.querySelector('.pk-lsheet-body')
              const r = t?.getBoundingClientRect()
              done({
                open: document.querySelector('.pk-lsheet') !== null,
                w: r?.width ?? 0,
                h: r?.height ?? 0,
                top: b?.scrollTop ?? -1,
              })
            }),
        ),
    )
    expect(next.open).toBe(true)
    expect(Math.abs(next.w - 154)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(next.h - 57.75)).toBeLessThanOrEqual(0.5)
    expect(next.top).toBe(0)
    await expect(bar(page).locator('.pk-pager-label')).toHaveText(
      '108–109 / 110',
    )
    await expect(sheetTiles(page)).toHaveCount(10)
    expect(await after(sheetTiles(page).first(), 'content')).not.toBe('none')
    await expect(
      sheet(page).getByRole('radiogroup', { name: 'Photos on the spread' }),
    ).toBeVisible()
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
    await expectBox(save(page), { y: 579.69 })
    // Next: the page again, S14's rects
    await pagerBtn(page, 1).click()
    await expect(bar(page).locator('.pk-pager-label')).toHaveText('110 / 110')
    await expectPageTiles(page)
  })

  test('S22 the turn keeps the tab and the chip; each shape counts its own templates', async ({
    page,
  }) => {
    await open(page, 'My templates, single page')
    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-menu-pop')).toHaveCount(0)
    await sheetChip(page, 'Photos on the page', '1').click()
    await pagerBtn(page, 0).click()
    await expect(bar(page).locator('.pk-pager-label')).toHaveText(
      '108–109 / 110',
    )
    await expect(sheetTab(page, /^My templates/)).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(sheetChip(page, 'Photos on the spread', '1')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
    // the pair's templates hold 3 and 4 frames: none for 1 photo, the pair's words
    await expect(sheet(page).locator('.pk-lsheet-none')).toContainText(
      'No templates for 1 photo',
    )
    await expect(sheet(page).locator('.pk-lsheet-none')).not.toContainText(
      PAGE_TEXT,
    )
  })
})
