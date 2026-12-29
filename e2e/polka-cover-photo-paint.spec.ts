// old-code-guard: the product is unchanged; the spec's watch is synchronised for Chromium 161 under page routing
import type { Locator, Page, Route } from '@playwright/test'
import { SAMPLE_FULL_WIDTH } from '../src/polka/sample/sampleSource'
import { photoOf, photoSrc } from '../uikit/src/sample/photos'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { SAMPLE_ORIGIN, standInFor } from './fixtures/samplePhotos'

// M309 (item design-r103-cover-photo, Designer parity rd-prod-w5 p2): a photo dropped on the cover or an endpaper
// is drawn everywhere it shows. The sample's assets have no file identity, so no DerivedCache key: the front, the
// endpaper sheet, the bar's design thumbs and the whole book's cover cell draw the tray's thumb of it, as the tray
// tiles and the whole book's endpaper cells do. The host is routed to the stand-ins (`samplePhotos.ts`: each file
// the photo's `dominant`, `#111111` in the top-left eighth).
// M321 (item design-r109-cover-photo-sharp, parity rd-prod-w5 p3): the 640 px thumb then gives way, in place, to a
// sharp tier (2560) made from the sample's full file, at least as wide as the place in device pixels.

const SIZE = { width: 1440, height: 900 }
/** Screenshot colour vs the stand-in's palette colour, per channel. */
const TOLERANCE = 8
/** The Designer's bound: each place paints the photo within 2 s of the drop. */
const PAINTED_MS = 2000

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => { surface: string }
    getBookStoreSnapshot: () => {
      book: {
        gallery: string[]
        cover: { front: { assetId?: string } }
        endpapers: Record<'front' | 'back', { assetId?: string }>
      }
    }
    dispatchBookOpForTests: (op: Record<string, unknown>) => void
  }
}

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `assetId`'s stand-in colour (`sample-NN` → photo `NN`). */
const dominantOf = (assetId: string): number[] =>
  rgb(photoOf(assetId.replace(/^sample-/, '')).dominant)

const near = (got: number[] | undefined, want: number[]): boolean =>
  got !== undefined &&
  want.every((v, i) => Math.abs((got[i] ?? -999) - v) <= TOLERANCE)

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

/** Answers a request to the sample host with its stand-in, else 404. */
async function answerStandIn(route: Route) {
  const png = standInFor(route.request().url())
  if (png === null) {
    await route.fulfill({ status: 404, body: '' })
    return
  }
  await route.fulfill({
    status: 200,
    contentType: 'image/png',
    headers: { 'access-control-allow-origin': '*' },
    body: png,
  })
}

async function hostStandIns(page: Page) {
  await page.route(`${SAMPLE_ORIGIN}/**`, answerStandIn)
}

const book = (page: Page) =>
  page.evaluate(() => {
    const a = (window as unknown as TestWindow).__photobooksProject
    if (!a) throw new Error('no test api')
    const b = a.getBookStoreSnapshot().book
    return {
      gallery: b.gallery,
      front: b.cover.front.assetId,
      endpapers: b.endpapers,
    }
  })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = (window as unknown as TestWindow).__photobooksProject
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const paper = (page: Page) => page.locator('.pk-endsheet-paper')
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')

/** The sample trip's book on the whole book, with endpapers and a photo front. */
async function openSample(page: Page) {
  await page.setViewportSize(SIZE)
  await hostStandIns(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        return (
          w.__photobooksProject?.getSnapshot().surface === 'editor' &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  // the sample's book is made after the editor opens: under load that takes longer than the default 5 s
  await expect(coverCell(page)).toBeVisible({ timeout: 20_000 })
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'removeCoverPhoto' })
  await page.evaluate(() => document.fonts.ready)
}

/** The first tray tile wholly in the strip, and its photo's id, once the tile draws its thumb: the thumb cache then
 *  holds it, so a place it is dropped on draws the thumb at once and the sharp tier (M321) can only follow it. Under
 *  load the tray's thumbs are still on their way when the sample opens; a drop before then races the sharp tier
 *  against the thumb's own decode and fade. */
async function tileInView(page: Page): Promise<{ tile: Locator; id: string }> {
  const found = await firstTileInView(page)
  await expect(
    found.tile.locator('img.pk-pic:not(.pk-pic-under)[data-pic="there"]'),
  ).toHaveCount(1)
  return found
}

