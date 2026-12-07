import type { Locator, Page } from '@playwright/test'
import { type Point, pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master tools (redesign stage rd-masters, item M10): Designer spec `rd-masters` 3 ("Tool that is
// off": `Frame` 32 × 32 in its place, the icon at 28 %, `aria-disabled`; the tooltip `Photo frames come from
// layouts` 212 × 28, centred on the tool, 16 px above it; `MasterInspector` name picked: the text on ink 16 %, 3 px
// above and under), 4.1 (`New master`: the next letter, `Untitled`, opens at once with the name picked), 4.4 (`F`
// does nothing; the tooltip after 300 ms and at once with keyboard focus; Esc first ends typing), 5 (ME03, ME05), 6
// (M10); hand-off 4.4 `10b`, `10d`. 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = [18, 19, 17] as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/parent-spreads?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** `over` with `ink` at `alpha` on it, channel by channel. */
const mix = (over: readonly number[], alpha: number) =>
  [0, 1, 2].map((k) => (over[k] ?? 0) * (1 - alpha) + (INK[k] ?? 0) * alpha)

function paintIs(
  px: readonly number[] | undefined,
  rgb: readonly number[],
  what: string,
) {
  for (let k = 0; k < 3; k++)
    expect(
      Math.abs((px?.[k] ?? 0) - (rgb[k] ?? 0)),
      `${what}: ${String(px?.slice(0, 3))} vs ${rgb.map(Math.round).join(',')}`,
    ).toBeLessThanOrEqual(3)
}

const bar = (page: Page) => page.locator('.pk-spreadbar')
const tool = (page: Page, name: string) =>
  bar(page).getByRole('radio', { name, exact: true })
const tip = (page: Page) => page.getByRole('tooltip')
const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const header = (page: Page) => panel(page).locator('.pk-insp-h')
const nameField = (page: Page) =>
  panel(page).getByRole('textbox', { name: 'Name', exact: true })
const cells = (page: Page) => page.locator('.pk-mrow .pk-mcell')

/** The darkest pixel of a tool's 32 × 32 box (its icon's strokes) and its ground (a corner). */
async function toolPaint(t: Locator) {
  const pts: Point[] = []
  for (let y = 4; y < 28; y++) for (let x = 4; x < 28; x++) pts.push({ x, y })
  const px = await pixelsAt(t, [{ x: 1, y: 1 }, ...pts])
  const [ground, ...icon] = px
  const dark = icon.reduce((a, p) => ((p[0] ?? 255) < (a[0] ?? 255) ? p : a))
  return { ground: ground ?? [], dark }
}

test('ME03: the Frame tool off in its place, its tooltip 16 px above', async ({
  page,
}) => {
  await open(page, 'Frame tool under the pointer')
  const frame = tool(page, 'Frame')
  const b = await box(frame)
  near(b.width, 32, 'tool width')
  near(b.height, 32, 'tool height')
  near(b.y, 844, 'tool y (8 under the bar top 836)')
  await expect(frame).toHaveAttribute('aria-disabled', 'true')
  await expect(frame).not.toHaveAttribute('disabled', /.*/)
  await expect(frame).not.toBeChecked()
  await expect(tool(page, 'Select')).toBeChecked()

  // the order of the bar's tools is kept: Select, Frame, Text
  const sel = await box(tool(page, 'Select'))
  const txt = await box(tool(page, 'Text'))
  expect(sel.x).toBeLessThan(b.x)
  expect(b.x).toBeLessThan(txt.x)

  // by paint: the icon at 28 % (its strokes ink at .28 on the bar), the Text tool's at full ink
  const off = await toolPaint(frame)
  paintIs(off.dark, mix(off.ground, 0.28), 'Frame icon at 28 %')
  const on = await toolPaint(tool(page, 'Text'))
  paintIs(on.dark, INK, 'Text icon at full ink')

  // the tooltip: plain, 212 × 28, centred on the tool, 16 px above it
  await expect(tip(page)).toHaveText('Photo frames come from layouts')
  await expect(tip(page).locator('kbd')).toHaveCount(0)
  const t = await box(tip(page))
  near(t.width, 212, 'tooltip width')
  near(t.height, 28, 'tooltip height')
  near(t.x + t.width / 2, b.x + b.width / 2, 'tooltip centre')
  near(b.y - (t.y + t.height), 16, 'tooltip above the tool')
})

test('ME03: F and a press keep the tool; the tooltip at once with keyboard focus', async ({
  page,
}) => {
  await open(page, 'Master B')
  await expect(tip(page)).toHaveCount(0)

  // under the pointer: the tooltip after the 300 ms
  const fb = await box(tool(page, 'Frame'))
  // (react-aria counts hover once the pointer has moved on the page: move elsewhere first)
  await page.mouse.move(700, 400)
  await page.mouse.move(fb.x + 16, fb.y + 16, { steps: 4 })
  await expect(tip(page)).toHaveText('Photo frames come from layouts')

  // a press picks nothing (aria-disabled: Playwright would wait for it to be enabled; the pointer presses it all
  // the same)
  await tool(page, 'Frame').click({ force: true })
  await expect(tool(page, 'Select')).toBeChecked()
  await expect(tool(page, 'Frame')).not.toBeChecked()
  await page.mouse.move(700, 400)
  await expect(tip(page)).toHaveCount(0)

  // with the table's keyboard, F does nothing and says nothing (no live region's words change)
  await page.getByRole('application', { name: 'Master B' }).focus()
  const said = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[role="status"], [role="alert"], [aria-live]',
        ),
      ]
        .map((el) => el.textContent)
        .join('|'),
    )
  const before = await said()
  await page.keyboard.press('f')
  await page.keyboard.press('F')
  await expect(tool(page, 'Select')).toBeChecked()
  await expect(tool(page, 'Frame')).not.toBeChecked()
  // past the status line's and the tooltip's 300 ms
  await page.evaluate(() => new Promise((r) => setTimeout(r, 400)))
  expect(await said()).toBe(before)
  await expect(tip(page)).toHaveCount(0)

  // keyboard focus: the tooltip at once (well inside the pointer's 300 ms), the tool still a Tab stop
  await page.keyboard.press('Shift')
  const shown = await tool(page, 'Frame').evaluate(async (el) => {
    const t0 = performance.now()
    ;(el as HTMLElement).focus()
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    )
    return {
      tip: document.querySelector('[role="tooltip"]')?.textContent ?? '',
      ms: performance.now() - t0,
      focused: document.activeElement === el,
    }
  })
  expect(shown.focused).toBe(true)
  expect(shown.tip).toBe('Photo frames come from layouts')
  expect(shown.ms).toBeLessThan(300)
  // Space on the off tool picks nothing either
  await page.keyboard.press('Space')
  await expect(tool(page, 'Select')).toBeChecked()
})

