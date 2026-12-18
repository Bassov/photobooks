import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §9 P21 (polka-designed-spread), UI ref `designed-spread` "01": a spread Design made, in
// Arrange. The book is the painter fixture's with `designed=1` (pages 2–3: frame 1 in White mat, frame 2 in
// Hairline, frame 3 turned 4°, a Title and a Body over frame 4; its Body runs past its box). The drawing is the
// engine's (R2); Arrange's own parts lie over it. G1 the boxes, the turn, the mat and the line in mm × zoom, in the
// whole book's cell and on the table, painted; the quiet `+` at the Body. G2 the turned photo picks by its turned
// box, crops along its own axes and replaces; its caption field stays level under its level box. G3 a layout change
// follows §10's rule: the turn resets, the styles stay, the text frames stay as they are, on top.

const URL = '/?ui=polka&fixture=painter&designed=1&spreads=13'
const SPREAD = 'painter-spread-1'
const FRAME = {
  mat: `${SPREAD}-f0`,
  line: `${SPREAD}-f1`,
  turned: `${SPREAD}-f2`,
  plain: `${SPREAD}-f3`,
}
/** The kit's looks (`uikit/src/book/demo/paper.ts` LOOKS, `TURN`): White mat 3 mm white, Hairline 0.3 mm ink, 4°. */
const MAT_MM = 3
const LINE_MM = 0.3
const TURN = 4
/** The painter's flat photos (`painterFixture.ts` PREVIEW_FILLS) and a page colour the white mat stands out on. */
const PHOTO = {
  a: [107, 143, 113],
  b: [196, 165, 116],
  c: [138, 154, 132],
  d: [208, 122, 90],
}
const PAGE = [128, 128, 128]

interface Box {
  x: number
  y: number
  width: number
  height: number
}
interface Rect {
  x: number
  y: number
  width: number
  height: number
}
interface Frame {
  id: string
  kind?: string
  rect: Rect
  z: number
  assetId?: string
  rotationDeg?: number
  frameStyleId?: string
  crop?: { zoom: number; center: { x: number; y: number } }
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaSpread?: { choose: (assetId: string) => void }
  __polkaLayouts?: { take: (spreadId: string, id: string) => void }
  __photobooksProject?: {
    dispatchBookOpForTests: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: {
        settings: { trim: { widthMm: number; heightMm: number } }
        spreads: { id: string; frames: Frame[] }[]
      }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** Pages 2–3's frames and the spread's size in mm. */
function spread(page: Page) {
  return page.evaluate((id) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    const book = api?.getBookStoreSnapshot().book
    const s = book?.spreads.find((x) => x.id === id)
    if (!book || !s) throw new Error('no spread')
    const { widthMm, heightMm } = book.settings.trim
    return { frames: s.frames, mm: { width: 2 * widthMm, height: heightMm } }
  }, SPREAD)
}

async function frame(page: Page, id: string): Promise<Frame> {
  const f = (await spread(page)).frames.find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

const near = (c: number[] | undefined, want: number[], tol = 8) =>
  c !== undefined && want.every((v, i) => Math.abs((c[i] ?? -999) - v) <= tol)

async function open(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto(URL)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as TestWindow).__polkaFrame !== undefined,
      ),
    )
    .toBe(true)
  await dispatch(page, { type: 'setPageColor', color: '#808080' })
  await page.evaluate(() => document.fonts.ready)
}

async function openTable(page: Page, index = 1) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const tablePaper = (page: Page) => page.locator('.pk-ontable .pk-spread')
const cellPaper = (page: Page) =>
  page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')
    .nth(1)
    .locator('.pk-spread')
    .first()

/** Screen px per book mm on a paper box, and a frame's level box on it (px from the paper's top left). */
async function scale(page: Page, paper: Locator) {
  const p = await rect(paper)
  const { mm } = await spread(page)
  const k = p.width / mm.width
  expect(p.height / k).toBeCloseTo(mm.height, 0)
  const box = (r: Rect) => ({
    x: r.x * k,
    y: r.y * k,
    width: r.width * k,
    height: r.height * k,
  })
  return { k, box }
}