async function firstTileInView(
  page: Page,
): Promise<{ tile: Locator; id: string }> {
  const strip = await boxOf(tray(page).locator('.pk-tray-strip'))
  for (const tile of await tray(page)
    .locator('.pk-tray-strip [data-photo]')
    .all()) {
    const b = await tile.boundingBox()
    if (
      b !== null &&
      b.width > 0 &&
      b.x >= strip.x + 40 &&
      b.x + b.width <= strip.x + strip.width - 40
    ) {
      return {
        tile,
        id: need(await tile.getAttribute('data-photo'), 'photo id'),
      }
    }
  }
  throw new Error('no tray tile in view')
}

/** Carries `tile` from the tray and drops it on `target` (a real drag, as the Designer's steps). */
async function carry(page: Page, tile: Locator, target: Locator) {
  const from = await boxOf(tile)
  const to = await boxOf(target)
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  const at = { x: to.x + to.width * 0.4, y: to.y + to.height * 0.6 }
  await page.mouse.move(at.x, from.y - 20, { steps: 4 })
  await page.mouse.move(at.x, at.y, { steps: 6 })
  await expect(target).toHaveAttribute('data-target', '')
  await page.mouse.up()
}

/** Every `img` under `scope`: its box, whether it is decoded with pixels, its opacity and `data-pic`. */
const imgsOf = (scope: Locator) =>
  scope.locator('img').evaluateAll((all) =>
    all.map((el) => {
      const img = el as HTMLImageElement
      const r = img.getBoundingClientRect()
      return {
        w: r.width,
        h: r.height,
        drawn: img.complete && img.naturalWidth > 0,
        opacity: getComputedStyle(img).opacity,
        pic: img.getAttribute('data-pic'),
      }
    }),
  )

/** Points well inside a box: off its centre and off the stand-in's dark top-left eighth. */
const inside = (w: number, h: number) => [
  { x: Math.floor(w * 0.62), y: Math.floor(h * 0.62) },
  { x: Math.floor(w * 0.8), y: Math.floor(h * 0.45) },
]

/** The picture in `box` paints the photo `id` (its stand-in's colour), not the waiting ground. */
async function expectPaint(box: Locator, id: string) {
  const want = dominantOf(id)
  await expect
    .poll(
      async () => {
        const b = await boxOf(box)
        const px = await pixelsAt(box, inside(b.width, b.height))
        return px.every((p) => near(p, want))
      },
      { timeout: PAINTED_MS },
    )
    .toBe(true)
}

/** The Designer's bound for M321: the sharp picture replaces the thumb within a few seconds of the drop. */
const SHARP_MS = 8000

interface WatchFrame {
  src: string
  opacity: string
  pic: string
  /** The `img` has a decoded picture to draw (`naturalWidth > 0`); a new element given an address another place
   *  already loaded may be noted `there` a frame before its own picture is in. */
  drawn: boolean
}

interface WatchWindow {
  __imgWatch?: { frames: WatchFrame[] }
}

/** From now on, every frame notes the first `img` under `selector`: its address, opacity, `data-pic` and whether
 *  it has a picture to draw (an absent `img` is noted with an empty address). */