test('ME05: a master just made, C, its name picked', async ({ page }) => {
  await open(page, 'New master')
  await expect(band(page).locator('b')).toHaveText('Editing master C')
  await expect(band(page)).toContainText('No spread uses it yet')
  await expect(header(page)).toContainText('Master C')
  await expect(header(page)).toContainText('Untitled, not used yet')
  await expect(bar(page)).toContainText('Master C')

  const name = nameField(page)
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Untitled')
  const sel = await name.evaluate((el) => {
    const i = el as HTMLInputElement
    return [i.selectionStart, i.selectionEnd]
  })
  expect(sel).toEqual([0, 8])

  // by paint: the open field (1.5 px ink edge), the picked text on ink 16 %, reaching 3 px above and under the
  // text's box (Studio `.k-picked-text`: the span's box and a 3 px shadow each way)
  const fld = name.locator('xpath=..')
  const f = await box(fld)
  near(f.width, 268, 'field width')
  near(f.height, 28, 'field height')
  // the text's box: the field's font in a plain span (its content area)
  const textBox = await name.evaluate((el) => {
    const s = document.createElement('span')
    s.textContent = 'Untitled'
    s.style.font = getComputedStyle(el).font
    s.style.lineHeight = 'normal'
    document.body.append(s)
    const h = s.getBoundingClientRect().height
    s.remove()
    return h
  })
  // the field's first 60 px across (the name's letters start at 6), row by row
  const XS = Array.from({ length: 54 }, (_, i) => i + 6)
  const grid = await pixelsAt(
    fld,
    Array.from({ length: 28 }, (_, y) => XS.map((x) => ({ x, y }))).flat(),
  )
  const rowOf = (y: number) => grid.slice(y * XS.length, (y + 1) * XS.length)
  paintIs(rowOf(0)[2], INK, 'the field edge, ink')
  const [ground = []] = await pixelsAt(fld, [{ x: f.width - 20, y: 14 }])
  const picked = mix(ground, 0.16)
  const isPicked = (p: readonly number[] | undefined) =>
    [0, 1, 2].every((k) => Math.abs((p?.[k] ?? 0) - (picked[k] ?? 0)) <= 3)
  // a row of the band: some of it on ink 16 % (the letters cover much of a row; outside the band only the ground)
  const band16 = Array.from({ length: 28 }, (_, y) => y).filter(
    (y) => rowOf(y).filter((p) => isPicked(p)).length >= 3,
  )
  const top = band16[0] ?? 0
  const bottom = band16.at(-1) ?? 0
  expect(
    Math.abs(bottom - top + 1 - (textBox + 6)),
    `the picked band ${String(bottom - top + 1)} = the text's box ${String(textBox)} + 3 + 3`,
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs((top + bottom + 1) / 2 - 14),
    'band centred',
  ).toBeLessThanOrEqual(1)
  // the letters stand inside the band, at least 3 px from either end
  const letters = band16.filter((y) =>
    rowOf(y).some((p) => !isPicked(p) && (p[1] ?? 255) < 200),
  )
  expect(letters.length, 'the letters on the band').toBeGreaterThan(0)
  expect(
    (letters[0] ?? 0) - top,
    'band above the letters',
  ).toBeGreaterThanOrEqual(3)
  expect(
    bottom - (letters.at(-1) ?? 0),
    'band under the letters',
  ).toBeGreaterThanOrEqual(3)

  // typing replaces it
  await page.keyboard.type('Travel')
  await expect(name).toHaveValue('Travel')
  await page.keyboard.press('Enter')
  await expect(header(page)).toContainText('Travel, not used yet')
  const after = await pixelsAt(
    fld,
    XS.map((x) => ({ x, y: top })),
  )
  expect(
    after.filter((p) => isPicked(p)).length,
    'nothing picked after typing',
  ).toBe(0)

  // Done: C third in the row, not used yet
  await done(page).click()
  await expect(cells(page)).toHaveCount(3)
  await expect(cells(page).nth(2)).toHaveAttribute('data-letter', 'C')
  await expect(cells(page).nth(2)).toContainText('Travel')
  await expect(cells(page).nth(2)).toContainText('not used yet')
})