/** The first x (px from the paper's left) in `[from, to)` on row `y` painted `colour`, else null. */
async function firstAt(
  paper: Locator,
  y: number,
  from: number,
  to: number,
  colour: number[],
): Promise<number | null> {
  const xs = Array.from(
    { length: Math.ceil(to - from) },
    (_, i) => Math.round(from) + i,
  )
  const px = await pixelsAt(
    paper,
    xs.map((x) => ({ x, y })),
  )
  const i = px.findIndex((c) => near(c, colour))
  return i < 0 ? null : (xs[i] ?? null)
}

/** The last x (px from the paper's left) in `[from, to)` on row `y` painted `colour`, else null. */
async function lastAt(
  paper: Locator,
  y: number,
  from: number,
  to: number,
  colour: number[],
): Promise<number | null> {
  const xs = Array.from(
    { length: Math.ceil(to - from) },
    (_, i) => Math.round(from) + i,
  )
  const px = await pixelsAt(
    paper,
    xs.map((x) => ({ x, y })),
  )
  const i = px.findLastIndex((c) => near(c, colour))
  return i < 0 ? null : (xs[i] ?? null)
}

/** G1's paint on one paper: the plain frame's box, the turned frame's 4° edge, the photos in their boxes. */
async function expectDesignedPaint(page: Page, paper: Locator) {
  const { k, box } = await scale(page, paper)
  const f = Object.fromEntries(
    await Promise.all(
      Object.entries(FRAME).map(async ([key, id]) => [
        key,
        box((await frame(page, id)).rect),
      ]),
    ),
  ) as Record<keyof typeof FRAME, Box>
  // the plain frame's outer (right) edge where its mm put it, within a pixel (its left edge lies in the fold's shade)
  const plainY = f.plain.y + f.plain.height / 2
  const right = f.plain.x + f.plain.width
  const painted = await lastAt(paper, plainY, right - 8, right + 6, PHOTO.d)
  expect(painted).not.toBeNull()
  expect(Math.abs((painted ?? 0) + 1 - right)).toBeLessThanOrEqual(1.5)
  // each photo in the middle of its box
  const mids = await pixelsAt(paper, [
    { x: f.mat.x + f.mat.width / 2, y: f.mat.y + f.mat.height / 2 },
    { x: f.line.x + f.line.width / 2, y: f.line.y + f.line.height / 2 },
    { x: f.turned.x + f.turned.width / 2, y: f.turned.y + f.turned.height / 2 },
  ])
  expect(near(mids[0], PHOTO.a)).toBe(true)
  expect(near(mids[1], PHOTO.b)).toBe(true)
  expect(near(mids[2], PHOTO.c)).toBe(true)
  // the turned frame's left edge leans: at its top it stands right of its bottom by Δy · tan 4°
  const t = f.turned
  const [y1, y2] = [t.y + t.height * 0.25, t.y + t.height * 0.75]
  const lean = (y2 - y1) * Math.tan((TURN * Math.PI) / 180)
  const from = t.x - lean - 4
  const top = await firstAt(paper, y1, from, t.x + lean + 4, PHOTO.c)
  const bottom = await firstAt(paper, y2, from, t.x + lean + 4, PHOTO.c)
  expect(top).not.toBeNull()
  expect(bottom).not.toBeNull()
  expect((top ?? 0) - (bottom ?? 0)).toBeGreaterThanOrEqual(lean - 1.5)
  expect((top ?? 0) - (bottom ?? 0)).toBeLessThanOrEqual(lean + 1.5)
  // the mat and the line, as the engine draws them: mm × zoom
  const rings = await paper.evaluate((el) =>
    [...el.querySelectorAll('.spread-frame-body')].map(
      (b) => getComputedStyle(b).boxShadow,
    ),
  )
  const spreadOf = (color: string) =>
    rings
      .filter((s) => s.startsWith(color))
      .map((s) => Number(/(-?[\d.]+)px\s*$/.exec(s)?.[1]))
  expect(spreadOf('rgb(255, 255, 255)')).toHaveLength(1)
  expect(spreadOf('rgb(255, 255, 255)')[0]).toBeCloseTo(MAT_MM * k, 1)
  expect(spreadOf('rgb(28, 27, 26)')).toHaveLength(1)
  expect(spreadOf('rgb(28, 27, 26)')[0]).toBeCloseTo(LINE_MM * k, 1)
  return { k, f }
}

