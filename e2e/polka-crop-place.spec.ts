import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer parity rd-prod-w3 p2 (design-r102-crop-place) at 1440 × 900, as the kit's `photos-in-design`:
// M306 crop in Design says `MOVING` on the table's status line (357 × 28) for as long as it is on, after the wheel and
// with a corner held; M307 the crop's corners, hits and lines are screen px at every zoom (9, 15, 1.5, 1 at Fit and
// at 160 %); M308 `Place photo…` from the frame menu and the Photo panel shows the tray's tiles and `PLACING`, a tile
// places the photo, Esc ends it with the frame still picked. rd-prod-w2 p2 (design-r106-arrange-crop-status): M314 in
// Arrange a picked photo moved in its frame (a drag, a corner held) says `MOVING` there too, gone when let go.
// rd-prod-w2 p3 (design-r111-frame-carry): M323 a photo carried out of its frame stays in the hand until the release
// (the frame's image starts no native drag), says the kit's `FROM_FRAME`, swaps on a photo and goes out on the tray;
// M325 the `MOVING` line fades out over 240 ms when let go.

test.use({ viewport: { width: 1440, height: 900 } })

/** The painter fixture's book: photos with pixels. */
const PAINTER = '/?ui=polka&fixture=painter&spreads=13'
const MOVING = 'The photo moves inside its frame. Drag a corner to size it'
const PLACING = 'Click a photo in the tray for this frame. Esc leaves it empty'

interface BookFrame {
  id: string
  assetId?: string
  crop?: { zoom: number }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: {
    dispatchBookOpForTests: (op: Record<string, unknown>) => void
    getBookStoreSnapshot: () => {
      book: {
        gallery: string[]
        spreads: { id: string; frames: BookFrame[] }[]
      }
    }
  }
}

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** Pages 2–3 and the gallery. */
function book(page: Page) {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    const { book: b } = api.getBookStoreSnapshot()
    return {
      gallery: b.gallery,
      spread: b.spreads[1] ?? { id: '', frames: [] },
    }
  })
}

async function frameNow(
  page: Page,
  id: string,
): Promise<BookFrame | undefined> {
  return (await book(page)).spread.frames.find((f) => f.id === id)
}

const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const statusLine = (page: Page, text: string) =>
  page.locator('p.pk-status.pk-table-status', { hasText: text })
const footer = (page: Page) => page.locator('footer.pk-frame-tray')
const tiles = (page: Page) =>
  page.locator('.pk-frame-tray > .pk-tray .pk-tray-strip [data-photo]')
const photoSection = (page: Page) =>
  page
    .getByRole('complementary', { name: 'Inspector' })
    .locator('section.pk-sec', {
      has: page.locator('.pk-sec-h', { hasText: /^Photo$/ }),
    })

/** `PAINTER`'s pages 2–3 cleared at 280 × 210 mm: its first photo in `e2e-wide` (200 × 80 mm on page 2), an empty
 *  `e2e-empty` on page 3; open on the table in Arrange. */
async function openSpread(page: Page): Promise<string> {
  await page.goto(PAINTER)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await book(page)).gallery.length)
    .toBeGreaterThan(1)
  await expect
    .poll(() => page.evaluate(() => '__polkaFrame' in window))
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  const { spread, gallery } = await book(page)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-wide',
    rect: { x: 40, y: 60, width: 200, height: 80 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: 'e2e-wide',
    assetId: need(gallery[0], 'photo'),
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-empty',
    rect: { x: 320, y: 60, width: 120, height: 80 },
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  return spread.id
}

/** `openSpread`, then Design. */
async function openDesign(page: Page): Promise<string> {
  const spreadId = await openSpread(page)
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => '__polkaPanel' in window))
    .toBe(true)
  await page.evaluate(() => document.fonts.ready)
  return spreadId
}

async function pick(page: Page, spreadId: string, id: string) {
  await page.evaluate(
    ([s, f]) => {
      ;(window as unknown as TestWindow).__polkaPanel?.pick(s, [f])
    },
    [spreadId, id] as const,
  )
  await expect(frameBox(page, id)).toHaveAttribute('data-selected', '')
}

