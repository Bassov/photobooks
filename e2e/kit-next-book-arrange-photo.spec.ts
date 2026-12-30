import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's photo in its frame in Arrange (redesign stage rd-book, item B8): Designer spec `rd-book` 3
// (`PhotoInFrame`: ring 2 px ink; bar 366 × 36, its lower edge 10 px inside the photo's, centred), 6 (B8) and the
// hand-off 4.4; scenarios DP01, DP02 on `#/full/drag-place-replace`, CR01, CR02 on `#/full/crop-in-frame`.
// Real pointer and keys; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const RING = `${INK} 0px 0px 0px 2px`
const MOVING = 'The photo moves inside its frame. Drag a corner to size it'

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
/** crop-in-frame on R1 (rd-demo-book 3: the sample book as it is): 06's own frame on page 8 (hand-off 3, row
 *  frame-selection-handles: x 362.6, y 18.9, 114.8 × 172.2 mm), slot 1 of `Custom, 2 frames`. */
const SIX = frameBox(362.6, 18.9, 114.8, 172.2)
const SIX_SLOT = 1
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
/** The frame's own picture: on a swap the picture drawn before lies under it (`.pk-pic-under`) until it has drawn. */
const pictureIn = (page: Page, i: number) =>
  slot(page, i).locator('img.pk-pic:not(.pk-pic-under)')
const ring = (page: Page) => page.locator('.pk-pif')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const zoom = (page: Page) => bar(page).getByRole('slider', { name: 'Zoom' })
const crop = (page: Page) => slot(page, SIX_SLOT).locator('.pk-slot-crop')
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

/** The photo's whole extent while selected (Designer spec rd-design-3 3.5): pale photo, line, corners' hits. */
const palePhoto = (page: Page) =>
  page.locator('.pk-pif-extent .pk-extent-photo')
const paleLine = (page: Page) => page.locator('.pk-pif-extent .pk-extent-line')
const corner = (page: Page, c: string) =>
  page.locator(`.pk-pif .pk-extent-hit[data-photo-corner="${c}"]`)
/** CR02's extent (spec rd-design-3 §1, check 4) on the Thailand book: 06 (portrait, centred) at 160 % in its own
 *  frame on page 8, moved 9 % and 11 % of it (R1, rd-demo-book 3). */
const CR02_EXTENT = { x: 836.19, y: 98.84, width: 510.69, height: 680.92 }

/** RGB painted at points of the window, read from one clipped shot of the whole table (past the paper). */
async function tablePaint(page: Page, pts: { x: number; y: number }[]) {
  const table = page.locator('.pk-ontable')
  const t = await box(table)
  const rgba = await pixelsAt(
    table,
    pts.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
  )
  return rgba.map((c) => c.slice(0, 3))
}

/** Drag a corner of the extent by (dx, dy) from its middle with the real pointer; the button stays down. */
async function dragCorner(page: Page, c: string, dx: number, dy: number) {
  const b = await box(corner(page, c).locator('.pk-extent-corner'))
  const m = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  await page.mouse.move(m.x, m.y)
  await page.mouse.down()
  for (let i = 1; i <= 4; i++)
    await page.mouse.move(m.x + (dx * i) / 4, m.y + (dy * i) / 4)
}

/** Drag the selected photo by (dx, dy) with the real pointer, in steps. */
async function dragPhoto(page: Page, dx: number, dy: number) {
  const c = centre(SIX)
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x + dx / 2, c.y + dy / 2, { steps: 4 })
  await page.mouse.move(c.x + dx, c.y + dy, { steps: 4 })
}

