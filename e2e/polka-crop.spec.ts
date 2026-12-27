import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { restingAll } from './fixtures/restingBoxes'

// Designer Spec rd-prod-w2 §9 P14 (polka-crop): a picked photo in Arrange is at once movable, zoomable (the bar, a
// wheel over it) and sizable by its corners; no Crop mode. C1 pick: ring, line, corners and the pale photo with
// the kit's values (`PhotoInFrame.css`, `PhotoExtent.css`: ring 2 px ink, line 1 px ink, corners 9 × 9 round on
// the surface with 1.5 px ink, pale 30 %), painted; C2 the pale photo and the frame's photo: one picture, edges
// within 0.01 px at 100 %, 140 %, 400 %; C3 a drag is one step `Crop photo`, Ctrl Z restores and keeps the pick;
// C4 a corner drag changes zoom, the bar shows it rounded; C5 a photo with no slack does not move; C6
// `e2e/crop-in-frame.spec.ts`'s behaviours without the mode.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
/** The test book's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }
const INK = [18, 19, 17]
const SURFACE = [250, 251, 248]
/** The pick's marks at rest: the same rects for 6 frames and 100 ms. */
const PICKED_STILL = { frames: 6, quietMs: 100, capMs: 8000 }

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Crop {
  zoom: number
  center: { x: number; y: number }
}

interface Frame {
  id: string
  kind?: string
  rect: Box
  crop?: Crop
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaSpread?: unknown
  __photobooksProject?: {
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: Frame[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

async function spreadId(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.id ?? '',
  )
}

/** The photo frames of pages 2–3. */
function frames(page: Page): Promise<Frame[]> {
  return page.evaluate(() =>
    (
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      []
    ).filter((f) => f.kind !== 'text'),
  )
}

async function cropOf(page: Page, id: string): Promise<Crop> {
  const f = (await frames(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f.crop ?? { zoom: 1, center: { x: 0.5, y: 0.5 } }
}

async function ready(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        const w = window as unknown as TestWindow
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
}

async function openPages23(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** The painter fixture's book: photos with pixels (the test library's stand-ins have none). */
const PAINTER = '/?fixture=painter&spreads=13'

/** The book's gallery. */
function gallery(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      (
        window.__photobooksProject as unknown as
          | { getBookStoreSnapshot: () => { book: { gallery: string[] } } }
          | undefined
      )?.getBookStoreSnapshot().book.gallery ?? [],
  )
}

/** The book's first gallery photo. */
async function photoId(page: Page): Promise<string> {
  const [first] = await gallery(page)
  if (first === undefined) throw new Error('no photo')
  return first
}

/** `PAINTER` (`library`: `/?testLibrary`, a saved book whose photo has no pixels) with pages 2–3 open,
 *  their frames gone: the first photo in a wide frame (`e2e-wide`, 200 × 80 mm) on page 2. */
async function openSpread(
  page: Page,
  size: { width: number; height: number },
  library = false,
) {
  await page.setViewportSize(size)
  if (library) {
    await page.goto('/?testLibrary')
    await ready(page)
    await dispatch(page, { type: 'setPageCount', pages: 20 })
    await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a'] })
  } else {
    await page.goto(PAINTER)
    await expect(page.locator('header.pk-topbar')).toBeVisible()
    await expect
      .poll(async () => (await gallery(page)).length)
      .toBeGreaterThan(0)
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as TestWindow).__polkaFrame !== undefined,
        ),
      )
      .toBe(true)
  }
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  const id = await spreadId(page)
  const all = await page.evaluate(
    () =>
      (window as unknown as TestWindow).__photobooksProject
        ?.getBookStoreSnapshot()
        .book.spreads[1]?.frames.map((f) => f.id) ?? [],
  )
  await dispatch(page, { type: 'removeFrames', spreadId: id, frameIds: all })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: id,
    id: 'e2e-wide',
    rect: { x: 40, y: 60, width: 200, height: 80 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId: id,
    frameId: 'e2e-wide',
    assetId: await photoId(page),
  })
  await page.evaluate(() => document.fonts.ready)
  await openPages23(page)
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

