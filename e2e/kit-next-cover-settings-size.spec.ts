import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Book settings' size (redesign stage rd-cover, item C12): spec rd-cover 3 (`SizeList`, Wrong number), 4.7
// (Orientation, W × H, a wrong number, Esc), 6 (C12), scenarios BS03 and BS04; Studio `36` figures 1 and 2
// (kit.css .k-menu.is-measures, .k-mi, .k-msep, .k-fld.is-err, .k-pop .k-msg). The popover at (276, 51), its
// Size rows at y 93, 127, 163, the control column from x 404. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
/** The popover hangs from the size button, right of the title: `Thailand, summer 2026` moves it this far right of the
 *  Studio's x pins below (rd-demo-book 4). */
const DX = 14.859375
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const HAIR = 'rgba(18, 19, 17, 0.1)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/book-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const pop = (page: Page) => page.locator('.pk-bs')
const sizeGroup = (page: Page) => pop(page).locator('.pk-bs-grp').first()
const topSize = (page: Page) =>
  page.locator('.pk-topbar .pk-size .pk-size-parts > span').first()
const pageSize = (page: Page) =>
  pop(page).getByRole('button', { name: /Page size/ })
const list = (page: Page) => page.locator('.pk-select-pop .pk-list')
const option = (page: Page, name: string) =>
  list(page)
    .getByRole('option')
    .filter({
      has: page.locator('.pk-list-text').getByText(name, { exact: true }),
    })
const width = (page: Page) => pop(page).getByRole('textbox', { name: 'Width' })
const height = (page: Page) =>
  pop(page).getByRole('textbox', { name: 'Height' })
const turn = (page: Page, name: 'Portrait' | 'Landscape') =>
  pop(page).getByRole('radio', { name })
const msg = (page: Page) => pop(page).locator('.pk-bs-msg')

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

async function listOpen(page: Page) {
  await settled(page.locator('.pk-select-pop'))
}

/** Types a number into a W / H field with the keyboard and keeps it with Enter. */
async function typeInto(field: Locator, text: string) {
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(text)
  await field.press('Enter')
}

const SIZES = [
  ['A6', '14.8 × 10.5 cm'],
  ['A5', '21 × 14.8 cm'],
  ['A4', '29.7 × 21 cm'],
  ['A3', '42 × 29.7 cm'],
  ['Letter', '27.9 × 21.6 cm'],
  ['Square 20', '20 × 20 cm'],
  ['Square 30', '30 × 30 cm'],
] as const

const portrait = (m: string) =>
  m.replace(/^([\d.]+) × ([\d.]+) cm$/, '$2 × $1 cm')

test('BS03: the size list 232 × 247 under Page size, measures the way the book is turned, the tick on Custom', async ({
  page,
}) => {
  await open(page, 'Page size list')
  await settled(pop(page))
  await listOpen(page)

  // the field: the control column (404, 93, 204 × 28); the list 4 px under it, left edges in line
  await expectBox(
    pageSize(page),
    { x: 404, y: 93, width: 204, height: 28 },
    'Page size field',
  )
  await expectBox(
    list(page),
    { x: 404, y: 125, width: 232, height: 247 },
    'list',
  )
  expect(await css(list(page), 'padding')).toBe('6px')
  expect(await css(list(page), 'border-radius')).toBe('12px')

  // rows 28 tall from y 131, 13 / 500; a 1 px rule with 5 px above and below; Custom last
  const rows = list(page).getByRole('option')
  await expect(rows).toHaveCount(8)
  for (const [i, [name, m]] of SIZES.entries()) {
    const row = rows.nth(i)
    await expect(row.locator('.pk-list-text')).toHaveText(name)
    await expectBox(
      row,
      { x: 410, y: 131 + 28 * i, width: 220, height: 28 },
      name,
    )
    expect(await css(row, 'border-radius')).toBe('7px')
    expect(await css(row, 'font-size')).toBe('13px')
    expect(await css(row, 'font-weight')).toBe('500')
    // the measure: at the right (the row's 10 px padding), 12 / 1 --ink-2, the interface face
    const measure = row.locator('.pk-sizelist-measure')
    await expect(measure).toHaveText(m)
    const r = await box(row)
    const mb = await box(measure)
    near(mb.x + mb.width, r.x + r.width - 10, `${name} measure's right end`)
    expect(await css(measure, 'font-size')).toBe('12px')
    expect(await css(measure, 'line-height')).toBe('12px')
    expect(await css(measure, 'color')).toBe(INK_2)
    expect(await css(measure, 'font-family')).toContain('Schibsted Grotesk')
    await expect(row.locator('.pk-list-tick')).toHaveCount(0)
  }
  const rule = list(page).locator('.pk-list-rule')
  await expectBox(rule, { y: 332, height: 1 }, 'rule')
  expect(await css(rule, 'background-color')).toBe(HAIR)
  const custom = rows.nth(7)
  await expect(custom).toHaveText('Custom')
  await expectBox(custom, { y: 338, height: 28 }, 'Custom')
  await expect(custom.locator('.pk-sizelist-measure')).toHaveCount(0)
  await expect(custom).toHaveAttribute('aria-selected', 'true')
  const tick = custom.locator('.pk-list-tick')
  await expectBox(tick, { width: 13, height: 13 }, 'tick')
  const cb = await box(custom)
  near((await box(tick)).x + 13, cb.x + cb.width - 10, "the tick's right end")

  // Esc closes the list, focus back on the field, the popover stays
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(pageSize(page)).toBeFocused()
  await expect(pop(page)).toBeVisible()
})

