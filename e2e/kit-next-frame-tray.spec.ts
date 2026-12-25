import type { Locator, Page } from '@playwright/test'
import { assertDocumentFitsViewport } from './fixtures/assertDocumentFitsViewport'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The photo tray in the new kit (redesign stage rd-frame, item R5): spec `rd-frame` 3 (Tray, TrayLine), 4.2,
// 5 (page editor-shell-filmstrip, scenarios B01, B04–B06, B09–B11) and its R5 check line. Numbers are the
// Studio's measured mock-ups (`out-measure.txt` 31, and 03 for the tray in the frame), ≤ 0.5 px; colours exact
// (computed). The board of `31` draws the tray without its top hairline: in the frame every part stands 0.5 px
// lower (03: head 823.55, strip 812.5, tile 818.55 under a tray at 802), so board values are taken + 0.5.

const NEXT = '/uikit/'
const SLUG = 'editor-shell-filmstrip'
const SURFACE = 'rgb(250, 251, 248)'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const EDGE_HOVER = 'rgba(18, 19, 17, 0.3)'
const LINE = 'rgba(18, 19, 17, 0.1)'
/** The tray's top at 1440 × 900 (03: 802; the tile is 7.1vh = 63.9, the tray tile + 34). */
const TOP = 802
/** A board value of `31` in the frame. */
const at = (board: number) => TOP + board + 0.5

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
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

const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate(
    (el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p),
    [prop, pseudo] as const,
  )

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const strip = (page: Page) => page.getByRole('grid', { name: 'Photo strip' })
const tiles = (page: Page) => strip(page).getByRole('row')
/** The strip is virtualized: it draws the tiles near its view, and counts all of them in `aria-rowcount`. Tile `i`
 *  of the strip (from 0) by its row index, wherever it stands in the DOM. */
const tileAt = (page: Page, i: number) =>
  strip(page).locator(`[role="row"][aria-rowindex="${String(i + 1)}"]`)
const picked = (page: Page) =>
  strip(page).locator('[role="row"][aria-selected="true"]')
const head = (page: Page) => tray(page).locator('.pk-tray-head')
const lowRes = (page: Page) =>
  tray(page).getByRole('button', { name: '1 low-res' })
const unplaced = (page: Page) =>
  tray(page).getByRole('switch', { name: 'Unplaced' })
/** The switch's label: what the pointer presses (the input itself is visually hidden). */
const unplacedLabel = (page: Page) => tray(page).locator('.pk-tray-switch')
const sortChip = (page: Page) =>
  tray(page).getByRole('button', { name: /^Sort: / })
const fill = (page: Page) =>
  tray(page).getByRole('button', { name: 'Fill empty frames' })
const folder = (page: Page) =>
  tray(page).getByRole('button', { name: 'Thailand 2026' })
const handle = (page: Page) =>
  page.getByRole('separator', { name: 'Tray height' })
const count = (page: Page) =>
  tray(page).locator('.pk-tray-l1 .pk-tray-mono').first()

/** The strip's photographs by their number in the book (`…/NN-160.webp`), in order. */
const order = (page: Page) =>
  strip(page)
    .locator('.pk-tile img')
    .evaluateAll((imgs) =>
      imgs.map(
        (i) =>
          /\/(\d{2})-160\.webp$/.exec(i.getAttribute('src') ?? '')?.[1] ?? '?',
      ),
    )

/** The book's three unplaced photographs (Spec rd-demo-book 4: `3 unplaced`). */
const UNPLACED = ['88', '89', '90']

