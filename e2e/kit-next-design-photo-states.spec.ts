import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The Photo section's states in the new kit's inspector (redesign stage rd-design, item D10): Designer spec
// `rd-design` 3 (row PhotoSection), 4.7, 5 (IN03–IN06) and 6 D10. Numbers are the Studio's `05e` and `38` as the
// Designer measured them (shared/design/rd-design/out-measure.txt) at 1440 × 900, ≤ 0.5 px; colours exact.
// `38` draws each panel without the section's top hairline (`.k-ipanel > .k-sec:first-child`); in the inspector the
// hairline stands above the section, so a box there is the board's + 1 (`05e`: the empty frame's 133).

const NEXT = '/uikit/'
const SLUG = 'inspector'
/** The inspector's left edge: the window less its 300. */
const LEFT = 1140
/** The sections start under the 65.9 header; their content 1 px lower, under the hairline. */
const TOP = 56 + 65.9
const IN = TOP + 1
const INK: readonly number[] = [18, 19, 17]
const GROUND: readonly number[] = [238, 240, 236]
/** `--fill` (ink 5.5 %) over `--surface`. */
const FILL: readonly number[] = [237, 238, 235]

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
const headings = (page: Page) =>
  panel(page).getByRole('heading', { level: 3 }).allTextContents()
/** 06 on page 8 (`s1`, Round 89: the missing file of 7–8, no rulers): 362.6, 18.9, 114.8 × 172.2 mm of the paper
 *  at 42, 223, 1056 / 560 px a mm. */
const S1 = {
  x: 42 + (362.6 * 1056) / 560,
  y: 223 + (18.9 * 1056) / 560,
  width: (114.8 * 1056) / 560,
  height: (172.2 * 1056) / 560,
}
/** The book's low photo: 87, 3024 × 1134 px, across pages 107–108's 560 mm: 137 ppi, under the shop's 150. */
const LOW = '137 ppi, low at this size'
/** rd-book's frames of a kind on the spread's paper. */
const onPaper = (page: Page, kind: string) =>
  page.locator(`.pk-design-paper .pk-slot[data-kind="${kind}"]`)
const style = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

test.describe('IN03 Empty frame', () => {
  test('D10: header `Empty frame`, Photo 133 with the empty place, `No photo`, `Place photo…` 103 × 28', async ({
    page,
  }) => {
    await open(page, 'Empty frame')
    const head = panel(page).locator('.pk-insp-h')
    await expect(head.getByRole('heading', { level: 2 })).toHaveText(
      'Empty frame',
    )
    await expect(head.locator('.pk-insp-sub')).toHaveText('Page 8')
    // Photo and Frame; no Caption (hand-off 4.7)
    expect(await headings(page)).toEqual(['Photo', 'Frame'])
    const photo = section(page, 'Photo')
    await expectBox(photo, { x: LEFT, y: TOP, width: 300, height: 133 })
    const thumb = photo.locator('.pk-insp-thumb')
    await expectBox(thumb, { x: LEFT + 16, y: IN + 34, width: 64, height: 48 })
    expect(await style(thumb, 'background-color')).toBe('rgb(238, 240, 236)')
    expect(await style(thumb, 'box-shadow')).toBe(
      'rgba(18, 19, 17, 0.18) 0px 0px 0px 1px inset',
    )
    await expect(thumb.locator('svg')).toHaveCount(0)
    const name = photo.locator('.pk-insp-file-name')
    await expect(name).toHaveText('No photo')
    expect(await style(name, 'font-weight')).toBe('600')
    expect(await style(name, 'font-size')).toBe('12.5px')
    await expectBox(name, { x: LEFT + 88 })
    const under = photo.locator('.pk-insp-file-px')
    await expect(under).toHaveText('Drag one here from Photos')
    expect(await style(under, 'font-size')).toBe('11.5px')
    expect(await style(under, 'color')).toBe('rgb(91, 95, 89)')
    const place = photo.getByRole('button', { name: 'Place photo…' })
    await expectBox(place, { x: LEFT + 16, y: IN + 90, width: 103, height: 28 })
    expect(await style(place, 'font-weight')).toBe('600')
    expect(await style(place, 'font-size')).toBe('12.5px')
    expect(await style(place, 'background-color')).toBe(
      'rgba(18, 19, 17, 0.07)',
    )
    // nothing to zoom, turn or adjust
    await expect(photo.getByRole('slider')).toHaveCount(0)
    await expect(photo.getByRole('button', { name: /Adjust/ })).toHaveCount(0)
  })
})