async function middle(locator: Locator) {
  const b = need(await locator.boundingBox(), 'box')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

/** The status line stands painted: its box, and the topmost element at its middle is the line itself. */
async function painted(line: Locator) {
  await expect(line).toHaveCount(1)
  await expect(line).toHaveCSS('opacity', '1')
  const b = need(await line.boundingBox(), 'status box')
  const top = await line.evaluate((el) => {
    const r = el.getBoundingClientRect()
    // the line takes no pointer: hit-test it too (as `paintProbe.topAt`)
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hit = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    )
    css.remove()
    return hit !== null && el.contains(hit)
  })
  expect(top).toBe(true)
  // the line's ground, not the table's, at its left padding
  const [ground] = await pixelsAt(line, [{ x: 4, y: b.height / 2 }])
  const bg = await line.evaluate((el) => getComputedStyle(el).backgroundColor)
  const rgb = need(bg.match(/\d+/g), 'ground colour').slice(0, 3).map(Number)
  for (const [i, v] of rgb.entries())
    expect(Math.abs((ground?.[i] ?? -1) - v)).toBeLessThanOrEqual(2)
  return b
}

/** A crop part's size on the screen: its box, and its ink line (box-shadow spread) in screen px. */
function partOnScreen(part: Locator) {
  return part.evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    // screen px per layout px (the computed width: `offsetWidth` is rounded)
    const k = r.width / parseFloat(getComputedStyle(el).width)
    // `rgb(…) 0px 0px 0px 1.5px`: the fourth length is the spread
    const lengths = (
      getComputedStyle(el).boxShadow.match(/-?[\d.]+px/g) ?? []
    ).map(parseFloat)
    return { w: r.width, h: r.height, line: (lengths[3] ?? NaN) * k }
  })
}

async function cropParts(page: Page) {
  const corner = await partOnScreen(page.locator('.po-crop-corner').first())
  const hit = await partOnScreen(page.locator('.po-crop-hit').first())
  const edge = await partOnScreen(page.locator('.po-crop-line'))
  return { corner, hit, edge }
}

function partsAsKit(p: Awaited<ReturnType<typeof cropParts>>) {
  expect(Math.abs(p.corner.w - 9)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(p.corner.h - 9)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(p.corner.line - 1.5)).toBeLessThanOrEqual(0.05)
  expect(Math.abs(p.hit.w - 15)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(p.hit.h - 15)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(p.edge.line - 1)).toBeLessThanOrEqual(0.05)
}

const camZoom = (page: Page) =>
  page
    .locator('.pk-design-stage')
    .evaluate((el: HTMLElement) =>
      Number(el.style.getPropertyValue('--pk-zoom')),
    )

test('M306, M307: crop says MOVING while it is on; its corners, hits and lines are screen px at Fit and 160 %', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const spreadId = await openDesign(page)
  await pick(page, spreadId, 'e2e-wide')
  const at = await middle(frameBox(page, 'e2e-wide'))
  await page.mouse.dblclick(at.x, at.y)
  await expect(page.locator('.po-crop-ring')).toBeVisible()
  await expect(page.locator('.po-crop-corner')).toHaveCount(4)

  // M306: the kit's sentence, 357 × 28, painted
  const line = statusLine(page, MOVING)
  await expect(line).toHaveText(MOVING)
  const b = await painted(line)
  expect(Math.abs(b.width - 357)).toBeLessThanOrEqual(1)
  expect(Math.abs(b.height - 28)).toBeLessThanOrEqual(1)

  // M307 at Fit (the camera well under 1: the parts were half size)
  expect(await camZoom(page)).toBeLessThan(0.9)
  partsAsKit(await cropParts(page))
  // the corner paints: its ground at its middle
  const corner = page.locator('.po-crop-corner').first()
  const c = need(await corner.boundingBox(), 'corner')
  const [dot] = await pixelsAt(corner, [{ x: c.width / 2, y: c.height / 2 }])
  const surface = await corner.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  )
  const want = need(surface.match(/\d+/g), 'surface').slice(0, 3).map(Number)
  for (const [i, v] of want.entries())
    expect(Math.abs((dot?.[i] ?? -1) - v)).toBeLessThanOrEqual(3)

  // the wheel over the frame zooms the photo: the line stays
  const zoomWas = (await frameNow(page, 'e2e-wide'))?.crop?.zoom ?? 1
  await page.mouse.move(at.x, at.y)
  await page.mouse.wheel(0, -120)
  await expect
    .poll(async () => (await frameNow(page, 'e2e-wide'))?.crop?.zoom ?? 1)
    .toBeGreaterThan(zoomWas)
  await expect(line).toHaveText(MOVING)
  await painted(line)

  // a corner held: the line stays
  const hit = await middle(page.locator('.po-crop-hit').nth(2))
  await page.mouse.move(hit.x, hit.y)
  await page.mouse.down()
  await page.mouse.move(hit.x + 6, hit.y + 4, { steps: 3 })
  await expect(line).toHaveText(MOVING)
  await painted(line)
  await page.mouse.up()
  await expect(line).toHaveText(MOVING)

  // M307 at 160 %
  await expect(async () => {
    if ((await camZoom(page)) < 1.6) await page.keyboard.press('Control+=')
    expect(await camZoom(page)).toBeGreaterThanOrEqual(1.6)
  }).toPass()
  await expect(page.locator('.po-crop-ring')).toBeVisible()
  partsAsKit(await cropParts(page))

  // Esc ends crop: the line goes, the frame stays picked
  await page.keyboard.press('Escape')
  await expect(page.locator('.po-crop-ring')).toHaveCount(0)
  await expect(statusLine(page, MOVING)).toHaveCount(0)
  await expect(frameBox(page, 'e2e-wide')).toHaveAttribute('data-selected', '')
})