test('B01 Photos placed: the tray at rest, numbers of spec 3 and the Studio', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  await expectBox(tray(page), { x: 0, y: TOP, width: 1440, height: 98 })
  expect(await css(tray(page), 'background-color')).toBe(SURFACE)
  expect(await css(tray(page), 'border-top-color')).toBe(LINE)
  // head: two lines 9 apart; line 1 on the baseline, gap 10; line 2 gap 12
  await expectBox(head(page), { x: 16, y: 823.55, height: 53.89 })
  const l1 = tray(page).locator('.pk-tray-l1')
  await expectBox(l1.getByText('Photos', { exact: true }), {
    x: 16,
    y: at(21.05),
    width: 45,
    height: 18.89,
  })
  await expect(count(page)).toHaveText('88 of 91 placed')
  // the words of this book (rd-demo-book), measured: `88 of 91 placed` 81 wide, `1 low-res` 50
  await expectBox(count(page), { x: 71, y: at(26.05), width: 81, height: 11.5 })
  expect(await css(count(page), 'color')).toBe(INK_2)
  expect(await css(count(page), 'font-size')).toBe('11.5px')
  await expectBox(lowRes(page), {
    x: 162,
    y: at(26.05),
    width: 50,
    height: 11.5,
  })
  await expect(lowRes(page)).toHaveAttribute('aria-pressed', 'false')
  expect(await css(lowRes(page), 'color')).toBe(INK_2)
  const sw = tray(page).locator('.pk-tray-switch')
  await expectBox(sw, { x: 16, y: at(52.94), width: 90, height: 18 })
  expect(await css(sw, 'color')).toBe(INK_2)
  expect(await css(sw, 'font-size')).toBe('12px')
  await expect(sortChip(page)).toHaveText('Added order')
  await expectBox(sortChip(page), {
    x: 118,
    y: at(48.94),
    width: 107,
    height: 26,
  })
  // the strip: 76 tall, tiles 63.89 (7.1vh), 8 apart; unplaced first, the divider, the placed faded
  await expectBox(strip(page), { x: 241, y: 812.5, width: 849, height: 76 })
  await expect(strip(page)).toHaveAttribute('aria-rowcount', '91')
  await expectBox(tiles(page).first(), {
    x: 243,
    y: 818.55,
    width: 95.83,
    height: 63.89,
  })
  await expectBox(tiles(page).nth(1), { x: 243 + 95.83 + 8 })
  expect((await order(page)).slice(0, 4)).toEqual([...UNPLACED, '01'])
  expect(await css(tiles(page).first(), 'opacity')).toBe('1')
  expect(await css(tiles(page).nth(3), 'opacity')).toBe('0.38')
  const placedPart = strip(page).getByRole('rowgroup', {
    name: 'Placed',
    exact: true,
  })
  const gap = await placedPart.evaluate((el) => {
    const s = getComputedStyle(el, '::before')
    return { w: s.width, h: s.height, bg: s.backgroundColor, ml: s.marginLeft }
  })
  expect(gap).toEqual({ w: '1px', h: '40px', bg: LINE, ml: '4px' })
  // Studio row 5 (head 209) drew the divider after four unplaced; this book has three (88, 89 3:2, 90 3:4): the
  // divider at x 243 + 95.83 + 8 + 95.83 + 8 + 47.92 + 8 + 4 = 510.58; it is the placed part's ::before, 4 px in
  await expectBox(placedPart, { x: 510.58 - 4 })
  // fade 36 px at the end with more
  expect(await css(strip(page), 'mask-image')).toContain('calc(100% - 36px)')
  await strip(page).evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
  await expect
    .poll(() => css(strip(page), 'mask-image'))
    .toMatch(
      /^linear-gradient\(90deg, rgba\(0, 0, 0, 0\), rgb\(0, 0, 0\) 36px\)$/,
    )
  // the two buttons
  // the folder button fits `Thailand 2026` (159 wide): the buttons stand 1 px right of the Studio's
  await expectBox(fill(page), { x: 1106, y: at(31), width: 143, height: 34 })
  expect(await css(fill(page), 'background-color')).toBe(
    'rgba(18, 19, 17, 0.07)',
  )
  await expectBox(folder(page), { x: 1265, y: at(31), width: 159, height: 34 })
  expect(await css(folder(page), 'font-weight')).toBe('500')
})

test('the tray is painted: surface, the tiles, Fill (one clipped screenshot)', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  await expect(tiles(page).first().locator('img')).toHaveAttribute(
    'data-pic',
    'there',
  )
  const t = await box(tray(page))
  const tile = await box(tiles(page).first())
  const f = await box(fill(page))
  const [surface, photo, button] = await pixelsAt(tray(page), [
    { x: 8, y: t.height / 2 },
    { x: tile.x - t.x + tile.width / 2, y: tile.y - t.y + tile.height / 2 },
    { x: f.x - t.x + 4, y: f.y - t.y + f.height / 2 },
  ])
  expect(surface?.slice(0, 3)).toEqual([250, 251, 248])
  // the photograph, not the tile's --table ground
  expect(photo?.slice(0, 3)).not.toEqual([232, 234, 230])
  expect(photo?.slice(0, 3)).not.toEqual([250, 251, 248])
  // --tint (.07 ink) over the surface: 233.76, 234.76, 231.83, as the compositor rounds them (±1)
  const ideal = [233.76, 234.76, 231.83]
  for (const [i, v] of (button ?? []).slice(0, 3).entries())
    expect(Math.abs(v - (ideal[i] ?? 0))).toBeLessThanOrEqual(1)
})