/** A frame on the screen: its box (mm of the spread) on the paper's rect. */
async function frameBox(page: Page, id: string): Promise<Box> {
  const f = (await frames(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  const p = await rect(page.locator('.pk-ontable .pk-spread'))
  return {
    x: p.x + (f.rect.x / SPREAD_MM.width) * p.width,
    y: p.y + (f.rect.y / SPREAD_MM.height) * p.height,
    width: (f.rect.width / SPREAD_MM.width) * p.width,
    height: (f.rect.height / SPREAD_MM.height) * p.height,
  }
}

const ring = (page: Page) => page.locator('.po-crop-ring')
const line = (page: Page) => page.locator('.po-crop-line')
const pale = (page: Page) => page.locator('.po-crop-pale .po-paper-photo-image')

interface Drawn extends Box {
  /** `currentSrc` of an image, else `''`. */
  src: string
  /** An image whose picture has loaded (`complete` with pixels). */
  loaded: boolean
}

/** The pale photo, the frame's own photo and the extent's line, read in one task (one painted state); `null`
 *  for one not drawn, or not once. */
function oneRead(
  page: Page,
): Promise<{ pale: Drawn | null; own: Drawn | null; line: Drawn | null }> {
  return page.evaluate(() => {
    const read = (sel: string): Drawn | null => {
      const all = document.querySelectorAll(sel)
      const e = all[0]
      if (all.length !== 1 || e === undefined) return null
      const r = e.getBoundingClientRect()
      const img = e instanceof HTMLImageElement ? e : null
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        src: img?.currentSrc ?? '',
        loaded: img !== null && img.complete && img.naturalWidth > 0,
      }
    }
    return {
      pale: read('.po-crop-pale .po-paper-photo-image'),
      own: read(
        '.po-paper-print [data-frame-id="e2e-wide"] img.spread-frame-image',
      ),
      line: read('.po-crop-line'),
    }
  })
}
function drawn(d: Drawn | null): Drawn {
  if (d === null) throw new Error('not drawn')
  return d
}
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const barZoom = (page: Page) => photoBar(page).locator('.pk-pbar-zoom')

/** The bar's Zoom words for a crop zoom: whole per cent, on the kit slider's step of 5 (`PhotoBar` `STEP`). */
const barWord = (zoom: number) =>
  `${String(Math.round((zoom * 100) / 5) * 5)} %`

async function pick(page: Page, id: string) {
  const b = await frameBox(page, id)
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await expect(page.locator('.po-spread')).toHaveAttribute('data-picked', id)
  await expect(ring(page)).toBeVisible()
}

async function setZoom(page: Page, id: string, zoom: number) {
  await dispatch(page, {
    type: 'setCrop',
    spreadId: await spreadId(page),
    frameId: id,
    crop: { zoom, center: { x: 0.5, y: 0.5 } },
  })
  await expect.poll(async () => (await cropOf(page, id)).zoom).toBe(zoom)
}

/** A press at `from`, moved by `by` in `steps`, let go. */
async function drag(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
  steps = 8,
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps })
  await page.mouse.up()
}

/** The step Undo names in its tooltip (React Aria shows it after a pointer move, nothing focused). */
async function undoName(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(2, 400)
  const undo = await rect(
    page.locator('header.pk-topbar button[aria-label="Undo"]'),
  )
  await page.mouse.move(undo.x + undo.width / 2, undo.y + undo.height / 2, {
    steps: 2,
  })
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const text = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 400)
  return text
}

