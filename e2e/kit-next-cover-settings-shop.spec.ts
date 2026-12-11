import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Book settings' print shop (redesign stage rd-cover, item C14): spec rd-cover 3 (`ShopList`, `WarnBlock`), 4.7
// (the shop's line, the warnings and their order, Cover material, Lamination), 6 (C14), scenarios BS02, BS08–BS10;
// hand-off 4.7; Studio `12b` (the popover 734 tall) and `36` figures 5 and 6 (kit.css .k-warn.is-lines,
// .k-menu.is-measures, .k-mh). The popover at (276, 51), its Print group from y 539, the control column from x 404.
// Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
/** The popover hangs from the size button, right of the title: `Thailand, summer 2026` moves it this far right of the
 *  Studio's x pins below (rd-demo-book 4). */
const DX = 14.859375
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const SURFACE = [250, 251, 248]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/book-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const pop = (page: Page) => page.locator('.pk-bs')
const printGroup = (page: Page) => pop(page).locator('.pk-bs-grp').nth(3)
const field = (page: Page, name: string) =>
  pop(page)
    .locator('.pk-select-btn')
    .and(pop(page).getByRole('button', { name }))
const shopLine = (page: Page) => printGroup(page).locator('.pk-bs-note')
const pagesHint = (page: Page) =>
  pop(page).locator('.pk-bs-grp').nth(1).locator('.pk-bs-note')
const warns = (page: Page) => pop(page).locator('.pk-bs-warn')
const list = (page: Page) => page.locator('.pk-select-pop .pk-list')
const option = (page: Page, name: string) =>
  list(page)
    .getByRole('option')
    .filter({
      has: page.locator('.pk-list-text').getByText(name, { exact: true }),
    })

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect
    .soft(
      Math.abs(got - want),
      `${what} = ${String(got)}, want ${String(want)}`,
    )
    .toBeLessThanOrEqual(0.5)
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  what: string,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    near(b[k as keyof typeof b], k === 'x' ? v + DX : v, `${what} ${k}`)
  }
}

/** A faded-in layer's settled state (the popover and the list fade over --t-state). */
async function settled(loc: Locator) {
  await expect(loc).toBeVisible()
  await expect(loc).not.toHaveAttribute('data-entering')
  await expect.poll(() => css(loc, 'opacity')).toBe('1')
}

/** Opens a select of the Print group with the pointer and picks a row. */
async function pick(page: Page, select: string, row: string) {
  await field(page, select).click()
  await settled(page.locator('.pk-select-pop'))
  await option(page, row).click()
  await expect(page.locator('.pk-select-pop')).toHaveCount(0)
}

/** Each warning's two parts: its first sentence (the `<b>`) and the whole text. */
const texts = (page: Page) =>
  warns(page).evaluateAll((els) =>
    els.map((el) => ({
      lead: el.querySelector('b')?.textContent ?? '',
      all: el.textContent,
    })),
  )

const W = (lead: string, rest: string) => ({ lead, all: `${lead} ${rest}` })

const FEWEST = W(
  'Lulu Photo book prints 24 pages or more.',
  'This book has 20 and will print as 24.',
)

test('BS02: a shop the book does not fit: Pages hint, the shop’s line, one warning, 734 tall (12b)', async ({
  page,
}) => {
  await open(page, 'A shop the book does not fit')
  await settled(pop(page))

  await expectBox(
    pop(page),
    { x: 276, y: 51, width: 348, height: 734 },
    'popover',
  )
  await expect(field(page, 'Print shop')).toContainText('Lulu Photo book')
  await expect(pagesHint(page)).toHaveText('24–240, in twos')
  await expect(shopLine(page)).toHaveText('Bleed 3.175 mm, safe 12.7 mm')
  expect(await texts(page)).toEqual([FEWEST])

  // the group: Print shop, its line, the warning, Cover material, Lamination; 6 px between
  await expectBox(printGroup(page), { y: 539, height: 240 }, 'Print group')
  await expectBox(
    field(page, 'Print shop'),
    { x: 404, y: 580, width: 204, height: 28 },
    'Print shop',
  )
  const line = await box(shopLine(page))
  near(line.y + line.height / 2, 628, 'the shop’s line centre')
  const warn = warns(page).first()
  await expectBox(warn, { x: 292, y: 648, width: 316, height: 51 }, 'warning')
  await expectBox(
    field(page, 'Cover material'),
    { y: 705, height: 28 },
    'Cover material',
  )
  await expectBox(
    field(page, 'Lamination'),
    { y: 739, height: 28 },
    'Lamination',
  )

  // WarnBlock (spec 3): ground --fill, radius 6, padding 8 10, 12.5 / 1.4 ink; the 14 px triangle 2 px under the
  // inner top, 8 px, the text; first sentence 600, the rest 400
  expect(await css(warn, 'background-color')).toBe(FILL)
  expect(await css(warn, 'border-radius')).toBe('6px')
  expect(await css(warn, 'padding')).toBe('8px 10px')
  expect(await css(warn, 'font-size')).toBe('12.5px')
  expect(await css(warn, 'line-height')).toBe('17.5px')
  expect(await css(warn, 'color')).toBe(INK)
  expect(await css(warn, 'font-weight')).toBe('400')
  expect(await css(warn.locator('b'), 'font-weight')).toBe('600')
  await expectBox(
    warn.locator('svg'),
    { x: 302, y: 658, width: 14, height: 14 },
    'triangle',
  )
  await expectBox(warn.locator('span'), { x: 324 }, 'warning text')
  expect(await css(warn.locator('svg'), 'color')).toBe(INK)

  // paint: the block shows on the popover: its ground differs from the surface, the triangle is ink
  const px = await pixelsAt(warn, [
    { x: 4, y: 25 },
    { x: 312, y: 25 },
    { x: 12, y: 21 },
    { x: 14, y: 21 },
    { x: 20, y: 21 },
    { x: 22, y: 21 },
  ])
  for (const p of px.slice(0, 2)) {
    expect(p.slice(0, 3), 'the warning’s ground').not.toEqual(SURFACE)
    expect(
      p.slice(0, 3).every((c) => c > 200),
      'a light ground',
    ).toBe(true)
  }
  expect(
    px.slice(2).filter((p) => p.slice(0, 3).every((c) => c < 60)).length,
    'ink pixels of the triangle',
  ).toBeGreaterThan(0)
})

