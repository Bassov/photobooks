import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A photo moved inside its frame in Design in the new kit (redesign stage rd-design, item D20): Designer spec
// `rd-design` 4.5 (Crop), 5 (`photos-in-design` PD10) and 6 D20; hand-off `rd-design` 4.5 *Crop* (`37` row 3).
// Pages 7–8 at Fit, 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 × 396 at 42, 223). */
const MM = 1056 / 560
const SPREAD = { x: 42, y: 223 }
/** The hero on page 7: the sample book's 05, the whole page (0, 0, 280 × 210 mm). */
const HERO = {
  x: SPREAD.x,
  y: 256.9 - 18 * MM,
  width: 280 * MM,
  height: 210 * MM,
}
const PD10 = 'The photo moved in its frame'
const MOVING = 'The photo moves inside its frame. Drag a corner to size it'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, slug = 'photos-in-design') {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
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
  for (const [k, v] of Object.entries(want)) {
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k}: ${String(b[k as keyof typeof b])} vs ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const handles = (page: Page) => page.locator('.pk-handle')
const cropBox = (page: Page) => page.locator('[data-crop]')
/** The hero's photo as it stands under its frame: the only cropped photo on the spread. */
const photo = (page: Page) => page.locator('.pk-design-paper .pk-slot-crop')
const status = (page: Page) => page.locator('.pk-table-status')

/** The photo's box for a crop of the hero (rd-book's: scaled about the frame's middle, moved by frame fractions). */
const photoAt = (zoom: number, x: number, y: number) => {
  const z = zoom / 100
  return {
    x: HERO.x + x * HERO.width - ((z - 1) / 2) * HERO.width,
    y: HERO.y + y * HERO.height - ((z - 1) / 2) * HERO.height,
    width: z * HERO.width,
    height: z * HERO.height,
  }
}

/** The photo's box holds the frame's: no paper shows inside the frame. */
async function expectCovers(page: Page) {
  const p = await box(photo(page))
  expect(p.x).toBeLessThanOrEqual(HERO.x + 0.5)
  expect(p.y).toBeLessThanOrEqual(HERO.y + 0.5)
  expect(p.x + p.width).toBeGreaterThanOrEqual(HERO.x + HERO.width - 0.5)
  expect(p.y + p.height).toBeGreaterThanOrEqual(HERO.y + HERO.height - 0.5)
}

const center = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }

/** PD10's whole photo (Designer spec rd-design-3 1, 4 check 1): 05 is 4 : 3 as its frame, so the whole photo is the
 *  photo's own box at 140 %, moved 0.15, 0.17 of the frame: 26.4 px of it left of the frame (on the table), 11.9 px
 *  above, the rest over page 8 and under the paper. */
const EXTENT = photoAt(140, 0.15, 0.17)
/** Page 8's paper by the spine (between it and the Title, `hand-1`), under PD10's pale photo. */
const PAGE_8_INNER = { x: 590, y: 450 }
/** The table under the paper, under PD10's pale photo. */
const UNDER = { x: 300, y: 700 }
const palePhoto = (page: Page) => page.locator('.pk-extent-photo')
const paleLine = (page: Page) => page.locator('.pk-extent-line')
/** The camera's zoom at Fit: the 1224 px spread drawn 1056 px wide. */
const FIT_ZOOM = 1056 / 1224

/** A box shadow's colour and its spread in screen px (the layer's px are the camera's). */
async function shadowOf(loc: Locator) {
  const s = await loc.evaluate((el) => getComputedStyle(el).boxShadow)
  const m = /^(rgb\([^)]*\)) 0px 0px 0px ([\d.]+)px$/.exec(s)
  return { color: m?.[1], px: Number(m?.[2] ?? NaN) * FIT_ZOOM }
}

/** Paint of the table at window points (RGBA each). */
async function paintAt(page: Page, points: { x: number; y: number }[]) {
  const table = page.locator('.pk-design-table')
  const t = await box(table)
  return pixelsAt(
    table,
    points.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
  )
}

/** The largest difference of R, G or B between two pixels. */
const far = (a: readonly number[], c: readonly number[]) =>
  Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - (c[i] ?? 0))))

test('PD10: the hero in crop, no handles, its photo moved and zoomed, the status line', async ({
  page,
}) => {
  await open(page, PD10)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(0)
  await expect(
    page.locator('.pk-frame-outline[data-state="selected"]'),
  ).toHaveCount(1)
  await expectBox(frame(page, 'hero'), HERO)
  await expectBox(cropBox(page), HERO)
  await expect(cropBox(page)).toHaveCSS('cursor', 'grab')
  await expectBox(photo(page), photoAt(140, 0.15, 0.17))
  await expect(status(page)).toHaveText(MOVING)
})