test.describe('polka designed spread', () => {
  test('G1 the whole book’s cell: the boxes, the 4° turn, the mat and the line in mm × zoom, painted', async ({
    page,
  }) => {
    await open(page, { width: 1440, height: 900 })
    await expect(cellPaper(page)).toBeVisible()
    await expectDesignedPaint(page, cellPaper(page))
  })

  for (const size of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    const at = `${String(size.width)} × ${String(size.height)}`
    test(`G1 on the table: the boxes, the turn, the white mat and the hairline painted; the quiet + at the Body (${at})`, async ({
      page,
    }) => {
      await open(page, size)
      await openTable(page)
      const paper = tablePaper(page)
      const { k, f } = await expectDesignedPaint(page, paper)
      // the white mat: 3 mm of white outside the photo, the page past it
      const matY = f.mat.y + f.mat.height / 2
      const mat = MAT_MM * k
      const [outside, inMat, inPhoto] = await pixelsAt(paper, [
        { x: f.mat.x - mat - 2, y: matY },
        { x: f.mat.x - mat / 2, y: matY },
        { x: f.mat.x + 2, y: matY },
      ])
      expect(near(outside, PAGE)).toBe(true)
      expect(near(inMat, [255, 255, 255])).toBe(true)
      expect(near(inPhoto, PHOTO.a)).toBe(true)
      // the hairline: a dark line at the photo's edge, darker than the page and the photo
      const lineY = f.line.y + f.line.height / 2
      const across = await pixelsAt(
        paper,
        Array.from({ length: 6 }, (_, i) => ({
          x: f.line.x + f.line.width - 3 + i,
          y: lineY,
        })),
      )
      const darkest = Math.min(
        ...across.map((c) => (c[0] ?? 0) + (c[1] ?? 0) + (c[2] ?? 0)),
      )
      expect(darkest).toBeLessThan(3 * 100)
      // the plain frame has no such line
      const plainY = f.plain.y + f.plain.height / 2
      const plain = await pixelsAt(
        paper,
        Array.from({ length: 6 }, (_, i) => ({
          x: f.plain.x + f.plain.width - 3 + i,
          y: plainY,
        })),
      )
      expect(
        Math.min(...plain.map((c) => (c[0] ?? 0) + (c[1] ?? 0) + (c[2] ?? 0))),
      ).toBeGreaterThan(3 * 115)

      // the quiet `+` at the Body (its words left out), none at the Title (they fit)
      const quiet = page.locator('.pk-ontable .pk-quiet-over-box')
      await expect(quiet).toHaveCount(1)
      const body = await frame(page, 'painter-body')
      const p = await rect(paper)
      const q = await rect(quiet)
      expect(q.x - p.x).toBeCloseTo(body.rect.x * k, 0)
      expect(q.y - p.y).toBeCloseTo(body.rect.y * k, 0)
      expect(q.width).toBeCloseTo(body.rect.width * k, 0)
      expect(q.height).toBeCloseTo(body.rect.height * k, 0)
      // painted: the `+` is what shows at its lower right corner
      const plus = page.locator('.pk-ontable .pk-quiet-over')
      const g = await rect(plus)
      // hit-tested with every layer's pointer events on (the `+` takes none): nothing stands over it
      const top = await page.evaluate(
        ({ x, y }) => {
          const css = document.head.appendChild(document.createElement('style'))
          css.textContent = '* { pointer-events: auto !important }'
          const hit = document.elementsFromPoint(x, y)[0]
          css.remove()
          return hit?.closest('.pk-quiet-over') != null
        },
        { x: g.x + g.width / 2, y: g.y + g.height / 2 },
      )
      expect(top).toBe(true)
      expect(g.x + g.width).toBeLessThanOrEqual(q.x + q.width + 0.5)
      expect(g.y + g.height).toBeLessThanOrEqual(q.y + q.height + 0.5)

      // empty: a spread with no text has no `+`
      await openTable(page, 2)
      await expect(page.locator('.pk-ontable .pk-quiet-over-box')).toHaveCount(
        0,
      )
    })
  }

  test('G2 the turned photo picks by its turned box, crops along its own axes, replaces; its caption field stays level', async ({
    page,
  }) => {
    // the painter's 30 × 30 cm book fits the table by its own proportion (M310): a window tall enough that its
    // paper is 1384 × 692, so the caption field has room under the plain frame low on page 3
    await open(page, { width: 1440, height: 1000 })
    await openTable(page)
    const paper = tablePaper(page)
    const p = await rect(paper)
    const { k } = await scale(page, paper)
    const t = (await frame(page, FRAME.turned)).rect
    const [cx, cy] = [
      p.x + (t.x + t.width / 2) * k,
      p.y + (t.y + t.height / 2) * k,
    ]
    const a = (TURN * Math.PI) / 180
    /** A point `(u, v)` mm from the frame's middle along its own axes, on the screen. */
    const along = (u: number, v: number) => ({
      x: cx + (u * Math.cos(a) - v * Math.sin(a)) * k,
      y: cy + (u * Math.sin(a) + v * Math.cos(a)) * k,
    })
    const picked = page.locator('.po-spread')

    // the level box's top left corner is off the turned frame: nothing picked
    await page.mouse.click(p.x + (t.x + 3) * k, p.y + (t.y + 3) * k)
    await expect(picked).not.toHaveAttribute('data-picked', /.+/)
    // inside the turned box, past the level box's right edge: the turned photo
    const past = along(t.width / 2 - 2, -t.height / 2 + 8)
    expect(past.x).toBeGreaterThan(p.x + (t.x + t.width) * k)
    await page.mouse.click(past.x, past.y)
    await expect(picked).toHaveAttribute('data-picked', FRAME.turned)
    // the ring and its corners turn with the frame; the bar stands level
    await expect(page.locator('.po-crop-ring')).toHaveCSS(
      'rotate',
      `${String(TURN)}deg`,
    )
    const bar = page.getByRole('toolbar', { name: 'Photo' })
    await expect(bar).toBeVisible()
    expect(
      await bar.evaluate((el) => {
        for (let n: Element | null = el; n; n = n.parentElement) {
          const cs = getComputedStyle(n)
          if (cs.rotate !== 'none' || cs.transform.startsWith('matrix(0'))
            return false
        }
        return true
      }),
    ).toBe(true)

    // a drag straight across moves the photo along the frame's own axes: a square photo in a wide frame has slack
    // up and down only, so the turn's share of the move (sin 4°) moves it
    const from = along(0, 0)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 150, from.y, { steps: 8 })
    await page.mouse.up()
    await expect
      .poll(async () => (await frame(page, FRAME.turned)).crop?.center.y ?? 0.5)
      .not.toBe(0.5)
    expect((await frame(page, FRAME.turned)).crop?.center.x).toBe(0.5)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frame(page, FRAME.turned)).crop?.center.y)
      .toBe(0.5)
    await expect(picked).toHaveAttribute('data-picked', FRAME.turned)

    // Replace: the chosen photo goes into the turned frame, which keeps its turn
    await bar.getByRole('button', { name: 'Replace', exact: true }).click()
    await page.evaluate(() => {
      ;(window as unknown as TestWindow).__polkaSpread?.choose('painter-a')
    })
    await expect
      .poll(async () => (await frame(page, FRAME.turned)).assetId)
      .toBe('painter-a')
    expect((await frame(page, FRAME.turned)).rotationDeg).toBe(TURN)
    // painted: the new photo in the turned frame's middle
    await expect
      .poll(async () =>
        near(
          (await pixelsAt(paper, [{ x: cx - p.x, y: cy - p.y }]))[0],
          PHOTO.a,
        ),
      )
      .toBe(true)

    // its caption field stays level, placed by the level box exactly as the level frame beside it (same row) places
    // its own: 8 px out at the left
    const field = page.getByRole('textbox', { name: 'Caption' })
    const plain = (await frame(page, FRAME.plain)).rect
    const fieldOf = async (id: string, at: { x: number; y: number }) => {
      await page.mouse.dblclick(at.x, at.y)
      await expect(picked).toHaveAttribute('data-picked', id)
      await expect(field).toBeVisible()
      return rect(field)
    }
    const level = await fieldOf(FRAME.plain, {
      x: p.x + (plain.x + plain.width / 2) * k,
      y: p.y + (plain.y + plain.height / 2) * k,
    })
    const c = await fieldOf(FRAME.turned, along(0, 0))
    expect(c.y).toBeCloseTo(level.y, 0)
    expect(c.x - (p.x + t.x * k)).toBeCloseTo(level.x - (p.x + plain.x * k), 0)
    expect(c.x - (p.x + t.x * k)).toBeCloseTo(-8, 0)
    expect(
      await field.evaluate((el) => {
        for (let n: Element | null = el; n; n = n.parentElement) {
          if (getComputedStyle(n).rotate !== 'none') return false
        }
        return true
      }),
    ).toBe(true)
    await field.fill('By the lake')
    await field.press('Enter')
    await expect
      .poll(
        async () =>
          (await frame(page, FRAME.turned)) as unknown as { caption?: string },
      )
      .toMatchObject({ caption: 'By the lake' })
  })

  test('G3 a layout change: the turn resets to level, the styles stay, the text frames stay as they are, on top', async ({
    page,
  }) => {
    await open(page, { width: 1440, height: 900 })
    await openTable(page)
    const before = (await spread(page)).frames
    const texts = before.filter((f) => f.kind === 'text')
    const styleOf = (frames: Frame[], assetId: string) =>
      frames.find((f) => f.assetId === assetId)?.frameStyleId
    await page.evaluate((id) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.take(id, 'hero-grid')
    }, SPREAD)
    await expect
      .poll(
        async () =>
          (await spread(page)).frames.filter((f) => f.kind !== 'text').length,
      )
      .toBe(5)
    const after = (await spread(page)).frames
    const photos = after.filter((f) => f.kind !== 'text')
    // the photos stay, each with its style; the turn is level
    expect(
      photos
        .map((f) => f.assetId)
        .filter(Boolean)
        .sort(),
    ).toEqual(['painter-a', 'painter-b', 'painter-c', 'painter-d'])
    expect(photos.every((f) => (f.rotationDeg ?? 0) === 0)).toBe(true)
    expect(styleOf(after, 'painter-a')).toBe('white-mat')
    expect(styleOf(after, 'painter-b')).toBe('hairline')
    // the text frames as they were, over every photo
    const kept = after.filter((f) => f.kind === 'text')
    expect(kept.map((f) => [f.id, f.rect])).toEqual(
      texts.map((f) => [f.id, f.rect]),
    )
    const topPhoto = Math.max(...photos.map((f) => f.z))
    expect(kept.every((f) => f.z > topPhoto)).toBe(true)
    // painted: no frame on the paper is turned any more
    expect(
      await tablePaper(page).evaluate((el) =>
        [...el.querySelectorAll('.po-paper .spread-frame')].some(
          (n) => getComputedStyle(n).transform !== 'none',
        ),
      ),
    ).toBe(false)
    // the quiet `+` still marks the Body
    await expect(page.locator('.pk-ontable .pk-quiet-over-box')).toHaveCount(1)

    // a layout with fewer frames: the photos past it go back to the tray, and the status line says so
    await page.evaluate((id) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.take(
        id,
        'one-per-page',
      )
    }, SPREAD)
    await expect(
      page.getByRole('status').filter({ hasText: '2 photos left in the tray' }),
    ).toBeVisible()
  })
})