test('a tile’s tooltip is its file name', async ({ page }) => {
  await open(page, 'Photos placed')
  await page.mouse.move(10, 10)
  await tiles(page).first().hover()
  const tip = page.locator('.pk-tip')
  await expect(tip).toHaveText('88.webp')
  // after the divider: the first placed photo (01, the folder's first file)
  await tiles(page).nth(3).hover()
  await expect(tip).toHaveText('01.webp')
  await page.mouse.move(700, 300)
  await expect(tip).toHaveCount(0)
})

test('B04 Unplaced: the three unplaced photos, no divider, the count unchanged; off again shows all', async ({
  page,
}) => {
  await open(page, 'Unplaced')
  await expect(unplaced(page)).toBeChecked()
  await expect(tiles(page)).toHaveCount(3)
  expect(await order(page)).toEqual(UNPLACED)
  await expect(strip(page).getByRole('rowgroup')).toHaveCount(1)
  await expect(count(page)).toHaveText('88 of 91 placed')
  await expectBox(strip(page), { x: 241, width: 849 })
  await expectBox(tiles(page).first(), { x: 243 })
  // everything fits: no fade
  expect(await css(strip(page), 'mask-image')).toBe('none')
  await expect(fill(page)).toBeEnabled()
  await unplacedLabel(page).click()
  await expect(strip(page)).toHaveAttribute('aria-rowcount', '91')
})

test('B05 Every photo placed: one line in the strip’s place, Fill off', async ({
  page,
}) => {
  await open(page, 'Every photo placed')
  await expect(count(page)).toHaveText('91 of 91 placed')
  await expect(strip(page)).toHaveCount(0)
  const none = tray(page).locator('.pk-tray-none')
  await expect(none).toHaveText(
    'Every photo is in the book.Switch Unplaced off to see all 91.',
  )
  await expectBox(none, { x: 241, y: at(38.91), width: 849, height: 18.19 })
  expect(await css(none, 'font-size')).toBe('13px')
  expect(await css(none, 'color')).toBe(INK_2)
  const b = none.locator('b')
  expect(await css(b, 'color')).toBe(INK)
  expect(await css(b, 'font-weight')).toBe('600')
  await expect(fill(page)).toBeDisabled()
  expect(await css(fill(page), 'color')).toBe(INK_3)
  expect(await css(fill(page), 'background-color')).toBe(
    'rgba(18, 19, 17, 0.035)',
  )
  await expectBox(fill(page), { x: 1106, width: 143 })
  // off: all 91, each faded as placed
  await unplacedLabel(page).click()
  await expect(strip(page)).toHaveAttribute('aria-rowcount', '91')
})

test('B06 Three picked: the outline, `3 selected` in the link’s place', async ({
  page,
}) => {
  await open(page, 'Three picked')
  await expect(picked(page)).toHaveCount(3)
  const sel = tray(page).locator('.pk-tray-picked')
  await expect(sel).toHaveText('3 selected')
  await expectBox(sel, { x: 162, y: at(23.05), width: 57, height: 16.09 })
  expect(await css(sel, 'color')).toBe(INK)
  expect(await css(sel, 'font-weight')).toBe('500')
  await expect(lowRes(page)).toHaveCount(0)
  await expectBox(head(page), { width: 209 })
  await expectBox(strip(page), { x: 241, width: 849 })
  const first = picked(page).first()
  expect(await css(first, 'outline-style')).toBe('solid')
  expect(await css(first, 'outline-width')).toBe('2px')
  expect(await css(first, 'outline-color')).toBe(INK)
  expect(await css(first, 'outline-offset')).toBe('2px')
})