test.describe('IN04 A small file', () => {
  test('D10: the ppi chip with the 11 px triangle, `137 ppi, low at this size`, row 53', async ({
    page,
  }) => {
    await open(page, 'A small file')
    const photo = section(page, 'Photo')
    await expect(photo.locator('.pk-insp-file-name')).toHaveText('87.webp')
    await expect(photo.locator('.pk-insp-file-px')).toHaveText('3024 × 1134 px')
    const row = photo.locator('.pk-insp-file-row')
    await expectBox(row, { x: LEFT + 16, y: IN + 34, width: 268, height: 53 })
    const chip = photo.locator('.pk-insp-ppi')
    await expect(chip).toHaveText(LOW)
    await expectBox(chip, { x: LEFT + 88, height: 19 })
    // `137 ppi, low at this size` with its triangle: 2 px wider than `69 ppi…`
    expect(Math.abs((await box(chip)).width - 150)).toBeLessThanOrEqual(0.5)
    expect(await style(chip, 'font-weight')).toBe('500')
    expect(await style(chip, 'font-size')).toBe('11px')
    const tri = chip.locator('svg')
    await expectBox(tri, { x: LEFT + 88 + 7, width: 11, height: 11 })
    const text = chip.locator('span')
    expect((await box(text)).x - (await box(tri)).x).toBeCloseTo(11 + 5, 0)
    // by paint: the chip's ground, the triangle's ink
    const c = await box(chip)
    const t = await box(tri)
    // the triangle's solid part either side of its mark, low in its 16 × 16 drawing, at 11 px: the darkest is ink
    const [ground, ...tri11] = await pixelsAt(
      chip,
      [
        [c.width - 3, 2],
        [4.5, 11.5],
        [11.5, 11.5],
        [5, 12.5],
        [11, 12.5],
      ].map(([x = 0, y = 0], i) =>
        i === 0
          ? { x, y }
          : { x: t.x - c.x + (x * 11) / 16, y: t.y - c.y + (y * 11) / 16 },
      ),
    )
    expectNear(ground, FILL)
    expectNear(
      tri11.reduce((a, b) => ((b[0] ?? 255) < (a[0] ?? 255) ? b : a)),
      INK,
    )
    // the rest of the section as `05`; Adjust folded
    await expect(photo.getByRole('button', { name: /^Adjust/ })).toHaveText(
      'AdjustBrightness 0Contrast 0Saturation 0',
    )
  })

  test('a photo printed at its plain ppi has no triangle', async ({ page }) => {
    await open(page, 'Frame')
    const chip = section(page, 'Photo').locator('.pk-insp-ppi')
    // 06: 2880 px over 114.8 mm
    await expect(chip).toHaveText('637 ppi')
    await expect(chip.locator('svg')).toHaveCount(0)
    await expectBox(section(page, 'Photo').locator('.pk-insp-file-row'), {
      height: 52.5,
    })
  })
})

test.describe('IN05 A missing file', () => {
  test("D10: rd-book's missing place with the 14 px triangle, `Not in Thailand 2026`, the two links; 126 tall", async ({
    page,
  }) => {
    await open(page, 'A missing file')
    const head = panel(page).locator('.pk-insp-h')
    await expect(head.getByRole('heading', { level: 2 })).toHaveText('Photo')
    const photo = section(page, 'Photo')
    // 126 under its hairline
    await expectBox(photo, { x: LEFT, y: TOP, width: 300, height: 126 + 1 })
    const thumb = photo.locator('.pk-insp-thumb')
    await expectBox(thumb, { x: LEFT + 16, y: IN + 34, width: 64, height: 48 })
    // rd-book's missing frame (B13), by import
    const slot = thumb.locator('.pk-slot[data-kind="missing"]')
    await expectBox(slot, { x: LEFT + 16, y: IN + 34, width: 64, height: 48 })
    expect(await style(slot, 'background-color')).toBe('rgb(238, 240, 236)')
    expect(await style(slot, 'box-shadow')).toBe(
      'rgba(18, 19, 17, 0.18) 0px 0px 0px 1px inset',
    )
    await expectBox(slot.locator('svg'), {
      x: LEFT + 16 + 25,
      y: IN + 34 + 17,
      width: 14,
      height: 14,
    })
    await expect(photo.locator('.pk-insp-file-name')).toHaveText('06.webp')
    await expect(photo.locator('.pk-insp-file-px')).toHaveText(
      'Not in Thailand 2026',
    )
    await expectBox(photo.getByRole('link', { name: 'Review missing files' }), {
      x: LEFT + 16,
      y: IN + 90 + 2.25,
    })
    const remove = photo.getByRole('link', { name: 'Remove from frame' })
    const review = await box(
      photo.getByRole('link', { name: 'Review missing files' }),
    )
    expect((await box(remove)).x - (review.x + review.width)).toBeCloseTo(16, 0)
    await expect(photo.getByRole('slider')).toHaveCount(0)
    // by paint: the ground at the place's corner, the triangle's ink in its middle
    // (the triangle's solid part left of its mark: (5, 12.5) of its 16 × 16 drawing, at 14 px)
    const [ground, ink] = await pixelsAt(thumb, [
      { x: 6, y: 6 },
      { x: 25 + 4.4, y: 17 + 10.9 },
    ])
    expectNear(ground, GROUND)
    expectNear(ink, INK)
    // the page shows 06's frame missing too (rd-book's look)
    await expect(onPaper(page, 'missing')).toHaveCount(1)
    await expectBox(onPaper(page, 'missing'), S1)
  })

  test('`Remove from frame` leaves the frame empty: the panel turns to `Empty frame`', async ({
    page,
  }) => {
    await open(page, 'A missing file')
    await section(page, 'Photo')
      .getByRole('link', { name: 'Remove from frame' })
      .click()
    await expect(
      panel(page).locator('.pk-insp-h').getByRole('heading', { level: 2 }),
    ).toHaveText('Empty frame')
    await expectBox(section(page, 'Photo'), { height: 133 })
    // on the page 06's frame stands empty (pages 7–8 as the book has them: the only empty one)
    await expect(onPaper(page, 'missing')).toHaveCount(0)
    await expect(onPaper(page, 'empty')).toHaveCount(1)
    await expectBox(onPaper(page, 'empty').first(), S1)
  })
})

