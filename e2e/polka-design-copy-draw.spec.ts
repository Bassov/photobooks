import type { Locator, Page } from '@playwright/test'
import { turnPoint, type TurnCorner } from '../uikit/src/design/turn'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { carry, frameMiddle, placeFromTray } from './fixtures/polkaSaving'

// Designer Spec rd-prod-w3 §7 P23c (polka-frames-copy-draw): copy, draw, lock, delete frames in Design. Musts F4
// (Alt pressed in the middle of a move changes nothing), F7 "A copy carried with Alt" (the originals stay, the copies
// picked, one step; Esc drops them), F8 "Drawing a frame" (`New frame … mm`, under 5 mm nothing), F9 "Locked" (the
// kit's sentence; picked, not moved or deleted), the toasts of `frame-context-menu` "Frame deleted", "Three frames
// deleted" with `Undo`, the clipboard and order keys. F11's old checks with a place here: `free-frames` "F → drag
// ≥ 5 mm draws a selected frame; Delete removes it", "a drag under 5 mm draws nothing"; `arrange-lock` "a locked
// frame ignores drag … until unlocked", "the menu sends a frame behind another, a shortcut brings it back";
// `multi-select` "Delete 3 frames removes all three" (one step). Kit stills:
// `/uikit/#/full/<slug>?scenario=…&still=1`.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
/** The test book's spread and the kit's sample spread: 2 × 280 mm by 210 mm. */
const SPREAD_MM = 560
const IDS = ['e2e-a', 'e2e-b', 'e2e-c']

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface BookFrame {
  id: string
  rect: Box
  z: number
  rotationDeg?: number
  locked?: boolean
  assetId?: string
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

/** The M334 case's page probe (performance.now ms): the status line came, began to fade, went; its opacity 120 ms
 *  into the fade; the most lines seen at once. */
interface FadeProbe {
  on?: number
  out?: number
  off?: number
  opacity?: number
  /** A whole line came straight after a fading one. */
  replaced?: boolean
  most: number
}

interface FadeWindow {
  __fade?: FadeProbe
}

/** The M345 case's page probe: the status line each frame for 400 ms after the next pointerup (ms from it). */
interface ReleaseSample {
  t: number
  lines: number
  text: string
  out: boolean
  opacity: number
  /** Laid out and shown (`checkVisibility`; the line takes no pointer, so no hit test reaches it). */
  shown: boolean
  /** The line's running opacity transition, read on its own clock (the frame timeline, not `performance.now()`):
   *  under load the frame clock runs a frame ahead of or behind the wall clock since the pointerup. */
  fade?: { ms: number; duration: number; easing: string }
}

interface ReleaseProbe {
  samples: ReleaseSample[]
  /** No line 300 ms after the release. */
  gone300?: boolean
  done: boolean
}

interface ReleaseWindow {
  __release?: ReleaseProbe
}

/** Once the held line has come in (its 120 ms `pk-status-in` over: a hand holds a gesture longer; Chrome starts
 *  no fade over a running animation), sample the status line every frame for 400 ms from the next pointerup. */
async function watchRelease(page: Page) {
  await page.waitForFunction(
    () =>
      document.querySelector('.pk-table-status')?.getAnimations().length === 0,
    undefined,
    { timeout: 2000 },
  )
  await page.evaluate(() => {
    const w = window as unknown as ReleaseWindow
    delete w.__release
    window.addEventListener(
      'pointerup',
      () => {
        const t0 = performance.now()
        const probe: ReleaseProbe = { samples: [], done: false }
        w.__release = probe
        const sample = () => {
          const t = performance.now() - t0
          const lines = document.querySelectorAll('.pk-table-status')
          const el = lines[0]
          const tr = el
            ?.getAnimations()
            .find(
              (a): a is CSSTransition =>
                a instanceof CSSTransition &&
                a.transitionProperty === 'opacity',
            )
          const timing = tr?.effect?.getComputedTiming()
          probe.samples.push({
            ...(tr === undefined || timing === undefined
              ? {}
              : {
                  fade: {
                    ms: Number(tr.currentTime ?? 0),
                    duration: Number(timing.duration),
                    easing: timing.easing ?? '',
                  },
                }),
            t,
            lines: lines.length,
            text: el?.textContent ?? '',
            out: el?.classList.contains('is-out') ?? false,
            opacity:
              el === undefined ? 0 : Number(getComputedStyle(el).opacity),
            shown: el?.checkVisibility() ?? false,
          })
          if (t < 400) requestAnimationFrame(sample)
          else probe.done = true
        }
        requestAnimationFrame(sample)
        setTimeout(() => {
          probe.gone300 =
            document.querySelectorAll('.pk-table-status').length === 0
        }, 300)
      },
      { capture: true, once: true },
    )
  })
}

async function releaseProbe(page: Page): Promise<ReleaseProbe> {
  await page.waitForFunction(
    () => (window as unknown as ReleaseWindow).__release?.done === true,
    undefined,
    { timeout: 5000 },
  )
  const probe = await page.evaluate(
    () => (window as unknown as ReleaseWindow).__release,
  )
  if (probe === undefined) throw new Error('no release probe')
  return probe
}

/** M345: the held sentence stays painted `is-out` right after the release, ~half faded at ~110 ms, gone by 300. */
function expectFade(probe: ReleaseProbe, sentence: RegExp, what: string) {
  const { samples } = probe
  const seen = JSON.stringify(samples.slice(0, 12))
  expect(samples[0]?.lines, `${what}: still a line at release, ${seen}`).toBe(1)
  for (const s of samples.filter((x) => x.lines > 0)) {
    expect(s.lines, what).toBe(1)
    expect(s.out, `${what}: is-out at ${String(s.t)} ms`).toBe(true)
    expect(s.text, what).toMatch(sentence)
  }
  // the kit's fade (`--t-move` 240 ms linear), read on the transition's own clock: its frames are vsync steps,
  // and under load they bunch against `performance.now()` since the pointerup (flaky at a wall-clock 168 ms)
  const fading = samples.filter((s) => s.lines > 0 && s.fade !== undefined)
  for (const s of fading) {
    const fade = s.fade ?? { ms: NaN, duration: NaN, easing: '' }
    expect(fade.duration, `${what}: fade duration`).toBe(240)
    expect(fade.easing, `${what}: fade easing`).toBe('linear')
    expect(
      s.opacity,
      `${what}: opacity at ${String(fade.ms)} ms of the fade ${seen}`,
    ).toBeCloseTo(1 - Math.min(Math.max(fade.ms, 0), 240) / 240, 2)
  }
  const mid = fading.filter(
    (s) => (s.fade?.ms ?? NaN) >= 50 && (s.fade?.ms ?? NaN) <= 160,
  )
  expect(
    mid.length,
    `${what}: a frame 50–160 ms into the fade, ${seen}`,
  ).toBeGreaterThan(0)
  for (const s of mid) {
    expect(s.shown, what).toBe(true)
    expect(
      s.opacity,
      `${what}: opacity at ${String(s.t)} ms ${seen}`,
    ).toBeGreaterThan(0.3)
    expect(s.opacity, `${what}: opacity at ${String(s.t)} ms`).toBeLessThan(0.9)
  }
  expect(probe.gone300, `${what}: gone by 300 ms`).toBe(true)
}

/** The screen point 12 px out along both of frame `id`'s own sides at its `corner` (the kit's `turnPoint`). */
async function turnPlace(page: Page, id: string, corner: TurnCorner) {
  const f = await frameOf(page, id)
  const paper = await rect(paperOf(page))
  const px = paper.width / SPREAD_MM
  const frame = {
    cx: paper.x + (f.rect.x + f.rect.width / 2) * px,
    cy: paper.y + (f.rect.y + f.rect.height / 2) * px,
    w: f.rect.width * px,
    h: f.rect.height * px,
  }
  return { at: turnPoint(frame, f.rotationDeg ?? 0, corner, 12), frame }
}

const topRuler = (page: Page) => page.locator('.pk-ruler[data-ruler="h"]')
const GUIDE_WORDS = /^Horizontal guide at /

/** Pull a guide out of the top ruler 40 mm onto the page (and, `back`, onto its ruler again), let go: the probe. */
async function letGoGuide(page: Page, back: boolean): Promise<ReleaseProbe> {
  const top = await rect(topRuler(page))
  const paper = await rect(paperOf(page))
  const from = { x: paper.x + paper.width * 0.1, y: top.y + top.height / 2 }
  await drag(page, from, 0, paper.y + 40 * (await pxPerMm(page)) - from.y)
  await expect(status(page)).toHaveText(GUIDE_WORDS)
  if (back) await page.mouse.move(from.x, from.y)
  await watchRelease(page)
  await page.mouse.up()
  return releaseProbe(page)
}

/** Turn frame `id` from its `corner` by `deg` about its middle; the button stays down. */
async function holdTurn(
  page: Page,
  id: string,
  corner: TurnCorner,
  deg: number,
) {
  const { at, frame } = await turnPlace(page, id, corner)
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

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

const framesNow = (page: Page): Promise<BookFrame[]> =>
  page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      [],
  )

async function frameOf(page: Page, id: string): Promise<BookFrame> {
  const f = (await framesNow(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

const idsNow = async (page: Page) => (await framesNow(page)).map((f) => f.id)
/** The spread's frames back to front. */
const stack = async (page: Page) =>
  [...(await framesNow(page))].sort((a, b) => a.z - b.z).map((f) => f.id)

/** The frames on pages 2–3 (mm): A and B on the left page, C on the right; no edge or middle lines up. */
const OWN: Readonly<Record<'A' | 'B' | 'C', Box>> = {
  A: { x: 150, y: 80, width: 30, height: 30 },
  B: { x: 220, y: 130, width: 30, height: 30 },
  C: { x: 330, y: 50, width: 40, height: 40 },
}

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const paperOf = (page: Page) => page.locator('.pk-design-paper')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const toast = (page: Page) => page.locator('.pk-toast:not([data-exiting])')

/** `?ui=polka&testLibrary` at 1440 × 900: 20 pages of 280 × 210 mm, a grid of 4 columns, pages 2–3 holding only
 *  A, B, C (with `photos`: e2e-a, e2e-b, e2e-c in them), opened in Design. */
async function openDesign(page: Page, photos = false) {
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
  if (photos) await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  for (const [i, [id, rect]] of Object.entries(OWN).entries()) {
    await dispatch(page, { type: 'addFrame', spreadId: spread.id, rect, id })
    if (photos) {
      await dispatch(page, {
        type: 'place',
        spreadId: spread.id,
        frameId: id,
        assetId: IDS[i],
      })
    }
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

async function openKit(page: Page, slug: string, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`,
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
  return (await rect(paperOf(page))).width / SPREAD_MM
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

/** The screen point of (x, y) mm of the spread. */
async function atMm(page: Page, x: number, y: number) {
  const paper = await rect(paperOf(page))
  const px = paper.width / SPREAD_MM
  return { x: paper.x + x * px, y: paper.y + y * px }
}

/** A frame's book box on the screen (px). */
async function screenBox(page: Page, f: BookFrame): Promise<Box> {
  const paper = await rect(paperOf(page))
  const px = paper.width / SPREAD_MM
  return {
    x: paper.x + f.rect.x * px,
    y: paper.y + f.rect.y * px,
    width: f.rect.width * px,
    height: f.rect.height * px,
  }
}

function expectBox(got: Box, want: Box, tolerance = 0.5) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(got[k] - want[k]), k).toBeLessThanOrEqual(tolerance)
  }
}

/** One pixel of the table at a screen point (RGBA). */
async function pixel(page: Page, at: { x: number; y: number }) {
  const table = await rect(designTable(page))
  const [px] = await pixelsAt(designTable(page), [
    { x: at.x - table.x, y: at.y - table.y },
  ])
  return need(px)
}

const differs = (a: number[], b: number[]) =>
  a.some((v, i) => Math.abs(v - (b[i] ?? 0)) > 24)

test.describe('Design copy, draw, lock, delete (rd-prod-w3 P23c) at 1440 × 900', () => {
  test('F7 "A copy carried with Alt": the original stays, the copy is drawn where it lands, picked, one step; Esc drops it', async ({
    page,
  }) => {
    // the kit: the copy at its frame's size, in the selection's line, no handles
    await openKit(page, 'frame-selection-handles', 'A copy carried with Alt')
    const kitCopy = await rect(page.locator('.pk-carried-copy'))
    const kitFrame = await rect(frameBox(page, 's1'))
    expect(Math.abs(kitCopy.width - kitFrame.width)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(kitCopy.height - kitFrame.height)).toBeLessThanOrEqual(0.5)

    await openDesign(page, true)
    await clickFrame(page, 'A')
    const before = await idsNow(page)
    const from = middle(await rect(frameBox(page, 'A')))
    const px = await pxPerMm(page)
    // a spot of paper the copy's line will cross: just left of its box, 40 mm under A's middle
    const probe = {
      x: from.x - (OWN.A.width / 2) * px - 1,
      y: from.y + 40 * px,
    }
    const paperPaint = await pixel(page, probe)

    await page.keyboard.down('Alt')
    await drag(page, from, 0, 40 * px)
    await page.keyboard.up('Alt')
    const copy = page.locator('.pk-carried-copy')
    await expect(copy).toHaveCount(1)
    await expect(page.locator('.pk-handles')).toHaveCount(0)
    const carried = await rect(copy)
    expect(differs(await pixel(page, probe), paperPaint)).toBe(true)
    await page.mouse.up()

    await expect(copy).toHaveCount(0)
    const after = await framesNow(page)
    expect(after).toHaveLength(before.length + 1)
    expect((await frameOf(page, 'A')).rect).toEqual(OWN.A)
    const made = need(after.find((f) => !before.includes(f.id)))
    expect(made.assetId).toBe('e2e-a')
    expectBox(await screenBox(page, made), carried)
    await expect(frameBox(page, made.id)).toHaveAttribute('data-selected')
    await page.keyboard.press('Control+z')
    expect(await idsNow(page)).toEqual(before)

    // Esc while carried: nothing is made, no step
    await clickFrame(page, 'A')
    await page.keyboard.down('Alt')
    await drag(page, middle(await rect(frameBox(page, 'A'))), 30 * px, 0)
    await page.keyboard.up('Alt')
    await expect(copy).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(copy).toHaveCount(0)
    await page.mouse.up()
    expect(await idsNow(page)).toEqual(before)
    // no step was written: the undone copy is still the one to redo
    await page.keyboard.press('Control+Shift+z')
    expect(await idsNow(page)).toEqual([...before, made.id])
  })

  test('F4 Alt pressed in the middle of a move changes nothing: the frame moves, no copy', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await idsNow(page)
    await clickFrame(page, 'A')
    const px = await pxPerMm(page)
    const from = middle(await rect(frameBox(page, 'A')))
    await drag(page, from, 0, 20 * px)
    await page.keyboard.down('Alt')
    await page.mouse.move(from.x, from.y + 40 * px)
    await expect(page.locator('.pk-carried-copy')).toHaveCount(0)
    await page.mouse.up()
    await page.keyboard.up('Alt')
    expect(await idsNow(page)).toEqual(before)
    expect((await frameOf(page, 'A')).rect.y).toBeGreaterThan(OWN.A.y + 30)
  })

  test('F8 "Drawing a frame": F and a drag show the kit\'s new frame and `New frame … mm`; let go, it is made, picked, the tool back to Select; under 5 mm nothing', async ({
    page,
  }) => {
    await openKit(page, 'frame-selection-handles', 'Drawing a frame')
    await expect(page.locator('.pk-newframe')).toHaveCount(1)
    await expect(status(page)).toHaveText('New frame 77 × 68.6 mm')
    await expect(status(page).locator('b')).toHaveText('77 × 68.6 mm')

    await openDesign(page)
    const before = await idsNow(page)
    await page.keyboard.press('f')
    const a = await atMm(page, 40, 140)
    const b = await atMm(page, 100, 185)
    const inside = await atMm(page, 70, 162)
    const paperPaint = await pixel(page, inside)
    await drag(page, a, b.x - a.x, b.y - a.y)
    const drawn = page.locator('.pk-newframe')
    await expect(drawn).toHaveCount(1)
    await expect(status(page)).toHaveText(
      /^New frame \d+(\.\d)? × \d+(\.\d)? mm$/,
    )
    const shown = await rect(drawn)
    // the selection's 2 px line is painted just outside the new frame, unlike its ground inside
    const line = await pixel(page, {
      x: shown.x - 1,
      y: shown.y + shown.height / 2,
    })
    expect(differs(line, await pixel(page, middle(shown)))).toBe(true)
    expect(differs(line, paperPaint)).toBe(true)
    await page.mouse.up()

    await expect(drawn).toHaveCount(0)
    const after = await framesNow(page)
    expect(after).toHaveLength(before.length + 1)
    const made = need(after.find((f) => !before.includes(f.id)))
    expectBox(await screenBox(page, made), shown)
    await expect(frameBox(page, made.id)).toHaveAttribute('data-selected')
    // the tool is Select again: a drag on the paper draws nothing more
    const c = await atMm(page, 300, 140)
    await drag(page, c, 60, 60)
    await page.mouse.up()
    await expect(page.locator('.pk-newframe')).toHaveCount(0)
    expect(await framesNow(page)).toHaveLength(before.length + 1)

    // under 5 mm: nothing is made
    await page.keyboard.press('f')
    const px = await pxPerMm(page)
    await drag(page, c, 4 * px, 30 * px)
    await page.mouse.up()
    expect(await framesNow(page)).toHaveLength(before.length + 1)
  })

  test('F9 "Locked": Ctrl L locks the picked frame, it is picked, not moved or deleted, the status line says the kit\'s sentence; Ctrl L unlocks', async ({
    page,
  }) => {
    await openKit(page, 'frame-selection-handles', 'Locked')
    const kitWords = (await status(page).textContent()) ?? ''
    expect(kitWords).toBe('This frame is locked. Ctrl L unlocks it')

    await openDesign(page)
    await clickFrame(page, 'A')
    await page.keyboard.press('Control+l')
    expect((await frameOf(page, 'A')).locked).toBe(true)
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    await expect(page.locator('.pk-handles')).toHaveCount(0)
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')

    // under 3 px: no sentence; past 3 px: the kit's, the frame stays
    const from = middle(await rect(frameBox(page, 'A')))
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 2, from.y)
    await expect(status(page)).toHaveCount(0)
    await page.mouse.move(from.x + 40, from.y + 30)
    await page.mouse.move(from.x + 80, from.y + 30)
    await expect(status(page)).toHaveText(kitWords)
    await expect(status(page).locator('b')).toHaveText('Ctrl L')
    await page.mouse.up()
    expect((await frameOf(page, 'A')).rect).toEqual(OWN.A)

    // Del refuses; Ctrl L unlocks, then it moves
    await page.keyboard.press('Delete')
    expect(await idsNow(page)).toContain('A')
    await page.keyboard.press('Control+l')
    expect((await frameOf(page, 'A')).locked).not.toBe(true)
    await expect(page.locator('.pk-lockmark')).toHaveCount(0)
    await drag(page, from, 40, 0)
    await page.mouse.up()
    expect((await frameOf(page, 'A')).rect.x).toBeGreaterThan(OWN.A.x)
  })

  test('F9 arrange-lock: the menu locks, then reads Unlock; a locked frame takes no photo from the tray and no swap until unlocked', async ({
    page,
  }) => {
    await openDesign(page, true)
    await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-z'] })
    const lockRow = async (name: 'Lock' | 'Unlock') => {
      await frameBox(page, 'A').click({ button: 'right' })
      const row = page.getByRole('menuitem', { name: new RegExp(`^${name}`) })
      await expect(row).toBeVisible()
      return row
    }
    await (await lockRow('Lock')).click()
    expect((await frameOf(page, 'A')).locked).toBe(true)
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    await expect(await lockRow('Unlock')).toBeVisible()
    await page.keyboard.press('Escape')

    // Arrange: a tile carried onto A and B's photo carried onto A change nothing
    await modeSide(page, 'Arrange').click()
    await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
    const before = (await framesNow(page)).map((f) => [f.id, f.assetId])
    await placeFromTray(page, 'e2e-z', 'A')
    await carry(
      page,
      await frameMiddle(page, 1, 'B'),
      await frameMiddle(page, 1, 'A'),
    )
    expect((await framesNow(page)).map((f) => [f.id, f.assetId])).toEqual(
      before,
    )

    // unlocked (the menu again): the tile fills A
    await modeSide(page, 'Design').click()
    await expect(designTable(page)).toBeVisible()
    await (await lockRow('Unlock')).click()
    expect((await frameOf(page, 'A')).locked).not.toBe(true)
    await modeSide(page, 'Arrange').click()
    await placeFromTray(page, 'e2e-z', 'A')
    await expect
      .poll(async () => (await frameOf(page, 'A')).assetId)
      .toBe('e2e-z')
    // and the same carry of B onto A now swaps them (the refused swap above was a live gesture)
    const b = (await frameOf(page, 'B')).assetId
    await carry(
      page,
      await frameMiddle(page, 1, 'B'),
      await frameMiddle(page, 1, 'A'),
    )
    await expect.poll(async () => (await frameOf(page, 'A')).assetId).toBe(b)
    expect((await frameOf(page, 'B')).assetId).toBe('e2e-z')
  })

  test("M334 the lock sentence leaves with the kit's fade: whole for 2.5 s, `is-out` for 240 ms, then gone; a new sentence during the fade replaces it at once, whole", async ({
    page,
  }) => {
    // the e2e default is reduced motion; the fade needs motion on (reduced motion is the case's last leg)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openDesign(page)
    await clickFrame(page, 'A')
    await page.keyboard.press('Control+l')
    expect((await frameOf(page, 'A')).locked).toBe(true)
    await expect(status(page)).toHaveCount(0)
    // the autosave of the lock lands during the sentence and leaves it (a flashed sentence outlasts a save);
    // when the line came, when it began to fade, how far it had faded 120 ms on, when it went; at most one line
    await page.evaluate(() => {
      const w = window as unknown as FadeWindow
      const fade: FadeProbe = { most: 0 }
      w.__fade = fade
      let fading = false
      new MutationObserver(() => {
        const lines = document.querySelectorAll('.pk-table-status')
        const t = performance.now()
        fade.most = Math.max(fade.most, lines.length)
        if (lines.length > 0) fade.on ??= t
        const out = document.querySelector('.pk-table-status.is-out')
        // a whole line straight after a fading one, no gap between them
        if (fading && lines.length === 1 && out === null) fade.replaced = true
        fading = out !== null
        if (out !== null && fade.out === undefined) {
          fade.out = t
          setTimeout(() => {
            fade.opacity = Number(getComputedStyle(out).opacity)
          }, 120)
        }
        if (lines.length === 0 && fade.on !== undefined) fade.off ??= t
      }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      })
    })
    const from = middle(await rect(frameBox(page, 'A')))
    await drag(page, from, 80, 30)
    await page.mouse.up()
    await expect(status(page)).toHaveText(
      'This frame is locked. Ctrl L unlocks it',
    )
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })
    const fade = await page.evaluate(
      () => (window as unknown as FadeWindow).__fade,
    )
    const { on = NaN, out = NaN, off = NaN } = fade ?? {}
    // NaN (never seen) fails every bound
    expect(
      out - on,
      `whole for ${String(out - on)} ms, ${JSON.stringify(fade)}`,
    ).toBeGreaterThanOrEqual(2450)
    expect(out - on).toBeLessThanOrEqual(2700)
    expect(off - out, `fading for ${String(off - out)} ms`).toBeGreaterThan(200)
    expect(off - out).toBeLessThanOrEqual(450)
    expect(fade?.opacity, 'faded on the way out').toBeLessThan(1)
    expect(fade?.most).toBe(1)

    // a second sentence during the fade (an arrow on the locked frame): the old line goes, the new one stands whole
    await drag(page, from, 80, 30)
    await page.mouse.up()
    await expect(status(page)).toHaveCount(1)
    // the fade lasts 240 ms: wait for it in the page, frame by frame, and mark the fading line
    await page.waitForFunction(
      () => {
        const out = document.querySelector('.pk-table-status.is-out')
        out?.setAttribute('data-old', '')
        return out !== null
      },
      undefined,
      { timeout: 6000 },
    )
    await page.keyboard.press('ArrowRight')
    await expect(status(page)).toHaveCount(1)
    expect(
      await page.evaluate(
        () => (window as unknown as FadeWindow).__fade?.replaced,
      ),
      'the new line came while the old one faded',
    ).toBe(true)
    await expect(page.locator('.pk-table-status[data-old]')).toHaveCount(0)
    await expect(status(page)).not.toHaveClass(/is-out/)
    await expect(status(page)).toHaveText(
      'This frame is locked. Ctrl L unlocks it',
    )
    // painted whole (once its 120 ms coming-in ends): dark ink across its middle row
    const b = await rect(status(page))
    const row = Array.from({ length: Math.floor(b.width) - 24 }, (_, i) => ({
      x: 12 + i,
      y: b.height / 2,
    }))
    await expect(async () => {
      const ink = await pixelsAt(status(page), row)
      expect(Math.min(...ink.map((c) => c[0] ?? 255))).toBeLessThan(160)
    }).toPass({ timeout: 2000 })
    expect(
      await page.evaluate(() => (window as unknown as FadeWindow).__fade?.most),
    ).toBe(1)
    expect((await frameOf(page, 'A')).rect).toEqual(OWN.A)
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })

    // reduced motion: whole for 2.5 s, then gone with no fade
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => {
      const fade = (window as unknown as FadeWindow).__fade
      if (fade === undefined) return
      delete fade.on
      delete fade.out
      delete fade.off
    })
    await drag(page, from, 80, 30)
    await page.mouse.up()
    await expect(status(page)).toHaveCount(1)
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })
    const still = await page.evaluate(
      () => (window as unknown as FadeWindow).__fade,
    )
    expect(still?.out, 'no fade under reduced motion').toBeUndefined()
    const stood = (still?.off ?? NaN) - (still?.on ?? NaN)
    expect(stood, `stood ${String(stood)} ms`).toBeGreaterThanOrEqual(2450)
    expect(stood).toBeLessThanOrEqual(2700)
  })

  test('the kit\'s toasts: Del → "Frame deleted", three → "3 frames deleted", one step each, Undo brings them back', async ({
    page,
  }) => {
    await openKit(page, 'frame-context-menu', 'Frame deleted')
    const kitOne = (await toast(page).first().textContent()) ?? ''
    await openKit(page, 'frame-context-menu', 'Three frames deleted')
    const kitThree = (await toast(page).first().textContent()) ?? ''
    const kitToast = await rect(toast(page).first())

    await openDesign(page, true)
    const before = await idsNow(page)
    await clickFrame(page, 'A')
    await page.keyboard.press('Delete')
    expect(await idsNow(page)).not.toContain('A')
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText(
      'Frame deleted. Its photo is back in the tray',
    )
    expect(kitOne).toContain('Frame deleted. Its photo is back in the tray')
    // painted where it stands: the toast is the top element at its middle
    const box = await rect(toast(page))
    const top = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('.pk-toast') !== null,
      middle(box),
    )
    expect(top).toBe(true)
    expect(Math.abs(box.height - kitToast.height)).toBeLessThanOrEqual(0.5)
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    expect(await idsNow(page)).toEqual(before)

    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await clickFrame(page, 'C', true)
    await page.keyboard.press('Delete')
    expect(await idsNow(page)).toEqual([])
    await expect(toast(page).last()).toContainText(
      '3 frames deleted. Their 3 photos are back in the tray',
    )
    expect(kitThree).toMatch(/^3 frames deleted\. Their/)
    await page.keyboard.press('Control+z')
    expect(await idsNow(page)).toEqual(before)
  })

  test('the clipboard keys: Ctrl C V pastes a picked copy, Ctrl X cuts, Ctrl D duplicates, each one step', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await idsNow(page)
    await clickFrame(page, 'A')
    await page.keyboard.press('Control+c')
    await page.keyboard.press('Control+v')
    const pasted = (await idsNow(page)).filter((id) => !before.includes(id))
    expect(pasted).toHaveLength(1)
    await expect(frameBox(page, need(pasted[0]))).toHaveAttribute(
      'data-selected',
    )
    await page.keyboard.press('Control+z')
    expect(await idsNow(page)).toEqual(before)

    await clickFrame(page, 'B')
    await page.keyboard.press('Control+x')
    expect(await idsNow(page)).not.toContain('B')
    await page.keyboard.press('Control+v')
    expect(await idsNow(page)).toHaveLength(before.length)

    await clickFrame(page, 'C')
    await page.keyboard.press('Control+d')
    const now = await framesNow(page)
    expect(now).toHaveLength(before.length + 1)
    const dup = need(now.at(-1))
    expect(dup.rect.x).toBeCloseTo(OWN.C.x + 5, 1)
    expect(dup.rect.y).toBeCloseTo(OWN.C.y + 5, 1)
    expect((await frameOf(page, 'C')).rect).toEqual(OWN.C)
  })

  test("M340 Ctrl C says the kit's `<b>1 frame</b> copied` / `<b>2 frames</b> copied`, whole for 2.5 s, then the fade", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openDesign(page)
    await clickFrame(page, 'A')
    // when the line came and when it was last seen (the fade's end)
    await page.evaluate(() => {
      const w = window as unknown as FadeWindow
      const fade: FadeProbe = { most: 0 }
      w.__fade = fade
      new MutationObserver(() => {
        const lines = document.querySelectorAll('.pk-table-status')
        const t = performance.now()
        fade.most = Math.max(fade.most, lines.length)
        if (lines.length > 0) fade.on ??= t
        if (document.querySelector('.pk-table-status.is-out') !== null)
          fade.out ??= t
        if (lines.length === 0 && fade.on !== undefined) fade.off ??= t
      }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      })
    })
    await page.keyboard.press('Control+c')
    await expect(status(page)).toHaveText('1 frame copied')
    await expect(status(page).locator('b')).toHaveText('1 frame')
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })
    const fade = await page.evaluate(
      () => (window as unknown as FadeWindow).__fade,
    )
    const { on = NaN, out = NaN, off = NaN } = fade ?? {}
    expect(out - on, `whole for ${String(out - on)} ms`).toBeGreaterThanOrEqual(
      2450,
    )
    expect(off - on, `last seen at ${String(off - on)} ms`).toBeGreaterThan(
      2500,
    )
    expect(off - on).toBeLessThanOrEqual(2950)
    expect(fade?.most).toBe(1)

    await clickFrame(page, 'B', true)
    await expect(frameBox(page, 'B')).toHaveAttribute('data-selected')
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')
    await page.keyboard.press('Control+c')
    await expect(status(page)).toHaveText('2 frames copied')
    await expect(status(page).locator('b')).toHaveText('2 frames')
  })

  test("M345 a gesture's sentence let go leaves with the kit's fade: guide on the page, guide back on its ruler, turn, Frame tool; a new sentence during the fade stands at once; reduced motion: gone at once", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    await expect(topRuler(page)).toBeVisible()
    expectFade(await letGoGuide(page, false), GUIDE_WORDS, 'guide on the page')
    expectFade(
      await letGoGuide(page, true),
      GUIDE_WORDS,
      'guide back on its ruler',
    )

    // the turn of a picked frame
    await clickFrame(page, 'C')
    await holdTurn(page, 'C', 'se', 6.3)
    await expect(status(page)).toHaveText('Angle 6°')
    await watchRelease(page)
    await page.mouse.up()
    expectFade(await releaseProbe(page), /^Angle 6°$/, 'turn')

    // the Frame tool
    await page.keyboard.press('f')
    const a = await atMm(page, 40, 140)
    const b = await atMm(page, 100, 185)
    await drag(page, a, b.x - a.x, b.y - a.y)
    const drawWords = /^New frame \d+(\.\d)? × \d+(\.\d)? mm$/
    await expect(status(page)).toHaveText(drawWords)
    await watchRelease(page)
    await page.mouse.up()
    expectFade(await releaseProbe(page), drawWords, 'Frame tool')

    // a new sentence during the fade (Ctrl C on the turned frame): the old line goes, the new one stands whole
    await clickFrame(page, 'C')
    await holdTurn(page, 'C', 'se', 6.3)
    await expect(status(page)).toHaveText('Angle 12°')
    await watchRelease(page)
    await page.mouse.up()
    // the fade has painted a frame (the probe sampled it): `is-out` is set in the pointerup's own task, so a
    // check of the class alone can let Ctrl C in before the release's first frame, and no frame of the fade is seen
    await page.waitForFunction(
      () =>
        (window as unknown as ReleaseWindow).__release?.samples.some(
          (s) => s.out && s.text === 'Angle 12°',
        ) === true,
      undefined,
      { timeout: 2000 },
    )
    await page.keyboard.press('Control+c')
    const swap = (await releaseProbe(page)).samples
    const first = swap.findIndex((s) => s.text === '1 frame copied')
    expect(first, JSON.stringify(swap.slice(0, 12))).toBeGreaterThan(0)
    expect(swap[first - 1]).toMatchObject({ text: 'Angle 12°', out: true })
    for (const s of swap.slice(first)) {
      expect(s).toMatchObject({ lines: 1, text: '1 frame copied', out: false })
    }
    expect(Math.max(...swap.map((s) => s.lines))).toBe(1)
    // painted whole (once its coming-in ends): dark ink across its middle row
    const line = await rect(status(page))
    const row = Array.from({ length: Math.floor(line.width) - 24 }, (_, i) => ({
      x: 12 + i,
      y: line.height / 2,
    }))
    await expect(async () => {
      const ink = await pixelsAt(status(page), row)
      expect(Math.min(...ink.map((c) => c[0] ?? 255))).toBeLessThan(160)
    }).toPass({ timeout: 2000 })
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })

    // 880 × 768: a guide's sentence fades the same
    await page.setViewportSize({ width: 880, height: 768 })
    await expect(topRuler(page)).toBeVisible()
    expectFade(
      await letGoGuide(page, false),
      GUIDE_WORDS,
      'guide on the page at 880 × 768',
    )

    // reduced motion: gone in the release's first frame, no `is-out`
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const still = await letGoGuide(page, false)
    expect(
      still.samples.filter((s) => s.lines > 0),
      'no line after the release under reduced motion',
    ).toEqual([])
  })

  test('the order keys: Ctrl ] Ctrl [ step a frame, Shift Ctrl ] [ send it to the front and the back', async ({
    page,
  }) => {
    await openDesign(page)
    expect(await stack(page)).toEqual(['A', 'B', 'C'])
    await clickFrame(page, 'A')
    await page.keyboard.press('Control+BracketRight')
    expect(await stack(page)).toEqual(['B', 'A', 'C'])
    await page.keyboard.press('Control+Shift+BracketRight')
    expect(await stack(page)).toEqual(['B', 'C', 'A'])
    await page.keyboard.press('Control+BracketLeft')
    expect(await stack(page)).toEqual(['B', 'A', 'C'])
    await page.keyboard.press('Control+Shift+BracketLeft')
    expect(await stack(page)).toEqual(['A', 'B', 'C'])
    await page.keyboard.press('Control+z')
    expect(await stack(page)).toEqual(['B', 'A', 'C'])
  })
})
