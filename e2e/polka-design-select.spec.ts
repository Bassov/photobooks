import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §7 P23a (polka-frames-select-move): pick and move frames in Design. Musts F1 (the kit's
// "Frame selected", "Under the pointer", "Three frames", "Three frames, one locked", "Marquee": outline, handles,
// box rects and colours within 0.5 px of `/uikit/#/full/frame-selection-handles?scenario=…&still=1`, measured
// against each frame's own box), F2, F3's move half, F4, F10, F11 (select / move behaviours of `multi-select`,
// `free-frames`, `arrange-lock`), F12, and R5's measure (a held move's work a pointer move on the 20-page book).

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
/** The test book's spread: 2 × 280 mm by 210 mm. */
const SPREAD_MM = 560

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

interface BookFrame {
  id: string
  rect: Rect
  kind?: string
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: BookFrame[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

async function frames(page: Page): Promise<BookFrame[]> {
  return page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      [],
  )
}

async function rectOf(page: Page, id: string): Promise<Rect> {
  const f = (await frames(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f.rect
}

/** The frames this spec places on pages 2–3 (mm): A and B on the left page, C on the right; nothing else. No edge
 *  or middle of one lines up with another's (C's middle at 70, clear of A's top at 80). */
const OWN: Readonly<Record<'A' | 'B' | 'C', Rect>> = {
  A: { x: 150, y: 80, width: 30, height: 30 },
  B: { x: 220, y: 130, width: 30, height: 30 },
  C: { x: 330, y: 50, width: 40, height: 40 },
}
/** Column 2's left edge (mm): margin 20 + a column of 52.5 + the gutter of 10. */
const COLUMN_2 = 82.5

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })

/** `/?testLibrary` at 1440 × 900: the 20-page book of 280 × 210 mm, a grid of 4 columns (margins 20 mm,
 *  gutter 10 mm), pages 2–3 holding only A, B, C, opened in Design. */
async function openDesign(page: Page) {
  await page.setViewportSize(SIZE)
  await page.goto('/?testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'setBookGrid',
    patch: {
      top: 20,
      bottom: 20,
      inside: 20,
      outside: 20,
      columns: 4,
      rows: 1,
      columnGutterMm: 10,
      rowGutterMm: 10,
    },
  })
  const spread = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1],
  )
  if (spread === undefined) throw new Error('no spread')
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  for (const [id, rect] of Object.entries(OWN)) {
    await dispatch(page, { type: 'addFrame', spreadId: spread.id, rect, id })
  }
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
  await expect(frameBox(page, 'C')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/frame-selection-handles?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-design-frame').first()).toBeAttached()
  await page.evaluate(() => document.fonts.ready)
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

/** Screen px a millimetre of the spread now. */
async function pxPerMm(page: Page): Promise<number> {
  return (await rect(page.locator('.pk-design-paper'))).width / SPREAD_MM
}

/** What the selection's layer draws, each part against its own frame's box (screen px), and the parts' paint
 *  rules: the same numbers on the kit's still and on the product whatever the frames' places. */
async function look(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element) => el.getBoundingClientRect()
    const near = (a: DOMRect, b: DOMRect) =>
      Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width)
    const boxes = [
      ...document.querySelectorAll<HTMLElement>('.pk-design-frame'),
    ]
    const picked = boxes.filter((b) => b.hasAttribute('data-selected'))
    const nearest = (el: Element) => {
      const at = r(el)
      return boxes.reduce((best, b) =>
        near(r(b), at) < near(r(best), at) ? b : best,
      )
    }
    const off = (a: DOMRect, b: DOMRect) => ({
      dx: a.x - b.x,
      dy: a.y - b.y,
      dw: a.width - b.width,
      dh: a.height - b.height,
    })
    const outlines = [...document.querySelectorAll('.pk-frame-outline')].map(
      (o) => ({
        state: o.getAttribute('data-state'),
        ...off(r(o), r(nearest(o))),
      }),
    )
    const FX: Record<string, [number, number]> = {
      nw: [0, 0],
      n: [0.5, 0],
      ne: [1, 0],
      w: [0, 0.5],
      e: [1, 0.5],
      sw: [0, 1],
      s: [0.5, 1],
      se: [1, 1],
    }
    const group = document.querySelector('.pk-groupbox')
    // a frame's handles stand on it; several frames' on the group's box
    const one =
      picked.length === 1
        ? r(picked[0] as Element)
        : group === null
          ? null
          : r(group)
    const handles = [
      ...document.querySelectorAll('.pk-handles [data-handle]'),
    ].map((h) => {
      const b = r(h)
      const [fx, fy] = FX[h.getAttribute('data-handle') ?? ''] ?? [0, 0]
      return {
        id: h.getAttribute('data-handle'),
        w: b.width,
        h: b.height,
        ox: one ? b.x + b.width / 2 - (one.x + fx * one.width) : NaN,
        oy: one ? b.y + b.height / 2 - (one.y + fy * one.height) : NaN,
      }
    })
    const free = picked.filter((b) => !b.hasAttribute('data-locked')).map(r)
    const union =
      free.length === 0
        ? null
        : new DOMRect(
            Math.min(...free.map((b) => b.x)),
            Math.min(...free.map((b) => b.y)),
            Math.max(...free.map((b) => b.right)) -
              Math.min(...free.map((b) => b.x)),
            Math.max(...free.map((b) => b.bottom)) -
              Math.min(...free.map((b) => b.y)),
          )
    const locks = [...document.querySelectorAll('.pk-lockmark')].map((l) => {
      const b = r(l)
      const f = r(
        boxes.find((x) => x.hasAttribute('data-locked')) ??
          (boxes[0] as Element),
      )
      return { dl: b.x - f.right, dt: b.y - f.y, w: b.width, h: b.height }
    })
    // the lines' widths are screen px under the camera's scale (`--cam-scale`): kit still and product differ in
    // scale, so every length is read as the screen px it paints (the scale read off the paper: a 9 px handle's
    // whole-px offsetWidth would skew it)
    const paper = document.querySelector<HTMLElement>('.pk-design-paper')
    const k =
      paper === null || paper.offsetWidth === 0
        ? 1
        : r(paper).width / paper.offsetWidth
    const paint = (sel: string, props: string[]) => {
      const el = document.querySelector<HTMLElement>(sel)
      if (el === null) return null
      const s = getComputedStyle(el)
      return props.map((p) =>
        s
          .getPropertyValue(p)
          .replace(
            /(-?\d*\.?\d+)px/g,
            (_, n: string) => `${(Number(n) * k).toFixed(1)}px`,
          ),
      )
    }
    return {
      outlines,
      handles,
      group: group && union ? off(r(group), union) : null,
      locks,
      marquee: document.querySelectorAll('.pk-marquee').length,
      paint: {
        selected: paint('.pk-frame-outline[data-state="selected"]', [
          'box-shadow',
        ]),
        hover: paint('.pk-frame-outline[data-state="hover"]', ['box-shadow']),
        handle: paint('.pk-handles [data-handle]', [
          'background-color',
          'box-shadow',
          'border-radius',
        ]),
        group: paint('.pk-groupbox', ['box-shadow']),
        lock: paint('.pk-lockmark', ['background-color', 'border-radius']),
        marquee: paint('.pk-marquee', ['background-color', 'box-shadow']),
      },
    }
  })
}

