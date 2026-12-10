import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Layouts sheet (redesign stage rd-book, item B11; Designer spec rd-book §3 LayoutsSheet, §4.6,
// §6 B11; Studio hand-off 4.6, `04`): PW04 on `#/full/pasteboard-workspace`, LS03–LS05 on
// `#/full/layouts-shuffle`. Numbers: the Studio's `04` as measured (rd-book out/measure.json).

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const SURFACE = 'rgb(250, 251, 248)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const TILE_REST = `rgba(18, 19, 17, 0.16) 0px 0px 0px 1px, ${CONTACT}`
const TILE_HOVER = `rgba(18, 19, 17, 0.3) 0px 0px 0px 1px, ${CONTACT}`
const TILE_ON = `${INK} 0px 0px 0px 2px`
const SHEET = { x: 1084, y: 56, width: 356, height: 746 }
const PAPER_OPEN = { x: 28, y: 56 + 142, width: 1028, height: 385.5 }
const PAPER_SHUT = { x: 28, y: 133, width: 1384, height: 519 }
const TEN = [
  'Full bleed',
  'One per page',
  'Hero + two',
  'Hero + grid',
  'Panorama',
  'Three across',
  'Framed single',
  'Offset pair',
  'Two portraits',
  'Landscape + two portraits',
]
const TWO = ['One per page', 'Offset pair', 'Two portraits']

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, feature: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${feature}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

async function nearBox(
  loc: Locator,
  want: { x?: number; y?: number; width?: number; height?: number },
  what: string,
) {
  const b = await box(loc)
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    const w = want[k]
    if (w !== undefined) near(b[k], w, `${what} ${k}`)
  }
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const tabs = (page: Page) =>
  sheet(page).getByRole('radiogroup', { name: 'Layouts or my templates' })
const tab = (page: Page, name: RegExp) =>
  tabs(page).getByRole('radio', { name })
const chips = (page: Page) =>
  sheet(page).getByRole('radiogroup', { name: 'Photos on the spread' })
const chip = (page: Page, name: string) =>
  chips(page).getByRole('radio', { name, exact: true })
const tiles = (page: Page) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Layouts', exact: true })
    .getByRole('radio')
const tile = (page: Page, name: string) =>
  sheet(page).getByRole('radio', { name, exact: true })
const allLayouts = (page: Page) =>
  page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'All layouts' })
const paper = (page: Page) => page.locator('.pk-ontable-paper')
const over = (page: Page) => page.locator('.pk-lsheet-over')

const names = (loc: Locator) =>
  loc.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))

/** The sheet of `04`: its box, head, tabs, chips, tile grid, commands and sections. */
async function expectSheet(page: Page) {
  await nearBox(sheet(page), SHEET, 'sheet')
  expect(await css(sheet(page), 'background-color')).toBe(SURFACE)
  expect(await css(sheet(page), 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.1) -1px 0px 0px 0px',
  )
  await nearBox(
    sheet(page).locator('.pk-lsheet-h'),
    { y: 56, height: 46 },
    'head',
  )
  await expect(
    sheet(page).getByRole('heading', { name: 'Layouts' }),
  ).toBeVisible()

  // tabs 320 × 30 with their counts; All on
  await nearBox(tabs(page), { x: 1102, y: 102, width: 320, height: 30 }, 'tabs')
  await nearBox(
    tab(page, /^All/),
    { x: 1104, y: 104, width: 158, height: 26 },
    'tab All',
  )
  await expect(tab(page, /^All/)).toHaveText('All10')
  await expect(tab(page, /^My templates/)).toHaveText('My templates2')

  // chips 26 tall, 6 apart, from the sheet's padding
  await expect(chips(page).getByRole('radio')).toHaveText([
    'Any',
    '1',
    '2',
    '3',
    '4+',
  ])
  const cs = await chips(page).getByRole('radio').all()
  let prev: { x: number; width: number } | null = null
  for (const c of cs) {
    const b = await box(c)
    near(b.height, 26, 'chip height')
    near(b.y, 139, 'chip top')
    if (prev) near(b.x - (prev.x + prev.width), 6, 'chip gap')
    else near(b.x, 1102, 'first chip x')
    prev = b
  }
}