/** The four edges of two boxes, apart. */
function edgesApart(a: Box, b: Box): number {
  return Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.x + a.width - (b.x + b.width)),
    Math.abs(a.y + a.height - (b.y + b.height)),
  )
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`C1 pick: the ring, the extent's line and corners, the pale photo with the kit's values, painted (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await expect(ring(page)).toHaveCount(0)
    await setZoom(page, 'e2e-wide', 1.6)
    await pick(page, 'e2e-wide')
    // the pixels below are read at points measured once: the table, the ring, the line and its corners at rest
    // first, or a late move puts a point off the dot it samples
    await restingAll(
      [
        page.locator('.pk-table'),
        ring(page),
        line(page),
        page.locator('.po-crop-corner'),
      ],
      PICKED_STILL,
    )
    const frame = await frameBox(page, 'e2e-wide')
    expect(edgesApart(await rect(ring(page)), frame)).toBeLessThan(0.5)

    const looks = await page.evaluate(() => {
      const css = (sel: string) => {
        const el = document.querySelector(sel)
        if (el === null) throw new Error(sel)
        return getComputedStyle(el)
      }
      const corner = css('.po-crop-corner')
      return {
        ring: css('.po-crop-ring').boxShadow,
        line: css('.po-crop-line').boxShadow,
        corner: {
          width: corner.width,
          height: corner.height,
          radius: corner.borderRadius,
          shadow: corner.boxShadow,
        },
        pale: css('.po-crop-pale .po-paper-photo').opacity,
      }
    })
    expect(looks.ring).toBe('rgb(18, 19, 17) 0px 0px 0px 2px')
    expect(looks.line).toBe('rgb(18, 19, 17) 0px 0px 0px 1px')
    expect(looks.corner).toEqual({
      width: '9px',
      height: '9px',
      radius: '50%',
      shadow: 'rgb(18, 19, 17) 0px 0px 0px 1.5px',
    })
    expect(looks.pale).toBe('0.3')

    // the line stands on the whole photo (wider than the frame at 160 %); a corner on each of its corners
    const extent = await rect(line(page))
    expect(extent.width).toBeGreaterThan(frame.width * 1.5)
    const corners = page.locator('.po-crop-corner')
    await expect(corners).toHaveCount(4)
    for (const [i, want] of [
      [0, { x: extent.x, y: extent.y }],
      [1, { x: extent.x + extent.width, y: extent.y }],
      [2, { x: extent.x + extent.width, y: extent.y + extent.height }],
      [3, { x: extent.x, y: extent.y + extent.height }],
    ] as const) {
      const c = await rect(corners.nth(i))
      expect(Math.abs(c.x + c.width / 2 - want.x)).toBeLessThan(0.6)
      expect(Math.abs(c.y + c.height / 2 - want.y)).toBeLessThan(0.6)
    }

    // painted: the ring's ink just outside the frame's left edge, a corner's surface at its middle, the pale
    // photo under a point of the extent past the frame (topmost there: the ring's press box)
    const table = page.locator('.pk-table')
    const t = await rect(table)
    const right = {
      x: Math.round(extent.x + extent.width - 20 - t.x),
      y: Math.round(frame.y + frame.height / 2 - t.y),
    }
    const [ink] = await pixelsAt(table, [
      { x: Math.round(frame.x - 1 - t.x), y: Math.round(right.y + 13) },
    ])
    expect(ink?.slice(0, 3)).toEqual(INK)
    // At 160 % the extent's corners run past the view or under the table's floating chrome (the spread bar, z 6,
    // over the bottom-right one at 1440 × 900): what paints there is the bar's (its layouts' icons), not the
    // dot's. Read the dot with that chrome hidden for the one shot.
    const chrome = await page.addStyleTag({
      content: '.pk-spreadbar, .pk-topbar { visibility: hidden !important }',
    })
    const [dot] = await pixelsAt(table, [
      {
        x: Math.round(extent.x + extent.width - t.x),
        y: Math.round(extent.y + extent.height - t.y),
      },
    ])
    await chrome.evaluate((el) => {
      el.parentNode?.removeChild(el)
    })
    for (const [i, v] of SURFACE.entries())
      expect(Math.abs((dot?.[i] ?? 0) - v)).toBeLessThanOrEqual(2)
    const [stack, painted] = await page.evaluate(
      ([x, y]) => {
        const names = () =>
          document
            .elementsFromPoint(x, y)
            .map((e) => (typeof e.className === 'string' ? e.className : ''))
        const hits = names()
        // the pale layers take no pointer: hit-test them too
        const css = document.head.appendChild(document.createElement('style'))
        css.textContent = '* { pointer-events: auto !important }'
        const all = names()
        css.remove()
        return [hits, all]
      },
      [t.x + right.x, t.y + right.y] as const,
    )
    expect(stack[0]).toBe('po-crop-at')
    expect(painted).toContain('po-paper-photo-image')
    // the pale photo past the frame is not the table's ground there
    const [past] = await pixelsAt(table, [right])
    const [ground] = await pixelsAt(table, [{ x: 4, y: right.y }])
    expect(past).not.toEqual(ground)
  })

  test(`C2 the pale photo and the frame's photo: one picture, edges within 0.01 px at 100, 140, 400 % (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await pick(page, 'e2e-wide')
    for (const zoom of [1, 1.4, 4]) {
      await setZoom(page, 'e2e-wide', zoom)
      await expect(barZoom(page)).toContainText(barWord(zoom))
      await expect.poll(() => pale(page).count()).toBe(1)
      // the pale photo, the frame's photo and the line in one read: the tier's picture lands on both photos in
      // one render (the frame's first), so two reads can straddle it; read again until the frame's photo is the
      // loaded blob and the pale one shows the same
      let both = await oneRead(page)
      await expect
        .poll(async () => {
          both = await oneRead(page)
          const { pale: a, own: b } = both
          return (
            b?.loaded === true && b.src.startsWith('blob:') && a?.src === b.src
          )
        })
        .toBe(true)
      const [a, b, l] = [drawn(both.pale), drawn(both.own), drawn(both.line)]
      expect(a.src).toBe(b.src)
      expect(edgesApart(a, b)).toBeLessThanOrEqual(0.01)
      expect(edgesApart(l, a)).toBeLessThanOrEqual(0.01)
    }
  })

  test(`C3 a drag is one step Crop photo; Ctrl Z restores it and keeps the photo picked (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await setZoom(page, 'e2e-wide', 2)
    await pick(page, 'e2e-wide')
    const before = await cropOf(page, 'e2e-wide')
    const b = await frameBox(page, 'e2e-wide')
    await drag(
      page,
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      {
        x: 30,
        y: 12,
      },
    )
    const after = await cropOf(page, 'e2e-wide')
    expect(after.center.x).toBeLessThan(before.center.x)
    expect(after.center.y).toBeLessThan(before.center.y)
    expect(after.zoom).toBe(2)
    expect(await undoName(page)).toMatch(/^Undo Crop photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).center)
      .toEqual(before.center)
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      'e2e-wide',
    )
    await expect(ring(page)).toBeVisible()
  })

  test(`C4 a corner drag changes the zoom, the bar shows it rounded; one step (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await setZoom(page, 'e2e-wide', 1.2)
    await pick(page, 'e2e-wide')
    const c = await rect(page.locator('.po-crop-hit[data-photo-corner="se"]'))
    await drag(
      page,
      { x: c.x + c.width / 2, y: c.y + c.height / 2 },
      { x: 60, y: 45 },
    )
    const { zoom } = await cropOf(page, 'e2e-wide')
    expect(zoom).toBeGreaterThan(1.25)
    expect(Math.round(zoom * 100)).not.toBe(zoom * 100)
    await expect(barZoom(page)).toContainText(barWord(zoom))
    expect(await undoName(page)).toMatch(/^Undo Crop photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).zoom)
      .toBe(1.2)
  })

  test(`C5 a photo with no slack does not move; no step (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    // at 100 % the photo covers the frame: across one axis its line stands on the ring's edges, no slack there
    await pick(page, 'e2e-wide')
    const e = await rect(line(page))
    const r = await rect(ring(page))
    const across = Math.abs(e.width - r.width) < 0.5
    expect(across || Math.abs(e.height - r.height) < 0.5).toBe(true)
    const before = await cropOf(page, 'e2e-wide')
    const undoBefore = await undoName(page)
    const mid = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    // along the axis with no slack: nothing moves, no step
    await drag(page, mid, across ? { x: 40, y: 0 } : { x: 0, y: 25 })
    expect(await cropOf(page, 'e2e-wide')).toEqual(before)
    expect(await undoName(page)).toBe(undoBefore)
    expect(edgesApart(await rect(line(page)), e)).toBeLessThan(0.01)
    // the other axis has slack: it moves
    await drag(page, mid, across ? { x: 0, y: 25 } : { x: 40, y: 0 })
    expect(await cropOf(page, 'e2e-wide')).not.toEqual(before)
    expect(await undoName(page)).toMatch(/^Undo Crop photo/)
  })

  test(`C6 no crop chrome until a photo is picked; Esc lets it go, a click on the pale photo keeps it (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await expect(ring(page)).toHaveCount(0)
    await setZoom(page, 'e2e-wide', 1.6)
    await pick(page, 'e2e-wide')
    const e = await rect(line(page))
    const f = await frameBox(page, 'e2e-wide')
    // the pale photo past the frame's right edge
    await page.mouse.click(
      (f.x + f.width + e.x + e.width) / 2,
      f.y + f.height / 2,
    )
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      'e2e-wide',
    )
    await page.keyboard.press('Escape')
    await expect(page.locator('.po-spread')).not.toHaveAttribute(
      'data-picked',
      /.+/,
    )
    await expect(ring(page)).toHaveCount(0)
    await expect(page.locator('.po-crop-pale')).toHaveCount(0)
  })

  test(`C6 the wheel over the photo zooms it, a drag pans it, the bar's double click returns it to 100 % (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await pick(page, 'e2e-wide')
    const b = await frameBox(page, 'e2e-wide')
    const mid = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    await page.mouse.move(mid.x, mid.y)
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await page.mouse.wheel(0, -100)
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).zoom)
      .toBe(1.1)
    await page.mouse.wheel(0, -100)
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).zoom)
      .toBe(1.21)
    await expect(barZoom(page)).toContainText(barWord(1.21))
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
    // a run of wheel turns is one step
    expect(await undoName(page)).toMatch(/^Undo Crop photo/)
    const before = await cropOf(page, 'e2e-wide')
    await drag(page, mid, { x: -20, y: 6 })
    const panned = await cropOf(page, 'e2e-wide')
    expect(panned.center.x).toBeGreaterThan(before.center.x)
    expect(panned.zoom).toBe(1.21)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).center)
      .toEqual(before.center)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await cropOf(page, 'e2e-wide')).zoom).toBe(1)
    await page.mouse.wheel(0, -300)
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).zoom)
      .toBeGreaterThan(1.2)
    await barZoom(page).dblclick()
    await expect.poll(async () => (await cropOf(page, 'e2e-wide')).zoom).toBe(1)
  })

  test(`C6 reload keeps the crop; a photo on its way pans too (${at})`, async ({
    page,
  }) => {
    // the saved test library (the painter fixture is not kept): its photo has no pixels, the drag still pans
    await openSpread(page, size, true)
    await setZoom(page, 'e2e-wide', 1.5)
    await pick(page, 'e2e-wide')
    const b = await frameBox(page, 'e2e-wide')
    await drag(
      page,
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      {
        x: 25,
        y: -10,
      },
    )
    const moved = await cropOf(page, 'e2e-wide')
    expect(moved.center).not.toEqual({ x: 0.5, y: 0.5 })
    // the save is the autosave's: reload until the book read back holds the crop
    await expect(async () => {
      await page.reload()
      await ready(page)
      expect(await cropOf(page, 'e2e-wide')).toEqual(moved)
    }).toPass({ timeout: 20_000 })
    await openPages23(page)
    await pick(page, 'e2e-wide')
    await expect(barZoom(page)).toContainText('150 %')
  })

  test(`C6 a long pan (5 s of moves) is one step and the photo follows to the last move (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await setZoom(page, 'e2e-wide', 3)
    await pick(page, 'e2e-wide')
    const b = await frameBox(page, 'e2e-wide')
    const mid = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    const started = Date.now()
    for (let i = 1; Date.now() - started < 5000; i++)
      await page.mouse.move(
        mid.x + 30 * Math.sin(i / 8),
        mid.y + 10 * Math.cos(i / 8),
      )
    await page.mouse.move(mid.x + 20, mid.y)
    await page.mouse.up()
    const last = await cropOf(page, 'e2e-wide')
    expect(last.center.x).toBeLessThan(0.5)
    expect(await undoName(page)).toMatch(/^Undo Crop photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await cropOf(page, 'e2e-wide')).center)
      .toEqual({ x: 0.5, y: 0.5 })
  })
}
