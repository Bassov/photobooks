import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The inspector of a photo frame in the new kit (redesign stage rd-design, item D9): Designer spec `rd-design` 3
// (rows Inspector, InspectorHeader, InspRow, PhotoSection, FrameSection, CaptionSection), 4.7, 5 (IN01) and 6 D9;
// addendum `rd-design-1` (the Angle field reads the state). Numbers are the Studio's `05` as the Designer measured
// it (shared/design/rd-design/out-measure.txt) at 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/'
const SLUG = 'inspector'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 px wide). */
const MM = 1056 / 560
/** The hero on page 7: the sample book's 05, the whole page (0, 0, 280 × 210 mm) from the paper's corner 42, 222.96. */
const HERO = { x: 42, y: 256.9 - 18 * MM, width: 280 * MM, height: 210 * MM }
/** The inspector's left edge: the window less its 300. */
const LEFT = 1140
const SURFACE: readonly number[] = [250, 251, 248]
const INK: readonly number[] = [18, 19, 17]
/** The switch off: ink 22 % over `--surface`. */
const SWITCH_OFF: readonly number[] = [199, 200, 197]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario = 'Frame') {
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

type Box = Record<'x' | 'y' | 'width' | 'height', number>

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** Each channel within 2 of the wanted colour. */
function expectNear(
  probed: readonly number[] | undefined,
  want: readonly number[],
) {
  expect(probed, 'no pixel').toBeDefined()
  for (let i = 0; i < 3; i++)
    expect(
      Math.abs((probed?.[i] ?? -1) - (want[i] ?? 0)),
      `channel ${String(i)} of ${String(probed)}`,
    ).toBeLessThanOrEqual(2)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page, name: string) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })
/** A field's box (the outlined `.pk-fld` around its input). */
const fieldBox = (page: Page, name: string) =>
  panel(page)
    .locator('.pk-fld')
    .filter({ has: page.getByRole('textbox', { name, exact: true }) })
const lock = (page: Page) => panel(page).getByRole('switch', { name: 'Lock' })
const lockTrack = (page: Page) =>
  panel(page).locator('.pk-insp-switch .pk-switch-track')
/** `Frame` selects 06 on page 8 (Round 89); the field mechanics below run on the hero of page 7, selected by a click. */
async function selectHero(page: Page) {
  await page.locator('[data-frame="hero"]').click()
  await expect(panel(page).locator('.pk-insp-sub')).toHaveText('Page 7')
}