type Look = Awaited<ReturnType<typeof look>>

function expectLike(got: Look, kit: Look) {
  const close = (a: number, b: number, what: string) => {
    expect(
      Math.abs(a - b),
      `${what}: ${String(a)} vs ${String(b)}`,
    ).toBeLessThanOrEqual(0.5)
  }
  expect(got.outlines.map((o) => o.state).sort()).toEqual(
    kit.outlines.map((o) => o.state).sort(),
  )
  for (const o of got.outlines) {
    for (const k of ['dx', 'dy', 'dw', 'dh'] as const)
      close(o[k], 0, `outline ${k}`)
  }
  expect(got.handles.map((h) => h.id)).toEqual(kit.handles.map((h) => h.id))
  got.handles.forEach((h, i) => {
    const k = kit.handles[i]
    if (k === undefined) throw new Error('no kit handle')
    close(h.w, k.w, `handle ${String(h.id)} w`)
    close(h.h, k.h, `handle ${String(h.id)} h`)
    close(h.ox, k.ox, `handle ${String(h.id)} x`)
    close(h.oy, k.oy, `handle ${String(h.id)} y`)
  })
  expect(got.group === null).toBe(kit.group === null)
  if (got.group && kit.group) {
    for (const k of ['dx', 'dy', 'dw', 'dh'] as const)
      close(got.group[k], kit.group[k], `group ${k}`)
  }
  expect(got.locks.length).toBe(kit.locks.length)
  got.locks.forEach((l, i) => {
    const k = kit.locks[i]
    if (k === undefined) throw new Error('no kit lock')
    for (const p of ['dl', 'dt', 'w', 'h'] as const)
      close(l[p], k[p], `lock ${p}`)
  })
  expect(got.marquee).toBe(kit.marquee)
  expect(got.paint).toEqual(kit.paint)
}