test('C12: a named size fills W and H in the book’s turn, the top bar follows; Orientation swaps them and the measures', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))
  await expect(topSize(page)).toHaveText('28 × 21 cm')
  await expect(width(page)).toHaveValue('280')
  await expect(height(page)).toHaveValue('210')

  await pageSize(page).click()
  await listOpen(page)
  await option(page, 'A4').click()
  await expect(list(page)).toHaveCount(0)
  await expect(pageSize(page)).toContainText('A4')
  await expect(width(page)).toHaveValue('297')
  await expect(height(page)).toHaveValue('210')
  await expect(topSize(page)).toHaveText('29.7 × 21 cm')
  await expect(turn(page, 'Landscape')).toBeChecked()

  // Portrait: W and H swap, the top bar and the list's measures follow, the size stays A4
  await turn(page, 'Portrait').click()
  await expect(width(page)).toHaveValue('210')
  await expect(height(page)).toHaveValue('297')
  await expect(topSize(page)).toHaveText('21 × 29.7 cm')
  await expect(pageSize(page)).toContainText('A4')
  await pageSize(page).click()
  await listOpen(page)
  const rows = list(page).getByRole('option')
  for (const [i, [name, m]] of SIZES.entries()) {
    await expect(rows.nth(i).locator('.pk-sizelist-measure')).toHaveText(
      portrait(m),
      { useInnerText: true },
    )
    await expect(rows.nth(i).locator('.pk-list-text')).toHaveText(name)
  }
  await expect(option(page, 'A4')).toHaveAttribute('aria-selected', 'true')
  await expect(option(page, 'A4').locator('.pk-list-tick')).toHaveCount(1)

  // A named size picked in portrait: short side first
  await option(page, 'Letter').click()
  await expect(width(page)).toHaveValue('216')
  await expect(height(page)).toHaveValue('279')
  await expect(topSize(page)).toHaveText('21.6 × 27.9 cm')
})

test('C12: a typed number makes the size Custom, also when it equals a named size; the turn follows its shape', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))

  // Custom 280 × 210 → W 297: A4's measures, still Custom
  await typeInto(width(page), '297')
  await expect(width(page)).toHaveValue('297')
  await expect(pageSize(page)).toContainText('Custom')
  await expect(topSize(page)).toHaveText('29.7 × 21 cm')

  // a named size, then a number typed into H: Custom again
  await pageSize(page).click()
  await listOpen(page)
  await option(page, 'A5').click()
  await expect(pageSize(page)).toContainText('A5')
  await expect(width(page)).toHaveValue('210')
  await expect(height(page)).toHaveValue('148')
  await typeInto(height(page), '150')
  await expect(pageSize(page)).toContainText('Custom')
  await expect(topSize(page)).toHaveText('21 × 15 cm')

  // H typed past W: the book turns portrait
  await typeInto(height(page), '300')
  await expect(turn(page, 'Portrait')).toBeChecked()
  await expect(topSize(page)).toHaveText('21 × 30 cm')
})

test('C12: a square size turns Orientation off; a size that is not square turns it on again', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))
  await expect(turn(page, 'Portrait')).toBeEnabled()

  await pageSize(page).click()
  await listOpen(page)
  await option(page, 'Square 20').click()
  await expect(width(page)).toHaveValue('200')
  await expect(height(page)).toHaveValue('200')
  await expect(topSize(page)).toHaveText('20 × 20 cm')
  await expect(turn(page, 'Portrait')).toBeDisabled()
  await expect(turn(page, 'Landscape')).toBeDisabled()

  // a typed number that leaves it square keeps it off; one that does not turns it on
  await typeInto(width(page), '250')
  await expect(pageSize(page)).toContainText('Custom')
  await expect(turn(page, 'Landscape')).toBeEnabled()
  await expect(turn(page, 'Landscape')).toBeChecked()
  await typeInto(height(page), '250')
  await expect(turn(page, 'Portrait')).toBeDisabled()
})