test.describe('drag-place-replace', () => {
  test('DP01 Empty frames: pages 7–8 after Remove on page 8, one empty frame, nothing selected', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Empty frames')
    const s = spread(page, '7–8')
    await expect(s.locator('.pk-slot[data-kind="empty"]')).toHaveCount(1)
    await expect(s.locator('.pk-slot[data-kind="photo"]')).toHaveCount(1)
    await expect(page.locator('.pk-pager-label')).toHaveText('7–8 / 110')
    // an empty frame takes no selection
    const empty = centre(await box(s.locator('.pk-slot[data-kind="empty"]')))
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
    await expectBox(ring(page), SIX)
    expect(await css(ring(page), 'box-shadow')).toBe(RING)
    expect(await css(ring(page), 'cursor')).toBe('grab')
    await expect(bar(page)).toHaveAttribute('data-place', 'lower')
    await expectBox(bar(page), barOn(SIX))
    await expect(zoom(page)).toHaveValue('100')
    await expect(bar(page).getByRole('button')).toHaveText([
      'Rotate',
      'Caption',
      'Replace',
      'Remove',
    ])

    // the photo's whole extent (rd-design-3 3.5): the pale photo, its line, four corners; the ring over them
    await expect(palePhoto(page)).toHaveCount(1)
    await expect(paleLine(page)).toHaveCount(1)
    await expect(page.locator('.pk-pif .pk-extent-corner')).toHaveCount(4)

    // paint: the ring is ink 1 px outside the frame's left and top edges, midway along them
    const [left, top] = await paint(page, [
      { x: Math.floor(SIX.x) - 1, y: Math.round(centre(SIX).y - 30) },
      { x: Math.round(centre(SIX).x), y: Math.floor(SIX.y) - 1 },
    ])
    expect(left).toEqual([18, 19, 17])
    expect(top).toEqual([18, 19, 17])
  })

  test('CR01 → Zoom 160 %, drag: the photo moves under its frame, only its pale extent outside it, no paper; one Undo step', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo selected')
    const img = pictureIn(page, SIX_SLOT)
    // the white of page 8 left of 06, past its extent at 100 % (17.7 px each side), where the photo at 160 %
    // reaches unclipped; away from the bar
    const gap = {
      x: Math.round(SIX.x - 40),
      y: Math.round(SIX.y + 40),
    }
    expect(await paint(page, [gap])).toEqual([[255, 255, 255]])

    await setZoom(page, 160)
    await expect(bar(page).locator('.pk-slider-value')).toHaveText('160 %')
    expect(await cropMatrix(page)).toEqual([1.6, 0, 0])
    await expectBox(ring(page), SIX)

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

    // the frame stays; the photo is clipped by it: outside it only the pale extent shows (rd-design-3 3.5), and
    // the white comes back when the photo is let go
    await expectBox(ring(page), SIX)
    await expectBox(slot(page, SIX_SLOT), SIX)
    const [pale] = await paint(page, [gap])
    expect(pale).not.toEqual([255, 255, 255])
    expect(Math.min(...(pale ?? []))).toBeGreaterThan(150)
    await page.keyboard.press('Escape')
    expect(await paint(page, [gap])).toEqual([[255, 255, 255]])
    await page.mouse.click(centre(SIX).x, centre(SIX).y)
    await expectBox(ring(page), SIX)

    // far past the photo's room: it stops where its edge meets the frame's, no paper shows
    await dragPhoto(page, 400, 400)
    await page.mouse.up()
    const b = await box(img)
    expect(b.x).toBeLessThanOrEqual(SIX.x + 0.5)
    expect(b.y).toBeLessThanOrEqual(SIX.y + 0.5)
    expect(b.x + b.width).toBeGreaterThanOrEqual(SIX.x + SIX.width - 0.5)
    expect(b.y + b.height).toBeGreaterThanOrEqual(SIX.y + SIX.height - 0.5)
    expect(Math.abs(b.x - SIX.x)).toBeLessThanOrEqual(0.5)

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
    const img = pictureIn(page, SIX_SLOT)
    await bar(page).getByRole('button', { name: 'Rotate' }).click()
    expect(await css(img, 'rotate')).toBe('90deg')
    // turned a quarter, the photo still covers its frame
    const r = await box(img)
    expect(r.x).toBeLessThanOrEqual(SIX.x + 0.5)
    expect(r.x + r.width).toBeGreaterThanOrEqual(SIX.x + SIX.width - 0.5)
    await page.keyboard.press('Escape')
    await page.mouse.click(centre(SIX).x, centre(SIX).y)
    await page.keyboard.press('Control+z')
    expect(await css(img, 'rotate')).toBe('none')

    await bar(page).getByRole('button', { name: 'Remove' }).click()
    await expect(slot(page, SIX_SLOT)).toHaveAttribute('data-kind', 'empty')
    await expect(ring(page)).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect(slot(page, SIX_SLOT)).toHaveAttribute('data-kind', 'photo')

    // Esc: Replace on goes off first, then the photo is let go (focus in the bar, then on the page)
    await page.mouse.click(centre(SIX).x, centre(SIX).y)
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
    await page.mouse.click(centre(SIX).x, centre(SIX).y)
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
    await expectBox(ring(page), SIX)
    await expectBox(bar(page), barOn(SIX))
    await expect(zoom(page)).toHaveValue('160')
    const [scale, tx, ty] = await cropMatrix(page)
    expect(scale).toBeCloseTo(1.6, 5)
    expect(Math.abs(tx - 0.09 * SIX.width)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(ty - 0.11 * SIX.height)).toBeLessThanOrEqual(0.5)
    await expect(status(page)).toHaveText(MOVING)
    // the moved photo still covers its frame
    const b = await box(pictureIn(page, SIX_SLOT))
    expect(b.x).toBeLessThanOrEqual(SIX.x + 0.5)
    expect(b.y).toBeLessThanOrEqual(SIX.y + 0.5)
    expect(b.x + b.width).toBeGreaterThanOrEqual(SIX.x + SIX.width - 0.5)
    expect(b.y + b.height).toBeGreaterThanOrEqual(SIX.y + SIX.height - 0.5)
  })
})

