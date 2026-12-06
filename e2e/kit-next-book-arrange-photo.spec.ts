import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's photo in its frame in Arrange (redesign stage rd-book, item B8): Designer spec `rd-book` 3
// (`PhotoInFrame`: ring 2 px ink; bar 366 × 36, its lower edge 10 px inside the photo's, centred), 6 (B8) and the
// hand-off 4.4; scenarios DP01, DP02 on `#/full/drag-place-replace`, CR01, CR02 on `#/full/crop-in-frame`.
// Real pointer and keys; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const RING = `${INK} 0px 0px 0px 2px`
const MOVING = 'The photo moves inside its frame. The frame stays where it is'

/** Pages 7–8 on the table at 1440 × 900: the paper 1384 wide at (28, 133); the spread is 560 × 210 mm. */
const PAPER = { x: 28, y: 133, width: 1384 }
const MM = PAPER.width / 560
const frameBox = (x: number, y: number, w: number, h: number) => ({
  x: PAPER.x + x * MM,
  y: PAPER.y + y * MM,
  width: w * MM,
  height: h * MM,
})
/** kit.js `F.hero` and `F.tall`. */
const HERO = frameBox(100, 18, 159, 84.5)
const TALL = frameBox(424, 18, 118, 174)
/** The bar of a photo: centred on it, its lower edge 10 px inside the photo's lower edge. */
const barOn = (f: { x: number; y: number; width: number; height: number }) => ({
  x: f.x + f.width / 2 - 366 / 2,
  y: f.y + f.height - 10 - 36,
  width: 366,
  height: 36,
})

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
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

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const spread = (page: Page, pages = '7–8') =>
  page.getByRole('group', { name: `Pages ${pages}` })
const slot = (page: Page, i: number) =>
  spread(page).locator(`.pk-slot[data-slot="${String(i)}"]`)
const ring = (page: Page) => page.locator('.pk-pif')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const zoom = (page: Page) => bar(page).getByRole('slider', { name: 'Zoom' })
const crop = (page: Page) => slot(page, 0).locator('.pk-slot-crop')
const status = (page: Page) => page.locator('.pk-table-status')

/** The crop's matrix: [scale, tx, ty] in px. */
async function cropMatrix(page: Page) {
  return crop(page).evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
    return [m.a, m.e, m.f] as const
  })
}

const centre = (b: {
  x: number
  y: number
  width: number
  height: number
}) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})

async function setZoom(page: Page, to: number) {
  await zoom(page).focus()
  const from = Number(await zoom(page).inputValue())
  for (let v = from; v < to; v += 5) await page.keyboard.press('ArrowRight')
  await expect(zoom(page)).toHaveValue(String(to))
}

/** RGB painted at points of the window, read from one clipped shot of the paper (and the ring around it). */
async function paint(page: Page, pts: { x: number; y: number }[]) {
  const rgba = await pixelsAt(
    page.locator('.pk-ontable-paper'),
    pts.map((p) => ({ x: p.x - PAPER.x, y: p.y - PAPER.y })),
  )
  return rgba.map((c) => c.slice(0, 3))
}

/** Drag the selected photo by (dx, dy) with the real pointer, in steps. */
async function dragPhoto(page: Page, dx: number, dy: number) {
  const c = centre(HERO)
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x + dx / 2, c.y + dy / 2, { steps: 4 })
  await page.mouse.move(c.x + dx, c.y + dy, { steps: 4 })
}