async function watchImg(page: Page, selector: string) {
  await page.evaluate((sel) => {
    const watch = {
      frames: [] as WatchFrame[],
    }
    ;(window as WatchWindow).__imgWatch = watch
    const tick = () => {
      const img = document.querySelector<HTMLImageElement>(`${sel} img`)
      watch.frames.push({
        src: img?.currentSrc ?? '',
        opacity: img ? getComputedStyle(img).opacity : '',
        pic: img?.getAttribute('data-pic') ?? '',
        drawn: (img?.naturalWidth ?? 0) > 0,
      })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, selector)
}

/** Holds the sample's full file of `id` (the sharp tier's source, `SAMPLE_FULL_WIDTH`) until the returned release
 *  runs: the sharp tier cannot be made before then. Without it, a full file read and decoded while the place's thumb
 *  is still fading in makes the sharp picture the first one drawn at opacity 1, and the swap is not seen.
 *  The release answers the file with its stand-in, then takes every route of the page off: while a page
 *  routes, Chromium 161 does not draw an `<img>` given an already decoded blob address at once (it waits a frame,
 *  with no picture), which a page that does not route never sees. The sharp tier is made from the file and decoded
 *  after it arrives, so the swap happens with no route; `expectSharpNoBlink` routes the stand-ins again. */
async function holdSharp(page: Page, id: string): Promise<() => Promise<void>> {
  let open: () => void = () => undefined
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  let served: () => void = () => undefined
  const through = new Promise<void>((resolve) => {
    served = resolve
  })
  await page.route(
    photoSrc(id.replace(/^sample-/, ''), SAMPLE_FULL_WIDTH),
    async (route) => {
      await opened
      // answered here, not passed on: the routes are taken off right after
      await answerStandIn(route)
      served()
    },
  )
  return async () => {
    open()
    await through
    // the file is answered; from here no request of the page is routed
    await page.unrouteAll({ behavior: 'wait' })
  }
}

/**
 * M321: within `SHARP_MS` the `img` in `box` is drawn from a file at least as wide as its box in device pixels, and
 * from the first frame it drew a picture until then it never stepped back (no frame without the `img` or its
 * decoded picture, below opacity 1 or not `there`), so the thumb was swapped in place.
 */
async function expectSharpNoBlink(
  page: Page,
  box: Locator,
  releaseSharp: () => Promise<void>,
) {
  const img = box.locator('img')
  // the thumb first: drawn there at opacity 1, its fade over; only then may the sharp tier be made
  await expect
    .poll(() =>
      img.evaluateAll((all) =>
        all.some(
          (el) =>
            !el.classList.contains('pk-pic-under') &&
            el.getAttribute('data-pic') === 'there' &&
            getComputedStyle(el).opacity === '1',
        ),
      ),
    )
    .toBe(true)
  await releaseSharp()
  const fit = () =>
    img.evaluate((el) => {
      const i = el as HTMLImageElement
      const w = i.getBoundingClientRect().width * window.devicePixelRatio
      return { natural: i.naturalWidth, need: Math.ceil(w) }
    })
  await expect
    .poll(
      async () => {
        const f = await fit()
        return f.natural >= f.need
      },
      { timeout: SHARP_MS },
    )
    .toBe(true)
  // the swap is over: the page's later photos come from the stand-ins again (`holdSharp` took the routes off)
  await hostStandIns(page)
  const frames = await page.evaluate(
    () => (window as WatchWindow).__imgWatch?.frames ?? [],
  )
  // the first frame that draws a picture: noted there, at opacity 1, decoded
  const first = frames.findIndex(
    (f) => f.drawn && f.pic === 'there' && f.opacity === '1',
  )
  expect(first).toBeGreaterThanOrEqual(0)
  const after = frames.slice(first)
  // the picture changed address on the way (the thumb, then the sharp one)
  expect(new Set(after.map((f) => f.src)).size).toBeGreaterThan(1)
  expect(
    after.filter(
      (f) => f.src === '' || !f.drawn || f.pic !== 'there' || f.opacity !== '1',
    ),
  ).toEqual([])
}

/** One drawn picture of the size `w` × `h` (±1 px) under `scope`. */
async function expectImg(scope: Locator, w: number, h: number) {
  await expect
    .poll(async () => (await imgsOf(scope)).filter((i) => i.drawn).length, {
      timeout: PAINTED_MS,
    })
    .toBe(1)
  const [img] = await imgsOf(scope)
  expect(Math.abs(need(img, 'img').w - w)).toBeLessThanOrEqual(1)
  expect(Math.abs(need(img, 'img').h - h)).toBeLessThanOrEqual(1)
}

test('M309 a photo dropped on the front: the front, the bar’s design thumbs and the whole book’s cover cell draw it', async ({
  page,
}) => {
  await openSample(page)
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await expect(page.locator('.pk-cover-drop')).toHaveText('Drop a photo')
  const { tile, id } = await tileInView(page)
  const releaseSharp = await holdSharp(page, id)
  await watchImg(page, '.pk-coverset-face[data-face="front"]')
  await carry(page, tile, front(page))
  await expect.poll(async () => (await book(page)).front).toBe(id)
  await page.mouse.move(2, 2)

  // the front: an `img.pk-pic` across the whole front (the kit's 647 × 485 is its front's size; this front stands
  // 667 × 500 with or without a photo, a size parity outside M309), painting the photo
  const face = await boxOf(front(page))
  await expectImg(front(page), face.width, face.height)
  await expect(front(page).locator('.pk-cover-picture')).toHaveCount(0)
  await expectPaint(front(page).locator('img'), id)
  // M321: the thumb gives way to a file as wide as the front, with no blink
  await expectSharpNoBlink(page, front(page), releaseSharp)
  await expectPaint(front(page).locator('img'), id)

  // the bar's design thumbs: every one drawn, at opacity 1, none waiting
  const bar = page.locator('.pk-coverbar')
  await expect(bar.locator('img.pk-pic').first()).toBeAttached()
  await expect
    .poll(async () => {
      const all = await imgsOf(bar)
      return (
        all.length > 0 &&
        all.every((i) => i.drawn && i.opacity === '1' && i.pic !== 'wait')
      )
    })
    .toBe(true)
  await expect(bar.locator('[data-pic="wait"]')).toHaveCount(0)
  await expectPaint(bar.locator('img.pk-pic').first(), id)

  // the whole book's cover cell
  // Esc lets the dropped photo go, the next one goes back to the whole book
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(coverCell(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expectImg(coverCell(page), 133, 100)
  await expectPaint(coverCell(page).locator('img'), id)
})

test('M309 a photo dropped on an endpaper: the sheet draws it across', async ({
  page,
}) => {
  await openSample(page)
  await page.locator('.pk-fp-endpaper').first().click()
  await expect(paper(page)).toBeVisible()
  const { tile, id } = await tileInView(page)
  const releaseSharp = await holdSharp(page, id)
  await watchImg(page, '.pk-endphoto')
  await carry(page, tile, paper(page))
  await expect
    .poll(async () => (await book(page)).endpapers.front.assetId)
    .toBe(id)
  await page.mouse.move(2, 2)
  await expectImg(page.locator('.pk-endphoto'), 1384, 519)
  await expectPaint(page.locator('.pk-endphoto img'), id)
  // M321: the thumb (640 wide) gives way to a file as wide as the sheet, with no blink
  await expectSharpNoBlink(page, page.locator('.pk-endphoto'), releaseSharp)
  await expectPaint(page.locator('.pk-endphoto img'), id)
})

// M336 (item design-r119-endpaper-cell-crop, parity rd-prod-w5 p5): a whole book's endpaper cell is its sheet drawn
// small, so the photo's box over the cell is the sheet's over the sheet, to 0.001 (the kit's `EndpaperImage`:
// [0,0,1.5,1.5], [−0.5,−0.5,1.5,1.5], [−3,−3,4,4]).

const endCell = (page: Page, side: 'front' | 'back') => {
  const cells = page.locator('.pk-fp-cell[data-kind="endpaper"] .pk-fp-paper')
  return side === 'front' ? cells.first() : cells.last()
}

/** The photo's box over `place` as fractions of it, once it paints there (its stand-in's colour). */
async function photoBox(place: Locator, id: string) {
  await expectPaint(place, id)
  return place.evaluate((p) => {
    const at = p.getBoundingClientRect()
    const pic = p.querySelector('.pk-endphoto > img.pk-pic:not(.pk-pic-under)')
    if (pic === null) throw new Error('no photo')
    const box = pic.getBoundingClientRect()
    return [
      (box.left - at.left) / at.width,
      (box.top - at.top) / at.height,
      box.width / at.width,
      box.height / at.height,
    ]
  })
}

test('M336 both endpaper cells show their sheet’s crop: 150 % moved and 400 %', async ({
  page,
}) => {
  await openSample(page)
  const { id } = await tileInView(page)
  for (const side of ['front', 'back'] as const) {
    await dispatch(page, { type: 'setEndpaperPhoto', side, assetId: id })
  }
  for (const crop of [
    { zoom: 1.5, center: { x: 0.9, y: 0.9 } },
    { zoom: 4, center: { x: 0.95, y: 0.95 } },
  ]) {
    for (const side of ['front', 'back'] as const) {
      await dispatch(page, { type: 'setEndpaperCrop', side, crop })
    }
    for (const side of ['front', 'back'] as const) {
      await expect(async () => {
        await page.keyboard.press('Escape')
        await expect(coverCell(page)).toBeVisible({ timeout: 1000 })
      }).toPass()
      const cell = await photoBox(endCell(page, side), id)
      await endCell(page, side).click()
      await expect(paper(page)).toHaveAttribute('data-side', side)
      await page.mouse.move(2, 2)
      const sheet = await photoBox(paper(page), id)
      // zoomed and moved up-left on the sheet, and so in the cell
      expect(sheet[2]).toBeCloseTo(crop.zoom, 3)
      expect(sheet[0]).toBeLessThan(0)
      cell.forEach((v, i) => {
        expect(Math.abs(v - need(sheet[i], 'ratio'))).toBeLessThanOrEqual(0.001)
      })
    }
  }
})

// M346 (item design-r127-endpaper-cell-sharp, parity rd-prod-w5 p6): a zoomed endpaper cell draws the file its sheet
// draws (M321), not its 640 px thumb blown up (a landscape at 400 % was ×1.66, a portrait at 200 % ×1.25).

/** The cell's photo box equals the sheet's to 0.001 (M336), opening the sheet from the cell and coming back. */
async function expectCellIsSheet(
  page: Page,
  side: 'front' | 'back',
  id: string,
) {
  const cell = await photoBox(endCell(page, side), id)
  await endCell(page, side).click()
  await expect(paper(page)).toHaveAttribute('data-side', side)
  await page.mouse.move(2, 2)
  const sheet = await photoBox(paper(page), id)
  cell.forEach((v, i) => {
    expect(Math.abs(v - need(sheet[i], 'ratio'))).toBeLessThanOrEqual(0.001)
  })
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(coverCell(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
}

test('M346 zoomed endpaper cells draw the sheet’s sharp file, thumb first, with no empty frame', async ({
  page,
}) => {
  await openSample(page)
  await tileInView(page)
  const { gallery } = await book(page)
  const shape = (id: string) => photoOf(id.replace(/^sample-/, ''))
  const landscape = need(
    gallery.find((id) => shape(id).w > shape(id).h),
    'landscape photo',
  )
  const portrait = need(
    gallery.find((id) => shape(id).h > shape(id).w),
    'portrait photo',
  )
  const cells = '.pk-fp-cell[data-kind="endpaper"]'
  for (const { side, id, zoom } of [
    { side: 'back', id: portrait, zoom: 2 },
    { side: 'front', id: landscape, zoom: 4 },
  ] as const) {
    const releaseSharp = await holdSharp(page, id)
    const crop = { zoom, center: { x: 0.5, y: 0.5 } }
    await dispatch(page, { type: 'setEndpaperPhoto', side, assetId: id })
    await dispatch(page, { type: 'setEndpaperCrop', side, crop })
    await expectPaint(endCell(page, side), id)
    // the side's own cell (the front is the first endpaper cell, the back the second), watched from its photo's
    // thumb on (the sharp file is held): a watch started before the dispatch may first note the sheet's previous
    // photo, whose change to this one is not the thumb-to-sharp swap
    await watchImg(
      page,
      `:nth-child(${side === 'front' ? '1' : '2'} of ${cells})`,
    )
    // the thumb, then a file at least as wide as the drawn picture, swapped in the same place
    await expectSharpNoBlink(page, endCell(page, side), releaseSharp)
    await expectPaint(endCell(page, side), id)
    await expectCellIsSheet(page, side, id)
    // Rotate ×1: the cell still is its sheet
    await dispatch(page, {
      type: 'setEndpaperCrop',
      side,
      crop: { ...crop, quarterTurns: 1 },
    })
    await expectCellIsSheet(page, side, id)
    await dispatch(page, { type: 'setEndpaperCrop', side, crop })
  }

  // opening the whole book again: from its first frame, both cells show a picture (the thumb at once, no empty one)
  await endCell(page, 'front').click()
  await expect(paper(page)).toBeVisible()
  await page.evaluate((sel) => {
    const seen: boolean[][] = []
    ;(window as unknown as { __cellWatch: boolean[][] }).__cellWatch = seen
    const tick = () => {
      const all = [...document.querySelectorAll(sel)]
      if (all.length > 0) {
        seen.push(
          all.map(
            (c) => (c.querySelector('img')?.getAttribute('src') ?? '') !== '',
          ),
        )
      }
      if (seen.length < 30) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, cells)
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(coverCell(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __cellWatch: boolean[][] }).__cellWatch
            .length,
      ),
    )
    .toBeGreaterThanOrEqual(30)
  const seen = await page.evaluate(
    () => (window as unknown as { __cellWatch: boolean[][] }).__cellWatch,
  )
  expect(seen.filter((f) => f.length !== 2 || f.includes(false))).toEqual([])
  for (const side of ['front', 'back'] as const) {
    const fit = await endCell(page, side)
      .locator('.pk-endphoto > img.pk-pic:not(.pk-pic-under)')
      .evaluate((el) => {
        const i = el as HTMLImageElement
        return {
          natural: i.naturalWidth,
          drawn: Math.ceil(
            i.getBoundingClientRect().width * window.devicePixelRatio,
          ),
        }
      })
    expect(fit.natural).toBeGreaterThanOrEqual(fit.drawn)
  }
})
