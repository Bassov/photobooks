import type { Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §9 P12 (polka-spread-arrange) with rd-prod-w2-1 §9 P12: one spread in Arrange on the
// new editor's table. The kit's `pasteboard-workspace` "Spread" places the paper by `OnTable`'s rule (as large as
// fits 56 px narrower than the table and 40 px lower than it less the bar's 76, centred on whole pixels); the
// product stands the same part over its own table. A 20-page test book: page 1 and page 20 stand alone.

const PAGES = 20
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
/** The kit's spread aspect (560 × 210 mm) and its bar's zone (`OnTable.tsx`). */
const ASPECT = 560 / 210
const BAR_ZONE = 76

interface FrameWindow {
  __polkaFrame?: { open: (index?: number) => void }
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The book store as the test build exposes it (`projectSession.ts`). */
interface BookWindow {
  __photobooksProject?: {
    getBookStoreSnapshot: () => {
      book: {
        spreads: {
          id: string
          frames: { id: string; kind?: string; caption?: string }[]
        }[]
      }
    }
  }
}

/** The frames of spread `index` that take a photo. */
function photoFrames(page: Page, index: number): Promise<string[]> {
  return page.evaluate((i) => {
    const api = (window as unknown as BookWindow).__photobooksProject
    return (api?.getBookStoreSnapshot().book.spreads[i]?.frames ?? [])
      .filter((f) => f.kind !== 'text')
      .map((f) => f.id)
  }, index)
}

function spreadIdAt(page: Page, index: number): Promise<string> {
  return page.evaluate((i) => {
    const api = (window as unknown as BookWindow).__photobooksProject
    const id = api?.getBookStoreSnapshot().book.spreads[i]?.id
    if (id === undefined) throw new Error(`no spread ${String(i)}`)
    return id
  }, index)
}

/** The captions of spread 1's photo frames. */
function captions(page: Page): Promise<(string | null)[]> {
  return page.evaluate(() => {
    const api = (window as unknown as BookWindow).__photobooksProject
    return (api?.getBookStoreSnapshot().book.spreads[1]?.frames ?? [])
      .filter((f) => f.kind !== 'text')
      .map((f) => f.caption ?? null)
  })
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, 20 pages of 28 × 21 cm, two photos on
 *  pages 2–3. */
async function openProduct(
  page: Page,
  size: { width: number; height: number } = SIZES[0],
) {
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
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          (window as unknown as FrameWindow).__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: PAGES })
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a', 'e2e-b'] })
  const spreadId = await spreadIdAt(page, 1)
  const frames = await photoFrames(page, 1)
  expect(frames.length).toBeGreaterThanOrEqual(2)
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: frames[0],
    assetId: 'e2e-a',
  })
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: frames[1],
    assetId: 'e2e-b',
  })
  // a small photo high on page 2: a caption has room under it
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-c'] })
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
  await page.evaluate(() => document.fonts.ready)
}

async function openSpread(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as FrameWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const paper = (page: Page) => page.locator('.pk-ontable-paper')
const pagesName = (page: Page) =>
  page.locator('.pk-ontable .pk-spread').getAttribute('aria-label')

async function rect(page: Page, sel: string): Promise<Box> {
  const b = await page.locator(sel).first().boundingBox()
  if (b === null) throw new Error(`${sel} not drawn`)
  return b
}

/** The photo on the paper whose lower edge is highest: a caption has room under it. */
async function highestPhoto(page: Page): Promise<Box> {
  const boxes = await page.locator('.pk-ontable .pk-slot').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  const [top] = boxes.sort((a, b) => a.y + a.height - (b.y + b.height))
  if (top === undefined) throw new Error('no photo on the paper')
  return top
}

/** `OnTable`'s place for a table box (its `placeIn`), less the one-pixel nudge to even guides. */
function placeIn(table: Box): Box {
  const H = table.height - BAR_ZONE
  const width = Math.floor(Math.min(table.width - 56, (H - 40) * ASPECT))
  const height = width / ASPECT
  return {
    x: table.x + Math.round((table.width - width) / 2),
    y: table.y + Math.round((H - height) / 2),
    width,
    height,
  }
}

function expectNear(got: Box, want: Box, tol: number, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what}.${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(tol)
  }
}