test.describe('crop-in-frame: the whole photo while selected (rd-design-3 3.5)', () => {
  test('check 4: CR02 extent 510.69 × 680.92 at (836.19, 98.84), painted over the table past the paper', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo moved')
    await expectBox(palePhoto(page), CR02_EXTENT)
    await expectBox(paleLine(page), CR02_EXTENT)
    expect(await css(palePhoto(page), 'opacity')).toBe('0.3')
    expect(await css(paleLine(page), 'box-shadow')).toBe(
      `${INK} 0px 0px 0px 1px`,
    )
    // four round corners on the extent's corners, under the ring's stacking (z-index 1 < 2 < the bar's 30)
    for (const [c, x, y] of [
      ['nw', CR02_EXTENT.x, CR02_EXTENT.y],
      ['ne', CR02_EXTENT.x + CR02_EXTENT.width, CR02_EXTENT.y],
      [
        'se',
        CR02_EXTENT.x + CR02_EXTENT.width,
        CR02_EXTENT.y + CR02_EXTENT.height,
      ],
      ['sw', CR02_EXTENT.x, CR02_EXTENT.y + CR02_EXTENT.height],
    ] as const) {
      await expectBox(corner(page, c), { width: 15, height: 15 })
      const d = await box(corner(page, c).locator('.pk-extent-corner'))
      expect(d.width).toBeCloseTo(9, 1)
      expect(Math.abs(d.x + d.width / 2 - x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(d.y + d.height / 2 - y)).toBeLessThanOrEqual(0.5)
    }
    expect(await css(page.locator('.pk-pif-extent'), 'z-index')).toBe('1')
    await expect(page.locator('.pk-handle')).toHaveCount(0)

    // paint: a table pixel above the paper shows the pale photo, and goes back to the table when let go
    const at = { x: 1000, y: 110 }
    expect(at.y).toBeLessThan(PAPER.y)
    const [shown] = await tablePaint(page, [at])
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
    await expect(palePhoto(page)).toHaveCount(0)
    const [table] = await tablePaint(page, [at])
    expect(shown).not.toEqual(table)
  })

  test('check 4: a corner sizes the photo, the bar reads the rounded zoom, one Ctrl Z returns it; the words', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo moved')
    const before = await cropMatrix(page)
    await dragCorner(page, 'se', 60, 40)
    // the opposite corner stays; the photo grows; the status line names the corner
    await expect(status(page)).toHaveText(MOVING)
    const nw = await box(corner(page, 'nw').locator('.pk-extent-corner'))
    expect(Math.abs(nw.x + nw.width / 2 - CR02_EXTENT.x)).toBeLessThanOrEqual(
      0.5,
    )
    expect(Math.abs(nw.y + nw.height / 2 - CR02_EXTENT.y)).toBeLessThanOrEqual(
      0.5,
    )
    const p = await box(palePhoto(page))
    expect(p.width).toBeGreaterThan(CR02_EXTENT.width + 30)
    const z = Number(await zoom(page).inputValue())
    expect(Number.isInteger(z)).toBe(true)
    expect(z).toBeGreaterThan(160)
    await expect(bar(page).locator('.pk-slider-value')).toHaveText(
      `${String(z)} %`,
    )
    await page.mouse.up()
    await expect(status(page)).toHaveCount(0)
    const after = await cropMatrix(page)
    expect(after[0]).toBeGreaterThan(1.6)

    // one gesture, one step of Undo
    await page.keyboard.press('Control+z')
    const back = await cropMatrix(page)
    expect(back[0]).toBeCloseTo(before[0], 5)
    expect(Math.abs(back[1] - before[1])).toBeLessThanOrEqual(0.5)
    expect(Math.abs(back[2] - before[2])).toBeLessThanOrEqual(0.5)
    await expect(zoom(page)).toHaveValue('160')
    await expectBox(palePhoto(page), CR02_EXTENT)
  })

  test('check 4: a click on the pale part over the page keeps 06; a click on the page past it lets go', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo moved')
    // the pale part left of 06's frame, over the white of page 8 (R1: no other photo lies under it)
    const at = { x: CR02_EXTENT.x + 20, y: SIX.y + 100 }
    expect(at.x).toBeLessThan(SIX.x - 10)
    await page.mouse.click(at.x, at.y)
    await expectBox(ring(page), SIX)
    await expect(palePhoto(page)).toHaveCount(1)

    // page 8's white right of the extent
    const past = { x: CR02_EXTENT.x + CR02_EXTENT.width + 30, y: 300 }
    expect(past.x).toBeLessThan(PAPER.x + PAPER.width - 10)
    await page.mouse.click(past.x, past.y)
    await expect(ring(page)).toHaveCount(0)
    await expect(bar(page)).toHaveCount(0)
    await expect(palePhoto(page)).toHaveCount(0)
  })

  test('check 5: #/demo Arrange, a photo selected shows its extent and four corners', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/demo?scenario=Spread&still=1`)
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Spread',
    )
    await expect(page.locator('.pk-pif-extent')).toHaveCount(0)
    const s = page
      .locator('.pk-ontable-paper .pk-slot[data-kind="photo"]')
      .first()
    const c = centre(await box(s))
    await page.mouse.click(c.x, c.y)
    await expect(ring(page)).toBeVisible()
    await expect(palePhoto(page)).toBeVisible()
    await expect(paleLine(page)).toBeVisible()
    await expect(page.locator('.pk-pif .pk-extent-corner')).toHaveCount(4)
    // the line stands round the photo's whole extent: no smaller than the frame
    const [l, f] = [await box(paleLine(page)), await box(s)]
    expect(l.width).toBeGreaterThanOrEqual(f.width - 0.5)
    expect(l.height).toBeGreaterThanOrEqual(f.height - 0.5)
  })
})