/** Two columns of 154 × 57.75, 12 apart, rows 80.94 apart from y 173; radius 3. */
async function expectGrid(page: Page, want: readonly string[]) {
  await expect(tiles(page)).toHaveCount(want.length)
  expect(await names(tiles(page))).toEqual(want)
  const all = await tiles(page).all()
  for (const [i, t] of all.entries()) {
    const b = await box(t)
    near(b.width, 154, 'tile width')
    near(b.height, 57.75, 'tile height')
    near(b.x, i % 2 ? 1268 : 1102, `tile ${String(i)} x`)
    near(b.y, 173 + Math.floor(i / 2) * 80.94, `tile ${String(i)} y`)
    expect(await css(t, 'border-radius')).toBe('3px')
  }
}

test.describe('PW04 Layouts open', () => {
  test('the sheet beside the spread: 356 × 746 at x 1084, the spread 1028 wide; All layouts on', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Layouts open')
    await expectSheet(page)
    await nearBox(paper(page), PAPER_OPEN, 'paper')
    await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
    expect(await css(allLayouts(page), 'background-color')).toBe(TINT_ON)

    // paint: the sheet is on top at its tiles and its ground is the surface
    const [ground] = await pixelsAt(sheet(page), [{ x: 300, y: 96 }])
    expect(`rgb(${(ground ?? []).slice(0, 3).join(', ')})`).toBe(SURFACE)
    const hit = await page.evaluate(() =>
      document
        .elementFromPoint(1102 + 77, 173 + 28)
        ?.closest('.pk-lsheet-tile')
        ?.getAttribute('aria-label'),
    )
    expect(hit).toBe('Full bleed')
  })

  test('Close and All layouts: the spread grows back and narrows again', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Layouts open')
    await sheet(page).getByRole('button', { name: 'Close' }).click()
    await expect(sheet(page)).toHaveCount(0)
    await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'false')
    await expect
      .poll(async () => (await box(paper(page))).width)
      .toBe(PAPER_SHUT.width)
    await nearBox(paper(page), PAPER_SHUT, 'paper, sheet shut')

    await allLayouts(page).click()
    await expect(sheet(page)).toBeVisible()
    await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
    await expect
      .poll(async () => (await box(paper(page))).width)
      .toBe(PAPER_OPEN.width)
    await nearBox(paper(page), PAPER_OPEN, 'paper, sheet open')
    await allLayouts(page).click()
    await expect(sheet(page)).toHaveCount(0)

    // from the keyboard too
    await allLayouts(page).focus()
    await page.keyboard.press('Enter')
    await expect(sheet(page)).toBeVisible()
  })
})