test('M308: Place photo… from the frame menu shows the tiles and PLACING; Esc ends it, the frame still picked', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const spreadId = await openDesign(page)
  await pick(page, spreadId, 'e2e-empty')
  const at = await middle(frameBox(page, 'e2e-empty'))
  await page.mouse.click(at.x, at.y, { button: 'right' })
  const menu = page.getByRole('menu', { name: 'Frame' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Place photo…' }).click()
  await expect(menu).toHaveCount(0)

  await expect(tiles(page).first()).toBeVisible()
  const line = statusLine(page, PLACING)
  await expect(line).toHaveText(PLACING)
  await expect(line.locator('b')).toHaveText('Esc')
  const b = await painted(line)
  expect(Math.abs(b.height - 28)).toBeLessThanOrEqual(1)

  await page.keyboard.press('Escape')
  await expect(line).toHaveCount(0)
  // the tray goes back to its line; the frame stays picked, its Photo section on the panel
  await expect(
    footer(page).getByRole('button', { name: 'Show photos' }),
  ).toBeVisible()
  await expect(tiles(page)).toHaveCount(0)
  await expect(frameBox(page, 'e2e-empty')).toHaveAttribute('data-selected', '')
  await expect(photoSection(page)).toBeVisible()
  expect((await frameNow(page, 'e2e-empty'))?.assetId).toBeUndefined()
})

test("M308: Place photo… from the Photo panel shows the tiles and PLACING; a tile's click places it", async ({
  page,
}) => {
  test.setTimeout(120_000)
  const spreadId = await openDesign(page)
  await pick(page, spreadId, 'e2e-empty')
  await photoSection(page).getByRole('button', { name: 'Place photo…' }).click()

  const line = statusLine(page, PLACING)
  await expect(line).toHaveText(PLACING)
  await painted(line)
  const tile = tiles(page).nth(1)
  await expect(tile).toBeVisible()
  const id = need(await tile.getAttribute('data-photo'), 'tile photo')
  await tile.click()
  await expect
    .poll(async () => (await frameNow(page, 'e2e-empty'))?.assetId)
    .toBe(id)
  await expect(line).toHaveCount(0)
  // the tray was a line before: it is one again
  await expect(
    footer(page).getByRole('button', { name: 'Show photos' }),
  ).toBeVisible()
})

test('M314: in Arrange a picked photo moved in its frame says MOVING (357 × 28 at 541.5, 68), painted, also with a corner held', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const spreadId = await openSpread(page)
  // slack all round, the extent's corners still on the table
  await dispatch(page, {
    type: 'setCrop',
    spreadId,
    frameId: 'e2e-wide',
    crop: { zoom: 1.2, center: { x: 0.5, y: 0.5 } },
  })
  // the frame's middle on the paper: 140 × 100 mm of the 560 × 210 mm spread
  const paper = need(
    await page.locator('.pk-ontable .pk-spread').boundingBox(),
    'paper',
  )
  const at = {
    x: paper.x + (140 / 560) * paper.width,
    y: paper.y + (100 / 210) * paper.height,
  }
  await page.mouse.click(at.x, at.y)
  const ring = page.locator('.po-crop-ring')
  await expect(ring).toBeVisible()
  const anyStatus = page.locator('.pk-table-status')
  // picked, not moving: no line
  await expect(anyStatus).toHaveCount(0)

  // a drag on the photo: the kit's sentence, its box, painted; once on the table
  const line = statusLine(page, MOVING)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 20, at.y + 8, { steps: 4 })
  await expect(line).toHaveText(MOVING)
  await expect(anyStatus).toHaveCount(1)
  const b = await painted(line)
  for (const [k, v] of Object.entries({
    x: 541.5,
    y: 68,
    width: 357,
    height: 28,
  }))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `status ${k} = ${String(b[k as keyof typeof b])}`,
    ).toBeLessThanOrEqual(1)
  await page.mouse.up()
  await expect(line).toHaveCount(0)
  await expect(ring).toBeVisible()

  // a corner held and dragged: the line stands until it is let go
  const hit = await middle(page.locator('.po-crop-hit[data-photo-corner="se"]'))
  await page.mouse.move(hit.x, hit.y)
  await page.mouse.down()
  await page.mouse.move(hit.x + 12, hit.y + 6, { steps: 4 })
  await expect(line).toHaveText(MOVING)
  await painted(line)
  await page.mouse.move(hit.x + 18, hit.y + 9, { steps: 2 })
  await expect(line).toHaveText(MOVING)
  await page.mouse.up()
  await expect(line).toHaveCount(0)
})