test('ME05: Done untouched keeps Untitled; Esc first ends typing', async ({
  page,
}) => {
  await open(page, 'New master')
  await expect(nameField(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(nameField(page)).not.toBeFocused()
  await expect(nameField(page)).toHaveValue('Untitled')
  await expect(band(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(band(page)).toHaveCount(0)
  await expect(cells(page).nth(2)).toHaveAttribute('data-letter', 'C')
  await expect(cells(page).nth(2)).toContainText('Untitled')
  await expect(cells(page).nth(2)).toContainText('not used yet')
})

test('New master in the whole book opens C at once, its name picked', async ({
  page,
}) => {
  await open(page, 'Master A')
  await done(page).click()
  await page
    .locator('.pk-mrow')
    .getByRole('button', { name: 'New master' })
    .click()
  await expect(band(page).locator('b')).toHaveText('Editing master C')
  await expect(band(page)).toContainText('No spread uses it yet')
  await expect(nameField(page)).toBeFocused()
  await expect(nameField(page)).toHaveValue('Untitled')
  await page.keyboard.type('Covers')
  await page.keyboard.press('Enter')
  // the pager pages to B and back; C's name is no longer picked
  await bar(page).getByRole('button', { name: 'Previous spread' }).click()
  await expect(header(page)).toContainText('Master B')
  await bar(page).getByRole('button', { name: 'Next spread' }).click()
  await expect(header(page)).toContainText('Covers, not used yet')
  await expect(nameField(page)).not.toBeFocused()
  await done(page).click()
  await expect(cells(page).nth(2)).toContainText('Covers')
})
