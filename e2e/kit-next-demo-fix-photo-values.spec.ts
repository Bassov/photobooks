import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { darkBlock } from './fixtures/standInCorner'

// Owner demo fix B3 (Designer spec demo-behaviour 3.3): in `#/demo` Design, the Photo section's Straighten, Rotate,
// Flip, Adjust, Reset crop and the double click on the Zoom and Straighten rows change the selected frame's photo.

const NEXT = '/uikit/'
/** Inside the corner handles Design draws on a selected frame. */
const IN = 12

test.use({ viewport: { width: 1440, height: 900 } })

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
// s1: 06 on page 8, inside the page with paper around it (Spec rd-demo-book §4); the hero (05) bleeds off page 7
const over = (page: Page, id = 's1') =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)
const row = (page: Page, name: string) =>
  panel(page).getByRole('group', { name, exact: true })

let errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await over(page).click()
  await expect(
    panel(page).getByRole('heading', { name: 'Photo' }).first(),
  ).toBeVisible()
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('not laid out')
  return b
}

/** The slot painted under the middle of the frame's box (elementsFromPoint, not the DOM order). */
async function heroSlot(page: Page, id = 's1') {
  const b = await boxOf(over(page, id))
  const i = await page.evaluate(
    ([x, y]) => {
      const slot = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest('.pk-design-paper .pk-slot'))
        ?.closest('.pk-slot')
      const all = [...document.querySelectorAll('.pk-design-paper .pk-slot')]
      return slot ? all.indexOf(slot) : -1
    },
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
  expect(i).toBeGreaterThanOrEqual(0)
  const slot = paper(page).locator('.pk-slot').nth(i)
  await expect(slot.locator('img.pk-pic:not(.pk-pic-under)')).toHaveJSProperty(
    'complete',
    true,
  )
  return slot
}

/** RGB at fractions of the slot's box (each a 3 × 3 patch, 3 px apart, averaged). */
async function rgbAt(
  slot: Locator,
  at: readonly (readonly [number, number])[],
) {
  const b = await boxOf(slot)
  const pts = at.flatMap(([fx, fy]) =>
    [-3, 0, 3].flatMap((dy) =>
      [-3, 0, 3].map((dx) => ({ x: fx * b.width + dx, y: fy * b.height + dy })),
    ),
  )
  const px = await pixelsAt(slot, pts)
  return at.map((_, i) =>
    [0, 1, 2].map(
      (c) =>
        px.slice(i * 9, i * 9 + 9).reduce((s, p) => s + (p[c] ?? 0), 0) / 9,
    ),
  )
}

/** Two colours within `tol` levels on each of R, G, B. */
const near = (a: number[] | undefined, b: number[] | undefined, tol: number) =>
  a !== undefined &&
  b !== undefined &&
  [0, 1, 2].every((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0)) <= tol)
const luminance = (rgb: number[][]) =>
  rgb.reduce(
    (s, [r = 0, g = 0, b = 0]) => s + 0.2126 * r + 0.7152 * g + 0.0722 * b,
    0,
  ) / rgb.length

/** `times` key presses on a row's slider. */
async function press(page: Page, name: string, key: string, times: number) {
  const thumb = row(page, name).getByRole('slider')
  await thumb.focus()
  for (let i = 0; i < times; i += 1) await thumb.press(key)
}
const output = (page: Page, name: string) =>
  row(page, name).locator('.pk-slider-value')
const wrapperTransform = async (slot: Locator) =>
  slot
    .locator('.pk-slot-crop')
    .evaluate((el) => (el as HTMLElement).style.transform)
const imgStyle = async (slot: Locator) =>
  slot.locator('img.pk-pic:not(.pk-pic-under)').evaluate((el) => {
    const s = getComputedStyle(el)
    return { rotate: s.rotate, scale: s.scale, filter: s.filter }
  })

async function openAdjust(page: Page) {
  await panel(page)
    .getByRole('button', { name: /^Adjust/ })
    .click()
  await expect(row(page, 'Brightness')).toBeVisible()
}

test('Straighten 10° turns the photo with no paper at the corners; a double click on the row gives 0°', async ({
  page,
}) => {
  const slot = await heroSlot(page)
  const [b, p] = [await boxOf(slot), await boxOf(paper(page))]
  // the page's own colour, just above the frame
  const [ground] = await pixelsAt(paper(page), [
    { x: b.x + b.width / 2 - p.x, y: b.y - 8 - p.y },
  ])
  expect(ground).toHaveLength(4)
  await press(page, 'Straighten', 'ArrowRight', 20)
  await expect(output(page, 'Straighten')).toHaveText('10°')
  await expect.poll(() => wrapperTransform(slot)).toContain('rotate(10deg)')
  const corners = await pixelsAt(slot, [
    { x: IN, y: IN },
    { x: b.width - IN, y: IN },
    { x: IN, y: b.height - IN },
    { x: b.width - IN, y: b.height - IN },
  ])
  for (const c of corners) expect(near(c, ground, 6)).toBe(false)

  await row(page, 'Straighten').getByText('Straighten').dblclick()
  await expect(output(page, 'Straighten')).toHaveText('0°')
  await expect.poll(() => wrapperTransform(slot)).not.toContain('rotate')
})