/** The middle of a frame of pages 2–3 on the table, from its millimetres on the 560 × 210 mm spread. */
async function onPaper(page: Page, xMm: number, yMm: number) {
  const paper = need(
    await page.locator('.pk-ontable .pk-spread').boundingBox(),
    'paper',
  )
  return {
    x: paper.x + (xMm / 560) * paper.width,
    y: paper.y + (yMm / 210) * paper.height,
  }
}

/** A hand's pace from `from` to `to`, the button held: 20 moves 30 ms apart (≈600 ms). */
async function carryTo(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * i) / 20,
      from.y + ((to.y - from.y) * i) / 20,
    )
    await held(page, 30)
  }
}

/** Time passes with the button held (the page's own clock: a hand's pace, not a wait for a state). */
function held(page: Page, ms: number) {
  return page.evaluate(
    (t) =>
      new Promise<void>((done) => {
        setTimeout(done, t)
      }),
    ms,
  )
}

const FROM_FRAME =
  'Drop on another photo to swap them, or on the tray to take it out'

test('M323: in Arrange a photo carried out of its frame stays in the hand until the release, says FROM_FRAME (399 × 28 at 520.5, 68), swaps on a photo and goes out on the tray', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const spreadId = await openSpread(page)
  const { gallery } = await book(page)
  const second = need(gallery[1], 'second photo')
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: 'e2e-empty',
    assetId: second,
  })
  const first = need((await frameNow(page, 'e2e-wide'))?.assetId, 'photo')
  // the press lands on the frame's image, which starts no native drag
  const wide = await onPaper(page, 140, 100)
  const other = await onPaper(page, 380, 100)
  const under = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return el instanceof HTMLImageElement
      ? `${el.className} ${String(el.draggable)}`
      : el?.className
  }, wide)
  expect(under).toBe('spread-frame-image false')
  const carried = page.locator('.pk-carried')
  const anyStatus = page.locator('.pk-table-status')
  await expect(page.locator('.po-crop-ring')).toHaveCount(0)
  await expect(anyStatus).toHaveCount(0)

  await page.mouse.move(wide.x, wide.y)
  await page.mouse.down()
  await carryTo(page, wide, { x: wide.x + 60, y: wide.y + 30 })
  // ≥ 600 ms after the press, the button down: in the hand, on the pointer, the kit's sentence
  await expect(carried).toHaveCount(1)
  await held(page, 200)
  const hand = need(await carried.boundingBox(), 'hand')
  // the kit's 168 px photo (the source is wider), turned −2°: 172 wide
  expect(Math.abs(hand.width - 172)).toBeLessThanOrEqual(2)
  const line = statusLine(page, FROM_FRAME)
  await expect(line).toHaveText(FROM_FRAME)
  await expect(anyStatus).toHaveCount(1)
  const b = await painted(line)
  for (const [k, v] of Object.entries({
    x: 520.5,
    y: 68,
    width: 399,
    height: 28,
  }))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `status ${k} = ${String(b[k as keyof typeof b])}`,
    ).toBeLessThanOrEqual(2)
  // it follows the pointer
  await carryTo(page, { x: wide.x + 60, y: wide.y + 30 }, other)
  await held(page, 100)
  const moved = need(await carried.boundingBox(), 'hand')
  expect(Math.abs(moved.x - hand.x - (other.x - wide.x - 60))).toBeLessThan(2)
  expect(Math.abs(moved.y - hand.y - (other.y - wide.y - 30))).toBeLessThan(2)
  await expect(line).toHaveText(FROM_FRAME)
  // let go on the other photo: they swap
  await page.mouse.up()
  await expect(carried).toHaveCount(0)
  await expect
    .poll(async () => (await frameNow(page, 'e2e-wide'))?.assetId)
    .toBe(second)
  expect((await frameNow(page, 'e2e-empty'))?.assetId).toBe(first)

  // carried to the tray and let go there: the photo leaves the book (one fewer placed)
  const placed = async () =>
    (await book(page)).spread.frames.filter((f) => f.assetId !== undefined)
      .length
  expect(await placed()).toBe(2)
  const tray = await middle(footer(page))
  await page.mouse.move(wide.x, wide.y)
  await page.mouse.down()
  await carryTo(page, wide, tray)
  await held(page, 200)
  await expect(carried).toHaveCount(1)
  await expect(line).toHaveText(FROM_FRAME)
  await page.mouse.up()
  await expect(carried).toHaveCount(0)
  await expect.poll(placed).toBe(1)
  expect((await frameNow(page, 'e2e-wide'))?.assetId).toBeUndefined()
  expect((await frameNow(page, 'e2e-empty'))?.assetId).toBe(first)
})