test('rd-design-3 check 1: PD10 shows the whole photo pale outside its frame, a 1 px ink line round it, the frame untouched (paint)', async ({
  page,
}) => {
  await open(page, PD10)
  await expect(palePhoto(page)).toHaveCount(1)
  await expectBox(palePhoto(page), EXTENT)
  await expect(palePhoto(page)).toHaveCSS('opacity', '0.3')
  await expectBox(paleLine(page), EXTENT)
  const line = await shadowOf(paleLine(page))
  expect(line.color).toBe('rgb(18, 19, 17)')
  expect(line.px).toBeCloseTo(1, 2)
  const outline = await shadowOf(
    page.locator('.pk-frame-outline[data-state="selected"]'),
  )
  expect(outline.px).toBeCloseTo(2, 2)
  await expect(handles(page)).toHaveCount(0)
  // the pale photo is not the frame's: the photo read for a drag stays the frame's own
  await expect(page.locator('.pk-slot .pk-extent-photo')).toHaveCount(0)

  // the table under the paper and the paper of page 8 show it; inside the frame it changes nothing (the hole)
  const probes = [UNDER, PAGE_8_INNER]
  const inner = [0.15, 0.5, 0.85].flatMap((u) =>
    [0.15, 0.5, 0.85].map((v) => ({
      x: HERO.x + u * HERO.width,
      y: HERO.y + v * HERO.height,
    })),
  )
  const withLayer = await paintAt(page, [...probes, ...inner])
  const layer = page.locator('.pk-extent')
  await layer.evaluate((el) => {
    el.style.visibility = 'hidden'
  })
  const without = await paintAt(page, inner)
  await layer.evaluate((el) => {
    el.style.visibility = ''
  })
  inner.forEach((p, i) => {
    expect(
      far(withLayer[probes.length + i] ?? [], without[i] ?? []),
      `frame inside at ${String(p.x)}, ${String(p.y)}`,
    ).toBeLessThanOrEqual(1)
  })
  await page.keyboard.press('Escape')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(palePhoto(page)).toHaveCount(0)
  const after = await paintAt(page, probes)
  probes.forEach((p, i) => {
    expect(
      far(withLayer[i] ?? [], after[i] ?? []),
      `pale photo at ${String(p.x)}, ${String(p.y)}`,
    ).toBeGreaterThan(4)
  })
})

test('rd-design-3 check 3: a press on the pale part moves the photo, a press beyond ends crop, a wheel there leaves the zoom', async ({
  page,
}) => {
  await open(page, PD10)
  const before = await box(photo(page))
  // the pale part under the frame, over the table
  await page.mouse.move(UNDER.x, UNDER.y)
  await page.mouse.down()
  await page.mouse.move(UNDER.x + 10, UNDER.y)
  await expect(cropBox(page)).toHaveCSS('cursor', 'grabbing')
  await page.mouse.move(UNDER.x + 20, UNDER.y)
  await page.mouse.up()
  await expectBox(photo(page), { ...before, x: before.x + 20 })
  await expectBox(palePhoto(page), { ...EXTENT, x: EXTENT.x + 20 })
  await expectBox(frame(page, 'hero'), HERO)
  await expect(cropBox(page)).toHaveCount(1)
  await expect(handles(page)).toHaveCount(0)

  // a wheel over the pale part is the camera's: the photo keeps its size on its frame
  const zoomOf = async () =>
    (await box(photo(page))).width / (await box(frame(page, 'hero'))).width
  await page.mouse.move(UNDER.x, UNDER.y)
  await page.mouse.wheel(0, -200)
  // two frames for the wheel's render
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  )
  expect(await zoomOf()).toBeCloseTo(1.4, 3)
  await expect(cropBox(page)).toHaveCount(1)

  // a press beyond the extent ends crop with the hero selected; the layer leaves in the same frame as the press box
  await page.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { __seen: string[] }).__seen = seen
    const look = () => {
      const crop = document.querySelectorAll('[data-crop]').length
      const pale = document.querySelectorAll('.pk-extent').length
      seen.push(`${String(crop)}${String(pale)}`)
      if (seen.length < 30) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  // page 8's paper under `s1` (at 850, 600 at Fit), past the extent's right end: where it stands after the wheel
  const paper = await box(page.locator('.pk-design-paper'))
  const s = paper.width / 1056
  await page.mouse.click(
    paper.x + (850 - SPREAD.x) * s,
    paper.y + (600 - SPREAD.y) * s,
  )
  await expect(cropBox(page)).toHaveCount(0)
  await expect(palePhoto(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(8)
  const seen = await page.evaluate(
    () => (window as unknown as { __seen: string[] }).__seen,
  )
  expect(seen.filter((s) => s === '10' || s === '01')).toEqual([])
})

/** The scenario opened again (a `goto` of the same hash keeps the screen). */
async function reopen(page: Page) {
  await page.reload()
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const corner = (page: Page, c: 'nw' | 'ne' | 'se' | 'sw') =>
  page.locator(`.pk-extent-hit[data-photo-corner="${c}"]`)
const middle = (b: {
  x: number
  y: number
  width: number
  height: number
}) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})
/** The Zoom field of the inspector's Photo section. */
const zoomField = (page: Page) =>
  page
    .getByRole('complementary', { name: 'Inspector' })
    .getByRole('group', { name: 'Zoom' })

