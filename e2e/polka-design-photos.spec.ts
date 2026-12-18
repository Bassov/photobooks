import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §11 P28a (polka-design-tray), UI ref kit `photos-in-design`: Design's tray. P1 "One
// line" (Photos, the counts, Show photos in the 40 px footer), "Photos shown" (the full tray over Design's table),
// "Going to its place" (a placed tile's click opens its spread in Design with its frame picked); a tile carried onto
// a frame drops there; P2 "Fill empty frames, one photo", "Fill, frames left over" (the toast's words, Undo), "Fill
// off" (its reason); P3 "A layout by key" (⇧] ⇧[ step the layouts in Design). Paint by clipped screenshots and
// `elementsFromPoint`. `Place photo…` has no row in Design until P26 / P28b, and the full tray (wave 2's
// `TrayHost`) has no `Hide photos`: the PR body names it. M320 (Round 108): a placed tile's tooltip names its pages.

const SIZE = { width: 1440, height: 900 }
/** The test book's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }
const IDS = 'abcdefghij'.split('').map((c) => `e2e-${c}`)

interface Box {
  x: number
  y: number
  width: number
  height: number
}
interface Frame {
  id: string
  kind?: string
  rect: Box
  assetId?: string
  locked?: boolean
}
interface Spread {
  id: string
  templateId?: string
  frames: Frame[]
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests: (op: unknown) => void
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spreads(page: Page): Promise<Spread[]> {
  return page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads ?? [],
  )
}

async function spreadAt(page: Page, index: number): Promise<Spread> {
  const s = (await spreads(page))[index]
  if (s === undefined) throw new Error(`no spread ${String(index)}`)
  return s
}

/**
 * `?ui=polka&testLibrary`: 20 pages of 280 × 210 mm, ten photos (e2e-a … e2e-j). Pages 2–3: e2e-a in the left
 * page's frame (`f0`), the right page three empty frames high up (`r1`–`r3`).
 */
async function openBook(page: Page) {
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
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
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
  await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  const two = await spreadAt(page, 1)
  const [f0, f1] = two.frames
  if (f0 === undefined || f1 === undefined) throw new Error('no frames')
  await dispatch(page, {
    type: 'place',
    spreadId: two.id,
    frameId: f0.id,
    assetId: 'e2e-a',
  })
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: two.id,
    frameIds: [f1.id],
  })
  for (const [i, x] of [300, 380, 460].entries())
    await dispatch(page, {
      type: 'addFrame',
      spreadId: two.id,
      id: `r${String(i + 1)}`,
      rect: { x, y: 20, width: 70, height: 60 },
    })
  await page.evaluate(() => document.fonts.ready)
  return { two: two.id, f0: f0.id }
}

/** Only these frames stay empty in the book: every other empty frame goes. */
async function onlyEmpty(page: Page, keep: readonly string[]) {
  for (const s of await spreads(page)) {
    const gone = s.frames
      .filter(
        (f) =>
          f.kind !== 'text' && f.assetId === undefined && !keep.includes(f.id),
      )
      .map((f) => f.id)
    if (gone.length > 0)
      await dispatch(page, {
        type: 'removeFrames',
        spreadId: s.id,
        frameIds: gone,
      })
  }
}

/** `ids` placed in frames of their own on pages 6–7, side by side. */
async function placeElsewhere(page: Page, ids: readonly string[]) {
  const { id: spreadId } = await spreadAt(page, 3)
  for (const [i, assetId] of ids.entries()) {
    const frameId = `x${String(i)}`
    await dispatch(page, {
      type: 'addFrame',
      spreadId,
      id: frameId,
      rect: { x: 10 + i * 60, y: 20, width: 50, height: 50 },
    })
    await dispatch(page, { type: 'place', spreadId, frameId, assetId })
  }
}

/** Spread `index` open in Design. */
async function inDesign(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
}

