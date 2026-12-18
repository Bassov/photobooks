import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// Designer Spec rd-prod-w2 §10 P15b (polka-layouts-bar), Musts Y1, Y2, Y5, Y6: the spread bar's layouts row and
// Shuffle in Arrange, UI ref `layouts-shuffle` "01" (the kit's values: `e2e/kit-next-book-layouts-bar.spec.ts`).
// Y1 the row and Shuffle as "01"; Y2 Shuffle walks every layout that suits once, then returns, one named step
// each; Y5 a 4-photo spread to a 2-frame layout: two photos back in the tray, the sentence (the layouts' seam
// `take` is what the Layouts sheet's tile does until P15c); Y6 `cycle-layouts` (⇧[ ⇧], one step for the presses,
// caption kept) and `template-unplace` (no photo: nothing to change; a change that drops none says nothing).

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
const INK = 'rgb(18, 19, 17)'
const ON = `${INK} 0px 0px 0px 2px`
const REST =
  'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px, rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const LIFTED = 'matrix(1, 0, 0, 1, 0, -2)'

interface Frame {
  id: string
  kind?: string
  assetId?: string
  caption?: string
}
interface Spread {
  id: string
  templateId?: string
  frames: Frame[]
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaLayouts?: { take: (spreadId: string, id: string) => void }
  __photobooksProject?: {
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spreadAt(page: Page, index: number): Promise<Spread> {
  return page.evaluate((i) => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return s
  }, index)
}
const photoFrames = async (page: Page, index: number) =>
  (await spreadAt(page, index)).frames.filter((f) => f.kind !== 'text')
const placed = async (page: Page, index: number) =>
  (await photoFrames(page, index)).flatMap((f) =>
    f.assetId === undefined ? [] : [f.assetId],
  )
const layoutOf = async (page: Page) => (await spreadAt(page, 1)).templateId

/** Places `assets` in the first frames of pages 2–3. */
async function fill(page: Page, assets: readonly string[]) {
  const { id: spreadId } = await spreadAt(page, 1)
  const frames = await photoFrames(page, 1)
  for (const [i, assetId] of assets.entries()) {
    const frame = frames[i]
    if (frame === undefined) throw new Error(`no frame ${String(i)}`)
    await dispatch(page, {
      type: 'place',
      spreadId,
      frameId: frame.id,
      assetId,
    })
  }
}

/** `?ui=polka&testLibrary`, 20 pages of 280 × 210 mm, four photos in the tray; pages 2–3 hold e2e-a and e2e-b. */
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
          w.__polkaLayouts !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'addToGallery',
    assetIds: ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d'],
  })
  // the new trim scales the frames off their layout (a spread of its own, P16b): laid on it again
  const { id: spreadId, templateId } = await spreadAt(page, 1)
  if (templateId !== undefined)
    await dispatch(page, { type: 'applyTemplate', spreadId, templateId })
  await fill(page, ['e2e-a', 'e2e-b'])
  await page.evaluate(() => document.fonts.ready)
  await turnTo(page, 1)
}

async function turnTo(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const row = (page: Page) =>
  bar(page).getByRole('radiogroup', { name: 'Layouts for this spread' })
const tiles = (page: Page) => row(page).getByRole('radio')
const shuffle = (page: Page) =>
  bar(page).getByRole('button', { name: 'Shuffle' })
const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}
function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** What paints at the centre of `loc`: the closest `sel` there, by its aria-label (null: another thing paints). */
async function paintedAt(page: Page, loc: Locator, sel: string) {
  const b = await box(loc)
  return page.evaluate(
    ([x, y, s]) =>
      document.elementFromPoint(x, y)?.closest(s)?.getAttribute('aria-label') ??
      null,
    [b.x + b.width / 2, b.y + b.height / 2, sel] as const,
  )
}

/** Paint: the element at the centre of `loc` is `loc` or inside it (nothing covers it). */
const paints = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    )
  })

const pressedNames = (page: Page) =>
  tiles(page).evaluateAll((els) =>
    els
      .filter((e) => e.getAttribute('aria-checked') === 'true')
      .map((e) => e.getAttribute('aria-label')),
  )