/** Whether ink (the kit's lines) is painted at (x, y) of the page: any pixel of the 3 × 3 round it (the probe's
 *  clip starts at a fractional px, so a point may read its neighbour). Paper and empty frames are light. */
async function inkAt(page: Page, x: number, y: number): Promise<boolean> {
  const table = await rect(designTable(page))
  const near = [-1, 0, 1].flatMap((dy) =>
    [-1, 0, 1].map((dx) => ({ x: x - table.x + dx, y: y - table.y + dy })),
  )
  const pxs = await pixelsAt(designTable(page), near)
  return pxs.some((px) => Math.max(...px.slice(0, 3)) < 90)
}

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

async function clickFrame(page: Page, id: string, shift = false) {
  const at = middle(await rect(frameBox(page, id)))
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  if (shift) await page.keyboard.up('Shift')
}

/** Press on frame `id`'s middle and carry it by (dx, dy) screen px in steps; the button stays down. */
async function hold(page: Page, id: string, dx: number, dy: number) {
  const at = middle(await rect(frameBox(page, id)))
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (const t of [0.25, 0.5, 0.75, 1]) {
    await page.mouse.move(at.x + dx * t, at.y + dy * t)
  }
  return at
}

/** The Undo tooltip's words (RAC shows it on a mouse hover). */
async function undoWords(page: Page) {
  await page.mouse.move(5, 450)
  await undo(page).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  // the words without the shortcut's `kbd`
  const words = await tip.evaluate((el) =>
    [...el.childNodes]
      .filter((n) => !(n instanceof HTMLElement && n.tagName === 'KBD'))
      .map((n) => n.textContent ?? '')
      .join('')
      .trim(),
  )
  await page.mouse.move(5, 450)
  await expect(tip).toHaveCount(0)
  return words
}

const selected = (page: Page) => page.locator('.pk-design-frame[data-selected]')
const selectedIds = async (page: Page) =>
  (
    await selected(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('data-frame') ?? ''),
    )
  ).sort()