test.describe('LS03 All layouts', () => {
  test('ten tiles in two columns, Hero + grid pressed; the commands and sections of 04', async ({
    page,
  }) => {
    await open(page, 'layouts-shuffle', 'All layouts')
    await expectSheet(page)
    await expect(chip(page, 'Any')).toHaveAttribute('aria-checked', 'true')
    await expectGrid(page, TEN)
    await expect(tile(page, 'Hero + grid')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(await css(tile(page, 'Hero + grid'), 'box-shadow')).toBe(TILE_ON)
    expect(await css(tile(page, 'Full bleed'), 'box-shadow')).toBe(TILE_REST)
    expect(await css(tile(page, 'Full bleed'), 'background-color')).toBe(
      'rgb(255, 255, 255)',
    )

    const save = sheet(page).getByRole('button', { name: 'Save as template' })
    await nearBox(
      save,
      { x: 1102, y: 579.69, width: 125, height: 28 },
      'Save as template',
    )
    const contact = sheet(page).getByRole('button', { name: 'Contact sheet' })
    await nearBox(
      contact,
      { x: 1102, y: 613.69, width: 107, height: 28 },
      'Contact sheet',
    )
    await nearBox(
      sheet(page).locator('.pk-step').first(),
      { x: 1217, y: 613.69, width: 70, height: 28 },
      'columns',
    )
    await nearBox(
      sheet(page).locator('.pk-step').last(),
      { x: 1311, y: 613.69, width: 70, height: 28 },
      'rows',
    )
    await expect(
      sheet(page).getByRole('textbox', { name: 'Columns' }),
    ).toHaveValue('3')
    await expect(
      sheet(page).getByRole('textbox', { name: 'Rows' }),
    ).toHaveValue('2')

    const secs = sheet(page).locator('.pk-sec')
    await nearBox(
      secs.first(),
      { x: 1084, y: 651.69, width: 356, height: 103 },
      'Spacing',
    )
    await expect(secs.first()).toContainText("The grid's margins and gutter")
    await expect(
      sheet(page).getByRole('slider', { name: 'Margin' }),
    ).toHaveValue('18')
    await expect(sheet(page).getByRole('slider', { name: 'Gap' })).toHaveValue(
      '5',
    )
    await nearBox(
      secs.last(),
      { x: 1084, y: 758.69, width: 356, height: 42 },
      'Background',
    )
    const sw = sheet(page)
      .getByRole('radiogroup', { name: 'Background' })
      .getByRole('radio')
    await expect(sw).toHaveCount(6)
    await nearBox(sw.first(), { width: 24, height: 24 }, 'swatch')
    await nearBox(sw.last(), { x: 1422 - 24 }, 'last swatch')
  })

  test('a tile under the pointer shows on the spread, leaving restores, a click keeps it', async ({
    page,
  }) => {
    await open(page, 'layouts-shuffle', 'All layouts')
    await expect(over(page)).toHaveCount(0)
    await tile(page, 'Panorama').hover()
    await expect
      .poll(() => css(tile(page, 'Panorama'), 'box-shadow'))
      .toBe(TILE_HOVER)
    await expect
      .poll(() => css(tile(page, 'Panorama'), 'transform'))
      .toBe('matrix(1, 0, 0, 1, 0, -2)')
    await expect(over(page)).toHaveAttribute('data-layout', 'panorama')
    await expect(over(page).locator('.pk-slot')).toHaveCount(1)
    await nearBox(over(page), PAPER_OPEN, 'the spread under the sheet')
    await page.mouse.move(600, 300)
    await expect(over(page)).toHaveCount(0)

    await tile(page, 'Three across').click()
    await expect(tile(page, 'Three across')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(tile(page, 'Hero + grid')).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await page.mouse.move(600, 300)
    await expect(over(page)).toHaveAttribute('data-layout', 'three-across')
    await expect(over(page).locator('.pk-slot[data-kind="photo"]')).toHaveCount(
      3,
    )
  })

  test('Background: the pages take the swatch', async ({ page }) => {
    await open(page, 'layouts-shuffle', 'All layouts')
    await sheet(page).getByRole('radio', { name: 'Background #f2ecdf' }).click()
    await expect(
      sheet(page).getByRole('radio', { name: 'Background #f2ecdf' }),
    ).toHaveAttribute('aria-checked', 'true')
    const [pg] = await pixelsAt(paper(page), [{ x: 10, y: 10 }])
    expect(`rgb(${(pg ?? []).slice(0, 3).join(', ')})`).toBe(
      'rgb(242, 236, 223)',
    )
  })
})

test.describe('LS04 Chip 2', () => {
  test('chip 2 narrows both tabs to two photos; the counts stay', async ({
    page,
  }) => {
    await open(page, 'layouts-shuffle', 'Chip 2')
    await expect(chip(page, '2')).toHaveAttribute('aria-checked', 'true')
    expect(await css(chip(page, '2'), 'background-color')).toBe(TINT_ON)
    await expectGrid(page, TWO)
    await expect(tab(page, /^All/)).toHaveText('All10')
    await expect(tab(page, /^My templates/)).toHaveText('My templates2')

    // the other chips: Any gives the ten back, 3 the three for three photos
    await chip(page, '3').click()
    await expectGrid(page, [
      'Hero + two',
      'Three across',
      'Landscape + two portraits',
    ])
    await chip(page, 'Any').click()
    await expectGrid(page, TEN)

    // My templates narrows too; none for one photo: the empty state's words
    await tab(page, /^My templates/).click()
    await expect(
      sheet(page)
        .getByRole('radiogroup', { name: 'My templates', exact: true })
        .getByRole('radio'),
    ).toHaveCount(2)
    await chip(page, '1').click()
    await expect(
      sheet(page).getByText('No templates for 1 photo'),
    ).toBeVisible()
    await expect(
      sheet(page).getByText(
        'Save as template keeps this spread’s frames for other spreads.',
      ),
    ).toBeVisible()
    await expect(tab(page, /^My templates/)).toHaveText('My templates2')
  })
})

test.describe('LS05 Contact sheet 3 × 2 applied', () => {
  test('the spread is a 3 × 2 grid inside the margins: four photos in order, two empty; no tile pressed', async ({
    page,
  }) => {
    await open(page, 'layouts-shuffle', 'Contact sheet 3 × 2 applied')
    await expect(over(page)).toHaveAttribute('data-layout', 'contact-3x2')
    const slots = over(page).locator('.pk-slot')
    await expect(slots).toHaveCount(6)
    await expect(over(page).locator('.pk-slot[data-kind="photo"]')).toHaveCount(
      4,
    )
    await expect(slots.nth(4)).toHaveAttribute('data-kind', 'empty')
    await expect(slots.nth(5)).toHaveAttribute('data-kind', 'empty')
    for (const t of await tiles(page).all())
      await expect(t).toHaveAttribute('aria-checked', 'false')

    // the grid: 18 mm margins, 5 mm gaps on a 560 × 210 mm spread at 1028 × 385.5; its rows start 5 mm under
    // the title (18 + 39.75 + 5 = 62.75 mm), so no frame lies under it
    const s = PAPER_OPEN.width / 560
    const rowMm = (210 - 18 - 62.75 - 5) / 2
    const [w, h] = [((560 - 36 - 10) / 3) * s, rowMm * s]
    for (let i = 0; i < 6; i++) {
      const [c, r] = [i % 3, Math.floor(i / 3)]
      await nearBox(
        slots.nth(i),
        {
          x: PAPER_OPEN.x + (18 + c * ((560 - 36 - 10) / 3 + 5)) * s,
          y: PAPER_OPEN.y + (62.75 + r * (rowMm + 5)) * s,
          width: w,
          height: h,
        },
        `frame ${String(i)}`,
      )
    }

    // paint: an empty frame shows its ground, a photo frame does not
    const e = await box(slots.nth(5))
    const p = await box(slots.nth(0))
    const [empty, photo] = await pixelsAt(paper(page), [
      { x: e.x + e.width / 2 - PAPER_OPEN.x, y: e.y + 12 - PAPER_OPEN.y },
      {
        x: p.x + p.width / 2 - PAPER_OPEN.x,
        y: p.y + p.height / 2 - PAPER_OPEN.y,
      },
    ])
    expect(`rgb(${(empty ?? []).slice(0, 3).join(', ')})`).toBe(
      'rgb(238, 240, 236)',
    )
    expect(`rgb(${(photo ?? []).slice(0, 3).join(', ')})`).not.toBe(
      'rgb(238, 240, 236)',
    )

    // the steppers change the grid; a tile takes the spread back
    await sheet(page)
      .locator('.pk-step')
      .first()
      .getByRole('button', { name: 'More' })
      .click()
    await expect(over(page)).toHaveAttribute('data-layout', 'contact-4x2')
    await expect(over(page).locator('.pk-slot')).toHaveCount(8)
    await tile(page, 'Hero + grid').click()
    await page.mouse.move(600, 300)
    await expect(over(page)).toHaveCount(0)
    await sheet(page).getByRole('button', { name: 'Contact sheet' }).click()
    await expect(over(page)).toHaveAttribute('data-layout', 'contact-4x2')
  })
})
