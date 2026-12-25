import type { Locator, Page } from '@playwright/test'
import { placePhotoBar } from '../uikit/src/frame/PhotoBar/placePhotoBar'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §9 P12, Musts A3–A5 (polka-photo-bar, split from #1220): the kit's `PhotoBar` on the
// picked photo of the spread in Arrange. A3 the six `photo-bar` scenarios (at rest, zoom, caption on, replace on,
// narrow photo, upper edge), the bar placed by the kit's `placePhotoBar`; A4 Rotate and Remove each undo in one
// step with its name; A5 Replace on: a chosen photo swaps the frame's. The tray's tile is a stand-in until P10:
// the spread's seam `choose` is what a tile's click does.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
/** The test book's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Frame {
  id: string
  kind?: string
  assetId?: string
  rect: Box
  crop?: { zoom: number; quarterTurns?: number }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaSpread?: { choose: (assetId: string) => void }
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

async function frameOf(page: Page, id: string): Promise<Frame> {
  const f = (await frames(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

/** `?ui=polka&testLibrary` with pages 2–3 open: e2e-a and e2e-b in the layout's first two frames, e2e-c in a small
 *  frame high on page 2 (`e2e-small`, 100 × 70 mm: narrower than the bar). Returns the first frame's id. */
async function openSpread(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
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
          w.__polkaFrame !== undefined &&
          w.__polkaSpread !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'addToGallery',
    assetIds: ['e2e-a', 'e2e-b', 'e2e-c'],
  })
  const spreadId = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.id ?? '',
  )
  const [first, second] = await frames(page)
  if (first === undefined || second === undefined)
    throw new Error('no two frames')
  for (const [frameId, assetId] of [
    [first.id, 'e2e-a'],
    [second.id, 'e2e-b'],
  ] as const)
    await dispatch(page, { type: 'place', spreadId, frameId, assetId })
  await dispatch(page, {
    type: 'addFrame',
    spreadId,
    id: 'e2e-small',
    rect: { x: 20, y: 20, width: 100, height: 70 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: 'e2e-small',
    assetId: 'e2e-c',
  })
  // a low photo at the foot of page 3: its lower edge on the paper's
  await dispatch(page, {
    type: 'addFrame',
    spreadId,
    id: 'e2e-low',
    rect: { x: 330, y: 160, width: 120, height: 50 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: 'e2e-low',
    assetId: 'e2e-b',
  })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  return first.id
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

/** A frame's photo on the screen: its box (mm of the spread) on the paper's rect. */
async function photoBox(page: Page, id: string): Promise<Box> {
  const f = await frameOf(page, id)
  const p = await rect(page.locator('.pk-ontable .pk-spread'))
  return {
    x: p.x + (f.rect.x / SPREAD_MM.width) * p.width,
    y: p.y + (f.rect.y / SPREAD_MM.height) * p.height,
    width: (f.rect.width / SPREAD_MM.width) * p.width,
    height: (f.rect.height / SPREAD_MM.height) * p.height,
  }
}

const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const barButton = (page: Page, name: string) =>
  photoBar(page).getByRole('button', { name, exact: true })

/** Picks the frame by a click on a point of its photo that no other photo covers. */
async function pick(page: Page, id: string, at = { x: 0.5, y: 0.5 }) {
  const b = await photoBox(page, id)
  await page.mouse.click(b.x + b.width * at.x, b.y + b.height * at.y)
  await expect(page.locator('.po-spread')).toHaveAttribute('data-picked', id)
  await expect(photoBar(page)).toBeVisible()
}

/** The bar stands where the kit's `placePhotoBar` puts it for the photo, the table and the spread's bar; it is
 *  painted there (the topmost element at its middle, its ink at its left padding). */
async function expectPlaced(page: Page, id: string) {
  const photo = await photoBox(page, id)
  const table = await rect(page.locator('.pk-table'))
  const bar = await rect(photoBar(page))
  const avoid = await rect(page.locator('.pk-spreadbar'))
  const want = placePhotoBar(photo, table, bar, avoid)
  expect(Math.abs(bar.x - (table.x + want.x))).toBeLessThanOrEqual(1)
  expect(Math.abs(bar.y - (table.y + want.y))).toBeLessThanOrEqual(1)
  await expect(photoBar(page)).toHaveAttribute('data-place', want.place)
  const top = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('.pk-pbar') !== null,
    [bar.x + bar.width / 2, bar.y + bar.height / 2] as const,
  )
  expect(top).toBe(true)
  const [ink] = await pixelsAt(photoBar(page), [{ x: 4, y: bar.height / 2 }])
  expect(Math.max(...(ink ?? [255]).slice(0, 3))).toBeLessThan(80)
  return { photo, table, bar, want }
}

/** The photo the engine's paper paints in the frame hit at its middle (`elementsFromPoint`), else null. The test
 *  library's photos have no preview: the frame is told by the asset it paints, not by its pixels. */
async function shownAt(page: Page, id: string): Promise<string | null> {
  const b = await photoBox(page, id)
  return page.evaluate(
    ([x, y, frameId]) => {
      const hit = document
        .elementsFromPoint(x, y)
        .find(
          (el) =>
            el.matches('.spread-view [data-frame-id]') &&
            el instanceof HTMLElement &&
            el.dataset.frameId === frameId &&
            el.dataset.assetId !== undefined,
        )
      return hit instanceof HTMLElement ? (hit.dataset.assetId ?? null) : null
    },
    [b.x + b.width / 2, b.y + b.height / 2, id] as const,
  )
}

/** The camera zoomed in (Ctrl =) a step at a time until the photo's lower edge runs past the table's (or nears
 *  the spread's bar, `placePhotoBar`'s other reason for the upper edge). */
async function zoomPast(page: Page, id: string) {
  const past = async () =>
    (await photoBar(page).getAttribute('data-place')) === 'upper'
  for (let i = 0; i < 6 && !(await past()); i += 1) {
    const before = await photoBox(page, id)
    await page.keyboard.press('Control+Equal')
    await expect
      .poll(async () => (await photoBox(page, id)).height)
      .toBeGreaterThan(before.height + 1)
  }
  expect(await past()).toBe(true)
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

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`A3 at rest: nothing picked no bar; picked, the bar inside the photo's lower edge by placePhotoBar (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await expect(photoBar(page)).toHaveCount(0)
    await pick(page, 'e2e-small')
    const { photo, bar } = await expectPlaced(page, 'e2e-small')
    await expect(photoBar(page)).toHaveAttribute('data-place', 'lower')
    // 10 px inside the photo's lower edge
    expect(
      Math.abs(bar.y + bar.height - (photo.y + photo.height - 10)),
    ).toBeLessThanOrEqual(1)
    // Esc lets it go: the bar is gone from the paint
    await page.keyboard.press('Escape')
    await expect(photoBar(page)).toHaveCount(0)
    const left = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.pk-pbar') ?? null,
      [bar.x + bar.width / 2, bar.y + bar.height / 2] as const,
    )
    expect(left).toBeNull()
  })

  test(`A3 narrow photo: the bar keeps its width, centred or held 8 px inside the table (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await pick(page, 'e2e-small')
    const { photo, table, bar } = await expectPlaced(page, 'e2e-small')
    expect(bar.width).toBeGreaterThan(photo.width)
    expect(bar.x).toBeGreaterThanOrEqual(table.x + 8 - 0.5)
  })

  test(`A3 upper edge: the photo's lower edge past the table, the bar inside its upper edge (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await pick(page, 'e2e-low')
    await zoomPast(page, 'e2e-low')
    await expect(photoBar(page)).toHaveAttribute('data-place', 'upper')
    const { photo, table, bar } = await expectPlaced(page, 'e2e-low')
    // 10 px inside the photo's upper edge, on the table
    expect(Math.abs(bar.y - (photo.y + 10))).toBeLessThanOrEqual(1)
    expect(bar.y).toBeGreaterThan(table.y)
  })

  test(`A3 zoom: Shift → steps the photo's zoom, one step Crop, Ctrl Z takes it back (${at})`, async ({
    page,
  }) => {
    const first = await openSpread(page, size)
    await pick(page, first)
    const zoom = photoBar(page).getByRole('slider', { name: 'Zoom' })
    await expect(photoBar(page).locator('.pk-pbar-zoom')).toContainText('100 %')
    await zoom.focus()
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(photoBar(page).locator('.pk-pbar-zoom')).toContainText('150 %')
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.zoom)
      .toBe(1.5)
    await expectPlaced(page, first)
    expect(await undoName(page)).toMatch(/^Undo Crop/)
    // a key is a step of its own (cover-zoom-undo-steps): the first Ctrl Z takes back the second Shift →
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.zoom ?? 1)
      .toBe(1.25)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.zoom ?? 1)
      .toBe(1)
    await expect(photoBar(page).locator('.pk-pbar-zoom')).toContainText('100 %')
  })

  test(`A3 caption on: Caption pressed opens the kit's field under the photo, the bar stays (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await pick(page, 'e2e-small')
    await barButton(page, 'Caption').click()
    await expect(barButton(page, 'Caption')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const field = page.getByRole('textbox', { name: 'Caption' })
    await expect(field).toBeFocused()
    const photo = await photoBox(page, 'e2e-small')
    const f = await rect(page.locator('.pk-capfield'))
    expect(Math.abs(f.y - (photo.y + photo.height + 9))).toBeLessThanOrEqual(1)
    await expectPlaced(page, 'e2e-small')
    await page.keyboard.press('Escape')
    await expect(field).toHaveCount(0)
    await expect(barButton(page, 'Caption')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  test(`A3 replace on, A5: Esc keeps the photo; a chosen photo swaps it in one step Replace photo (${at})`, async ({
    page,
  }) => {
    const first = await openSpread(page, size)
    await pick(page, first)
    const replace = barButton(page, 'Replace')
    await replace.click()
    await expect(replace).toHaveAttribute('aria-pressed', 'true')
    await expect(replace).toHaveAttribute('data-selected', 'true')
    await expectPlaced(page, first)
    await page.keyboard.press('Escape')
    await expect(replace).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      first,
    )
    expect((await frameOf(page, first)).assetId).toBe('e2e-a')

    expect(await shownAt(page, first)).toBe('e2e-a')
    await replace.click()
    await page.evaluate(() => {
      ;(window as unknown as TestWindow).__polkaSpread?.choose('e2e-c')
    })
    await expect
      .poll(async () => (await frameOf(page, first)).assetId)
      .toBe('e2e-c')
    await expect(replace).toHaveAttribute('aria-pressed', 'false')
    // the new photo is the one painted under the frame's middle
    await expect.poll(() => shownAt(page, first)).toBe('e2e-c')
    expect(await undoName(page)).toMatch(/^Undo Replace photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, first)).assetId)
      .toBe('e2e-a')
  })

  test(`A4 Rotate: a quarter turn in one step Rotate photo; Ctrl Z takes it back (${at})`, async ({
    page,
  }) => {
    const first = await openSpread(page, size)
    await pick(page, first)
    await barButton(page, 'Rotate').click()
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.quarterTurns ?? 0)
      .toBe(1)
    await barButton(page, 'Rotate').click()
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.quarterTurns ?? 0)
      .toBe(2)
    expect(await undoName(page)).toMatch(/^Undo Rotate photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, first)).crop?.quarterTurns ?? 0)
      .toBe(1)
  })

  test(`A4 Remove: the frame emptied, the bar gone, one step Remove photo; Ctrl Z brings it back (${at})`, async ({
    page,
  }) => {
    const first = await openSpread(page, size)
    await pick(page, first)
    const bar = await rect(photoBar(page))
    await barButton(page, 'Remove').click()
    await expect
      .poll(async () => (await frameOf(page, first)).assetId)
      .toBeUndefined()
    await expect(photoBar(page)).toHaveCount(0)
    await expect(page.locator('.po-spread')).not.toHaveAttribute(
      'data-picked',
      /.+/,
    )
    const left = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.pk-pbar') ?? null,
      [bar.x + bar.width / 2, bar.y + bar.height / 2] as const,
    )
    expect(left).toBeNull()
    expect(await undoName(page)).toMatch(/^Undo Remove photo/)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, first)).assetId)
      .toBe('e2e-a')
  })
}
