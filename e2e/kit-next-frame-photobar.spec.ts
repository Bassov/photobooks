import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The photo bar in the new kit (redesign stage rd-frame, item R8): spec `rd-frame` 3 (PhotoBar), 4.7, 5 (page
// `photo-bar`, scenarios C01–C06, the components card) and its R8 check line. Numbers are the Studio's measured
// board `32` (`out-measure.txt` 32: the bar at x 15, y 102 in a 396 × 148 photo), ≤ 0.5 px; colours exact
// (computed). Text is --on-ink (hand-off 4.7); the tints are on-ink rgba.

const NEXT = '/uikit/next/'
const SLUG = 'photo-bar'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(244, 245, 241)'
const YELLOW = 'rgb(255, 212, 0)'
const TINT = (a: number) => `rgba(244, 245, 241, ${String(a)})`
const NONE = 'rgba(0, 0, 0, 0)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(bar(page)).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** `loc`'s box against `to`'s top-left corner (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  to: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const [b, o] = [await box(loc), await box(to)]
  const got = {
    x: b.x - o.x,
    y: b.y - o.y,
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

const bar = (root: Page | Locator) =>
  root.getByRole('toolbar', { name: 'Photo' })
const btn = (root: Page | Locator, name: string) =>
  bar(root).getByRole('button', { name, exact: true })
const slider = (root: Page | Locator) =>
  bar(root).getByRole('slider', { name: 'Zoom' })
const thumb = (root: Page | Locator) => bar(root).locator('.pk-slider-thumb')
const piece = (page: Page) => page.locator('.pk-ppiece')
const photo = (page: Page) => page.locator('.pk-ppiece-photo')

const BUTTONS = [
  ['Rotate', 132, 51],
  ['Caption', 183, 58],
  ['Replace', 241, 60],
  ['Remove', 301, 61],
] as const

/** The bar's box and parts against the photo (board `32` cell 1), and its colours. */
async function expectBarAtRest(root: Page | Locator, pic: Locator) {
  const b = bar(root)
  await expectBox(b, pic, { x: 15, y: 102, width: 366, height: 36 })
  expect(await css(b, 'background-color')).toBe(INK)
  expect(await css(b, 'color')).toBe(ON_INK)
  expect(await css(b, 'border-radius')).toBe('10px')
  expect(await css(b, 'padding')).toBe('4px 4px 4px 10px')
  expect(await css(b, 'font-size')).toBe('12px')
  await expectBox(b.locator('.pk-slider'), b, {
    x: 10,
    y: 9.6,
    width: 115,
    height: 16.8,
  })
  const line = b.locator('.pk-slider-line')
  await expectBox(line, b, { x: 48, y: 17, width: 38, height: 2 })
  expect(await css(line, 'background-color')).toBe('rgba(243, 244, 242, 0.4)')
  const rule = b.locator('.pk-pbar-rule')
  await expectBox(rule, b, { x: 128, y: 10, width: 1, height: 16 })
  expect(await css(rule, 'background-color')).toBe('rgba(243, 244, 242, 0.22)')
  const value = b.locator('.pk-slider-value')
  expect(await css(value, 'color')).toBe('rgba(243, 244, 242, 0.78)')
  expect(await css(value, 'font-size')).toBe('11.5px')
  const t = thumb(root)
  await expectBox(t, b, { width: 14, height: 14, y: 11 })
  expect(await css(t, 'background-color')).toBe('rgb(243, 244, 242)')
  for (const [name, x, width] of BUTTONS) {
    const k = btn(root, name)
    await expectBox(k, b, { x, y: 4, width, height: 28 })
    expect(await css(k, 'font-weight')).toBe('600')
    expect(await css(k, 'border-radius')).toBe('6px')
    expect(await css(k, 'padding')).toBe('0px 7px')
  }
}

test('C01 At rest: 366 × 36 inside the photo’s lower edge, 10 px up, centred; its parts and colours; painted', async ({
  page,
}) => {
  await open(page, 'At rest')
  await expectBox(photo(page), piece(page), { width: 396, height: 148 })
  await expectBarAtRest(page, photo(page))
  await expect(bar(page)).toHaveAttribute('data-place', 'lower')
  for (const [name] of BUTTONS)
    expect(await css(btn(page, name), 'background-color')).toBe(NONE)
  // painted: ink between the parts, the photo above the bar
  const b = await box(bar(page))
  const p = await box(photo(page))
  const [ink, pic] = await pixelsAt(photo(page), [
    { x: b.x - p.x + 5, y: b.y - p.y + 18 },
    { x: p.width / 2, y: b.y - p.y - 20 },
  ])
  expect(ink?.slice(0, 3)).toEqual([18, 19, 17])
  expect(pic?.slice(0, 3)).not.toEqual([18, 19, 17])
})

test('C01: under the pointer 16 %, held 30 % and scale 0.97, back at rest after', async ({
  page,
}) => {
  await open(page, 'At rest')
  const rotate = btn(page, 'Rotate')
  await rotate.hover()
  await expect(rotate).toHaveCSS('background-color', TINT(0.16))
  await page.mouse.down()
  await expect(rotate).toHaveCSS('background-color', TINT(0.3))
  await expect(rotate).toHaveCSS('transform', 'matrix(0.97, 0, 0, 0.97, 0, 0)')
  await page.mouse.up()
  await page.mouse.move(5, 5)
  await expect(rotate).toHaveCSS('background-color', NONE)
  await expect(rotate).toHaveCSS('transform', 'none')
})

test('C01: Tab walks the slider and the four buttons; the focus ring is yellow, 2 px, 1 px away', async ({
  page,
}) => {
  await open(page, 'At rest')
  await photo(page).focus()
  await page.keyboard.press('Tab')
  await expect(slider(page)).toBeFocused()
  await expect(thumb(page)).toHaveCSS('outline-color', YELLOW)
  await expect(thumb(page)).toHaveCSS('outline-width', '2px')
  await expect(thumb(page)).toHaveCSS('outline-offset', '1px')
  for (const [name] of BUTTONS) {
    await page.keyboard.press('Tab')
    const k = btn(page, name)
    await expect(k).toBeFocused()
    await expect(k).toHaveCSS('outline-style', 'solid')
    await expect(k).toHaveCSS('outline-color', YELLOW)
    await expect(k).toHaveCSS('outline-width', '2px')
    await expect(k).toHaveCSS('outline-offset', '1px')
  }
})

test('C01: slider keys step 5, Shift 25, Home and End; the number and the photo follow', async ({
  page,
}) => {
  await open(page, 'At rest')
  const s = slider(page)
  const value = bar(page).locator('.pk-slider-value')
  const img = photo(page).locator('img')
  await s.focus()
  await expect(s).toHaveAttribute('min', '100')
  await expect(s).toHaveAttribute('max', '400')
  await page.keyboard.press('ArrowLeft')
  await expect(value).toHaveText('100 %')
  await page.keyboard.press('ArrowRight')
  await expect(value).toHaveText('105 %')
  await expect(s).toHaveValue('105')
  await page.keyboard.press('Shift+ArrowRight')
  await expect(value).toHaveText('130 %')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(value).toHaveText('105 %')
  await page.keyboard.press('End')
  await expect(value).toHaveText('400 %')
  await expect(img).toHaveCSS('transform', 'matrix(4, 0, 0, 4, 0, 0)')
  await page.keyboard.press('Shift+ArrowRight')
  await expect(value).toHaveText('400 %')
  await page.keyboard.press('Home')
  await expect(value).toHaveText('100 %')
  await expect(s).toHaveAttribute('aria-valuetext', '100%')
  // the bar keeps its box while the number changes width
  await expectBarAtRest(page, photo(page))
})

test('C01: the thumb held has a 5 px halo of on-ink 22 %; a drag moves the zoom', async ({
  page,
}) => {
  await open(page, 'At rest')
  const t = thumb(page)
  await expect(t).toHaveCSS('box-shadow', 'none')
  const b = await box(t)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await expect(t).toHaveCSS('box-shadow', `${TINT(0.22)} 0px 0px 0px 5px`)
  await page.mouse.move(b.x + b.width / 2 + 14, b.y + b.height / 2, {
    steps: 4,
  })
  await page.mouse.up()
  await expect(t).toHaveCSS('box-shadow', 'none')
  await expect(slider(page)).toHaveValue('250')
  await expect(bar(page).locator('.pk-slider-value')).toHaveText('250 %')
})

test('C01: Esc lets the photo go and the bar leaves; a click on the photo brings it back; a click beside it lets go', async ({
  page,
}) => {
  await open(page, 'At rest')
  await btn(page, 'Rotate').focus()
  await page.keyboard.press('Escape')
  await expect(bar(page)).toHaveCount(0)
  await expect(photo(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.pk-ppiece-sel')).toHaveCount(0)
  await photo(page).click()
  await expect(photo(page)).toHaveAttribute('aria-pressed', 'true')
  await expectBarAtRest(page, photo(page))
  // Esc with the focus on the photo
  await page.keyboard.press('Escape')
  await expect(bar(page)).toHaveCount(0)
  await photo(page).click()
  await expect(bar(page)).toBeVisible()
  await piece(page).click({ position: { x: 4, y: 4 } })
  await expect(bar(page)).toHaveCount(0)
})

test('C02 Zoom 160 %: the number, the photo scaled 1.6, the thumb along the line', async ({
  page,
}) => {
  await open(page, 'Zoom 160 %')
  await expect(slider(page)).toHaveValue('160')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '160%')
  await expect(bar(page).locator('.pk-slider-value')).toHaveText('160 %')
  await expect(photo(page).locator('img')).toHaveCSS(
    'transform',
    'matrix(1.6, 0, 0, 1.6, 0, 0)',
  )
  // the thumb's centre runs 5 → 33 px along the 38 px line: 160 % is a fifth of the way
  await expectBox(thumb(page), bar(page).locator('.pk-slider-line'), {
    x: 5 + 0.2 * 28 - 7,
  })
  await expectBarAtRest(page, photo(page))
})

test('C03 Caption on: tint 24 %, pressed; a click switches it off', async ({
  page,
}) => {
  await open(page, 'Caption on')
  const caption = btn(page, 'Caption')
  await expect(caption).toHaveAttribute('aria-pressed', 'true')
  await expect(caption).toHaveCSS('background-color', TINT(0.24))
  await expect(btn(page, 'Replace')).toHaveAttribute('aria-pressed', 'false')
  await expectBarAtRest(page, photo(page))
  await caption.click()
  await page.mouse.move(5, 5)
  await expect(caption).toHaveAttribute('aria-pressed', 'false')
  await expect(caption).toHaveCSS('background-color', NONE)
  await btn(page, 'Replace').click()
  await expect(btn(page, 'Replace')).toHaveAttribute('aria-pressed', 'true')
  await expect(caption).toHaveAttribute('aria-pressed', 'false')
})

test('C04 Replace on: tint 24 %; Esc keeps the photo and switches Replace off, a second Esc lets it go', async ({
  page,
}) => {
  await open(page, 'Replace on')
  const replace = btn(page, 'Replace')
  await expect(replace).toHaveAttribute('aria-pressed', 'true')
  await expect(replace).toHaveCSS('background-color', TINT(0.24))
  await replace.focus()
  await page.keyboard.press('Escape')
  await expect(replace).toHaveAttribute('aria-pressed', 'false')
  await expect(bar(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(bar(page)).toHaveCount(0)
})

test('C05 Narrow photo: the bar keeps its width and centre (x −88), clamped 8 px inside the table at either edge', async ({
  page,
}) => {
  await open(page, 'Narrow photo')
  await expectBox(photo(page), piece(page), { width: 190, height: 148 })
  await expectBox(bar(page), photo(page), {
    x: -88,
    y: 102,
    width: 366,
    height: 36,
  })
  // the photo against the table's left edge, then its right: the bar stays 8 px inside
  for (const [left, x] of [
    [0, 8],
    [250, 440 - 8 - 366],
  ] as const) {
    await photo(page).evaluate((el, l) => {
      ;(el as HTMLElement).style.left = `${String(l)}px`
      window.dispatchEvent(new Event('resize'))
    }, left)
    await expectBox(bar(page), piece(page), { x, width: 366 })
    await expectBox(bar(page), photo(page), { y: 102 })
  }
})

test('C06 At the upper edge: the lower edge out of sight, the bar inside the upper edge, 10 px down', async ({
  page,
}) => {
  await open(page, 'At the upper edge')
  const p = await box(photo(page))
  const t = await box(piece(page))
  expect(p.y + p.height).toBeGreaterThan(t.y + t.height)
  await expect(bar(page)).toHaveAttribute('data-place', 'upper')
  await expectBox(bar(page), photo(page), {
    x: 15,
    y: 10,
    width: 366,
    height: 36,
  })
})

test('the components card: nine cells of the board, the forced states equal the real ones', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/components/photo-bar`)
  const card = page.locator('#card-photo-bar')
  await expect(card).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(card.locator('.pk-card-h')).toContainText('Photo bar')
  const cell = (id: string) => card.locator(`figure[data-cell="${id}"]`)
  await expect(card.locator('figure')).toHaveCount(9)
  await expect(bar(card)).toHaveCount(9)
  await cell('rest').scrollIntoViewIfNeeded()
  await expectBarAtRest(cell('rest'), cell('rest').locator('.pk-ppiece-photo'))
  await expect(btn(cell('hover'), 'Rotate')).toHaveCSS(
    'background-color',
    TINT(0.16),
  )
  const focus = btn(cell('focus'), 'Replace')
  await expect(focus).toHaveCSS('outline-color', YELLOW)
  await expect(focus).toHaveCSS('outline-width', '2px')
  await expect(focus).toHaveCSS('outline-offset', '1px')
  const held = btn(cell('held'), 'Remove')
  await expect(held).toHaveCSS('background-color', TINT(0.3))
  await expect(held).toHaveCSS('transform', 'matrix(0.97, 0, 0, 0.97, 0, 0)')
  await expect(thumb(cell('zoom'))).toHaveCSS(
    'box-shadow',
    `${TINT(0.22)} 0px 0px 0px 5px`,
  )
  await expect(bar(cell('zoom')).locator('.pk-slider-value')).toHaveText(
    '160 %',
  )
  await expect(btn(cell('caption'), 'Caption')).toHaveCSS(
    'background-color',
    TINT(0.24),
  )
  await expect(btn(cell('replace'), 'Replace')).toHaveCSS(
    'background-color',
    TINT(0.24),
  )
  await expectBox(
    bar(cell('narrow')),
    cell('narrow').locator('.pk-ppiece-photo'),
    {
      x: -88,
    },
  )
  await expect(bar(cell('upper'))).toHaveAttribute('data-place', 'upper')
  await expectBox(
    bar(cell('upper')),
    cell('upper').locator('.pk-ppiece-photo'),
    {
      x: 15,
      y: 10,
    },
  )
  // the side list marks Toolbars: the card has no row of its own
  await expect(
    page.locator('nav').getByText('Photo bar', { exact: true }),
  ).toHaveCount(0)
})

test('the registry: the photo bar page with its six scenarios, in order', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  const row = page.locator(
    `.pk-idx-g[data-screen="frame"] .pk-idx-row[href="#/feature/${SLUG}"]`,
  )
  await expect(row).toHaveAttribute('data-built', 'true')
  await expect(row.locator('.pk-idx-row-cell')).toHaveText('6 scenarios')
  await page.goto(`${NEXT}#/feature/${SLUG}`)
  await expect(
    page.locator('.pk-pg-switch [role="radio"]').filter({ visible: true }),
  ).toHaveText([
    'At rest',
    'Zoom 160 %',
    'Caption on',
    'Replace on',
    'Narrow photo',
    'At the upper edge',
  ])
})