test.describe('drag-place-replace', () => {
  test('DP01 Empty frames: pages 13–14 with one empty frame a page, nothing selected', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Empty frames')
    const s = spread(page, '13–14')
    await expect(s.locator('.pk-slot[data-kind="empty"]')).toHaveCount(2)
    await expect(s.locator('.pk-slot[data-kind="photo"]')).toHaveCount(0)
    await expect(page.locator('.pk-pager-label')).toHaveText('13–14 / 26')
    // an empty frame takes no selection
    const empty = centre(await box(s.locator('.pk-slot').first()))
    await page.mouse.click(empty.x, empty.y)
    await expect(ring(page)).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)
  })

  test('DP02 Photos placed: four photos, nothing selected; a click selects, a click beside lets go', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Photos placed')
    await expect(
      spread(page).locator('.pk-slot[data-kind="photo"]'),
    ).toHaveCount(4)
    await expect(ring(page)).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)

    await page.mouse.click(centre(HERO).x, centre(HERO).y)
    await expectBox(ring(page), HERO)
    await expectBox(bar(page), barOn(HERO))

    await page.mouse.click(centre(TALL).x, centre(TALL).y)
    await expectBox(ring(page), TALL)
    await expectBox(bar(page), barOn(TALL))

    // the white of the page lets it go
    await page.mouse.click(PAPER.x + 60, PAPER.y + 60)
    await expect(ring(page)).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)
  })
})