test('picking by pointer: click one, Shift a run, Ctrl one more, Esc lets go', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  const sel = tray(page).locator('.pk-tray-picked')
  await tiles(page).nth(1).click()
  await expect(picked(page)).toHaveCount(1)
  // one picked: the outline and no count
  await expect(sel).toHaveCount(0)
  await expect(lowRes(page)).toBeVisible()
  await tiles(page)
    .nth(3)
    .click({ modifiers: ['Shift'] })
  await expect(picked(page)).toHaveCount(3)
  await expect(sel).toHaveText('3 selected')
  await tiles(page)
    .nth(5)
    .click({ modifiers: ['ControlOrMeta'] })
  await expect(picked(page)).toHaveCount(4)
  await tiles(page)
    .nth(2)
    .click({ modifiers: ['ControlOrMeta'] })
  await expect(picked(page)).toHaveCount(3)
  // a plain click picks that one alone
  await tiles(page).nth(0).click()
  await expect(picked(page)).toHaveCount(1)
  await tiles(page)
    .nth(2)
    .click({ modifiers: ['Shift'] })
  await expect(sel).toHaveText('3 selected')
  await page.keyboard.press('Escape')
  await expect(picked(page)).toHaveCount(0)
  await expect(sel).toHaveCount(0)
})

test('picking by keys: one Tab stop, ← → Home End move, Shift extends, Ctrl moves and Space picks', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  await tiles(page).first().click()
  const isPicked = (i: number) =>
    expect(tileAt(page, i)).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowRight')
  await isPicked(1)
  await expect(picked(page)).toHaveCount(1)
  await page.keyboard.press('Shift+ArrowRight')
  await expect(picked(page)).toHaveCount(2)
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('2 selected')
  await page.keyboard.press('End')
  await isPicked(90)
  await expect(picked(page)).toHaveCount(1)
  await page.keyboard.press('Home')
  await isPicked(0)
  await page.keyboard.press('ControlOrMeta+ArrowRight')
  await isPicked(0)
  await expect(tiles(page).nth(1)).toBeFocused()
  await page.keyboard.press('Space')
  await isPicked(1)
  // the strip is one stop: Tab goes on to Fill empty frames
  await page.keyboard.press('Tab')
  await expect(fill(page)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(tiles(page).nth(1)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(picked(page)).toHaveCount(0)
})

test('B09 Low-res: the link pressed holds the one (87); with Unplaced the two narrow together', async ({
  page,
}) => {
  await open(page, 'Low-res')
  await expect(lowRes(page)).toHaveAttribute('aria-pressed', 'true')
  expect(await css(lowRes(page), 'color')).toBe(INK)
  expect(await css(lowRes(page), 'text-decoration-color')).toBe(INK)
  expect(await order(page)).toEqual(['87'])
  // 87 is placed: low-res and unplaced together hold none
  await unplacedLabel(page).click()
  await expect.poll(() => order(page)).toEqual([])
  await unplacedLabel(page).click()
  await lowRes(page).click()
  await expect(lowRes(page)).toHaveAttribute('aria-pressed', 'false')
  // the pointer off it: under the pointer a link goes to ink
  await page.mouse.move(700, 300)
  await expect.poll(() => css(lowRes(page), 'color')).toBe(INK_2)
  await expect(strip(page)).toHaveAttribute('aria-rowcount', '91')
})

test('B10 Sort menu: Added order ticked; Date taken and File name reorder each part', async ({
  page,
}) => {
  await open(page, 'Sort menu')
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitemradio')).toHaveText([
    'Added order',
    'Date taken',
    'File name',
  ])
  await expect(
    menu.getByRole('menuitemradio', { name: 'Added order' }),
  ).toHaveAttribute('aria-checked', 'true')
  await expect(menu.locator('.pk-mi-tick')).toHaveCount(1)
  // above the chip, left edges in line
  const m = await box(menu)
  const c = await box(sortChip(page))
  expect(Math.abs(m.x - c.x)).toBeLessThanOrEqual(0.5)
  expect(m.y + m.height).toBeLessThanOrEqual(c.y)
  await menu.getByRole('menuitemradio', { name: 'File name' }).click()
  await expect(sortChip(page)).toHaveText('File name')
  expect((await order(page)).slice(0, 4)).toEqual(['88', '89', '90', '01'])
  await sortChip(page).click()
  await expect(
    page.getByRole('menuitemradio', { name: 'File name' }),
  ).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('menuitemradio', { name: 'Date taken' }).click()
  await expect(sortChip(page)).toHaveText('Date taken')
  // month, then number: 88 and 90 of July, 89 of August; then 01 of June, the first placed
  expect((await order(page)).slice(0, 4)).toEqual(['88', '90', '89', '01'])
})