const footer = (page: Page) => page.locator('footer.pk-frame-tray')
const show = (page: Page) =>
  footer(page).getByRole('button', { name: 'Show photos' })
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const fillButton = (page: Page) => tray(page).locator('.pk-tray-fill')
const paper = (page: Page) => page.locator('.pk-design-paper')
const toast = (page: Page) => page.locator('.pk-toasts')

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** Frame `id` of spread `index` on Design's paper. */
async function frameBox(page: Page, index: number, id: string): Promise<Box> {
  const f = (await spreadAt(page, index)).frames.find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  const p = await rect(paper(page))
  return {
    x: p.x + (f.rect.x / SPREAD_MM.width) * p.width,
    y: p.y + (f.rect.y / SPREAD_MM.height) * p.height,
    width: (f.rect.width / SPREAD_MM.width) * p.width,
    height: (f.rect.height / SPREAD_MM.height) * p.height,
  }
}

/** The topmost element at a point is inside `selector`. */
function topAt(page: Page, p: { x: number; y: number }, selector: string) {
  return page.evaluate(
    ([x, y, sel]) => {
      // layers that take no pointer (the carried photo, a tooltip) are painted too: hit-test them
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const top = document.elementFromPoint(x, y)?.closest(sel)
      css.remove()
      return top != null
    },
    [p.x, p.y, selector] as const,
  )
}

/** The asset the engine paints at the middle of frame `id` (a photo there in the hit stack), else null. */
async function shownAt(page: Page, index: number, id: string) {
  const c = middle(await frameBox(page, index, id))
  return page.evaluate(
    ([x, y]) => {
      const hit = document
        .elementsFromPoint(x, y)
        .find(
          (el) =>
            el instanceof HTMLElement &&
            el.matches('[data-frame-id]') &&
            el.dataset.assetId !== undefined,
        )
      return hit instanceof HTMLElement ? (hit.dataset.assetId ?? null) : null
    },
    [c.x, c.y] as const,
  )
}

async function assetIn(page: Page, index: number, id: string) {
  return (await spreadAt(page, index)).frames.find((f) => f.id === id)?.assetId
}

async function expectNoPageScroll(page: Page) {
  const over = await page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement
    return {
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }
  })
  expect(over.x).toBeLessThanOrEqual(0)
  expect(over.y).toBeLessThanOrEqual(0)
}

test('P1 "One line": Photos, the counts and Show photos in the 40 px footer, painted', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  const line = footer(page)
  await expect(line).toHaveAttribute('data-tray', 'line')
  expect((await rect(line)).height).toBeCloseTo(40, 0)
  await expect(line.locator('.pk-trayline-word')).toHaveText('Photos')
  await expect(line.locator('.pk-trayline-counts')).toHaveText(
    '1 of 10 placed9 unplaced',
  )
  await expect(show(page)).toBeVisible()
  await expect(tray(page)).toHaveCount(0)
  // the word and the counts are painted in the footer, left of the button, which stands at its right end
  expect(await pixelsAt(line, show(page))).toBeGreaterThan(0.005)
  const button = await rect(show(page))
  const box = await rect(line)
  expect(box.x + box.width - (button.x + button.width)).toBeCloseTo(16, 0)
  expect(await topAt(page, middle(button), '.pk-trayline-show')).toBe(true)
  await expectNoPageScroll(page)
})

test('P1 "Photos shown": the full tray over Design\'s table; a tile carried onto an empty frame drops there', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  await show(page).click()
  await expect(tray(page)).toBeVisible()
  await expect(tray(page).locator('.pk-tray-strip [data-photo]')).toHaveCount(
    IDS.length,
  )
  await expect(page.locator('.pk-design-table')).toBeVisible()
  const t = await rect(tile(page, 'e2e-b'))
  expect(await topAt(page, middle(t), '[data-photo="e2e-b"]')).toBe(true)
  expect((await rect(footer(page))).height).toBeGreaterThan(40)
  await expectNoPageScroll(page)

  const target = middle(await frameBox(page, 1, 'r1'))
  const from = middle(t)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
  await page.mouse.move(target.x, target.y, { steps: 8 })
  await expect(page.locator('.pk-carried')).toBeVisible()
  // the photo hangs on the pointer, over the frame, painted on top (it takes no pointer: a forced hit test)
  const hung = await rect(page.locator('.pk-carried'))
  expect(target.x).toBeGreaterThan(hung.x)
  expect(target.x).toBeLessThan(hung.x + hung.width)
  expect(await topAt(page, target, '.pk-carried')).toBe(true)
  await page.mouse.up()
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-b')
  await expect.poll(() => shownAt(page, 1, 'r1')).toBe('e2e-b')
  await expect(page.locator('.pk-carried')).toHaveCount(0)
})