test.describe('crop-in-frame', () => {
  test('CR01 Photo selected: ring 2 px ink, bar 366 × 36 10 px inside the lower edge, centred; painted', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo selected')
    await expectBox(ring(page), HERO)
    expect(await css(ring(page), 'box-shadow')).toBe(RING)
    expect(await css(ring(page), 'cursor')).toBe('grab')
    await expect(bar(page)).toHaveAttribute('data-place', 'lower')
    await expectBox(bar(page), barOn(HERO))
    await expect(zoom(page)).toHaveValue('100')
    await expect(bar(page).getByRole('button')).toHaveText([
      'Rotate',
      'Caption',
      'Replace',
      'Remove',
    ])

    // paint: the ring is ink 1 px outside the frame's left and top edges, midway along them
    const [left, top] = await paint(page, [
      { x: Math.floor(HERO.x) - 1, y: Math.round(centre(HERO).y - 30) },
      { x: Math.round(centre(HERO).x), y: Math.floor(HERO.y) - 1 },
    ])
    expect(left).toEqual([18, 19, 17])
    expect(top).toEqual([18, 19, 17])
  })

  test('CR01 → Zoom 160 %, drag: the photo moves under its frame, nothing outside it, no paper; one Undo step', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo selected')
    const img = slot(page, 0).locator('img')
    // the white of the page left of the hero (where a zoomed photo would reach unclipped), away from the bar
    const gap = {
      x: Math.round(HERO.x - 8),
      y: Math.round(HERO.y + 40),
    }
    expect(await paint(page, [gap])).toEqual([[255, 255, 255]])

    await setZoom(page, 160)
    await expect(bar(page).locator('.pk-slider-value')).toHaveText('160 %')
    expect(await cropMatrix(page)).toEqual([1.6, 0, 0])
    await expectBox(ring(page), HERO)

    // the drag: closed hand, the status line, the photo follows the pointer
    await dragPhoto(page, 40, 30)
    expect(await css(ring(page), 'cursor')).toBe('grabbing')
    await expect(status(page)).toHaveText(MOVING)
    const [scale, tx, ty] = await cropMatrix(page)
    expect(scale).toBeCloseTo(1.6, 5)
    expect(Math.abs(tx - 40)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(ty - 30)).toBeLessThanOrEqual(0.5)
    await page.mouse.up()
    expect(await css(ring(page), 'cursor')).toBe('grab')
    await expect(status(page)).toHaveCount(0)

    // the frame stays; the photo is clipped by it: the white under the frame is still white
    await expectBox(ring(page), HERO)
    await expectBox(slot(page, 0), HERO)
    expect(await paint(page, [gap])).toEqual([[255, 255, 255]])

    // far past the photo's room: it stops where its edge meets the frame's, no paper shows
    await dragPhoto(page, 400, 400)
    await page.mouse.up()
    const b = await box(img)
    expect(b.x).toBeLessThanOrEqual(HERO.x + 0.5)
    expect(b.y).toBeLessThanOrEqual(HERO.y + 0.5)
    expect(b.x + b.width).toBeGreaterThanOrEqual(HERO.x + HERO.width - 0.5)
    expect(b.y + b.height).toBeGreaterThanOrEqual(HERO.y + HERO.height - 0.5)
    expect(Math.abs(b.x - HERO.x)).toBeLessThanOrEqual(0.5)

    // one gesture, one step: Undo names it, takes the second drag back, then the first
    await page.mouse.move(1153, 28)
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    await undo.hover()
    await expect(page.getByRole('tooltip')).toContainText(
      'Undo Move the photo on pages 7–8',
    )
    await undo.click()
    const m = await cropMatrix(page)
    expect(Math.abs(m[1] - 40)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m[2] - 30)).toBeLessThanOrEqual(0.5)
    await page.keyboard.press('Control+z')
    expect(await cropMatrix(page)).toEqual([1.6, 0, 0])
    // the zoom, all its values, is one step too
    await page.keyboard.press('Control+z')
    expect(await cropMatrix(page)).toEqual([1, 0, 0])
    await expect(zoom(page)).toHaveValue('100')
    await page.keyboard.press('Control+Shift+z')
    expect(await cropMatrix(page)).toEqual([1.6, 0, 0])
    // Undo from the keyboard: Enter on the focused button, then Redo the same way
    await undo.focus()
    await page.keyboard.press('Enter')
    expect(await cropMatrix(page)).toEqual([1, 0, 0])
    await page.getByRole('button', { name: 'Redo', exact: true }).focus()
    await page.keyboard.press('Enter')
    expect(await cropMatrix(page)).toEqual([1.6, 0, 0])
  })

  test('CR01 Rotate and Remove are steps of Undo; Esc lets the photo go, first Replace off', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo selected')
    const img = slot(page, 0).locator('img')
    await bar(page).getByRole('button', { name: 'Rotate' }).click()
    expect(await css(img, 'rotate')).toBe('90deg')
    // turned a quarter, the photo still covers its frame
    const r = await box(img)
    expect(r.x).toBeLessThanOrEqual(HERO.x + 0.5)
    expect(r.x + r.width).toBeGreaterThanOrEqual(HERO.x + HERO.width - 0.5)
    await page.keyboard.press('Escape')
    await page.mouse.click(centre(HERO).x, centre(HERO).y)
    await page.keyboard.press('Control+z')
    expect(await css(img, 'rotate')).toBe('none')

    await bar(page).getByRole('button', { name: 'Remove' }).click()
    await expect(slot(page, 0)).toHaveAttribute('data-kind', 'empty')
    await expect(ring(page)).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect(slot(page, 0)).toHaveAttribute('data-kind', 'photo')

    // Esc: Replace on goes off first, then the photo is let go (focus in the bar, then on the page)
    await page.mouse.click(centre(HERO).x, centre(HERO).y)
    const replace = bar(page).getByRole('button', { name: 'Replace' })
    await replace.click()
    await expect(replace).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(replace).toHaveAttribute('aria-pressed', 'false')
    await expect(ring(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)

    // the focus outside the bar: the same Esc
    await page.mouse.click(centre(HERO).x, centre(HERO).y)
    await expect(ring(page)).toHaveCount(1)
    expect(
      await page.evaluate(
        () =>
          (document.activeElement?.closest('[role="toolbar"]') ?? null) !==
          null,
      ),
    ).toBe(false)
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
  })

  test('CR02 Photo moved: Zoom 160 %, moved right and down, the status line', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo moved')
    await expectBox(ring(page), HERO)
    await expectBox(bar(page), barOn(HERO))
    await expect(zoom(page)).toHaveValue('160')
    const [scale, tx, ty] = await cropMatrix(page)
    expect(scale).toBeCloseTo(1.6, 5)
    expect(Math.abs(tx - 0.09 * HERO.width)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(ty - 0.11 * HERO.height)).toBeLessThanOrEqual(0.5)
    await expect(status(page)).toHaveText(MOVING)
    // the moved photo still covers its frame
    const b = await box(slot(page, 0).locator('img'))
    expect(b.x).toBeLessThanOrEqual(HERO.x + 0.5)
    expect(b.y).toBeLessThanOrEqual(HERO.y + 0.5)
    expect(b.x + b.width).toBeGreaterThanOrEqual(HERO.x + HERO.width - 0.5)
    expect(b.y + b.height).toBeGreaterThanOrEqual(HERO.y + HERO.height - 0.5)
  })
})