/** The step Undo names in its tooltip (React Aria shows it after a pointer move, nothing focused). */
async function undoName(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(2, 400)
  const undo = await box(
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

/** Shuffle until the layout comes back to `from`: the layouts seen, in order (at most 40 presses). */
async function walk(page: Page, from: string | undefined) {
  const seen: (string | undefined)[] = []
  for (let i = 0; i < 40; i += 1) {
    const before = await layoutOf(page)
    await shuffle(page).click()
    await expect.poll(() => layoutOf(page)).not.toBe(before)
    const now = await layoutOf(page)
    seen.push(now)
    // the present layout is the one pressed in the row, and the tile paints
    await expect.poll(() => pressedNames(page)).toHaveLength(1)
    if (now === from) break
  }
  return seen
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`Y1 the row: three tiles as "01" under the paper, one pressed, tooltips, no native title (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await expect(tiles(page)).toHaveCount(3)
    await expect(shuffle(page)).toBeVisible()
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', /.*/)
    // take the first: it is the present one, pressed
    const first = tiles(page).first()
    const name = (await first.getAttribute('aria-label')) ?? ''
    await first.click()
    await expect(first).toHaveAttribute('aria-checked', 'true')
    expect(await pressedNames(page)).toEqual([name])
    await page.mouse.move(2, 400)
    // the shadow's transition settles
    await expect.poll(() => css(first, 'box-shadow')).toBe(ON)
    await expect.poll(() => css(tiles(page).nth(2), 'box-shadow')).toBe(REST)
    for (const t of await tiles(page).all()) {
      expect(await css(t, 'border-radius')).toBe('3px')
      const b = await box(t)
      near(b.width, 85, 'tile width')
      near(b.height, 32, 'tile height')
      // paint: the tile is what the pointer meets at its centre, drawn with its frames
      expect(await paintedAt(page, t, '.pk-lay')).toBe(
        await t.getAttribute('aria-label'),
      )
      expect(await t.locator('i').count()).toBeGreaterThan(0)
    }
    const [a, c] = [
      await box(tiles(page).nth(0)),
      await box(tiles(page).nth(2)),
    ]
    near(c.x - a.x, 2 * (85 + 8), 'tile pitch')
    // the bar: 48 tall, centred under the paper
    const [bb, paper] = [
      await box(bar(page)),
      await box(page.locator('.pk-ontable .pk-spread')),
    ]
    near(bb.height, 48, 'bar height')
    // centred on the table (the kit's bar; the paper keeps its even-pixel box, so it may sit 1 px off)
    const table = await box(page.locator('.pk-table'))
    near(bb.x + bb.width / 2, table.x + table.width / 2, 'bar centre')
    expect(
      Math.abs(bb.x + bb.width / 2 - (paper.x + paper.width / 2)),
    ).toBeLessThanOrEqual(1)
    expect(bb.y).toBeGreaterThan(paper.y + paper.height)
    expect(await paints(shuffle(page))).toBe(true)
    // no native title anywhere in the bar
    await expect(bar(page).locator('[title]')).toHaveCount(0)
    // under the pointer: lifted, its name in the plain tooltip 14 px above
    const second = tiles(page).nth(1)
    const hb = await box(second)
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2, {
      steps: 2,
    })
    await expect.poll(() => css(second, 'transform')).toBe(LIFTED)
    const tip = page.locator('.pk-tip')
    await expect(tip).toHaveText(
      (await second.getAttribute('aria-label')) ?? '',
    )
    await expect(tip).toHaveAttribute('data-plain', '')
    await expect(tip).not.toHaveAttribute('data-entering', /.*/)
    const [tb, pb] = [await box(second), await box(tip)]
    near(tb.y - (pb.y + pb.height), 14, 'tooltip gap')
    near(pb.x + pb.width / 2, tb.x + tb.width / 2, 'tooltip centre')
  })

  test(`Y1 a single page: the page thumbs, 43 × 32 with no fold line, one pressed, painted (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    // the last page (page 20) alone, a photo on it
    const last = await page.evaluate(
      () =>
        ((
          window as unknown as TestWindow
        ).__photobooksProject?.getBookStoreSnapshot().book.spreads.length ??
          0) - 1,
    )
    const { id: spreadId } = await spreadAt(page, last)
    const [frame] = await photoFrames(page, last)
    await dispatch(page, {
      type: 'place',
      spreadId,
      frameId: frame?.id,
      assetId: 'e2e-c',
    })
    await turnTo(page, last)
    const pageRow = bar(page).getByRole('radiogroup', {
      name: 'Layouts for this page',
    })
    await expect(pageRow).toBeVisible()
    await expect(
      bar(page).getByRole('radiogroup', { name: 'Layouts for this spread' }),
    ).toHaveCount(0)
    const pageTiles = pageRow.getByRole('radio')
    expect(await pageTiles.count()).toBeGreaterThanOrEqual(2)
    await expect
      .poll(() =>
        pageTiles.evaluateAll(
          (els) =>
            els.filter((e) => e.getAttribute('aria-checked') === 'true').length,
        ),
      )
      .toBe(1)
    await page.mouse.move(2, 400)
    const all = await pageTiles.all()
    const boxes = await Promise.all(all.map((t) => box(t)))
    for (const [i, b] of boxes.slice(1).entries()) {
      const before = boxes[i]
      expect(before).toBeDefined()
      near(b.x - ((before?.x ?? 0) + (before?.width ?? 0)), 8, 'tile gap')
    }
    for (const t of all) {
      const b = await box(t)
      near(b.width, 43, 'page tile width')
      near(b.height, 32, 'page tile height')
      // no fold line on a page thumb
      expect(
        await t.evaluate((el) => getComputedStyle(el, '::after').content),
      ).toBe('none')
      // paint: the tile is what the pointer meets at its centre
      expect(await paints(t)).toBe(true)
      expect(await paintedAt(page, t, '.pk-lay')).toBe(
        await t.getAttribute('aria-label'),
      )
    }
  })

  test(`Y2 Shuffle walks every layout once from the first, then returns; one named step each (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await tiles(page).first().click()
    await expect(tiles(page).first()).toHaveAttribute('aria-checked', 'true')
    const from = await layoutOf(page)
    const seen = await walk(page, from)
    expect(seen.at(-1)).toBe(from)
    // every layout once before the first comes back
    expect(new Set(seen).size).toBe(seen.length)
    expect(seen.length).toBeGreaterThanOrEqual(3)
    // the photos stay placed through the walk
    expect((await placed(page, 1)).sort()).toEqual(['e2e-a', 'e2e-b'])
    // each press is its own step, named
    expect(await undoName(page)).toMatch(/^Undo Change the layout/)
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page)).toBe(seen.at(-2))
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page)).toBe(seen.at(-3))
    // a tile's click is a step of the same name
    await tiles(page).nth(1).click()
    expect(await undoName(page)).toMatch(/^Undo Change the layout/)
  })

  test(`Y5 a 4-photo spread to a 2-frame layout: two photos back in the tray, the sentence (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    const { id } = await spreadAt(page, 1)
    await page.evaluate((spreadId) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.take(
        spreadId,
        '4-grid',
      )
    }, id)
    await expect.poll(async () => (await photoFrames(page, 1)).length).toBe(4)
    await fill(page, ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d'])
    await expect.poll(async () => (await placed(page, 1)).length).toBe(4)
    await page.evaluate((spreadId) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.take(
        spreadId,
        'one-per-page',
      )
    }, id)
    await expect.poll(async () => (await placed(page, 1)).length).toBe(2)
    const toast = page.getByRole('status').filter({
      hasText: '2 photos left in the tray',
    })
    await expect(toast).toBeVisible()
    // paint: the toast is what shows at its centre
    expect(await paints(toast)).toBe(true)
    // the two left out are still the book's photos (in the tray), only unplaced
    const left = await page.evaluate(
      () =>
        (
          window as unknown as {
            __photobooksProject?: {
              getBookStoreSnapshot: () => { book: { gallery: string[] } }
            }
          }
        ).__photobooksProject?.getBookStoreSnapshot().book.gallery ?? [],
    )
    expect(left).toEqual(
      expect.arrayContaining(['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d']),
    )
  })

  test(`Y6 ⇧] ⇧[ step the layouts; the presses undo in one step; ] alone does nothing; the caption stays (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    const { id: spreadId } = await spreadAt(page, 1)
    const [frame] = await photoFrames(page, 1)
    await dispatch(page, {
      type: 'setFrameCaption',
      spreadId,
      frameId: frame?.id,
      caption: 'Kept words',
    })
    await tiles(page).first().click()
    const start = await layoutOf(page)
    await page.mouse.move(2, 400)
    await page.keyboard.press('BracketRight')
    expect(await layoutOf(page)).toBe(start)
    await page.keyboard.press('Shift+BracketRight')
    await expect.poll(() => layoutOf(page)).not.toBe(start)
    const one = await layoutOf(page)
    await page.keyboard.press('Shift+BracketRight')
    await expect.poll(() => layoutOf(page)).not.toBe(one)
    await page.keyboard.press('Shift+BracketLeft')
    await expect.poll(() => layoutOf(page)).toBe(one)
    const captions = (await photoFrames(page, 1)).map((f) => f.caption)
    expect(captions).toContain('Kept words')
    // M315: each press is a step of its own
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page)).not.toBe(one)
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page)).toBe(one)
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page)).toBe(start)
  })

  test(`Y6 no photo: no row, Shuffle off; a change that drops none says nothing (${at})`, async ({
    page,
  }) => {
    await openSpread(page, size)
    await turnTo(page, 2)
    await expect(bar(page).getByRole('radiogroup')).toHaveCount(0)
    await expect(shuffle(page)).toHaveAttribute('aria-disabled', 'true')
    await turnTo(page, 1)
    await expect(tiles(page)).toHaveCount(3)
    await shuffle(page).click()
    await shuffle(page).click()
    expect((await placed(page, 1)).sort()).toEqual(['e2e-a', 'e2e-b'])
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })
}