test.describe('IN01 Frame', () => {
  test('D9: the panel 300 wide, header 65.9, Photo 326.5, Frame 274, Caption 77', async ({
    page,
  }) => {
    await open(page)
    await expectBox(panel(page), { x: LEFT, y: 56, width: 300, height: 804 })
    const head = panel(page).locator('.pk-insp-h')
    await expectBox(head, { x: LEFT, y: 56, width: 300, height: 65.9 })
    await expect(head.getByRole('heading', { level: 2 })).toHaveText('Photo')
    await expect(head.locator('.pk-insp-sub')).toHaveText('Page 8')
    await expectBox(head.locator('.pk-insp-i'), {
      x: LEFT + 16,
      y: 56 + 17,
      width: 16,
      height: 16,
    })
    await expectBox(section(page, 'Photo'), {
      x: LEFT,
      y: 121.9,
      width: 300,
      height: 326.5,
    })
    await expectBox(section(page, 'Frame'), { y: 448.4, height: 274 })
    await expectBox(section(page, 'Caption'), { y: 722.4, height: 77 })
    await expect(panel(page).locator('section.pk-sec')).toHaveCount(3)

    const title = await head
      .getByRole('heading', { level: 2 })
      .evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.fontWeight, s.fontSize, s.lineHeight, s.color]
      })
    expect(title).toEqual(['600', '15px', '18px', 'rgb(18, 19, 17)'])
    const sub = await head.locator('.pk-insp-sub').evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.fontSize, s.color]
    })
    expect(sub).toEqual(['11.5px', 'rgb(91, 95, 89)'])
  })

  test('Photo: the file row, Fill / Fit, Zoom and Straighten, the turn row, Adjust folded, the links', async ({
    page,
  }) => {
    await open(page)
    const photo = section(page, 'Photo')
    const top = 121.9
    await expectBox(photo.locator('.pk-insp-thumb'), {
      x: LEFT + 16,
      y: top + 37.25,
      width: 64,
      height: 48,
    })
    // the sample book's 06 (Spec rd-demo-book 4, Round 89): its file and pixels from the data, 2880 px over its
    // frame's 114.8 mm
    await expect(photo.locator('.pk-insp-file-name')).toHaveText('06.webp')
    await expectBox(photo.locator('.pk-insp-file-name'), {
      x: LEFT + 88,
      height: 12,
    })
    await expect(photo.locator('.pk-insp-file-px')).toHaveText('2880 × 3840 px')
    await expect(photo.locator('.pk-insp-ppi')).toHaveText('637 ppi')
    await expectBox(photo.locator('.pk-insp-ppi'), {
      x: LEFT + 88,
      // `637 ppi`: the chip runs with its digits
      width: 51,
      height: 19,
    })
    await expectBox(photo.locator('.pk-seg'), {
      x: LEFT + 16,
      y: top + 95.5,
      width: 268,
      height: 30,
    })
    await expect(photo.getByRole('radio', { name: 'Fill' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    const sliders = photo.locator('.pk-slider-track')
    await expectBox(sliders.nth(0), {
      x: LEFT + 100,
      y: top + 133.5 + 6,
      width: 136,
      height: 16,
    })
    await expectBox(sliders.nth(1), {
      x: LEFT + 100,
      y: top + 169.5 + 6,
      width: 136,
      height: 16,
    })
    await expect(photo.locator('.pk-slider-value').nth(0)).toHaveText('100 %')
    await expect(photo.locator('.pk-slider-value').nth(1)).toHaveText('0°')
    await expectBox(photo.getByRole('group', { name: 'Turn and flip' }), {
      x: LEFT + 16,
      y: top + 205.5,
      width: 268,
      height: 30,
    })
    const fold = photo.locator('.pk-insp-fold-h')
    await expectBox(fold, {
      x: LEFT + 16,
      y: top + 243.5,
      width: 268,
      height: 39,
    })
    await expect(fold).toHaveText('AdjustBrightness 0Contrast 0Saturation 0')
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expectBox(photo.locator('.pk-insp-links').last(), {
      y: top + 290.5,
      height: 22,
    })
    await expectBox(photo.getByRole('link', { name: 'Reset crop' }), {
      x: LEFT + 16,
      width: 64,
    })
    await expectBox(photo.getByRole('link', { name: 'Remove from frame' }), {
      x: LEFT + 96,
    })
  })

  test('Frame: X, Y, W, H, Angle, Style, Order with its layer, Lock', async ({
    page,
  }) => {
    await open(page)
    const top = 448.4
    await expectBox(fieldBox(page, 'X'), {
      x: LEFT + 34,
      y: top + 35,
      width: 112,
      height: 28,
    })
    await expectBox(fieldBox(page, 'Y'), {
      x: LEFT + 172,
      y: top + 35,
      width: 112,
      height: 28,
    })
    await expectBox(fieldBox(page, 'W'), {
      x: LEFT + 34,
      y: top + 71,
      width: 112,
      height: 28,
    })
    await expectBox(fieldBox(page, 'H'), {
      x: LEFT + 172,
      y: top + 71,
      width: 112,
      height: 28,
    })
    for (const [name, value] of [
      // 06's frame on page 8, X from that page's edge (362.6 − 280)
      ['X', '82.6'],
      ['Y', '18.9'],
      ['W', '114.8'],
      ['H', '172.2'],
      ['Angle', '0°'],
    ] as const)
      await expect(field(page, name)).toHaveValue(value)
    const x = panel(page).locator('.pk-insp-xy .pk-label').first()
    await expectBox(x, { x: LEFT + 16, width: 10 })
    expect(await x.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
      '500',
    )
    await expectBox(fieldBox(page, 'Angle'), {
      x: LEFT + 100,
      y: top + 107,
      width: 184,
      height: 28,
    })
    const style = panel(page).getByRole('button', { name: /Style/ })
    await expectBox(style, {
      x: LEFT + 100,
      y: top + 143,
      width: 184,
      height: 28,
    })
    await expect(style).toContainText('None')
    const order = panel(page).getByRole('group', { name: 'Order' })
    await expectBox(order, {
      x: LEFT + 100,
      y: top + 179,
      width: 184,
      height: 30,
    })
    await expect(order.getByRole('button')).toHaveCount(4)
    await expectBox(order.locator('svg').first(), { width: 15, height: 15 })
    await expect(panel(page).locator('.pk-insp-capline')).toHaveText(
      // 06 above the hero: pages 7–8 as the book has them (hand-off switch-accept C2)
      'layer 2 of 2',
    )
    await expectBox(panel(page).locator('.pk-insp-capline'), {
      y: top + 213,
      height: 11,
    })
    await expectBox(lockTrack(page), {
      x: LEFT + 254,
      y: top + 237,
      width: 30,
      height: 18,
    })
    await expect(lock(page)).not.toBeChecked()
  })

  test('Caption: one field 268 × 28 with its words in --ink-3', async ({
    page,
  }) => {
    await open(page)
    const caption = field(page, 'Caption')
    await expect(caption).toHaveAttribute(
      'placeholder',
      'Add a caption under the photo',
    )
    await expectBox(fieldBox(page, 'Caption'), {
      x: LEFT + 16,
      y: 722.4 + 35,
      width: 268,
      height: 28,
    })
    const ph = await caption.evaluate(
      (el) => getComputedStyle(el, '::placeholder').color,
    )
    expect(ph).toBe('rgb(142, 146, 139)')
  })

  test('D9: typing X moves the frame; W sizes it; out of range is clamped on leaving', async ({
    page,
  }) => {
    await open(page)
    const hero = page.locator('[data-frame="hero"]')
    await selectHero(page)
    await expectBox(hero, HERO)
    await field(page, 'X').fill('120')
    await field(page, 'X').press('Enter')
    await expectBox(hero, {
      x: HERO.x + 120 * MM,
      y: HERO.y,
      width: HERO.width,
    })
    await field(page, 'W').fill('100')
    await field(page, 'W').press('Tab')
    await expectBox(hero, { x: HERO.x + 120 * MM, width: 100 * MM })
    // ↑ steps 1 mm, Shift ↑ 10 mm
    await field(page, 'Y').press('ArrowUp')
    await expect(field(page, 'Y')).toHaveValue('1')
    await field(page, 'Y').press('Shift+ArrowUp')
    await expect(field(page, 'Y')).toHaveValue('11')
    await expectBox(hero, { y: HERO.y + 11 * MM })
    // the arrows on the page move it and the field follows
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('ArrowLeft')
    await expect(field(page, 'X')).toHaveValue('119')
    // 900 mm keeps 5 mm of the frame on the spread: 555 on the spread, past the spine, so the frame is on
    // page 8 and X is measured from that page's edge
    await field(page, 'X').fill('900')
    await field(page, 'X').press('Enter')
    await expect(panel(page).locator('.pk-insp-sub')).toHaveText('Page 8')
    await expect(field(page, 'X')).toHaveValue('275')
  })

  test('D9: Lock 30 × 18 at x 254 turns the five fields off; order commands move the layer', async ({
    page,
  }) => {
    await open(page)
    await selectHero(page)
    const panelBox = await box(panel(page))
    const t = await box(lockTrack(page))
    // the switch off, then on, by paint
    const at = { x: t.x + 24 - panelBox.x, y: t.y + 9 - panelBox.y }
    const ground = { x: 290 - 4, y: t.y + 9 - panelBox.y }
    const [off, g] = await pixelsAt(panel(page), [at, ground])
    expectNear(off, SWITCH_OFF)
    expectNear(g, SURFACE)
    await lockTrack(page).click()
    // off the switch: under the pointer an on switch is #262824
    await page.mouse.move(LEFT + 150, 880)
    await expect(lock(page)).toBeChecked()
    for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
      await expect(field(page, name)).toBeDisabled()
    const label = panel(page).locator('.pk-insp-xy .pk-label').first()
    expect(await label.evaluate((el) => getComputedStyle(el).color)).toBe(
      'rgb(142, 146, 139)',
    )
    await expect(async () => {
      // the thumb has gone right: the track's left part
      const [on] = await pixelsAt(panel(page), [{ x: at.x - 18, y: at.y }])
      expectNear(on, INK)
    }).toPass({ timeout: 5000 })
    // a locked frame does not move with the arrows
    const hero = page.locator('[data-frame="hero"]')
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('ArrowRight')
    await expectBox(hero, HERO)

    // pages 7–8 as the book has them: the hero under 06, at the back
    const order = panel(page).getByRole('group', { name: 'Order' })
    await expect(panel(page).locator('.pk-insp-capline')).toHaveText(
      'layer 1 of 2',
    )
    await order.getByRole('button', { name: 'Bring to front' }).click()
    await expect(panel(page).locator('.pk-insp-capline')).toHaveText(
      'layer 2 of 2',
    )
    await expect(
      order.getByRole('button', { name: 'Bring forward' }),
    ).toBeDisabled()
    await order.getByRole('button', { name: 'Send to back' }).click()
    await expect(panel(page).locator('.pk-insp-capline')).toHaveText(
      'layer 1 of 2',
    )
    await expect(
      order.getByRole('button', { name: 'Send to back' }),
    ).toBeDisabled()
    await expect(
      order.getByRole('button', { name: 'Send backward' }),
    ).toBeDisabled()
  })

  test('Angle reads the state; the panel follows the selection and empties with it', async ({
    page,
  }) => {
    await open(page)
    await field(page, 'Angle').fill('4')
    await field(page, 'Angle').press('Enter')
    await expect(field(page, 'Angle')).toHaveValue('4°')
    await page.locator('[data-frame="hero"]').click()
    await expect(panel(page).locator('.pk-insp-file-name')).not.toHaveText(
      '06.webp',
    )
    await expect(field(page, 'Angle')).toHaveValue('0°')
    await page.locator('[data-frame="s1"]').click()
    await expect(field(page, 'Angle')).toHaveValue('4°')
    await page.keyboard.press('Escape')
    // nothing selected: the Spread panel (D12) takes the Photo panel's place
    await expect(panel(page).getByRole('heading', { level: 2 })).toHaveText(
      'Spread',
    )
    await expect(panel(page).locator('.pk-insp-file-name')).toHaveCount(0)
  })
})