test('P1 "Going to its place": a placed tile opens its spread in Design with its frame picked', async ({
  page,
}) => {
  const { f0 } = await openBook(page)
  await inDesign(page, 2)
  await expect(page.locator('.pk-design-table')).toHaveAttribute(
    'aria-label',
    'Spread, pages 4–5',
  )
  await show(page).click()
  await tile(page, 'e2e-a').click()
  await expect(page.locator('.pk-design-table')).toHaveAttribute(
    'aria-label',
    'Spread, pages 2–3',
  )
  await expect(
    page.locator(`.pk-design-frame[data-frame="${f0}"]`),
  ).toHaveAttribute('data-selected', '')
  // the picked frame's line is painted on its box
  const box = await frameBox(page, 1, f0)
  const outline = await rect(page.locator('.pk-frame-outline'))
  expect(Math.abs(outline.x - box.x)).toBeLessThanOrEqual(1.5)
  expect(Math.abs(outline.width - box.width)).toBeLessThanOrEqual(1.5)
})

/** The tile tooltip over `tileLoc` once the pointer comes onto it: its words and its box against the tile's. */
async function tileTipOn(page: Page, tileLoc: Locator, text: string | RegExp) {
  await page.mouse.move(2, 2)
  // placed tiles stand at the strip's end: bring the tile into the strip's view
  await tileLoc.scrollIntoViewIfNeeded()
  const at = middle(await rect(tileLoc))
  expect(
    await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('[data-photo]') != null,
      [at.x, at.y] as const,
    ),
  ).toBe(true)
  await page.mouse.move(at.x, at.y, { steps: 4 })
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveText(text)
  const t = await rect(tip)
  const b = await rect(tileLoc)
  return {
    width: t.width,
    height: t.height,
    gap: b.y - (t.y + t.height),
    dx: t.x + t.width / 2 - (b.x + b.width / 2),
    box: t,
    wide: await tip.locator('.pk-nd').count(),
  }
}