test('C14: the warnings follow the book and the shop at once; nothing is blocked', async ({
  page,
}) => {
  await open(page, 'A shop the book does not fit')
  await settled(pop(page))

  // more pages: 22 still short, 24 fits
  const plus = pop(page).getByRole('button', { name: 'More', exact: true })
  await plus.click()
  expect(await texts(page)).toEqual([
    W(
      'Lulu Photo book prints 24 pages or more.',
      'This book has 22 and will print as 24.',
    ),
  ])
  await plus.click()
  await expect(warns(page)).toHaveCount(0)
  await expectBox(pop(page), { height: 677 }, 'popover without warnings')

  // a page higher than Lulu takes: page height
  const h = pop(page).getByRole('textbox', { name: 'Height' })
  await h.click()
  await h.press('ControlOrMeta+a')
  await h.pressSequentially('320')
  await h.press('Enter')
  expect(await texts(page)).toEqual([
    W('Lulu Photo book takes pages up to 30.5 cm.', 'This page is 32 cm high.'),
  ])

  // Generic picked: its line and range, no warning, the book keeps its numbers
  await pick(page, 'Print shop', 'Generic')
  await expect(field(page, 'Print shop')).toContainText('Generic')
  await expect(shopLine(page)).toHaveText('Bleed 3 mm, safe 5 mm')
  await expect(pagesHint(page)).toHaveText('20–120, in twos')
  await expect(warns(page)).toHaveCount(0)
  await expect(h).toHaveValue('320')

  // Saal: 26 to 130 pages, its line
  await pick(page, 'Print shop', 'Saal Digital Photo Book')
  await expect(shopLine(page)).toHaveText('Bleed 3 mm, safe 10 mm')
  await expect(pagesHint(page)).toHaveText('26–130, in twos')
  expect(await texts(page)).toEqual([
    W(
      'Saal Digital Photo Book prints 26 pages or more.',
      'This book has 24 and will print as 26.',
    ),
  ])
})

test('BS08: two warnings in the spec’s order, 6 px apart (36 figure 5: 15 × 23 cm, 20 pages)', async ({
  page,
}) => {
  await open(page, 'Two warnings')
  await settled(pop(page))

  expect(await texts(page)).toEqual([
    W('Lulu Photo book takes pages from 15.2 cm.', 'This page is 15 cm wide.'),
    FEWEST,
  ])
  const a = await box(warns(page).nth(0))
  const b = await box(warns(page).nth(1))
  near(a.y, 648, 'first warning y')
  near(a.height, 51, 'first warning height')
  near(b.y - (a.y + a.height), 6, '6 px between blocks')
  const lam = await box(field(page, 'Cover material'))
  near(lam.y - (b.y + b.height), 6, '6 px to the row after')
  for (const i of [0, 1]) {
    expect(await css(warns(page).nth(i).locator('b'), 'font-weight')).toBe(
      '600',
    )
    expect(await css(warns(page).nth(i), 'font-weight')).toBe('400')
  }
})