test('B11 On the cover: no Fill empty frames; the strip takes its room', async ({
  page,
}) => {
  await open(page, 'On the cover')
  await expect(fill(page)).toHaveCount(0)
  await expectBox(tray(page), { y: TOP, height: 98 })
  await expectBox(strip(page), { x: 241, width: 1249 - 241 })
  await expectBox(folder(page), { x: 1265, width: 159 })
})

test('the folder button opens its menu: Check for new photos, Change photo folder…', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  // the button's box at rest (pressed, it scales to .97)
  const f = await box(folder(page))
  await folder(page).click()
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Check for new photos',
    'Change photo folder…',
  ])
  await expectBox(menu, { width: 216 })
  const m = await box(menu)
  expect(
    Math.abs(m.x + m.width - (f.x + f.width)),
    `menu ${JSON.stringify(m)} button ${JSON.stringify(f)}`,
  ).toBeLessThanOrEqual(0.5)
  expect(m.y + m.height).toBeLessThanOrEqual(f.y)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(folder(page)).toBeFocused()
})

test('the height handle: the hairline, drag, ↑ ↓ by 8 inside 56–104, double click back', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  const h = handle(page)
  await expectBox(h, { x: 0, y: TOP - 2.5, width: 1440, height: 6 })
  expect(await css(h, 'cursor')).toBe('ns-resize')
  await expect(h).toHaveAttribute('aria-orientation', 'horizontal')
  expect(await css(h, 'background-color', '::after')).toBe('rgba(0, 0, 0, 0)')
  await h.hover()
  await expect
    .poll(() => css(h, 'background-color', '::after'))
    .toBe(EDGE_HOVER)
  // the line lies on the tray's top hairline
  await expectBox(tray(page), { y: TOP })
  const line = await h.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return r.y + Number.parseFloat(getComputedStyle(el, '::after').top)
  })
  expect(Math.abs(line - TOP)).toBeLessThanOrEqual(0.5)

  // drag up: taller, to the 104 px tile; down: to 56
  const b = await box(h)
  await page.mouse.move(700, b.y + 3)
  await page.mouse.down()
  await page.mouse.move(700, b.y - 20, { steps: 4 })
  // pressed 3 px under the handle's top, moved to 20 px above it: 23 px taller
  await expectBox(tiles(page).first(), { height: 63.89 + 23 })
  await page.mouse.move(700, b.y - 200, { steps: 4 })
  await page.mouse.up()
  await expectBox(tiles(page).first(), { height: 104 })
  await expectBox(tray(page), { height: 104 + 34, y: 900 - 138 })
  await expectBox(strip(page), { height: 116 })
  const b2 = await box(h)
  await page.mouse.move(700, b2.y + 3)
  await page.mouse.down()
  await page.mouse.move(700, b2.y + 300, { steps: 4 })
  await page.mouse.up()
  await expectBox(tiles(page).first(), { height: 56 })
  await expectBox(tray(page), { height: 90 })
  await expect(h).toHaveAttribute('aria-valuenow', '56')

  // keys: ↑ ↓ by 8, held inside the limits
  await h.focus()
  await page.keyboard.press('ArrowDown')
  await expect(h).toHaveAttribute('aria-valuenow', '56')
  await page.keyboard.press('ArrowUp')
  await expect(h).toHaveAttribute('aria-valuenow', '64')
  await expectBox(tiles(page).first(), { height: 64 })
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowUp')
  await expect(h).toHaveAttribute('aria-valuenow', '104')

  // double click: the default tile again
  await h.dblclick()
  await expectBox(tiles(page).first(), { height: 63.89 })
  await expectBox(tray(page), { y: TOP, height: 98 })
})

test('Design: the tray as one line, 40 tall; Show photos goes back to the full tray', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Design' })
    .click()
  await expectBox(tray(page), { x: 0, y: 860, width: 1440, height: 40 })
  expect(await css(tray(page), 'background-color')).toBe(SURFACE)
  await expect(strip(page)).toHaveCount(0)
  const word = tray(page).locator('.pk-trayline-word')
  await expect(word).toHaveText('Photos')
  await expectBox(word, { x: 16, y: 860 + 11.05, width: 45, height: 18.89 })
  const counts = tray(page).locator('.pk-trayline-counts > span')
  await expect(counts).toHaveText(['88 of 91 placed', '3 unplaced'])
  await expectBox(counts.first(), { x: 71, y: 860 + 14.75, height: 11.5 })
  expect(await css(counts.first(), 'color')).toBe(INK_2)
  const show = tray(page).getByRole('button', { name: 'Show photos' })
  await expectBox(show, { x: 1304, y: 860 + 6.5, width: 120, height: 28 })
  expect(await css(show, 'font-weight')).toBe('600')
  expect(await css(show, 'font-size')).toBe('13px')
  await show.hover()
  await expect
    .poll(() => css(show, 'background-color'))
    .toBe('rgba(18, 19, 17, 0.07)')
  await show.click()
  await expectBox(tray(page), { y: TOP, height: 98 })
  await expect(strip(page)).toBeVisible()
})