test('M325: in Arrange the MOVING line fades out over 240 ms when the photo is let go (≈0.72 at +60 ms, ≈0.10 at +200 ms)', async ({
  page,
}) => {
  test.setTimeout(120_000)
  // the fade is motion: with reduced motion (the lane's default) the line goes at once
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const spreadId = await openSpread(page)
  await dispatch(page, {
    type: 'setCrop',
    spreadId,
    frameId: 'e2e-wide',
    crop: { zoom: 1.2, center: { x: 0.5, y: 0.5 } },
  })
  const at = await onPaper(page, 140, 100)
  await page.mouse.click(at.x, at.y)
  await expect(page.locator('.po-crop-ring')).toBeVisible()
  const line = statusLine(page, MOVING)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 20, at.y + 8, { steps: 4 })
  await painted(line)
  // every frame from the release: the line's opacity, ms after the pointer was let go
  await page.evaluate(() => {
    const w = window as unknown as {
      __fade: { t: number; op: number | null }[]
      __out: { t: number; out: boolean } | null
      __fadeDone: boolean
    }
    w.__fade = []
    w.__out = null
    w.__fadeDone = false
    let t0 = 0
    // once the release has gone through the page (React's handler included): the line already fading?
    window.addEventListener(
      'pointerup',
      () => {
        const el = document.querySelector('p.pk-status.pk-table-status')
        w.__out = {
          t: performance.now() - t0,
          out: el?.classList.contains('is-out') ?? false,
        }
      },
      { once: true },
    )
    window.addEventListener(
      'pointerup',
      () => {
        t0 = performance.now()
        // each sample on the frame's clock (rAF's time), the one the browser computes the opacity at; it lags the
        // wall clock by up to a frame and more under load
        const tick = (frame = performance.now()) => {
          const el = document.querySelector('p.pk-status.pk-table-status')
          w.__fade.push({
            t: frame - t0,
            op: el ? Number(getComputedStyle(el).opacity) : null,
          })
          // stops on the wall clock; the last frame time may sit just under 600, so the wait reads this flag
          if (performance.now() - t0 < 600) requestAnimationFrame(tick)
          else w.__fadeDone = true
        }
        tick()
      },
      { once: true, capture: true },
    )
  })
  await page.mouse.up()
  await expect(line).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __fadeDone: boolean }).__fadeDone,
      ),
    )
    .toBe(true)
  const fade = await page.evaluate(
    () =>
      (window as unknown as { __fade: { t: number; op: number | null }[] })
        .__fade,
  )
  // the fade starts with the release itself, not a frame or more later
  const out = await page.evaluate(
    () =>
      (window as unknown as { __out: { t: number; out: boolean } | null })
        .__out,
  )
  expect(out?.out).toBe(true)
  expect(out?.t ?? Infinity).toBeLessThanOrEqual(20)
  const near = (ms: number) =>
    need(
      fade
        .filter((s) => Math.abs(s.t - ms) <= 30)
        .sort((a, b) => Math.abs(a.t - ms) - Math.abs(b.t - ms))[0],
      `a sample near +${String(ms)} ms`,
    )
  // the kit's values (opacity ±0.1): standing at +60 ms, almost gone at +200, gone by +500
  expect(Math.abs((near(60).op ?? -1) - 0.72)).toBeLessThanOrEqual(0.1)
  expect(Math.abs((near(200).op ?? -1) - 0.1)).toBeLessThanOrEqual(0.1)
  expect(fade.filter((s) => s.t >= 500).every((s) => s.op === null)).toBe(true)
  // it fades all along: never brighter than a frame before
  const shown = fade.filter((s) => s.op !== null).map((s) => s.op ?? 0)
  for (const [i, op] of shown.entries())
    expect(op).toBeLessThanOrEqual(shown[i - 1] ?? 1)
})