test.describe('IN06 Adjust opened', () => {
  const sliders = (page: Page) =>
    section(page, 'Photo').locator('.pk-insp-fold-b .pk-slider')
  const values = (page: Page) =>
    sliders(page).locator('.pk-slider-value').allTextContents()

  test('D10: the word 20.5, three rows 28 with signed numbers, `Reset adjustments`; the low chip row 53', async ({
    page,
  }) => {
    await open(page, 'Adjust opened')
    const photo = section(page, 'Photo')
    await expectBox(photo, { x: LEFT, y: TOP, width: 300, height: 445.5 + 1 })
    await expectBox(photo.locator('.pk-insp-file-row'), {
      y: IN + 34,
      height: 53,
    })
    await expect(photo.locator('.pk-insp-ppi')).toHaveText(LOW)
    const fold = photo.locator('.pk-insp-fold-h')
    await expectBox(fold, {
      x: LEFT + 16,
      y: IN + 243,
      width: 268,
      height: 20.5,
    })
    await expect(fold).toHaveText('Adjust')
    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    const names = ['Brightness', 'Contrast', 'Saturation']
    for (const [i, name] of names.entries()) {
      const row = sliders(page).nth(i)
      await expect(row.locator('.pk-slider-label')).toHaveText(name)
      await expectBox(row, {
        x: LEFT + 16,
        y: IN + 271.5 + i * 36,
        width: 268,
        height: 28,
      })
      await expectBox(row.locator('.pk-slider-track'), {
        x: LEFT + 100,
        width: 136,
        height: 16,
      })
    }
    expect(await values(page)).toEqual(['+12', '0', '−8'])
    const reset = photo.getByRole('link', { name: 'Reset adjustments' })
    await expectBox(reset, { x: LEFT + 16, y: IN + 379.5 + 2.25 })
    await expectBox(photo.getByRole('link', { name: 'Reset crop' }), {
      x: LEFT + 16,
      y: IN + 409.5 + 2.25,
    })
  })

  test('D10: `Reset adjustments` returns three zeros; a double click puts one slider back', async ({
    page,
  }) => {
    await open(page, 'Adjust opened')
    const photo = section(page, 'Photo')
    const inputs = photo.locator('.pk-insp-fold-b input[type="range"]')
    await expect(inputs.nth(0)).toHaveValue('12')
    await expect(inputs.nth(2)).toHaveValue('-8')
    await photo.getByRole('link', { name: 'Reset adjustments' }).click()
    for (let i = 0; i < 3; i++) await expect(inputs.nth(i)).toHaveValue('0')
    expect(await values(page)).toEqual(['0', '0', '0'])
    // an arrow moves one, a double click returns it to 0 (spec 4.7)
    await inputs.nth(1).focus()
    await page.keyboard.press('ArrowRight')
    await expect(inputs.nth(1)).toHaveValue('1')
    await expect(sliders(page).nth(1).locator('.pk-slider-value')).toHaveText(
      '+1',
    )
    await sliders(page).nth(1).locator('.pk-slider-track').dblclick()
    await expect(inputs.nth(1)).toHaveValue('0')
    // folded, the summary reads the three numbers with their signs
    await inputs.nth(0).focus()
    await page.keyboard.press('ArrowLeft')
    await photo.locator('.pk-insp-fold-h').click()
    await expect(photo.locator('.pk-insp-fold-h')).toHaveText(
      'AdjustBrightness −1Contrast 0Saturation 0',
    )
  })
})