test('the registry: Photo tray built with its seven scenarios, in their order', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  const row = page.locator(
    `.pk-idx-g[data-screen="frame"] .pk-idx-row[href="#/feature/${SLUG}"]`,
  )
  await expect(row).toHaveAttribute('data-built', 'true')
  // R5's seven and R6's four (B02, B03, B07, B08: kit-next-frame-tray-reading)
  await expect(row.locator('.pk-idx-row-cell')).toHaveText('11 scenarios')
  await page.goto(`${NEXT}#/feature/${SLUG}`)
  // eleven do not fit the segmented switch: the page shows a select; its probe still lists them all
  await expect(page.locator('.pk-pg-place')).toHaveText('1 of 11')
  const names = await page
    .locator('.pk-pg-probe [role="radio"]')
    .allTextContents()
  const r6 = [
    'Reading photos',
    'Files not added',
    'Two missing',
    'Checking, one line',
  ]
  expect(names.filter((n) => !r6.includes(n))).toEqual([
    'Photos placed',
    'Unplaced',
    'Every photo placed',
    'Three picked',
    'Low-res',
    'Sort menu',
    'On the cover',
  ])
})

test('the strip draws the tiles near its view (perf-thumb-warm-slice): the focused tile stays as it scrolls away, the end is painted, the keys bring a tile back', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  // assistive tech hears all 91; some of them are drawn
  await expect(strip(page)).toHaveAttribute('aria-rowcount', '91')
  const drawn = await tiles(page).count()
  expect(drawn).toBeGreaterThan(10)
  expect(drawn).toBeLessThan(91)
  await tileAt(page, 0).click()
  await page.keyboard.press('ArrowRight')
  await expect(tileAt(page, 1)).toBeFocused()
  // scrolled to the end by hand: the tiles there are drawn and painted, the focused one is still drawn
  await strip(page).evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
  await expect(tileAt(page, 90)).toBeAttached()
  // hovered at once, inside the virtualizer's 300 ms after a scroll (its pointer-events: none is undone)
  await tileAt(page, 90).hover()
  await expect(tileAt(page, 90)).toHaveAttribute('data-hovered', 'true')
  await expect(tileAt(page, 0)).toHaveCount(0)
  await expect(tileAt(page, 1)).toBeFocused()
  // only the strip scrolled: the page has no scroll of its own
  await assertDocumentFitsViewport(page)
  const s = await box(strip(page))
  const last = await box(tileAt(page, 90))
  expect(last.x + last.width).toBeLessThanOrEqual(s.x + s.width + 0.5)
  await expect(tileAt(page, 90).locator('img')).toHaveAttribute(
    'data-pic',
    'there',
  )
  const [end] = await pixelsAt(strip(page), [
    { x: last.x - s.x + last.width / 2, y: s.height / 2 },
  ])
  expect(end?.slice(0, 3)).not.toEqual([250, 251, 248])
  expect(end?.slice(0, 3)).not.toEqual([232, 234, 230])
  // → from the focused tile: its neighbour takes focus and the strip scrolls back to it
  await page.keyboard.press('ArrowRight')
  await expect(tileAt(page, 2)).toBeFocused()
  await expect
    .poll(async () => {
      const t = await box(tileAt(page, 2))
      return t.x >= s.x - 0.5 && t.x + t.width <= s.x + s.width + 0.5
    })
    .toBe(true)
})

test('a Shift run over tiles the strip does not draw picks every photo between (perf-thumb-warm-slice)', async ({
  page,
}) => {
  await open(page, 'Photos placed')
  await tileAt(page, 0).click()
  await strip(page).evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
  await tileAt(page, 90).click({ modifiers: ['Shift'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('91 selected')
  // the drawn ones say so too: none of them is left out
  await expect(picked(page)).toHaveCount(await tiles(page).count())
})