/** From the next `pointerup` or `keydown`: the FROM_FRAME line's opacity on every frame for 600 ms (null: gone). */
function sampleLineFrom(page: Page, event: 'pointerup' | 'keydown') {
  return page.evaluate((type) => {
    const w = window as unknown as {
      __line: { t: number; op: number | null }[]
      __lineDone: boolean
    }
    w.__line = []
    w.__lineDone = false
    window.addEventListener(
      type,
      () => {
        const t0 = performance.now()
        const tick = (frame = performance.now()) => {
          const el = document.querySelector('p.pk-status.pk-table-status')
          w.__line.push({
            t: frame - t0,
            op: el ? Number(getComputedStyle(el).opacity) : null,
          })
          // stops on the wall clock; the last frame time may sit just under 600, so the wait reads this flag
          if (performance.now() - t0 < 600) requestAnimationFrame(tick)
          else w.__lineDone = true
        }
        tick()
      },
      { once: true, capture: true },
    )
  }, event)
}

async function lineSamples(page: Page) {
  const done = () =>
    page.evaluate(
      () => (window as unknown as { __lineDone: boolean }).__lineDone,
    )
  await expect.poll(done).toBe(true)
  return page.evaluate(
    () =>
      (window as unknown as { __line: { t: number; op: number | null }[] })
        .__line,
  )
}

test('M335: in Arrange a photo that goes back to its frame (released over the table, Esc) fades its line from the release or the key, not after the flight back', async ({
  page,
}) => {
  test.setTimeout(120_000)
  // the fade is motion: with reduced motion (the lane's default) the line goes at once
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpread(page)
  const first = (await frameNow(page, 'e2e-wide'))?.assetId
  expect(first).toBeDefined()
  const line = statusLine(page, FROM_FRAME)
  const carried = page.locator('.pk-carried')

  for (const how of ['release', 'Escape'] as const) {
    const samples = await carryAndGoBack(page, how)
    // the kit's fade (≈0.79 at +60 ms) runs while the photo flies back: dim by +120 ms, gone by ≈+260 ms (Prod
    // before: the line stood until the flight ended, its last frame at +475–507 ms)
    const dim = samples.find((s) => s.t >= 120)
    expect(dim?.op ?? 0, `${how}: opacity at +120 ms`).toBeLessThan(1)
    const lastShown = samples.filter((s) => s.op !== null).at(-1)?.t ?? 0
    expect(lastShown, `${how}: last frame with the line`).toBeLessThanOrEqual(
      300,
    )
    await expect(carried).toHaveCount(0)
    await expect(line).toHaveCount(0)
    // nothing changed: the photo is back in its frame
    expect((await frameNow(page, 'e2e-wide'))?.assetId).toBe(first)
  }
})

/** Carries the wide frame's photo under the paper, onto the table, then lets go there or presses Esc: the samples. */
async function carryAndGoBack(page: Page, how: 'release' | 'Escape') {
  const wide = await onPaper(page, 140, 100)
  // under the paper, on the table: no frame, no tray
  const table = await onPaper(page, 140, 235)
  await page.mouse.move(wide.x, wide.y)
  await page.mouse.down()
  await carryTo(page, wide, table)
  await painted(statusLine(page, FROM_FRAME))
  await sampleLineFrom(page, how === 'release' ? 'pointerup' : 'keydown')
  if (how === 'release') await page.mouse.up()
  else await page.keyboard.press('Escape')
  const samples = await lineSamples(page)
  if (how === 'Escape') await page.mouse.up()
  return samples
}