/** The kit's "Spread" scenario at a window size: its table and its paper. */
async function kitSpread(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto(
    `/uikit/#/full/pasteboard-workspace?scenario=${encodeURIComponent('Spread')}&still=1`,
  )
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  return {
    table: await rect(page, '.pk-table-view'),
    paper: await rect(page, '.pk-ontable-paper'),
  }
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`A1 ${at}: the pair stands where the kit's "Spread" stands it on its table; pages 1 and 20 are its halves`, async ({
    page,
  }) => {
    const kit = await kitSpread(page, size)
    // the kit's own place follows OnTable's rule on its table
    expectNear(kit.paper, placeIn(kit.table), 1, 'kit paper')

    await openProduct(page, size)
    await openSpread(page, 1)
    expect(await pagesName(page)).toBe('Pages 2–3')
    const table = await rect(page, '.pk-table-view')
    const pair = await rect(page, '.pk-ontable-paper')
    // the kit's rule on the product's table (its height differs by the tray, a stand-in until P10)
    expectNear(pair, placeIn(table), 1, 'pair')
    expect(table.width).toBe(kit.table.width)
    expectNear(
      { ...pair, y: 0, height: 0 },
      { ...kit.paper, y: 0, height: 0 },
      1,
      'pair vs kit, across',
    )
    // painted: the paper's page colour inside its corner, the paper box on top at its middle
    const [corner] = await pixelsAt(paper(page), [{ x: 3, y: 3 }])
    expect(corner?.slice(0, 3)).toEqual([255, 255, 255])
    const hit = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('.pk-ontable-paper') !== null,
      [pair.x + pair.width / 2, pair.y + 4] as const,
    )
    expect(hit).toBe(true)

    // page 1: the right half of the pair's box; page 20: the left half; the fold at the same x
    await openSpread(page, 0)
    expect(await pagesName(page)).toBe('Page 1')
    const first = await rect(page, '.pk-ontable-paper')
    expectNear(
      first,
      { ...pair, x: pair.x + pair.width / 2, width: pair.width / 2 },
      1,
      'page 1',
    )
    await openSpread(page, PAGES / 2)
    expect(await pagesName(page)).toBe(`Page ${String(PAGES)}`)
    const last = await rect(page, '.pk-ontable-paper')
    expectNear(last, { ...pair, width: pair.width / 2 }, 1, 'page 20')
    // nothing painted on the other half: the table shows there
    const empty = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('.pk-ontable-paper') ?? null,
      [last.x + last.width * 1.5, last.y + last.height / 2] as const,
    )
    expect(empty).toBeNull()
  })
}

test('the table’s camera carries the paper: Ctrl + zooms it about the table, Ctrl 0 stands it back', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 1)
  const fit = await rect(page, '.pk-ontable-paper')
  await page.keyboard.press('Control+Equal')
  await expect
    .poll(async () => (await rect(page, '.pk-ontable-paper')).width)
    .toBeGreaterThan(fit.width + 10)
  await page.keyboard.press('Control+0')
  await expect
    .poll(async () => (await rect(page, '.pk-ontable-paper')).width)
    .toBe(fit.width)
  expectNear(await rect(page, '.pk-ontable-paper'), fit, 0.5, 'back at fit')
})