test('M320 "A placed photo under the pointer": a placed tile names its pages as the kit does; an unplaced one its file', async ({
  page,
}) => {
  // the kit's scenario: 01 lies on pages 3–4 of the sample book
  await page.setViewportSize(SIZE)
  await page.goto(
    `/uikit/#/full/photos-in-design?scenario=${encodeURIComponent('A placed photo under the pointer')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const kit = await tileTipOn(
    page,
    page.locator('.pk-tray-strip [data-photo="01"]'),
    'On pages 3–4',
  )

  await openBook(page)
  await inDesign(page, 2)
  await show(page).click()
  const placedTip = await tileTipOn(page, tile(page, 'e2e-a'), 'On pages 2–3')
  // the same tooltip: the wide digit dash, its height, its place above the tile's middle; the width is the
  // words' (same digit count)
  expect(placedTip.wide).toBe(kit.wide)
  expect(placedTip.wide).toBe(1)
  expect(Math.abs(placedTip.height - kit.height)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(placedTip.gap - kit.gap)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(placedTip.dx)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(placedTip.width - kit.width)).toBeLessThanOrEqual(1)
  // painted on top
  expect(await topAt(page, middle(placedTip.box), '[role="tooltip"]')).toBe(
    true,
  )
  // an unplaced photo keeps its file name
  const loose = await tileTipOn(page, tile(page, 'e2e-b'), /e2e-b/)
  expect(loose.wide).toBe(0)
})

test('P2 "Fill, frames left over": the toast counts the photos and the frames still empty; Undo takes it back', async ({
  page,
}) => {
  await openBook(page)
  await onlyEmpty(page, ['r1', 'r2', 'r3'])
  // two photos wait (e2e-i, e2e-j) for the book's three empty frames
  await placeElsewhere(page, IDS.slice(1, 8))
  await inDesign(page, 1)
  await show(page).click()
  await fillButton(page).click()
  const words = toast(page).getByText('2 photos placed. 1 frame is still empty')
  await expect(words).toBeVisible()
  expect(await topAt(page, middle(await rect(words)), '.pk-toasts')).toBe(true)
  await expect.poll(() => assetIn(page, 1, 'r1')).toBeDefined()
  expect(await assetIn(page, 1, 'r3')).toBeUndefined()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => assetIn(page, 1, 'r1')).toBeUndefined()
})

test('P2 "Fill empty frames, one photo" names its page; then "Fill off" says why', async ({
  page,
}) => {
  await openBook(page)
  await onlyEmpty(page, ['r3'])
  // one photo (e2e-j) waits for the book's one empty frame
  await placeElsewhere(page, IDS.slice(1, 9))
  await inDesign(page, 1)
  await show(page).click()
  await fillButton(page).click()
  await expect(toast(page)).toContainText(
    '1 photo placed in the empty frame on page 3',
  )
  await expect.poll(() => assetIn(page, 1, 'r3')).toBe('e2e-j')
  await expect.poll(() => shownAt(page, 1, 'r3')).toBe('e2e-j')

  // every photo is placed: the button is off and its tooltip names why
  await expect(fillButton(page)).toHaveAttribute('aria-disabled', 'true')
  // React Aria's tooltip opens on a hover that comes onto the button (the click left the pointer on it)
  await page.mouse.move(2, 400)
  const fillAt = middle(await rect(fillButton(page)))
  await page.mouse.move(fillAt.x, fillAt.y, { steps: 4 })
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveText('Every photo is placed')
  const tipBox = await rect(tip)
  expect(await topAt(page, middle(tipBox), '[role="tooltip"]')).toBe(true)
})

test('P3 "A layout by key": ⇧] and ⇧[ step the open spread\'s layouts in Design', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 2)
  const layout = async () => {
    const s = await spreadAt(page, 2)
    return `${s.templateId ?? ''} ${JSON.stringify(s.frames.map((f) => f.rect))}`
  }
  // M319: each step names its layout on the table's one status line (kit `Layout 2 of 5, Hero + grid`, 28 high at
  // y 68, top centre), painted
  const status = page.locator('.pk-status')
  const table = await rect(page.locator('.pk-design-table'))
  const said = async () => {
    await expect(status).toHaveCount(1)
    await expect(status).toHaveText(/^Layout \d+ of \d+, \S/)
    const b = await rect(status)
    expect(Math.abs(b.y - 68), `status y = ${String(b.y)}`).toBeLessThanOrEqual(
      1,
    )
    expect(Math.abs(b.height - 28)).toBeLessThanOrEqual(1)
    expect(
      Math.abs(b.x + b.width / 2 - (table.x + table.width / 2)),
    ).toBeLessThanOrEqual(1)
    expect(await topAt(page, middle(b), '.pk-status')).toBe(true)
    return (await status.textContent()) ?? ''
  }
  const start = await layout()
  await page.mouse.move(2, 400)
  await expect(status).toHaveCount(0)
  await page.keyboard.press('Shift+BracketRight')
  await expect.poll(layout).not.toBe(start)
  const one = await layout()
  const first = await said()
  await expect(status.locator('b')).toHaveText(
    first.slice(first.indexOf(', ') + 2),
  )
  await page.keyboard.press('Shift+BracketRight')
  await expect.poll(layout).not.toBe(one)
  await expect(status).not.toHaveText(first)
  await said()
  await page.keyboard.press('Shift+BracketLeft')
  await expect.poll(layout).toBe(one)
  await expect(status).toHaveText(first)
  await said()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  // it leaves on its own (2.5 s, then a 240 ms fade)
  await expect(status).toHaveCount(0, { timeout: 6000 })
})

test('M331 "One layout fits": ⇧] and ⇧[ say so on the status line; with none that fits they stay silent', async ({
  page,
}) => {
  const { two } = await openBook(page)
  await inDesign(page, 1)
  const layout = async () => {
    const s = await spreadAt(page, 1)
    return `${s.templateId ?? ''} ${JSON.stringify(s.frames.map((f) => f.rect))}`
  }
  const status = page.locator('.pk-status')
  await page.mouse.move(2, 400)
  await expect(status).toHaveCount(0)
  // no layout fits four frames (Designer decision): no line ever comes
  await page.evaluate(() => {
    const w = window as unknown as LineWindow
    w.__said = false
    w.__line = {}
    new MutationObserver(() => {
      const shown = document.querySelector('.pk-status') !== null
      const line = w.__line ?? {}
      if (shown) w.__said = true
      if (shown && line.on === undefined) line.on = performance.now()
      if (!shown && line.on !== undefined) line.off ??= performance.now()
    }).observe(document.body, { childList: true, subtree: true })
  })
  const four = await layout()
  await page.keyboard.press('Shift+BracketRight')
  await page.keyboard.press('Shift+BracketLeft')
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  )
  expect(
    await page.evaluate(() => (window as unknown as LineWindow).__said),
  ).toBe(false)
  expect(await layout()).toBe(four)
  // a fifth frame: one layout fits (Arrange's row holds Custom and Hero + grid)
  await dispatch(page, {
    type: 'addFrame',
    spreadId: two,
    id: 'r4',
    rect: { x: 300, y: 120, width: 70, height: 60 },
  })
  const five = await layout()
  const table = await rect(page.locator('.pk-design-table'))
  for (const key of ['Shift+BracketRight', 'Shift+BracketLeft']) {
    await page.evaluate(() => {
      ;(window as unknown as LineWindow).__line = {}
    })
    await page.keyboard.press(key)
    // the kit's `Only one layout fits these photos`: 216 × 28 at y 68, top centre, 12.5/500 rgb(91, 95, 89), no b
    await expect(status).toHaveText('Only one layout fits these photos')
    await expect(status.locator('b')).toHaveCount(0)
    await expect(status).toHaveCSS('color', 'rgb(91, 95, 89)')
    await expect(status).toHaveCSS('font-size', '12.5px')
    await expect(status).toHaveCSS('font-weight', '500')
    const b = await rect(status)
    expect(
      Math.abs(b.width - 216),
      `width ${String(b.width)}`,
    ).toBeLessThanOrEqual(2)
    expect(Math.abs(b.height - 28)).toBeLessThanOrEqual(2)
    expect(Math.abs(b.y - 68), `y ${String(b.y)}`).toBeLessThanOrEqual(2)
    expect(
      Math.abs(b.x + b.width / 2 - (table.x + table.width / 2)),
    ).toBeLessThanOrEqual(1)
    expect(await topAt(page, middle(b), '.pk-status')).toBe(true)
    // painted: ink across its middle row on the line's own ground
    await expect(async () => {
      const row = Array.from({ length: Math.floor(b.width) - 24 }, (_, i) => ({
        x: 12 + i,
        y: b.height / 2,
      }))
      const px = await pixelsAt(status, [{ x: 4, y: 4 }, ...row])
      const [ground = [], ...ink] = px
      expect(ground[0] ?? 0).toBeGreaterThan(230)
      expect(Math.min(...ink.map((c) => c[0] ?? 255))).toBeLessThan(160)
    }).toPass({ timeout: 2000 })
    expect(await layout()).toBe(five)
    // gone by 2.8 s after it came (2.5 s, then a 240 ms fade), timed in the page
    await expect(status).toHaveCount(0, { timeout: 6000 })
    // NaN (never timed) fails both bounds
    const stood = await page.evaluate(() => {
      const line = (window as unknown as LineWindow).__line ?? {}
      return (line.off ?? NaN) - (line.on ?? NaN)
    })
    expect(stood, `stood ${String(stood)} ms`).toBeLessThanOrEqual(2800)
    expect(stood).toBeGreaterThanOrEqual(2400)
  }
})

/** The M331 case's page probe: whether a status line ever came, and when the last one came and went. */
interface LineWindow {
  __said?: boolean
  __line?: { on?: number; off?: number }
}
