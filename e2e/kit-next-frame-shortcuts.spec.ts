import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The Shortcuts sheet in the new kit (redesign stage rd-frame, item R4): spec `rd-frame` 3 (ShortcutsSheet), 4.5,
// 4.6, 5 (scenario A13) and its R4 check line; rd-foundation-1 3 (a tall sheet scrolls inside). Numbers are the
// Studio's measured board `02d` (`out-measure.txt`; columns after the key check) and the Designer's mock-up of two
// columns (`mockup.png` 2: 640 × 682.52), ≤ 0.5 px, read against the frame's own box; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = 'rgb(250, 251, 248)'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const SCRIM = 'rgba(232, 234, 230, 0.86)'
// the three rows rd-frame took out, back with rd-book B4 (its keys of the whole book)
const BACK = ['Open the spread', 'Previous, next spread', 'Shuffle the spread']

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, query = '') {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}${query}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values, relative to `origin` (the frame), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  origin: { x: number; y: number } = { x: 0, y: 0 },
) {
  const b = await box(loc)
  const got = {
    x: b.x - origin.x,
    y: b.y - origin.y,
    width: b.width,
    height: b.height,
  }
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(got[k as keyof typeof got] - v),
      `${loc.toString()} ${k} = ${String(got[k as keyof typeof got])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const frame = (page: Page) => page.locator('.pk-frame')
const sheet = (page: Page) =>
  page.getByRole('dialog', { name: 'Shortcuts', exact: true })
const scrim = (page: Page) => page.locator('.pk-keyscrim')
const close = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Close', exact: true })
const rows = (page: Page) => sheet(page).locator('.pk-keyrow')
const cols = (page: Page) => sheet(page).locator('.pk-keycol')
const heads = (page: Page) => sheet(page).locator('.pk-keyhead')
const mid = (page: Page) => sheet(page).locator('.pk-keymid')
const more = (page: Page) =>
  page.getByRole('button', { name: 'More', exact: true })
const row = (page: Page, what: string) =>
  rows(page).filter({
    has: page.locator('.pk-keyrow-what').getByText(what, { exact: true }),
  })

/** The sheet's fade and rise have run (sizes are read after them). */
async function settled(page: Page) {
  await expect(sheet(page)).toBeVisible()
  await scrim(page).evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  )
}

test('A13 Shortcuts: the sheet of 02d after the key check, its box, columns and rows', async ({
  page,
}) => {
  await open(page, 'Shortcuts')
  await settled(page)
  const f = await box(frame(page))
  await expect(sheet(page)).toHaveAttribute('aria-modal', 'true')
  // the scrim covers the frame, the Finish sheet's
  await expectBox(
    scrim(page),
    { x: 0, y: 0, width: f.width, height: f.height },
    f,
  )
  expect(await css(scrim(page), 'background-color')).toBe(SCRIM)
  // out-measure 02d: sheet 252, 180.73, 936 × 538.52; × 1142, 192.73; title 288, 210.73, 864 × 26.52. rd-design
  // D21's four Design rows (spec rd-design 4.12) make Design's column 116 taller: the sheet 654.52, 58 higher
  await expectBox(
    sheet(page),
    { x: 252, y: 122.73, width: 936, height: 654.52 },
    f,
  )
  await expectBox(close(page), { x: 1142, y: 134.73, width: 34, height: 34 }, f)
  const title = sheet(page).getByRole('heading', { name: 'Shortcuts' })
  await expectBox(title, { x: 288, y: 152.73, width: 864, height: 26.52 }, f)
  expect(await css(title, 'font-weight')).toBe('800')
  expect(await css(title, 'font-size')).toBe('26px')
  expect(await css(sheet(page), 'background-color')).toBe(SURFACE)
  expect(await css(sheet(page), 'border-radius')).toBe('12px')
  expect(await css(sheet(page), 'padding')).toBe('30px 36px 28px')
  expect(await css(sheet(page), 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px, rgba(18, 19, 17, 0.45) 0px 40px 80px -30px',
  )
  // three columns 261.33 wide, 40 apart; Design the tallest (556)
  await expect(cols(page)).toHaveCount(3)
  await expectBox(
    cols(page).nth(0),
    { x: 288, y: 193.25, width: 261.33, height: 343 },
    f,
  )
  await expectBox(
    cols(page).nth(1),
    { x: 589.33, y: 193.25, width: 261.33, height: 314 },
    f,
  )
  await expectBox(
    cols(page).nth(2),
    { x: 890.66, y: 193.25, width: 261.34, height: 556 },
    f,
  )
  await expect(heads(page)).toHaveText([
    'Anywhere',
    'View',
    'Whole book and spreads',
    'Photos',
    'Design',
  ])
  await expectBox(heads(page).nth(1), { x: 288, y: 386.25, height: 34 }, f)
  await expectBox(heads(page).nth(3), { x: 589.33, y: 415.25, height: 34 }, f)
  expect(await css(heads(page).nth(0), 'font-weight')).toBe('600')
  expect(await css(heads(page).nth(0), 'font-size')).toBe('13px')
  // 35 rows (rd-book B4 brought back Enter, ← → and S; rd-design D21 Enter, Esc, Shift F10, Shift [ ]), 29 tall
  // with a hairline above
  await expect(rows(page)).toHaveCount(35)
  await expectBox(
    rows(page).nth(0),
    { x: 288, y: 227.25, width: 261.33, height: 29 },
    f,
  )
  for (const h of await rows(page).evaluateAll((els) =>
    els.map((e) => e.getBoundingClientRect().height),
  ))
    expect(Math.abs(h - 29)).toBeLessThanOrEqual(0.5)
  const words = await sheet(page).locator('.pk-keyrow-what').allTextContents()
  for (const back of BACK) expect(words).toContain(back)
  expect(words.slice(0, 5)).toEqual([
    'Undo',
    'Redo',
    'Save now',
    'This list',
    'Close, or back to the whole book',
  ])
  const first = rows(page).nth(0)
  expect(await css(first, 'border-top')).toBe('1px solid rgba(18, 19, 17, 0.1)')
  expect(await css(first, 'font-size')).toBe('12.5px')
  expect(await css(first, 'font-weight')).toBe('400')
  expect(await css(first, 'color')).toBe(INK)
  await expect(first.locator('kbd')).toHaveText(['Ctrl', 'Z'])
  // words between the caps: 11.5 --ink-3, 6 apart
  const pointer = row(page, 'Zoom at the pointer')
  await expect(pointer.locator('.pk-keyrow-keys > *')).toHaveText([
    'Ctrl',
    'wheel',
    'or',
    'pinch',
  ])
  const keys = pointer.locator('.pk-keyrow-keys')
  expect(await css(keys, 'color')).toBe(INK_3)
  expect(await css(keys, 'font-size')).toBe('11.5px')
  expect(await css(keys, 'column-gap')).toBe('6px')
  // focus on ×
  await expect(close(page)).toBeFocused()
  // paint (once): the sheet's surface and the scrim over the frame
  const s = await box(sheet(page))
  const [inSheet = []] = await pixelsAt(sheet(page), [{ x: 20, y: 6 }])
  expect(inSheet.slice(0, 3)).toEqual([250, 251, 248])
  const [onScrim = []] = await pixelsAt(scrim(page), [
    { x: s.x - f.x - 100, y: s.y - f.y + 200 },
  ])
  // the scrim's light grey over the stand-in, not the table's own paint
  expect(onScrim).toHaveLength(4)
  for (const [i, c] of [232, 234, 230].entries())
    expect(Math.abs((onScrim[i] ?? 0) - c)).toBeLessThanOrEqual(12)
})

test('A01: ? opens the sheet, Esc closes it and the focus goes back', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expect(sheet(page)).toHaveCount(0)
  const finish = page.getByRole('button', { name: 'Finish', exact: true })
  await finish.focus()
  await page.keyboard.press('?')
  await settled(page)
  await expect(close(page)).toBeFocused()
  // focus stays inside while it is open
  await page.keyboard.press('Tab')
  await expect(sheet(page).locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(finish).toBeFocused()
  // × and a click on the scrim close too
  await page.keyboard.press('?')
  await settled(page)
  await close(page).click()
  await expect(sheet(page)).toHaveCount(0)
  await page.keyboard.press('?')
  await settled(page)
  const f = await box(frame(page))
  await page.mouse.click(f.x + 60, f.y + 300)
  await expect(sheet(page)).toHaveCount(0)
})

test('A01: the "…" menu\'s Shortcuts row opens the sheet; closed, the focus is on "…"', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await more(page).click()
  await page.getByRole('menuitem', { name: /^Shortcuts/ }).click()
  await settled(page)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(close(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(more(page)).toBeFocused()
})

test('A08 Rename: ? in the field is a character, not the sheet', async ({
  page,
}) => {
  await open(page, 'Rename')
  const field = page.getByRole('textbox')
  await field.click()
  await page.keyboard.press('End')
  await page.keyboard.press('?')
  await expect(field).toHaveValue(/\?$/)
  await expect(sheet(page)).toHaveCount(0)
})

test('platform=mac: the caps read ⌘ ⇧ ⌥ ⌫, modifiers in the order ⌥ ⇧ ⌘', async ({
  page,
}) => {
  await open(page, 'Shortcuts', '&platform=mac')
  await settled(page)
  await expect(row(page, 'Undo').locator('kbd')).toHaveText(['⌘', 'Z'])
  await expect(row(page, 'Redo').locator('kbd')).toHaveText(['⇧', '⌘', 'Z'])
  await expect(row(page, 'To front, to back').locator('kbd')).toHaveText([
    '⇧',
    '⌘',
    ']',
    '[',
  ])
  // Lock is Ctrl L (rd-design 4.1, 4.12)
  await expect(row(page, 'Lock').locator('kbd')).toHaveText(['⌘', 'L'])
  await expect(row(page, "The frame's menu").locator('kbd')).toHaveText([
    '⇧',
    'F10',
  ])
  await expect(row(page, 'Move the spread').locator('kbd')).toHaveText([
    '⌥',
    '↑',
    '⌥',
    '↓',
  ])
  await expect(row(page, 'Delete the frame').locator('kbd')).toHaveText(['⌫'])
  await expect(sheet(page).locator('kbd', { hasText: 'Ctrl' })).toHaveCount(0)
  await expect(sheet(page).locator('kbd', { hasText: 'Shift' })).toHaveCount(0)
})

test.describe('a window 1024 wide', () => {
  test.use({ viewport: { width: 1024, height: 768 } })

  test('two columns: 640 wide, the first four groups in the first, Design in the second; 35 rows scroll inside', async ({
    page,
  }) => {
    await open(page, 'Shortcuts')
    await settled(page)
    const f = await box(frame(page))
    expect(f.width).toBe(1024)
    // rd-book B4's three rows make the first column 87 taller: 769.52 would not fit 768 − 32, so the sheet
    // stands 16 from the frame's edges and scrolls inside (rd-frame Spec 4.6, rd-foundation-1 4.4)
    await expectBox(
      sheet(page),
      { x: 192, y: 16, width: 640, height: f.height - 32 },
      f,
    )
    const s = await box(sheet(page))
    await expectBox(
      cols(page).nth(0),
      { x: 228, y: s.y - f.y + 70.52, width: 264 },
      f,
    )
    await expectBox(cols(page).nth(1), { x: 228, width: 264 }, f)
    await expectBox(
      cols(page).nth(2),
      { x: 532, y: s.y - f.y + 70.52, width: 264, height: 556 },
      f,
    )
    const c0 = await box(cols(page).nth(0))
    const c1 = await box(cols(page).nth(1))
    expect(Math.abs(c1.y - (c0.y + c0.height + 14))).toBeLessThanOrEqual(0.5)
    await expect(rows(page)).toHaveCount(35)
    // the columns scroll inside in a window this tall now
    await expect(mid(page)).toHaveAttribute('tabindex', '0')
  })
})

test('A10 Window 1024: the sheet follows the frame, not the window (two columns)', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await page.keyboard.press('?')
  await settled(page)
  const f = await box(frame(page))
  const s = await box(sheet(page))
  expect(s.width).toBeCloseTo(640, 1)
  expect(Math.abs(s.x - f.x - 192)).toBeLessThanOrEqual(0.5)
  // the scrim stays inside the frame
  await expectBox(
    scrim(page),
    { x: 0, y: 0, width: f.width, height: f.height },
    f,
  )
})

test.describe('a window 1024 × 500', () => {
  test.use({ viewport: { width: 1024, height: 500 } })

  test('the sheet scrolls inside: the title and × stay, the page does not scroll', async ({
    page,
  }) => {
    await open(page, 'Shortcuts')
    await settled(page)
    const f = await box(frame(page))
    await expectBox(
      sheet(page),
      { y: 16, height: f.height - 32, width: 640 },
      f,
    )
    const m = mid(page)
    await expect(m).toHaveAttribute('tabindex', '0')
    await expect(m).toHaveAttribute('data-below', '')
    await expect(m).not.toHaveAttribute('data-above', '')
    const title = sheet(page).getByRole('heading', { name: 'Shortcuts' })
    const t0 = await box(title)
    const x0 = await box(close(page))
    // the wheel scrolls the columns, not the page
    const mb = await box(m)
    await page.mouse.move(mb.x + 100, mb.y + 100)
    await page.mouse.wheel(0, 2000)
    await expect.poll(() => m.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    await expect(m).toHaveAttribute('data-above', '')
    await expect
      .poll(() =>
        m.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop),
      )
      .toBeLessThanOrEqual(0.5)
    await expect(m).not.toHaveAttribute('data-below', '')
    await expectBox(title, { x: t0.x, y: t0.y })
    await expectBox(close(page), { x: x0.x, y: x0.y })
    expect(
      await page.evaluate(() => [
        document.scrollingElement?.scrollTop ?? 0,
        window.scrollY,
      ]),
    ).toEqual([0, 0])
    // the last row is reachable
    await expect(row(page, 'Delete the frame')).toBeInViewport()
  })
})