// past the first and the last spread ← → walk on to the Cover and the endpapers: e2e/polka-cover-pager.spec.ts (P36b)
test('A2 ← → move through the spreads; Esc and the kit’s back control go to the whole book', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 0)
  expect(await pagesName(page)).toBe('Page 1')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 2–3',
  )
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 4–5',
  )
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 2–3',
  )

  await openSpread(page, PAGES / 2)
  expect(await pagesName(page)).toBe(`Page ${String(PAGES)}`)

  // Esc with nothing picked: the whole book
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-ontable')).toHaveCount(0)
  await expect(
    page.locator('header.pk-topbar').getByRole('button', { name: 'Books' }),
  ).toBeVisible()

  // the kit's back control in the bar
  await openSpread(page, 1)
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  await expect(page.locator('.pk-ontable')).toHaveCount(0)
})

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`A2 ${at}: the kit’s SpreadBar under the paper: pager words over the book, arrows turn it, Next off at the end`, async ({
    page,
  }) => {
    await openProduct(page, size)
    // endpapers off: the last spread ends the walk; the Cover stands before page 1 (P36b)
    await dispatch(page, { type: 'setEndpapersEnabled', enabled: false })
    await openSpread(page, 1)
    const bar = page.locator('.pk-spreadbar')
    const words = bar.locator('.pk-pager-label')
    const prev = bar.getByRole('button', { name: 'Previous spread' })
    const next = bar.getByRole('button', { name: 'Next spread' })
    await expect(words).toHaveText(`2–3 / ${String(PAGES)}`)

    // painted under the paper: centred on the table, 16 px above its lower edge, on top at its middle
    const table = await rect(page, '.pk-table')
    const box = await rect(page, '.pk-spreadbar')
    const pair = await rect(page, '.pk-ontable-paper')
    expect(
      Math.abs(box.x + box.width / 2 - (table.x + table.width / 2)),
    ).toBeLessThanOrEqual(1)
    expect(
      Math.abs(table.y + table.height - 16 - (box.y + box.height)),
    ).toBeLessThanOrEqual(1)
    expect(box.y).toBeGreaterThan(pair.y + pair.height)
    const label = await rect(page, '.pk-spreadbar .pk-pager-label')
    const hit = await page.evaluate(
      ([x, y]) =>
        document
          .elementFromPoint(x, y)
          ?.closest('.pk-spreadbar .pk-pager-label') !== null,
      [label.x + label.width / 2, label.y + label.height / 2] as const,
    )
    expect(hit).toBe(true)

    await next.click()
    await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
      'aria-label',
      'Pages 4–5',
    )
    await expect(words).toHaveText(`4–5 / ${String(PAGES)}`)
    await prev.click()
    await prev.click()
    await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
      'aria-label',
      'Page 1',
    )
    await expect(words).toHaveText(`1 / ${String(PAGES)}`)
    await expect(prev).toBeEnabled()
    await expect(next).toBeEnabled()

    await openSpread(page, PAGES / 2)
    await expect(words).toHaveText(`${String(PAGES)} / ${String(PAGES)}`)
    await expect(next).toBeDisabled()
    await expect(prev).toBeEnabled()
    // off: faded as the kit draws it
    expect(await next.evaluate((el) => getComputedStyle(el).opacity)).toBe(
      '0.28',
    )
  })
}

test('a click picks a photo, a click on the table and Esc let it go; ← → wait while it is picked', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 1)
  const b = await rect(page, '.pk-ontable .pk-slot')
  // what is under the pointer is the paper's slot, not a layer over it
  const under = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('.pk-ontable-paper') !== null,
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
  expect(under).toBe(true)
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  const spread = page.locator('.po-spread')
  await expect(spread).toHaveAttribute('data-picked', /.+/)
  await page.keyboard.press('ArrowRight')
  expect(await pagesName(page)).toBe('Pages 2–3')
  // the table beside the paper
  const table = await rect(page, '.pk-table-view')
  await page.mouse.click(table.x + 8, table.y + table.height / 2)
  await expect(spread).not.toHaveAttribute('data-picked', /.+/)
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await expect(spread).toHaveAttribute('data-picked', /.+/)
  await page.keyboard.press('Escape')
  await expect(spread).not.toHaveAttribute('data-picked', /.+/)
  await expect(page.locator('.pk-ontable')).toHaveCount(1)
})

test('A4 Caption: the kit’s field under the photo; kept in one step named in Undo’s tooltip, Ctrl Z takes it back', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 1)
  const b = await highestPhoto(page)
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2)
  const field = page.getByRole('textbox', { name: 'Caption' })
  await expect(field).toBeFocused()
  // the kit's place: 9 px under the photo, its first letter under the photo's left edge (8 px padding)
  const f = await rect(page, '.pk-capfield')
  expect(Math.abs(f.y - (b.y + b.height + 9))).toBeLessThanOrEqual(1)
  expect(Math.abs(f.x - (b.x - 8))).toBeLessThanOrEqual(1)
  const drawn = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.classList.contains('pk-capfield'),
    [f.x + f.width / 2, f.y + f.height / 2] as const,
  )
  expect(drawn).toBe(true)
  await field.fill('Bangkok, June')
  await page.keyboard.press('Enter')
  await expect(field).toHaveCount(0)

  const caption = () => captions(page)
  expect(await caption()).toContain('Bangkok, June')
  const undo = page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Undo', exact: true })
  // React Aria shows a tooltip only after it has seen the pointer move, nothing focused
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(700, 400)
  const u = await rect(page, 'header.pk-topbar button[aria-label="Undo"]')
  await page.mouse.move(u.x + u.width / 2, u.y + u.height / 2, { steps: 2 })
  await expect(page.getByRole('tooltip')).toHaveText(/^Undo Edit caption/)
  await expect(undo).toBeEnabled()
  await page.mouse.move(0, 0)
  await page.keyboard.press('Control+z')
  await expect.poll(caption).not.toContain('Bangkok, June')
})