test('Flip horizontal swaps the left and right halves; Rotate right turns it a quarter', async ({
  page,
}) => {
  const slot = await heroSlot(page)
  // the stand-in is one flat colour but for its dark top-left block (`samplePhotos.ts`): the halves differ there
  const was = await darkBlock(slot)
  expect(was).not.toBeNull()
  const w = was?.w ?? 0
  const [x0, x1] = [was?.x0 ?? 0, was?.x1 ?? 0]
  expect(x1).toBeLessThan(w / 2)
  await panel(page).getByRole('button', { name: 'Flip horizontal' }).click()
  await expect.poll(async () => (await imgStyle(slot)).scale).toBe('-1 1')
  // the block goes to the other side, mirrored about the frame's middle (within 1 px: the frame's width is not
  // whole), at the same height
  const mirrored = [w - x1, w - x0, was?.y0 ?? 0, was?.y1 ?? 0]
  await expect
    .poll(async () => {
      const now = await darkBlock(slot)
      const got = [now?.x0, now?.x1, now?.y0, now?.y1]
      return Math.max(
        ...got.map((v, i) => Math.abs((v ?? -99) - (mirrored[i] ?? 0))),
      )
    })
    .toBeLessThanOrEqual(1)

  await panel(page).getByRole('button', { name: 'Rotate right' }).click()
  await expect.poll(async () => (await imgStyle(slot)).rotate).toBe('90deg')
  await panel(page).getByRole('button', { name: 'Rotate left' }).click()
  await expect.poll(async () => (await imgStyle(slot)).rotate).toBe('none')
})

test('Brightness +50 lights the photo; Reset adjustments takes it back', async ({
  page,
}) => {
  // the hero (05): its stand-in's light `#b89868` has room to brighten (06 on page 8 is near black)
  await over(page, 'hero').click()
  const slot = await heroSlot(page, 'hero')
  const grid = [0.25, 0.5, 0.75].flatMap((x) =>
    [0.25, 0.5, 0.75].map((y) => [x, y] as const),
  )
  const was = luminance(await rgbAt(slot, grid))
  await openAdjust(page)
  await press(page, 'Brightness', 'ArrowRight', 50)
  await expect(output(page, 'Brightness')).toHaveText('+50')
  await expect
    .poll(async () => (await imgStyle(slot)).filter)
    .toContain('brightness(1.5)')
  expect(luminance(await rgbAt(slot, grid))).toBeGreaterThan(was + 20)

  await panel(page).getByRole('link', { name: 'Reset adjustments' }).click()
  await expect.poll(async () => (await imgStyle(slot)).filter).toBe('none')
})

test('a double click on the Zoom row reads 100 %', async ({ page }) => {
  const slot = await heroSlot(page)
  await press(page, 'Zoom', 'ArrowRight', 50)
  await expect(output(page, 'Zoom')).toHaveText('150 %')
  await expect.poll(() => wrapperTransform(slot)).toContain('scale(1.5)')
  await row(page, 'Zoom').getByText('Zoom', { exact: true }).dblclick()
  await expect(output(page, 'Zoom')).toHaveText('100 %')
  await expect.poll(() => wrapperTransform(slot)).toContain('scale(1)')
})

test('Reset crop resets zoom and straighten; the turn, the flip and Adjust stay', async ({
  page,
}) => {
  const slot = await heroSlot(page)
  await press(page, 'Zoom', 'ArrowRight', 40)
  await press(page, 'Straighten', 'ArrowRight', 20)
  await panel(page).getByRole('button', { name: 'Rotate right' }).click()
  // a quarter turn swaps the photo's own axes: what is seen left to right is its vertical
  await panel(page).getByRole('button', { name: 'Flip horizontal' }).click()
  await openAdjust(page)
  await press(page, 'Brightness', 'ArrowRight', 50)
  // the flip mirrors the straighten too
  await expect.poll(() => wrapperTransform(slot)).toContain('rotate(-10deg)')
  await expect(output(page, 'Zoom')).toHaveText('140 %')

  await panel(page).getByRole('link', { name: 'Reset crop' }).click()
  await expect(output(page, 'Zoom')).toHaveText('100 %')
  await expect(output(page, 'Straighten')).toHaveText('0°')
  await expect
    .poll(() => wrapperTransform(slot))
    .toBe('translate(0%, 0%) scale(1)')
  const s = await imgStyle(slot)
  expect(s.rotate).toBe('90deg')
  expect(s.scale).toBe('1 -1')
  expect(s.filter).toContain('brightness(1.5)')
  await expect(output(page, 'Brightness')).toHaveText('+50')
})
