import type { Locator, Page } from '@playwright/test'
import {
  cursorFor,
  turnImage,
  turnPoint,
  type TurnCorner,
} from '../uikit/src/design/turn'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §7 P23b (polka-frames-size-turn): size and turn frames in Design. Musts F3's sizing half,
// F5 ("Turning, 6°", "Turning with Shift, 15°", "The cursor at each corner"), F6 ("Small frame, four corners", "One
// short side", "Small and locked", "One short side, turned 8°", "Beside a corner", "Small group"; the sets at 47.99
// and 48 px), F10 (sizing over the page's edge), F11 (`frame-resize-esc`, `canvas-frame-chrome`, the size / turn
// ones of `free-frames`, `arrange-lock`), F12. Kit stills: `/uikit/#/full/frame-selection-handles?scenario=…`.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
/** The test book's spread and the kit's sample spread: 2 × 280 mm by 210 mm. */
const SPREAD_MM = 560

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface BookFrame {
  id: string
  rect: Box
  rotationDeg?: number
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

async function frameOf(page: Page, id: string): Promise<BookFrame> {
  const all = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      [],
  )
  const f = all.find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

const rectOf = async (page: Page, id: string) => (await frameOf(page, id)).rect
const angleOfFrame = async (page: Page, id: string) =>
  (await frameOf(page, id)).rotationDeg ?? 0

/** The frames on pages 2–3 (mm): A and B on the left page, C on the right; no edge or middle lines up. */
const OWN: Readonly<Record<'A' | 'B' | 'C', Box>> = {
  A: { x: 150, y: 80, width: 30, height: 30 },
  B: { x: 220, y: 130, width: 30, height: 30 },
  C: { x: 330, y: 50, width: 40, height: 40 },
}
/** The right page's column 3 left edge (mm): page 280 + margin 20 + 2 × (52.5 + 10). */
const COLUMN_3 = 425

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const hit = (page: Page, handle: string) =>
  page.locator(`.pk-handles [data-hit="${handle}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })

/** `?ui=polka&testLibrary` at 1440 × 900: the 20-page book of 280 × 210 mm, a grid of 4 columns (margins 20 mm,
 *  gutter 10 mm), pages 2–3 holding only A, B, C, opened in Design. */
async function openDesign(page: Page) {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&testLibrary')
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

/** Screen px a millimetre of the spread now (product or kit: both spreads are 560 mm wide). */
async function pxPerMm(page: Page): Promise<number> {
  return (await rect(page.locator('.pk-design-paper'))).width / SPREAD_MM
}

function need<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('missing')
  return v
}

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

async function clickFrame(page: Page, id: string, shift = false) {
  const at = middle(await rect(frameBox(page, id)))
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  if (shift) await page.keyboard.up('Shift')
}

/** Press at `from` and carry the pointer by (dx, dy) in steps; the button stays down. */
async function drag(
  page: Page,
  from: { x: number; y: number },
  dx: number,
  dy: number,
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const t of [0.25, 0.5, 0.75, 1]) {
    await page.mouse.move(from.x + dx * t, from.y + dy * t)
  }
}

/** Press handle `id` of the picked frame and carry it by (dx, dy) screen px; the button stays down. */
async function holdHandle(page: Page, id: string, dx: number, dy: number) {
  await drag(page, middle(await rect(hit(page, id))), dx, dy)
}

/** The Undo tooltip's words (RAC shows it on a mouse hover), without the shortcut's `kbd`. */
async function undoWords(page: Page) {
  await page.mouse.move(5, 450)
  await undo(page).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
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

/** A frame on the screen (the kit's `ScreenFrame`): its middle and its own width and height, px. */
async function screenFrame(page: Page, id: string) {
  const f = await frameOf(page, id)
  const paper = await rect(page.locator('.pk-design-paper'))
  const px = paper.width / SPREAD_MM
  return {
    frame: {
      cx: paper.x + (f.rect.x + f.rect.width / 2) * px,
      cy: paper.y + (f.rect.y + f.rect.height / 2) * px,
      w: f.rect.width * px,
      h: f.rect.height * px,
    },
    angle: f.rotationDeg ?? 0,
  }
}

/** Where the pointer stands beside a corner of frame `id`: 12 px out along both of its own sides (the kit's
 *  `turnPoint`; outside a handle's 7.5 px hit, inside the 19.5 px reach). */
async function besideCorner(page: Page, id: string, corner: TurnCorner) {
  const { frame, angle } = await screenFrame(page, id)
  return { at: turnPoint(frame, angle, corner, 12), frame, angle }
}

/** Turn frame `id` from its `corner` by `deg` about its middle (pointer steps on a circle); the button stays down. */
async function holdTurn(
  page: Page,
  id: string,
  corner: TurnCorner,
  deg: number,
) {
  const { at, frame } = await besideCorner(page, id, corner)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  const r = Math.hypot(at.x - frame.cx, at.y - frame.cy)
  const a0 = Math.atan2(at.y - frame.cy, at.x - frame.cx)
  for (const t of [0.25, 0.5, 0.75, 1]) {
    const a = a0 + (deg * t * Math.PI) / 180
    await page.mouse.move(
      frame.cx + r * Math.cos(a),
      frame.cy + r * Math.sin(a),
    )
  }
}

/** What the selection's layer draws, each part against its own frame's box (screen px), and the parts' paint. */
async function look(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element) => el.getBoundingClientRect()
    const boxes = [
      ...document.querySelectorAll<HTMLElement>('.pk-design-frame'),
    ]
    const picked = boxes.filter((b) => b.hasAttribute('data-selected'))
    const group = document.querySelector('.pk-groupbox')
    const one =
      picked.length === 1
        ? r(picked[0] as Element)
        : group === null
          ? null
          : r(group)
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
    const hits = [...document.querySelectorAll('.pk-handles [data-hit]')].map(
      (h) => ({ w: r(h).width, h: r(h).height }),
    )
    const sets = [...document.querySelectorAll('.pk-handles')].map((h) =>
      h.getAttribute('data-handles'),
    )
    const locks = [...document.querySelectorAll('.pk-lockmark')].map((l) => {
      const b = r(l)
      const f = r(
        boxes.find((x) => x.hasAttribute('data-locked')) ??
          (boxes[0] as Element),
      )
      return { dl: b.x - f.right, dt: b.y - f.y, w: b.width, h: b.height }
    })
    const paper = document.querySelector<HTMLElement>('.pk-design-paper')
    const k =
      paper === null || paper.offsetWidth === 0
        ? 1
        : r(paper).width / paper.offsetWidth
    const handle = document.querySelector<HTMLElement>(
      '.pk-handles [data-handle]',
    )
    const paint =
      handle === null
        ? null
        : ['background-color', 'box-shadow'].map((p) =>
            getComputedStyle(handle)
              .getPropertyValue(p)
              .replace(
                /(-?\d*\.?\d+)px/g,
                (_, n: string) => `${(Number(n) * k).toFixed(1)}px`,
              ),
          )
    return { handles, hits, sets, locks, paint }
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
  expect(got.sets).toEqual(kit.sets)
  expect(got.handles.map((h) => h.id)).toEqual(kit.handles.map((h) => h.id))
  got.handles.forEach((h, i) => {
    const k = kit.handles[i]
    if (k === undefined) throw new Error('no kit handle')
    close(h.w, k.w, `handle ${String(h.id)} w`)
    close(h.h, k.h, `handle ${String(h.id)} h`)
    close(h.ox, k.ox, `handle ${String(h.id)} x`)
    close(h.oy, k.oy, `handle ${String(h.id)} y`)
  })
  got.hits.forEach((h, i) => {
    const k = kit.hits[i]
    if (k === undefined) throw new Error('no kit hit')
    close(h.w, k.w, 'hit w')
    close(h.h, k.h, 'hit h')
  })
  expect(got.locks.length).toBe(kit.locks.length)
  got.locks.forEach((l, i) => {
    const k = kit.locks[i]
    if (k === undefined) throw new Error('no kit lock')
    for (const p of ['dl', 'dt', 'w', 'h'] as const)
      close(l[p], k[p], `lock ${p}`)
  })
  expect(got.paint).toEqual(kit.paint)
}

/** Whether the snap line's magenta is painted at (x, y) of the page: any pixel of the 3 × 3 round it (red and blue
 *  well over green; paper, frames and ink are grey). */
async function magentaAt(page: Page, x: number, y: number): Promise<boolean> {
  const table = await rect(designTable(page))
  const near = [-1, 0, 1].flatMap((dy) =>
    [-1, 0, 1].map((dx) => ({ x: x - table.x + dx, y: y - table.y + dy })),
  )
  const pxs = await pixelsAt(designTable(page), near)
  return pxs.some(([r = 0, g = 0, b = 0]) => r - g > 60 && b - g > 30)
}

/** Frame `id` set to `w` × `h` mm at (x, y) mm, turned `angle`. */
async function place(
  page: Page,
  spreadId: string,
  id: string,
  box: Box,
  angle = 0,
) {
  await dispatch(page, {
    type: 'setFrameRect',
    spreadId,
    frameId: id,
    rect: box,
  })
  await dispatch(page, {
    type: 'rotateFrame',
    spreadId,
    frameId: id,
    rotationDeg: angle,
  })
}

test.describe('Design size and turn (rd-prod-w3 P23b) at 1440 × 900', () => {
  test('F3 sizing: the line and `column 3` at 12 px with the grid on; nothing with Snap off or the grid hidden; frame edges at 8 px', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Sizing, caught by a column')
    const kitLabel = await rect(page.locator('.pk-snap-label'))
    const kitLine = await rect(page.locator('.pk-snap-line[data-axis="v"]'))
    // the kit's sample counts its own columns; the product's words are checked below
    await expect(page.locator('.pk-snap-label')).toHaveText(/^column \d$/)

    await openDesign(page)
    const px = await pxPerMm(page)
    const label = page.locator('.pk-snap-label')
    await clickFrame(page, 'C')
    // C's right edge to 12 px past column 3's left edge: only the grid's 16 px reaches it
    const toColumn = (COLUMN_3 - (OWN.C.x + OWN.C.width)) * px + 12
    await holdHandle(page, 'e', toColumn, 0)
    await expect(label).toHaveText('column 3')
    const line = await rect(page.locator('.pk-snap-line[data-axis="v"]'))
    const c = await rect(frameBox(page, 'C'))
    expect(Math.abs(line.x + line.width / 2 - (c.x + c.width))).toBeLessThan(1)
    expect(Math.abs(line.width - kitLine.width)).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs((await rect(label)).height - kitLabel.height),
    ).toBeLessThanOrEqual(0.5)
    // the magenta line is painted beside the frame
    expect(await magentaAt(page, line.x + line.width / 2, c.y - 20)).toBe(true)
    expect(await magentaAt(page, line.x + line.width / 2 + 20, c.y - 20)).toBe(
      false,
    )
    await page.mouse.up()
    const sized = await rectOf(page, 'C')
    expect(sized.x).toBe(OWN.C.x)
    expect(sized.x + sized.width).toBeCloseTo(COLUMN_3, 1)
    await expect(label).toHaveCount(0)
    expect(await undoWords(page)).toBe('Undo Size frame')
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'C')).toEqual(OWN.C)

    // the grid hidden: the band is not caught
    await page.keyboard.press("Control+'")
    await holdHandle(page, 'e', toColumn, 0)
    await expect(label).toHaveCount(0)
    await page.mouse.up()
    expect((await rectOf(page, 'C')).width).toBeCloseTo(
      COLUMN_3 - OWN.C.x + 12 / px,
      1,
    )
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'C')).toEqual(OWN.C)

    // A's right edge 6 px short of B's left edge (220 mm): a frame edge at 8 px
    await clickFrame(page, 'A')
    const toB = (OWN.B.x - (OWN.A.x + OWN.A.width)) * px - 6
    await holdHandle(page, 'e', toB, 0)
    await expect(label).toHaveText('frame edge')
    await page.mouse.up()
    const a = await rectOf(page, 'A')
    expect(a.x + a.width).toBeCloseTo(OWN.B.x, 1)
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    // Snap off (Shift S), the grid back on: nothing is caught
    await page.keyboard.press("Control+'")
    await page.keyboard.press('Shift+S')
    await clickFrame(page, 'C')
    await holdHandle(page, 'e', toColumn, 0)
    await expect(label).toHaveCount(0)
    await page.mouse.up()
    expect((await rectOf(page, 'C')).width).toBeCloseTo(
      COLUMN_3 - OWN.C.x + 12 / px,
      1,
    )
  })

  test('sizing: one step `Size frame`; Shift keeps the proportions, Alt sizes from the middle; 5 mm and a text 10 wide at the least', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await page.keyboard.press('Shift+S')
    const px = await pxPerMm(page)
    await clickFrame(page, 'A')
    // 2 px: no drag yet
    await holdHandle(page, 'se', 2, 0)
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual(OWN.A)

    await page.keyboard.down('Shift')
    await holdHandle(page, 'se', 40, 10)
    await page.mouse.up()
    await page.keyboard.up('Shift')
    const kept = await rectOf(page, 'A')
    expect(kept.width).toBeCloseTo(kept.height, 1)
    expect(kept.width).toBeGreaterThan(OWN.A.width)
    expect([kept.x, kept.y]).toEqual([OWN.A.x, OWN.A.y])
    expect(await undoWords(page)).toBe('Undo Size frame')
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    await page.keyboard.down('Alt')
    await holdHandle(page, 'e', 10 * px, 0)
    await page.mouse.up()
    await page.keyboard.up('Alt')
    const centred = await rectOf(page, 'A')
    expect(centred.width).toBeCloseTo(OWN.A.width + 20, 1)
    expect(centred.x + centred.width / 2).toBeCloseTo(
      OWN.A.x + OWN.A.width / 2,
      1,
    )
    await page.keyboard.press('Control+z')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)

    // far up and left of the lower right corner: 5 mm, the upper left corner where it was
    await holdHandle(page, 'se', -60 * px, -60 * px)
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual({ ...OWN.A, width: 5, height: 5 })

    await dispatch(page, {
      type: 'addTextFrame',
      spreadId,
      id: 'T',
      rect: { x: 40, y: 150, width: 60, height: 30 },
    })
    // a text frame shows once it holds words
    await dispatch(page, {
      type: 'editText',
      spreadId,
      frameId: 'T',
      text: 'Hi',
    })
    await clickFrame(page, 'T')
    await holdHandle(page, 'se', -50 * px, -30 * px)
    await page.mouse.up()
    // 10 wide; the core keeps every sized edge at 5 mm, over the text's 4.5
    expect(await rectOf(page, 'T')).toEqual({
      x: 40,
      y: 150,
      width: 10,
      height: 5,
    })
  })

  test('F11 frame-resize-esc: Esc mid-size, released outside the frame, restores it with no step and keeps it picked', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await undoWords(page)
    await clickFrame(page, 'A')
    await holdHandle(page, 'se', 60, 40)
    expect((await rectOf(page, 'A')).width).toBeGreaterThan(OWN.A.width)
    await page.keyboard.press('Escape')
    await expect.poll(() => rectOf(page, 'A')).toEqual(OWN.A)
    await page.mouse.move(5, 450)
    await page.mouse.up()
    expect(await rectOf(page, 'A')).toEqual(OWN.A)
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(1)
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'line',
    )
    expect(await undoWords(page)).toBe(before)
  })

  test("F10 sizing over the page's edge reaches the bleed and stays where it is let go", async ({
    page,
  }) => {
    await openDesign(page)
    await page.keyboard.press('Shift+S')
    const px = await pxPerMm(page)
    const paper = await rect(page.locator('.pk-design-paper'))
    await clickFrame(page, 'A')
    // the left edge 4 mm before the page's left edge, the pointer kept on the screen
    const w = middle(await rect(hit(page, 'w')))
    const to = paper.x - 4 * px
    expect(to).toBeGreaterThan(1)
    await holdHandle(page, 'w', to - w.x, 0)
    await page.mouse.up()
    const r = await rectOf(page, 'A')
    expect(r.x).toBeCloseTo(-4, 0)
    expect(r.x + r.width).toBe(OWN.A.x + OWN.A.width)
    expect((await rect(frameBox(page, 'A'))).x).toBeLessThan(paper.x)
    await page.mouse.click(5, 450)
    expect(await rectOf(page, 'A')).toEqual(r)
  })

  test('F5 "Turning, 6°", "Turning with Shift, 15°": the status words, a whole stored angle, one step `Turn frame`, Esc gives it back', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Turning, 6°')
    await expect(page.locator('.pk-table-status')).toHaveText('Angle 6°')
    const kitBold = await page.locator('.pk-table-status b').textContent()

    const spreadId = await openDesign(page)
    await clickFrame(page, 'C')
    await holdTurn(page, 'C', 'ne', 6.3)
    await expect(status(page)).toHaveText('Angle 6°')
    expect(await status(page).locator('b').textContent()).toBe(kitBold)
    // the turning image holds over everything
    await expect(page.locator('html')).toHaveClass(/pk-turning/)
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--pk-turn-cursor'),
      ),
    ).toBe(cursorFor(turnImage('ne', 6), true))
    await page.mouse.up()
    expect(await angleOfFrame(page, 'C')).toBe(6)
    await expect(page.locator('html')).not.toHaveClass(/pk-turning/)
    await expect(status(page)).toHaveCount(0)
    expect(await undoWords(page)).toBe('Undo Turn frame')
    await page.keyboard.press('Control+z')
    await expect.poll(() => angleOfFrame(page, 'C')).toBe(0)

    // Shift: 15° steps; −20° reads −15°, stored 345
    await page.keyboard.down('Shift')
    await holdTurn(page, 'C', 'ne', -20)
    await expect(status(page)).toHaveText('Angle −15°')
    await page.mouse.up()
    await page.keyboard.up('Shift')
    expect(await angleOfFrame(page, 'C')).toBe(345)
    await page.keyboard.press('Control+z')
    await expect.poll(() => angleOfFrame(page, 'C')).toBe(0)

    // a free turn rounds the angle to whole degrees; Esc while held gives it back with no step
    const before = await undoWords(page)
    await holdTurn(page, 'C', 'ne', 33.4)
    await expect(status(page)).toHaveText('Angle 33°')
    expect(Number.isInteger(await angleOfFrame(page, 'C'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect.poll(() => angleOfFrame(page, 'C')).toBe(0)
    await page.mouse.up()
    expect(await undoWords(page)).toBe(before)

    // a frame at 4.5° reads 5° at the first step: the pointer goes far out from the middle, a quarter of a degree
    // on (whole px at both ends keep the direction within it), never 4
    await dispatch(page, {
      type: 'rotateFrame',
      spreadId,
      frameId: 'C',
      rotationDeg: 4.5,
    })
    const { at, frame } = await besideCorner(page, 'C', 'ne')
    const from = { x: Math.round(at.x), y: Math.round(at.y) }
    const a =
      Math.atan2(from.y - frame.cy, from.x - frame.cx) + (0.25 * Math.PI) / 180
    const far = 3 * Math.hypot(from.x - frame.cx, from.y - frame.cy)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(
      Math.round(frame.cx + far * Math.cos(a)),
      Math.round(frame.cy + far * Math.sin(a)),
    )
    await expect(status(page)).toHaveText('Angle 5°')
    await page.mouse.up()
    expect(await angleOfFrame(page, 'C')).toBe(5)
  })

  test('F5 "The cursor at each corner", "Beside a corner": the kit\'s image at each corner, none on the frame or far off', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'The cursor at each corner')
    const kitImages = (
      await page
        .locator('.pk-turncur')
        .evaluateAll((els) =>
          els.map((e) => Number(e.getAttribute('data-turn-cursor'))),
        )
    ).sort((a, b) => a - b)
    expect(kitImages).toEqual([0, 90, 180, 270])

    await openDesign(page)
    const table = designTable(page)
    // nothing picked: no place
    const c0 = await besideCorner(page, 'C', 'ne')
    await page.mouse.move(c0.at.x, c0.at.y)
    await expect(table).not.toHaveAttribute('data-turn')
    await clickFrame(page, 'C')
    const images: number[] = []
    for (const corner of ['ne', 'se', 'sw', 'nw'] as const) {
      const { at } = await besideCorner(page, 'C', corner)
      await page.mouse.move(at.x, at.y)
      await expect(table).toHaveAttribute('data-turn', corner)
      const image = Number(await table.getAttribute('data-turn-image'))
      images.push(image)
      expect(
        await table.evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue('--pk-turn-cursor'),
        ),
      ).toBe(cursorFor(image, false))
      expect(
        await table.evaluate((el) => getComputedStyle(el).cursor),
      ).toContain('data:image/svg+xml')
    }
    expect(images.sort((a, b) => a - b)).toEqual(kitImages)
    // on the frame, on a handle's hit, far off: no place
    const c = middle(await rect(frameBox(page, 'C')))
    await page.mouse.move(c.x, c.y)
    await expect(table).not.toHaveAttribute('data-turn')
    const ne = middle(await rect(hit(page, 'ne')))
    await page.mouse.move(ne.x, ne.y)
    await expect(table).not.toHaveAttribute('data-turn')
    await page.mouse.move(ne.x + 40, ne.y - 40)
    await expect(table).not.toHaveAttribute('data-turn')
    // a turned frame: the image turns with it
    await holdTurn(page, 'C', 'ne', 31)
    await page.mouse.up()
    expect(await angleOfFrame(page, 'C')).toBe(31)
    const turned = await besideCorner(page, 'C', 'ne')
    await page.mouse.move(turned.at.x, turned.at.y)
    await expect(table).toHaveAttribute('data-turn', 'ne')
    await expect(table).toHaveAttribute(
      'data-turn-image',
      String(turnImage('ne', 31)),
    )
  })

  test('F6 the handle sets at 47.99 and 48 px; "Small frame, four corners", "One short side", "One short side, turned 8°", "Small and locked", "Small group" as the kit', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const kit: Record<string, { look: Look; px: number }> = {}
    for (const name of [
      'Small frame, four corners',
      'One short side',
      'One short side, turned 8°',
      'Small and locked',
      'Small group',
    ]) {
      await openKit(page, name)
      await page.mouse.move(5, 450)
      kit[name] = { look: await look(page), px: await pxPerMm(page) }
    }
    const spreadId = await openDesign(page)
    const px = await pxPerMm(page)
    const sets = page.locator('.pk-handles')
    await clickFrame(page, 'A')

    // the rule compares the side as it is: 47.99 px is short, 48 long
    for (const [w, mode] of [
      [47.99, 'sides'],
      [48, 'line'],
    ] as const) {
      await place(page, spreadId, 'A', { ...OWN.A, width: w / px, height: 40 })
      await expect(sets).toHaveAttribute('data-handles', mode)
    }
    await place(page, spreadId, 'A', {
      ...OWN.A,
      width: 47.99 / px,
      height: 47.99 / px,
    })
    await expect(sets).toHaveAttribute('data-handles', 'corners')

    // the kit's frames at the kit's size on the screen
    const same = (name: string, mm: number) => (mm * need(kit[name]).px) / px
    const check = async (name: string) => {
      await page.mouse.move(5, 450)
      expectLike(await look(page), need(kit[name]).look)
    }
    await place(page, spreadId, 'A', {
      x: 40,
      y: 40,
      width: same('Small frame, four corners', 5),
      height: same('Small frame, four corners', 5),
    })
    await check('Small frame, four corners')
    const short = {
      x: 40,
      y: 40,
      width: same('One short side', 40),
      height: same('One short side', 16),
    }
    await place(page, spreadId, 'A', short)
    await check('One short side')
    await place(page, spreadId, 'A', short, 8)
    await check('One short side, turned 8°')
    await place(page, spreadId, 'A', short)
    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['A'],
      locked: true,
    })
    await check('Small and locked')
    // a locked frame: no place to turn it from, no handles to size it
    const { at } = await besideCorner(page, 'A', 'ne')
    await page.mouse.move(at.x, at.y)
    await expect(designTable(page)).not.toHaveAttribute('data-turn')
    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['A'],
      locked: false,
    })

    const square = same('Small group', 12)
    await place(page, spreadId, 'A', {
      x: 40,
      y: 40,
      width: square,
      height: square,
    })
    await place(page, spreadId, 'B', {
      x: 40 + same('Small group', 17),
      y: 40,
      width: square,
      height: square,
    })
    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await check('Small group')
  })

  test('F6 a small frame: its corner handle sizes it; under 2 px the nearer handle wins', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await page.keyboard.press('Shift+S')
    const px = await pxPerMm(page)
    await clickFrame(page, 'A')
    await place(page, spreadId, 'A', {
      x: 150,
      y: 80,
      width: 20 / px,
      height: 20 / px,
    })
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'corners',
    )
    await holdHandle(page, 'se', 30, 30)
    await page.mouse.up()
    const r = await rectOf(page, 'A')
    expect(r.x).toBe(150)
    expect(r.width).toBeCloseTo((20 + 30) / px, 1)
    await page.keyboard.press('Control+z')

    // 1.5 px wide: the upper squares overlap; a press left of the middle takes the upper left handle
    await place(page, spreadId, 'A', {
      x: 150,
      y: 80,
      width: 1.5 / px,
      height: 40,
    })
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'sides',
    )
    await place(page, spreadId, 'A', {
      x: 150,
      y: 80,
      width: 1.5 / px,
      height: 1.5 / px,
    })
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'corners',
    )
    const nw = await rect(page.locator('.pk-handles [data-handle="nw"]'))
    const ne = await rect(page.locator('.pk-handles [data-handle="ne"]'))
    const y = nw.y + nw.height / 2
    // just left of the two centres' middle: nearer the upper left one, inside both squares
    const x = (nw.x + nw.width / 2 + ne.x + ne.width / 2) / 2 - 2
    await drag(page, { x, y }, -20, 0)
    await page.mouse.up()
    const sized = await rectOf(page, 'A')
    // the upper left handle moved the left edge; the right edge stayed
    expect(sized.x).toBeLessThan(150)
    // to the book's 0.01 mm (the kit's Fit, M285, puts the 1.5 px width at 0.7956 mm)
    expect(sized.x + sized.width).toBeCloseTo(150 + 1.5 / px, 1)
  })

  test('F11 canvas-frame-chrome, arrange-lock: a picked frame shows no size tag and no turn handle; a locked one is picked, not sized or turned', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await clickFrame(page, 'A')
    await expect(page.locator('.pk-handles [data-hit]')).toHaveCount(8)
    await expect(
      page.locator('[data-hit="rotate"], [data-handle="rotate"]'),
    ).toHaveCount(0)
    await expect(page.getByText(/^\d+(\.\d+)? × \d+(\.\d+)? mm$/)).toHaveCount(
      0,
    )

    await dispatch(page, {
      type: 'setFramesLocked',
      spreadId,
      frameIds: ['A'],
      locked: true,
    })
    await expect(page.locator('.pk-handles')).toHaveCount(0)
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    const { at } = await besideCorner(page, 'A', 'ne')
    await page.mouse.move(at.x, at.y)
    await expect(designTable(page)).not.toHaveAttribute('data-turn')
    // a press and drag there turns nothing
    await page.mouse.down()
    await page.mouse.move(at.x + 20, at.y + 30)
    await page.mouse.up()
    expect(await angleOfFrame(page, 'A')).toBe(0)
    expect(await rectOf(page, 'A')).toEqual(OWN.A)
  })

  test('F12 Cyrillic nowhere changes a face: a sized and turned text frame keeps the face of its Latin twin', async ({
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
        // 30 mm high: both sides long on the screen, so its corners turn it (a short side shows no turn place)
        rect: { x, y: 150, width: 80, height: 30 },
      })
      await dispatch(page, { type: 'editText', spreadId, frameId: id, text })
    }
    const paper = page.locator('.pk-design-paper')
    const face = (text: string) =>
      paper.getByText(text).evaluate((el) => getComputedStyle(el).fontFamily)
    const latin = await face('Hello world')
    expect(await face('Привет мир')).toBe(latin)
    await clickFrame(page, 'T1')
    await holdHandle(page, 'e', 30, 0)
    await page.mouse.up()
    expect((await rectOf(page, 'T1')).width).toBeGreaterThan(80)
    await holdTurn(page, 'T1', 'se', 10)
    await page.mouse.up()
    expect(await angleOfFrame(page, 'T1')).not.toBe(0)
    expect(await face('Привет мир')).toBe(latin)
  })
})