test('C14: the bleed warning stands between the sides and the pages (BS11’s book)', async ({
  page,
}) => {
  await open(page, 'Short window')
  await settled(pop(page))
  expect(await texts(page)).toEqual([
    W('Lulu Photo book takes pages from 15.2 cm.', 'This page is 15 cm wide.'),
    W('Lulu Photo book takes a bleed of 3.175 mm.', 'This book has 5 mm.'),
    FEWEST,
  ])
  // picking the shop again takes its bleed: the bleed warning goes
  await pick(page, 'Print shop', 'Generic')
  await pick(page, 'Print shop', 'Lulu Photo book')
  expect((await texts(page)).map((w) => w.lead)).toEqual([
    'Lulu Photo book takes pages from 15.2 cm.',
    FEWEST.lead,
  ])
})

test('BS09: the print shop list: headings, rows, the tick (36 figure 6)', async ({
  page,
}) => {
  await open(page, 'Print shop list')
  await settled(page.locator('.pk-select-pop'))
  await expect(warns(page)).toHaveCount(0)

  const l = list(page)
  await expectBox(l, { x: 404, y: 612, width: 232, height: 176 }, 'list')
  expect(await css(l, 'padding')).toBe('6px')
  const heads = l.locator('.pk-list-head')
  await expect(heads).toHaveText(['Built in', 'Your own'])
  await expectBox(
    heads.nth(0),
    { x: 410, y: 618, width: 220, height: 26 },
    'Built in',
  )
  await expectBox(heads.nth(1), { y: 728, height: 26 }, 'Your own')
  expect(await css(heads.first(), 'color')).toBe(INK_3)
  expect(await css(heads.first(), 'font-size')).toBe('11.5px')
  expect(await css(heads.first(), 'font-weight')).toBe('500')

  const rows = l.getByRole('option')
  await expect(rows.locator('.pk-list-text')).toHaveText([
    'Generic',
    'Lulu Photo book',
    'Saal Digital Photo Book',
    'Generic copy',
  ])
  const ys = [644, 672, 700, 754]
  for (const [i, y] of ys.entries()) {
    await expectBox(
      rows.nth(i),
      { x: 410, y, width: 220, height: 28 },
      `row ${String(i)}`,
    )
  }
  const row = rows.first()
  expect(await css(row, 'border-radius')).toBe('7px')
  expect(await css(row, 'padding')).toBe('0px 10px')
  expect(await css(row, 'font-size')).toBe('13px')
  expect(await css(row, 'font-weight')).toBe('500')

  // the tick on the book's shop only
  await expect(rows.nth(1).locator('.pk-list-tick')).toBeVisible()
  await expect(l.locator('.pk-list-tick')).toHaveCount(1)
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true')

  // a pick with the keyboard: ↓ to Saal, Enter
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(list(page)).toHaveCount(0)
  await expect(field(page, 'Print shop')).toContainText(
    'Saal Digital Photo Book',
  )
  await expect(shopLine(page)).toHaveText('Bleed 3 mm, safe 10 mm')
})

test('BS10: a shop not in this library: its warning alone; a picked shop ends it', async ({
  page,
}) => {
  await open(page, 'Shop not in this library')
  await settled(pop(page))

  expect(await texts(page)).toEqual([
    W('This book’s print shop is not in this library.', 'Polka uses Generic.'),
  ])
  await expect(field(page, 'Print shop')).toContainText('Generic')
  await expect(shopLine(page)).toHaveText('Bleed 3 mm, safe 5 mm')
  await expect(pagesHint(page)).toHaveText('20–120, in twos')

  // no shop is the book's: no tick in the list
  await field(page, 'Print shop').click()
  await settled(page.locator('.pk-select-pop'))
  await expect(list(page).locator('.pk-list-tick')).toHaveCount(0)
  await option(page, 'Generic').click()
  await expect(warns(page)).toHaveCount(0)
  await expect(field(page, 'Print shop')).toContainText('Generic')
})

test('C14: Cover material and Lamination: their lists; a pick changes nothing else', async ({
  page,
}) => {
  await open(page, 'A shop the book does not fit')
  await settled(pop(page))
  const before = await box(pop(page))

  for (const [name, rows, choice] of [
    ['Cover material', ['Printed', 'Linen', 'Leatherette'], 'Linen'],
    ['Lamination', ['Matte', 'Gloss', 'Soft touch'], 'Soft touch'],
  ] as const) {
    await field(page, name).click()
    await settled(page.locator('.pk-select-pop'))
    await expect(
      list(page).getByRole('option').locator('.pk-list-text'),
    ).toHaveText([...rows])
    await expect(list(page).locator('.pk-list-tick')).toHaveCount(1)
    await expect(list(page).getByRole('option').first()).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await option(page, choice).click()
    await expect(list(page)).toHaveCount(0)
    await expect(field(page, name)).toContainText(choice)
  }
  expect(await texts(page)).toEqual([FEWEST])
  await expect(shopLine(page)).toHaveText('Bleed 3.175 mm, safe 12.7 mm')
  await expectBox(
    pop(page),
    { height: before.height, y: before.y },
    'popover after the picks',
  )
  expect(await css(shopLine(page), 'color')).toBe(INK_2)
})