/** A corner of the extent dragged by (dx, dy) screen px in steps, Alt held when asked; left held on return. */
async function dragCorner(
  page: Page,
  c: 'nw' | 'ne' | 'se' | 'sw',
  dx: number,
  dy: number,
  alt = false,
) {
  const at = middle(await box(corner(page, c)))
  await page.mouse.move(at.x, at.y)
  if (alt) await page.keyboard.down('Alt')
  await page.mouse.down()
  for (const k of [0.25, 0.5, 0.75, 1])
    await page.mouse.move(at.x + dx * k, at.y + dy * k)
}

test('rd-design-3 check 1 (corners): PD10 has four round 9 × 9 corners on the extent`s corners, 15 × 15 hits, the status line (paint)', async ({
  page,
}) => {
  await open(page, PD10)
  await expect(page.locator('.pk-extent-corner')).toHaveCount(4)
  const want = {
    nw: { x: EXTENT.x, y: EXTENT.y },
    ne: { x: EXTENT.x + EXTENT.width, y: EXTENT.y },
    se: { x: EXTENT.x + EXTENT.width, y: EXTENT.y + EXTENT.height },
    sw: { x: EXTENT.x, y: EXTENT.y + EXTENT.height },
  }
  for (const [c, p] of Object.entries(want) as [
    'nw',
    { x: number; y: number },
  ][]) {
    const dot = corner(page, c).locator('.pk-extent-corner')
    await expectBox(dot, { x: p.x - 4.5, y: p.y - 4.5, width: 9, height: 9 })
    await expect(dot).toHaveCSS('border-radius', '50%')
    await expectBox(corner(page, c), {
      x: p.x - 7.5,
      y: p.y - 7.5,
      width: 15,
      height: 15,
    })
  }
  await expect(corner(page, 'nw')).toHaveCSS('cursor', 'nwse-resize')
  await expect(corner(page, 'ne')).toHaveCSS('cursor', 'nesw-resize')
  await expect(handles(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(MOVING)

  // painted: the ring of each corner is ink over the pale photo, gone when the corners are hidden
  const rings = Object.values(want).map((p) => ({ x: p.x + 3.7, y: p.y + 3.7 }))
  const shown = await paintAt(page, rings)
  await page.locator('.pk-extent-hit').evaluateAll((els) => {
    for (const el of els) (el as HTMLElement).style.visibility = 'hidden'
  })
  const hidden = await paintAt(page, rings)
  rings.forEach((p, i) => {
    expect(
      far(shown[i] ?? [], hidden[i] ?? []),
      `corner ring at ${String(p.x)}, ${String(p.y)}`,
    ).toBeGreaterThan(40)
  })
})

test('rd-design-3 check 2: a corner sizes the photo, the opposite corner stays; at the room`s end it stops; Alt keeps the middle', async ({
  page,
}) => {
  await open(page, PD10)
  await expect(zoomField(page)).toContainText('140 %')
  // 4 : 3 as the photo: 140 % × 779.2 / 739.2 = 147.6 %
  await dragCorner(page, 'se', 40, 30)
  await expect(page.locator('.pk-design-table')).toHaveAttribute(
    'data-sizing',
    'se',
  )
  await expect(cropBox(page)).toHaveCSS('cursor', 'nwse-resize')
  // live: the field reads the rounded zoom while the corner is held
  await expect(zoomField(page)).toContainText('148 %')
  await page.mouse.up()
  await expect(page.locator('.pk-design-table')).not.toHaveAttribute(
    'data-sizing',
    /.*/,
  )
  await expect(zoomField(page).getByRole('slider')).toHaveValue('148')
  await expectBox(corner(page, 'nw').locator('.pk-extent-corner'), {
    x: EXTENT.x - 4.5,
    y: EXTENT.y - 4.5,
  })
  await expectBox(corner(page, 'se').locator('.pk-extent-corner'), {
    x: EXTENT.x + EXTENT.width + 40 - 4.5,
    y: EXTENT.y + EXTENT.height + 30 - 4.5,
  })
  await expectBox(frame(page, 'hero'), HERO)
  await expect(cropBox(page)).toHaveCount(1)
  await expect(status(page)).toHaveText(MOVING)

  // from PD10 inwards: the extent's right edge stops on the frame's (the same hash: a reload starts PD10 again)
  await reopen(page)
  await dragCorner(page, 'se', -200, -150)
  await page.mouse.up()
  const p = await box(palePhoto(page))
  expect(Math.abs(p.x + p.width - (HERO.x + HERO.width))).toBeLessThanOrEqual(
    0.5,
  )
  await expectBox(paleLine(page), { x: EXTENT.x, y: EXTENT.y })
  // 140 % × 554.4 / 739.2
  await expect(zoomField(page).getByRole('slider')).toHaveValue('105')
  await expectCovers(page)

  // Alt: the middle stays
  await reopen(page)
  const was = middle(await box(paleLine(page)))
  await dragCorner(page, 'se', 30, 20, true)
  await page.mouse.up()
  await page.keyboard.up('Alt')
  const now = await box(paleLine(page))
  expect(now.width).toBeGreaterThan(EXTENT.width + 50)
  expect(Math.abs(middle(now).x - was.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(middle(now).y - was.y)).toBeLessThanOrEqual(0.5)
})

test('rd-design-3 PD11–PD13: sized by a corner, a fitted photo, a turned frame, each in crop with its corners', async ({
  page,
}) => {
  await open(page, 'The photo sized by a corner')
  await expect(zoomField(page).getByRole('slider')).toHaveValue('148')
  await expectBox(paleLine(page), { x: EXTENT.x, y: EXTENT.y })
  await expect(page.locator('.pk-extent-corner')).toHaveCount(4)

  // 05 is 4 : 3 as its frame: fitted, the whole photo is the frame
  await open(page, 'A fitted photo in crop')
  await expectBox(paleLine(page), HERO)
  await expect(page.locator('.pk-extent-corner')).toHaveCount(4)

  await open(page, 'A turned frame in crop')
  await expect(cropBox(page)).toHaveCount(1)
  await expect(page.locator('.pk-extent-corner')).toHaveCount(4)
  await expect(zoomField(page).getByRole('slider')).toHaveValue('130')
})

test('rd-design-3 check 5 (Design): in #/demo a double click on a photo shows its extent and four corners', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', 'Design')
  const over = page.locator('.pk-design-over [data-frame="hero"]')
  await over.click()
  await over.dblclick()
  await expect(cropBox(page)).toHaveCount(1)
  await expect(palePhoto(page)).toHaveCount(1)
  await expect(page.locator('.pk-extent-corner')).toHaveCount(4)
  await expect(status(page)).toHaveText(MOVING)
})

test('D20: Enter on the selected photo frame enters crop, Esc ends it with the frame selected', async ({
  page,
}) => {
  // pages 7–8 as Arrange shows them (an empty frame and a text frame there), the hero picked
  await open(page, 'Three frames', 'frame-selection-handles')
  await frame(page, 'hero').click()
  await expect(handles(page)).toHaveCount(8)
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(1)
  await expect(handles(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(MOVING)
  await page.keyboard.press('Escape')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(8)
  await expect(status(page)).toHaveCount(0)
  // an empty frame and a text frame start no crop
  await frame(page, 'hand-1').click()
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(handles(page)).toHaveCount(8)
  // a double click on the selected photo starts it too, Enter ends it
  await frame(page, 'hero').dblclick()
  await expect(cropBox(page)).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
})

test('D20: a drag moves the photo, never the frame, and stops where paper would show', async ({
  page,
}) => {
  await open(page, PD10)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 500, center.y + 300, { steps: 6 })
  await expect(cropBox(page)).toHaveCSS('cursor', 'grabbing')
  await page.mouse.up()
  // the photo's top left corner on the frame's
  await expectBox(photo(page), photoAt(140, 0.2, 0.2))
  await expectBox(frame(page, 'hero'), HERO)
  await expect(handles(page)).toHaveCount(0)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x - 900, center.y - 600, { steps: 6 })
  await page.mouse.up()
  await expectBox(photo(page), photoAt(140, -0.2, -0.2))
  await expectCovers(page)
  await expectBox(frame(page, 'hero'), HERO)
})

test('D20: arrows move the photo 1 % and 10 % of the frame, kept inside; the frame stays', async ({
  page,
}) => {
  await open(page, PD10)
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('ArrowRight')
  await expectBox(photo(page), photoAt(140, 0.16, 0.17))
  await page.keyboard.press('Shift+ArrowUp')
  await expectBox(photo(page), photoAt(140, 0.16, 0.07))
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowLeft')
  await expectBox(photo(page), photoAt(140, -0.2, 0.07))
  await expectCovers(page)
  await expectBox(frame(page, 'hero'), HERO)
  await expect(cropBox(page)).toHaveCount(1)
})

test('D20: a wheel over the photo zooms it, 100 % at the least, kept inside', async ({
  page,
}) => {
  await open(page, PD10)
  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -100)
  await expect
    .poll(async () => (await box(photo(page))).width)
    .toBeCloseTo(1.54 * HERO.width, 0)
  await page.mouse.wheel(0, 3000)
  await expect
    .poll(async () => (await box(photo(page))).width)
    .toBeCloseTo(HERO.width, 0)
  await expectBox(photo(page), HERO)
  await expectBox(frame(page, 'hero'), HERO)
})

test('D20: a press elsewhere ends crop with the frame selected; no paper shows inside, the pale photo outside leaves with crop (paint)', async ({
  page,
}) => {
  const table = page.locator('.pk-design-table')
  // beside the hero, 10 px left of its edge, a quarter down (clear of its handles): the table left of the paper
  // (05 fills page 7 from the paper's edge)
  const beside = { x: HERO.x - 10, y: HERO.y + HERO.height / 4 }
  // 24 points along each edge, 3 px inside the frame: where paper would show first
  const N = 24
  const along = (f: (t: number) => { x: number; y: number }) =>
    Array.from({ length: N }, (_, i) => f((i + 0.5) / N))
  const [l, t, r, b] = [
    HERO.x + 3,
    HERO.y + 3,
    HERO.x + HERO.width - 3,
    HERO.y + HERO.height - 3,
  ]
  const edges = [
    along((s) => ({ x: l, y: t + s * (b - t) })),
    along((s) => ({ x: r, y: t + s * (b - t) })),
    along((s) => ({ x: l + s * (r - l), y: t })),
    along((s) => ({ x: l + s * (r - l), y: b })),
  ]
  const at = async (points: { x: number; y: number }[]) => {
    const t = await box(table)
    return pixelsAt(
      table,
      points.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
    )
  }
  await open(page, 'Frame selected', 'frame-selection-handles')
  const [paper] = await at([beside])
  await open(page, PD10)
  // the photo at 400 % pushed to the left: it reaches far past the frame's left edge under the frame's clip
  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -2000)
  await page.mouse.down()
  await page.mouse.move(center.x - 900, center.y, { steps: 4 })
  await page.mouse.up()
  await expectCovers(page)
  const [out, ...shown] = await at([beside, ...edges.flat()])
  // what the frame's edges would paint with no photo: the paper (and the grid under it)
  const img = photo(page).locator('img')
  await img.evaluate((el) => {
    el.style.visibility = 'hidden'
  })
  const bare = await at(edges.flat())
  await img.evaluate((el) => {
    el.style.visibility = ''
  })
  // outside the frame the whole photo shows pale (rd-design-3 3.1) while crop lasts
  expect(far(out ?? [], paper ?? []), 'the pale photo outside').toBeGreaterThan(
    2,
  )
  // paper showing along an edge would match the bare paint at nearly every point of it
  edges.forEach((_, e) => {
    const unlike = Array.from({ length: N }, (_, i) => e * N + i).filter(
      (k) => far(shown[k] ?? [], bare[k] ?? []) > 12,
    )
    expect(
      unlike.length,
      `edge ${String(e)}: no paper inside the frame`,
    ).toBeGreaterThanOrEqual(N * 0.75)
  })
  // a press on the paper (page 8's, by the spine: past the extent's right end, on the frame's) ends crop and lets
  // go of nothing
  await page.mouse.click(PAGE_8_INNER.x, PAGE_8_INNER.y)
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(8)
  // and the pale photo leaves with it: beside the frame the paper again
  const [left] = await at([beside])
  expect(
    far(left ?? [], paper ?? []),
    'nothing outside after crop',
  ).toBeLessThanOrEqual(2)
})