test('BS04: a wrong number: the error field, the line under the row (painted); the book keeps its size; Esc brings it back', async ({
  page,
}) => {
  await open(page, 'A wrong number')
  await settled(pop(page))

  // W holds 620 in the error state: inset 1.5 px ink, the 14 px triangle at its right end
  await expect(width(page)).toHaveValue('620')
  await expect(width(page)).toHaveAttribute('aria-invalid', 'true')
  const fld = pop(page).locator('.pk-numberfield .pk-fld').first()
  expect(await css(fld, 'box-shadow')).toBe(`${INK} 0px 0px 0px 1.5px inset`)
  const wrong = fld.locator('.pk-fld-wrong')
  await expectBox(wrong, { width: 14, height: 14 }, 'triangle')
  const f = await box(fld)
  const t = await box(wrong)
  expect(t.x + t.width).toBeLessThanOrEqual(f.x + f.width - 6)
  expect(t.x).toBeGreaterThan((await box(fld.locator('.pk-fld-unit'))).x)
  await expect(
    pop(page).locator('.pk-numberfield .pk-fld').nth(1),
  ).not.toHaveAttribute('data-invalid')

  // the line: under the W × H row (163 + 28 + 6), the control column (112 px in), 12 / 1.3 / 500 ink, 13 px triangle, gap 6
  const line = msg(page)
  await expect(line).toHaveText('A page side is 50 to 500 mm')
  await expectBox(line, { x: 292, y: 197, width: 316 }, 'line')
  expect(await css(line, 'padding-left')).toBe('112px')
  const m = line.locator('.pk-msg')
  expect(await css(m, 'font-size')).toBe('12px')
  expect(await css(m, 'line-height')).toBe('15.6px')
  expect(await css(m, 'font-weight')).toBe('500')
  expect(await css(m, 'color')).toBe(INK)
  const tri = m.locator('svg')
  await expectBox(tri, { x: 404, width: 13, height: 13 }, 'line triangle')
  near(
    (await box(m.locator('span'))).x,
    404 + DX + 13 + 6,
    "the line's words after the triangle",
  )
  // the field points at the line
  const id = await line.getAttribute('id')
  expect(await width(page).getAttribute('aria-describedby')).toContain(id)
  // the Size group grows by the line (150 + 6 + 15.6)
  await expectBox(sizeGroup(page), { y: 53, height: 171.6 }, 'Size group')

  // paint: the line's triangle shows in ink over the popover
  const tb = await box(tri)
  const points = [0.3, 0.5, 0.7].flatMap((fx) =>
    [0.55, 0.75, 0.9].map((fy) => ({
      x: tb.x - (292 + DX) + tb.width * fx,
      y: tb.y - 197 + tb.height * fy,
    })),
  )
  const px = await pixelsAt(line, points)
  expect(
    px.filter((p) => p.slice(0, 3).every((c) => c < 60)).length,
    'ink pixels of the line triangle',
  ).toBeGreaterThan(0)

  // the book keeps its last good size
  await expect(topSize(page)).toHaveText('28 × 21 cm')

  // Esc in the field: 280 again, no error, no line; the popover stays and the field keeps the focus
  await width(page).focus()
  await page.keyboard.press('Escape')
  await expect(width(page)).toHaveValue('280')
  await expect(width(page)).not.toHaveAttribute('aria-invalid', 'true')
  await expect(line).toHaveCount(0)
  await expect(pop(page)).toBeVisible()
  await expect(width(page)).toBeFocused()
  await expectBox(sizeGroup(page), { height: 150 }, 'Size group')

  // Esc with nothing to bring back closes the popover (C11)
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
})

test('C12: a number typed out of range or emptied is wrong; a good one clears it; Esc drops text not kept', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))

  await typeInto(height(page), '40')
  await expect(height(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(msg(page)).toHaveText('A page side is 50 to 500 mm')
  await expect(topSize(page)).toHaveText('28 × 21 cm')

  // a good number clears it and is kept
  await typeInto(height(page), '200')
  await expect(height(page)).not.toHaveAttribute('aria-invalid', 'true')
  await expect(msg(page)).toHaveCount(0)
  await expect(topSize(page)).toHaveText('28 × 20 cm')

  // emptied: wrong
  await height(page).click()
  await height(page).press('ControlOrMeta+a')
  await height(page).press('Backspace')
  await height(page).press('Enter')
  await expect(height(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(msg(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(height(page)).toHaveValue('200')
  await expect(msg(page)).toHaveCount(0)

  // typed, not kept: Esc brings the book's number back, the popover stays
  await height(page).press('ControlOrMeta+a')
  await height(page).pressSequentially('333')
  await page.keyboard.press('Escape')
  await expect(height(page)).toHaveValue('200')
  await expect(pop(page)).toBeVisible()
  await expect(topSize(page)).toHaveText('28 × 20 cm')
})