test.describe('Design select and move (rd-prod-w3 P23a) at 1440 × 900', () => {
  test('F1 "Frame selected" and "Under the pointer": the 2 px line and eight handles, the 1 px line; painted in ink', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Frame selected')
    const kitSelected = await look(page)
    await openKit(page, 'Under the pointer')
    const kitHover = await look(page)

    await openDesign(page)
    await page.mouse.move(5, 450)
    expect((await look(page)).outlines).toEqual([])
    await clickFrame(page, 'A')
    await expect(selected(page)).toHaveCount(1)
    await page.mouse.move(5, 450)
    const got = await look(page)
    expect(got.handles).toHaveLength(8)
    expectLike(got, kitSelected)
    const a = await rect(frameBox(page, 'A'))
    // the 2 px line just outside the upper edge, a quarter along (clear of the handles)
    expect(await inkAt(page, a.x + a.width / 4, a.y - 2)).toBe(true)
    // the lower middle handle: light inside, its 1.5 px ink ring outside its box
    const s = await rect(page.locator('.pk-handles [data-handle="s"]'))
    expect(await inkAt(page, s.x + s.width / 2, s.y + s.height / 2)).toBe(false)
    expect(await inkAt(page, s.x + s.width / 2, s.y + s.height + 0.75)).toBe(
      true,
    )

    await page.mouse.click(5, 450)
    await expect(selected(page)).toHaveCount(0)
    const b = await rect(frameBox(page, 'B'))
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await expect(
      page.locator('.pk-frame-outline[data-state="hover"]'),
    ).toHaveCount(1)
    expectLike(await look(page), kitHover)
    expect(await inkAt(page, b.x + b.width / 4, b.y - 1.5)).toBe(true)
  })

  test('F1 "Three frames", "Three frames, one locked": a line each, the group box round the free ones, the lock', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Three frames')
    const kitThree = await look(page)
    await openKit(page, 'Three frames, one locked')
    const kitLocked = await look(page)

    const spreadId = await openDesign(page)
    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await clickFrame(page, 'C', true)
    await page.mouse.move(5, 450)
    expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])
    const three = await look(page)
    // no frame's own handles: the group box's
    await expect(page.locator('.pk-handles')).toHaveCount(1)
    expectLike(three, kitThree)
    // the group box's 1 px line just outside A's left edge (A is the group's leftmost)
    const a = await rect(frameBox(page, 'A'))
    expect(await inkAt(page, a.x - 1.5, a.y + a.height / 2)).toBe(true)

    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['C'],
      locked: true,
    })
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    expectLike(await look(page), kitLocked)
    const lock = await rect(page.locator('.pk-lockmark'))
    expect(await inkAt(page, lock.x + 3, lock.y + 3)).toBe(true)
  })

  test('F1 "Marquee": the box while drawn; every frame it touches is picked; Shift keeps the earlier; Esc restores', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Marquee')
    const kit = await look(page)

    await openDesign(page)
    const a = await rect(frameBox(page, 'A'))
    const b = await rect(frameBox(page, 'B'))
    // from the paper above-left of A to inside B
    await page.mouse.move(a.x - 20, a.y - 20)
    await page.mouse.down()
    await page.mouse.move(a.x, a.y)
    await page.mouse.move(b.x + 5, b.y + 5)
    await expect(page.locator('.pk-marquee')).toHaveCount(1)
    expect(await selectedIds(page)).toEqual(['A', 'B'])
    const held = await look(page)
    expect(held.group).toBeNull()
    expectLike(held, kit)
    const box = await rect(page.locator('.pk-marquee'))
    expect(Math.abs(box.x - (a.x - 20))).toBeLessThanOrEqual(0.5)
    expect(Math.abs(box.x + box.width - (b.x + 5))).toBeLessThanOrEqual(0.5)
    await page.mouse.up()
    await expect(page.locator('.pk-marquee')).toHaveCount(0)
    await expect(page.locator('.pk-groupbox')).toHaveCount(1)

    // Shift: C joins the two; Esc mid-marquee gives back what was picked before the press
    const c = await rect(frameBox(page, 'C'))
    await page.keyboard.down('Shift')
    await page.mouse.move(c.x + c.width + 20, c.y + c.height + 20)
    await page.mouse.down()
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
    await page.keyboard.up('Shift')
    expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])
    await page.mouse.up()
    await page.mouse.move(c.x + c.width + 20, c.y + c.height + 20)
    await page.mouse.down()
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
    expect(await selectedIds(page)).toEqual(['C'])
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])
    await expect(page.locator('.pk-marquee')).toHaveCount(0)
  })

  test('F2 "Moving a frame": one step named as the kit\'s bar says, Ctrl Z returns it; Esc while held returns it with no step', async ({
    page,
  }) => {
    await openDesign(page)
    // Snap off: the frame lands where it is carried (snap is F3's)
    await page.keyboard.press('Shift+S')
    const before = await undoWords(page)
    const px = await pxPerMm(page)
    // 2 px: no drag yet
    const at = await hold(page, 'A', 2, 0)
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual(OWN.A)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    for (const dy of [10, 30, 60, 90]) await page.mouse.move(at.x, at.y + dy)
    // the engine draws the frame where it is held: the book is written as it goes
    expect((await rectOf(page, 'A')).y).toBeGreaterThan(OWN.A.y + 30 / px)
    await page.mouse.up()
    const moved = await rectOf(page, 'A')
    expect(moved.y).toBeCloseTo(OWN.A.y + 90 / px, 1)
    expect(await undoWords(page)).toBe('Undo Move frame')
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)
    expect(await undoWords(page)).toBe(before)

    await hold(page, 'A', 0, 80)
    expect((await rectOf(page, 'A')).y).toBeGreaterThan(OWN.A.y)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual(OWN.A)
    expect(await selectedIds(page)).toEqual(['A'])
    expect(await undoWords(page)).toBe(before)
  })

  test('Ctrl Z while a frame is held puts it back; the drag then carries it to under the pointer, one step (read-261227-1)', async ({
    page,
  }) => {
    await openDesign(page)
    // Snap off: the frame lands where it is carried
    await page.keyboard.press('Shift+S')
    const before = await undoWords(page)
    const px = await pxPerMm(page)
    const at = await hold(page, 'A', 0, 90)
    expect((await rectOf(page, 'A')).y).toBeGreaterThan(OWN.A.y + 30 / px)
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)
    await page.mouse.move(at.x, at.y + 100)
    await page.mouse.up()
    // 100 px from the press, not the 10 px since the last pointer move
    expect((await rectOf(page, 'A')).y).toBeCloseTo(OWN.A.y + 100 / px, 1)
    expect(await undoWords(page)).toBe('Undo Move frame')
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)
    expect(await undoWords(page)).toBe(before)
  })

  test('F3 move: the line and `column 2` at 12 px with the grid on; nothing with Snap off or the grid hidden; frame edges at 8 px', async ({
    page,
  }) => {
    await openDesign(page)
    const px = await pxPerMm(page)
    const label = page.locator('.pk-snap-label')
    // A's left edge 12 px right of column 2's left edge: only the grid's 16 px reaches it
    const toColumn = (COLUMN_2 - OWN.A.x) * px + 12
    await hold(page, 'A', toColumn, 0)
    await expect(label).toHaveText('column 2')
    await expect(page.locator('.pk-snap-line[data-axis="v"]')).toHaveCount(1)
    // the line stands on A's left edge
    const line = await rect(page.locator('.pk-snap-line'))
    const a = await rect(frameBox(page, 'A'))
    expect(Math.abs(line.x + line.width / 2 - a.x)).toBeLessThanOrEqual(1)
    await page.mouse.up()
    expect((await rectOf(page, 'A')).x).toBeCloseTo(COLUMN_2, 1)
    await expect(label).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    // the grid hidden: the band is not caught
    await page.keyboard.press("Control+'")
    await hold(page, 'A', toColumn, 0)
    await expect(label).toHaveCount(0)
    await page.mouse.up()
    expect((await rectOf(page, 'A')).x).toBeCloseTo(COLUMN_2 + 12 / px, 1)
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    // still with the grid hidden, A's right edge 6 px short of B's left edge (220 mm): a frame edge at 8 px
    const toB = (220 - (OWN.A.x + OWN.A.width)) * px - 6
    await hold(page, 'A', toB, 0)
    await expect(label).toHaveText('frame edge')
    await page.mouse.up()
    expect((await rectOf(page, 'A')).x + OWN.A.width).toBeCloseTo(220, 1)
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    // Snap off (Shift S), the grid back on: nothing is caught
    await page.keyboard.press("Control+'")
    await page.keyboard.press('Shift+S')
    await hold(page, 'A', toColumn, 0)
    await expect(label).toHaveCount(0)
    await page.mouse.up()
    expect((await rectOf(page, 'A')).x).toBeCloseTo(COLUMN_2 + 12 / px, 1)
  })

  test('F4 Alt pressed in the middle of a move changes nothing: still caught, no copy', async ({
    page,
  }) => {
    await openDesign(page)
    const px = await pxPerMm(page)
    const toColumn = (COLUMN_2 - OWN.A.x) * px + 12
    const at = await hold(page, 'A', toColumn, 0)
    await page.keyboard.down('Alt')
    await page.mouse.move(at.x + toColumn + 1, at.y)
    await page.mouse.move(at.x + toColumn, at.y)
    await expect(page.locator('.pk-snap-label')).toHaveText('column 2')
    await page.mouse.up()
    await page.keyboard.up('Alt')
    expect((await rectOf(page, 'A')).x).toBeCloseTo(COLUMN_2, 1)
    expect(await frames(page)).toHaveLength(3)
    expect(await undoWords(page)).toBe('Undo Move frame')
  })

  test("F10 a frame dragged over the page's edge reaches the bleed and stays where it is let go", async ({
    page,
  }) => {
    await openDesign(page)
    const px = await pxPerMm(page)
    // A's left edge to 22 mm before the page's left edge: its middle (-7) and right edge (8) past the 8 px catch of
    // the edge
    // pressed 2 mm in from A's right edge, so the pointer stays on the screen left of the paper
    const a = await rect(frameBox(page, 'A'))
    const from = { x: a.x + a.width - 2 * px, y: a.y + a.height / 2 }
    const dx = -(OWN.A.x + 22) * px
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (const t of [0.25, 0.5, 0.75, 1]) {
      await page.mouse.move(from.x + dx * t, from.y)
    }
    await page.mouse.up()
    const r = await rectOf(page, 'A')
    expect(r.x).toBeCloseTo(-22, 0)
    const paper = await rect(page.locator('.pk-design-paper'))
    expect((await rect(frameBox(page, 'A'))).x).toBeLessThan(paper.x)
    await page.mouse.click(5, 450)
    expect(await rectOf(page, 'A')).toEqual(r)
  })

  test('F11 multi-select: Shift picks two, the handles on their group box alone; a click inside the set keeps it for a drag, alone undragged; a set moves by one delta in one step, the locked one stays; Esc mid-move puts all back', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    // Snap off: the set lands by the carried delta
    await page.keyboard.press('Shift+S')
    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    expect(await selectedIds(page)).toEqual(['A', 'B'])
    // no frame's own handles: one set, on the group's box
    await expect(page.locator('.pk-groupbox')).toHaveCount(1)
    await expect(page.locator('.pk-handles')).toHaveCount(1)
    const group = await rect(page.locator('.pk-groupbox'))
    const handles = await rect(page.locator('.pk-handles'))
    expect(Math.abs(handles.x - group.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(handles.width - group.width)).toBeLessThanOrEqual(0.5)
    // Shift click takes one away
    await clickFrame(page, 'B', true)
    expect(await selectedIds(page)).toEqual(['A'])
    await clickFrame(page, 'B', true)
    await clickFrame(page, 'C', true)
    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['C'],
      locked: true,
    })

    const px = await pxPerMm(page)
    await hold(page, 'B', 0, 40)
    await page.mouse.up()
    expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])
    const dy = 40 / px
    expect((await rectOf(page, 'A')).y).toBeCloseTo(OWN.A.y + dy, 0)
    expect((await rectOf(page, 'B')).y).toBeCloseTo(OWN.B.y + dy, 0)
    expect(await rectOf(page, 'C')).toEqual(OWN.C)
    expect(await undoWords(page)).toBe('Undo Move frames')
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)
    expect(await rectOf(page, 'B')).toEqual(OWN.B)

    await hold(page, 'A', 50, 30)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual(OWN.A)
    expect(await rectOf(page, 'B')).toEqual(OWN.B)
    expect(await selectedIds(page)).toEqual(['A', 'B', 'C'])

    // a plain click inside the set: it alone stays
    await clickFrame(page, 'B')
    expect(await selectedIds(page)).toEqual(['B'])
  })

  test('F11 arrows nudge the picked frames 1 mm, Shift 10 mm, a step each, and do not scroll; Esc lets go; a press on the table lets go', async ({
    page,
  }) => {
    await openDesign(page)
    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Shift+ArrowDown')
    expect(await rectOf(page, 'A')).toMatchObject({
      x: OWN.A.x + 1,
      y: OWN.A.y + 10,
    })
    expect(await rectOf(page, 'B')).toMatchObject({
      x: OWN.B.x + 1,
      y: OWN.B.y + 10,
    })
    expect(await undoWords(page)).toBe('Undo Nudge frames')
    await page.keyboard.press('Control+z')
    await expect
      .poll(() => rectOf(page, 'A'))
      .toMatchObject({ x: OWN.A.x + 1, y: OWN.A.y })
    expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual(
      [0, 0],
    )
    await page.keyboard.press('Escape')
    await expect(selected(page)).toHaveCount(0)
    // the panel names the spread again
    await expect(page.locator('.pk-insp h2')).toHaveText('Spread')
    await clickFrame(page, 'C')
    await expect(page.locator('.pk-insp h2')).not.toHaveText('Spread')
    const table = await rect(designTable(page))
    await page.mouse.click(table.x + 10, table.y + table.height - 80)
    await expect(selected(page)).toHaveCount(0)
  })

  test('F11 free-frames, arrange-lock: an empty frame drags and snaps to a neighbour; a locked frame is picked and not moved', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    // the grid hidden: only B's edge is near
    await page.keyboard.press("Control+'")
    const px = await pxPerMm(page)
    const toB = (220 - (OWN.A.x + OWN.A.width)) * px - 5
    await hold(page, 'A', toB, 0)
    await expect(page.locator('.pk-snap-label')).toHaveText('frame edge')
    await page.mouse.up()
    expect((await rectOf(page, 'A')).x + OWN.A.width).toBeCloseTo(220, 1)

    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['C'],
      locked: true,
    })
    await hold(page, 'C', -60, 40)
    await page.mouse.up()
    expect(await rectOf(page, 'C')).toEqual(OWN.C)
    expect(await selectedIds(page)).toEqual(['C'])
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    await expect(page.locator('.pk-handles')).toHaveCount(0)
  })

  test('F12 Cyrillic nowhere changes a face: a picked and moved text frame keeps the face of its Latin twin', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    for (const [id, x, text] of [
      ['T1', 40, 'Привет мир'],
      ['T2', 300, 'Hello world'],
    ] as const) {
      await dispatch(page, {
        type: 'addTextFrame',
        spreadId,
        id,
        rect: { x, y: 150, width: 80, height: 20 },
      })
      await dispatch(page, { type: 'editText', spreadId, frameId: id, text })
    }
    const paper = page.locator('.pk-design-paper')
    const face = (text: string) =>
      paper.getByText(text).evaluate((el) => getComputedStyle(el).fontFamily)
    const latin = await face('Hello world')
    expect(await face('Привет мир')).toBe(latin)
    await clickFrame(page, 'T1')
    await hold(page, 'T1', 30, 0)
    await page.mouse.up()
    expect((await rectOf(page, 'T1')).x).toBeGreaterThan(40)
    expect(await face('Привет мир')).toBe(latin)
  })

  test('R5: a held move writes the book on every pointer move; its work a move on the 20-page book', async ({
    page,
  }) => {
    await openDesign(page)
    await hold(page, 'A', 10, 0)
    const ms = await page.evaluate(async () => {
      const out: number[] = []
      const next = () =>
        new Promise<void>((resolve) => {
          const ch = new MessageChannel()
          ch.port1.onmessage = () => {
            resolve()
          }
          ch.port2.postMessage(null)
        })
      for (let i = 0; i < 40; i += 1) {
        const t0 = performance.now()
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            clientX: 700 + (i % 20) * 3,
            clientY: 420 + (i % 7),
          }),
        )
        // the store's render lands before the next task
        await next()
        out.push(performance.now() - t0)
      }
      return out.sort((a, b) => a - b)
    })
    await page.mouse.up()
    const median = ms[Math.floor(ms.length / 2)] ?? Infinity
    const p90 = ms[Math.floor(ms.length * 0.9)] ?? Infinity
    test.info().annotations.push({
      type: 'R5',
      description: `held move: median ${median.toFixed(2)} ms, p90 ${p90.toFixed(2)} ms a pointer move`,
    })
    console.log(
      `R5 held move: median ${median.toFixed(2)} ms, p90 ${p90.toFixed(2)} ms`,
    )
    expect(median).toBeLessThan(16.7)
    expect(await undoWords(page)).toBe('Undo Move frame')
  })
})
