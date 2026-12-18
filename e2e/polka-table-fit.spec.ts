import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 104 M310 (design-r104-table-fit): in Arrange the open spread of a book whose proportion is not the sample's
// fits the table. The kit's `OnTable` place takes the spread's aspect `a` (width / height of both pages): width
// floor(min(W − 56, (H − 40) × a)) with H the table less the bar's 76, height width / a, centred on whole pixels
// (one pixel more by the even-guides rule). A5 portrait (14.8 × 21 cm) at three windows, opened in Arrange, from
// the whole book and by a low-res row's `Show`; the 28 × 21 sample stays 1384 × 519 at 1440 × 900.

const PAGES = 20
const BAR_ZONE = 76
const A5 = { widthMm: 148, heightMm: 210 }
const SAMPLE = { widthMm: 280, heightMm: 210 }
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
] as const

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface FitWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaFinish?: { rows: (rows: readonly unknown[] | null) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as FitWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, 20 pages of `trim`. */
async function openProduct(
  page: Page,
  size: { width: number; height: number },
  trim: { widthMm: number; heightMm: number },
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
        const w = window as unknown as FitWindow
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
          w.__polkaFrame !== undefined &&
          w.__polkaFinish !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', ...trim })
  await dispatch(page, { type: 'setPageCount', pages: PAGES })
}

async function rect(page: Page, sel: string): Promise<Box> {
  const b = await page.locator(sel).first().boundingBox()
  if (b === null) throw new Error(`${sel} not drawn`)
  return b
}

/** The place's rule for a table box and an aspect, less the one-pixel nudge to even guides. */
function placeIn(table: Box, aspect: number): Box {
  const H = table.height - BAR_ZONE
  const width = Math.floor(Math.min(table.width - 56, (H - 40) * aspect))
  const height = width / aspect
  return {
    x: table.x + Math.round((table.width - width) / 2),
    y: table.y + Math.round((H - height) / 2),
    width,
    height,
  }
}

/** The pair stands at its place on the table, wholly above the bar, painted on top, nothing scrolled. */
async function expectFits(page: Page, aspect: number) {
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  const table = await rect(page, '.pk-table-view')
  const want = placeIn(table, aspect)
  await expect
    .poll(async () => {
      const got = await rect(page, '.pk-ontable-paper')
      return [
        Math.abs(got.x - want.x) <= 1,
        Math.abs(got.y - want.y) <= 1,
        Math.abs(got.width - want.width) <= 1,
        Math.abs(got.height - want.height) <= 1,
      ]
    })
    .toEqual([true, true, true, true])
  const paper = await rect(page, '.pk-ontable-paper')
  // inside the table and above the bar (and the tray under it)
  expect(paper.x).toBeGreaterThanOrEqual(table.x)
  expect(paper.y).toBeGreaterThanOrEqual(table.y)
  expect(paper.x + paper.width).toBeLessThanOrEqual(table.x + table.width)
  const bar = await rect(page, '.pk-spreadbar')
  expect(paper.y + paper.height).toBeLessThanOrEqual(bar.y)
  // painted: the paper is what stands at its top and bottom corners' insides (not cut, not covered)
  const hits = await page.evaluate((p) => {
    const at = (x: number, y: number) =>
      document.elementFromPoint(x, y)?.closest('.pk-ontable-paper') !== null
    return [
      at(p.x + 4, p.y + 4),
      at(p.x + p.width - 4, p.y + 4),
      at(p.x + 4, p.y + p.height - 4),
      at(p.x + p.width - 4, p.y + p.height - 4),
    ]
  }, paper)
  expect(hits).toEqual([true, true, true, true])
  // nothing scrolled: the paper's every box and the window at rest
  const scrolled = await page.locator('.pk-ontable-paper').evaluate((el) => {
    const out: string[] = []
    for (let n: Element | null = el; n !== null; n = n.parentElement) {
      if (n.scrollTop !== 0 || n.scrollLeft !== 0) out.push(n.className)
    }
    if (window.scrollY !== 0) out.push('window')
    return out
  })
  expect(scrolled).toEqual([])
}

const aspectOf = (trim: { widthMm: number; heightMm: number }) =>
  (2 * trim.widthMm) / trim.heightMm

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`M310 ${at}: an A5 portrait spread opened in Arrange fits the table`, async ({
    page,
  }) => {
    await openProduct(page, size, A5)
    await page.evaluate(() => {
      ;(window as unknown as FitWindow).__polkaFrame?.open(1)
    })
    await expectFits(page, aspectOf(A5))
    // the table's height is the bound: the pair is narrower than the table's room across
    const paper = await rect(page, '.pk-ontable-paper')
    const table = await rect(page, '.pk-table-view')
    expect(paper.width).toBeLessThan(table.width - 56)
  })
}

test('M310 1280 × 720: an A5 portrait spread opened from the whole book fits, nothing scrolled', async ({
  page,
}) => {
  await openProduct(page, SIZES[1], A5)
  // the editor opens on the whole book
  await expect(page.locator('.pk-frame')).toHaveAttribute('data-view', 'book')
  const cell = page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('listitem', { name: /^Pages 4–5(,|$)/ })
  await cell.dblclick()
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 4–5',
  )
  await expectFits(page, aspectOf(A5))
})

test('M310 1280 × 720: a low-res row’s Show opens the A5 portrait spread fitted, nothing scrolled', async ({
  page,
}) => {
  await openProduct(page, SIZES[1], A5)
  await page.evaluate(() => {
    ;(window as unknown as FitWindow).__polkaFinish?.rows([
      { id: 'dpi-below-warn', count: 1, text: 'x', pages: [8] },
    ])
  })
  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Finish' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Finish' })
  await sheet
    .getByRole('link', { name: /^Show: 1 photo under 200 ppi/ })
    .click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 8–9',
  )
  await expectFits(page, aspectOf(A5))
})

// Round 110 M322 (design-r110-design-stage-size): in Design the stage and its paper take the spread's own proportion,
// so an A5 portrait spread is not cut at the sample's 560 / 210 and a frame's handles stand on its drawn box.
const DESIGN_SIZES = [
  { size: SIZES[0], paper: { x: 83.78, y: 76, width: 972.2, height: 689.73 } },
  { size: SIZES[1], paper: { width: 718.58, height: 509.8 } },
] as const
/** An empty frame low on page 9 (mm of the 296 × 210 spread): its bottom lies under the sample's 560 / 210 cut. */
const LOW = { x: 170, y: 60, width: 100, height: 140 }

interface DesignWindow extends FitWindow {
  __photobooksProject?: FitWindow['__photobooksProject'] & {
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: { id: string }[] }[] }
    }
  }
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1

/** The book's spread `i` as the store holds it. */
async function spreadAt(page: Page, i: number) {
  const spread = await page.evaluate(
    (at) =>
      (
        window as unknown as DesignWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[at],
    i,
  )
  if (spread === undefined) throw new Error(`no spread ${String(i)}`)
  return spread
}

for (const { size, paper: want } of DESIGN_SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`M322 ${at}: an A5 portrait spread in Design is whole, its bottom reachable, handles on the frame`, async ({
    page,
  }) => {
    await openProduct(page, size, A5)
    const spread = await spreadAt(page, 4)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId: spread.id,
      frameIds: spread.frames.map((f) => f.id),
    })
    await dispatch(page, {
      type: 'addFrame',
      spreadId: spread.id,
      rect: LOW,
      id: 'low',
    })
    await page.evaluate(() => {
      ;(window as unknown as FitWindow).__polkaFrame?.open(4)
    })
    await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
      'aria-label',
      'Pages 8–9',
    )
    await page
      .locator('.pk-mode')
      .getByRole('radio', { name: 'Design', exact: true })
      .click()
    const paper = page.locator('.pk-design-paper')
    await expect(paper).toHaveAttribute('aria-label', 'Pages 8–9')

    // the paper is the spread's own box, the selection's layer over it the same
    await expect
      .poll(async () => {
        const got = await rect(page, '.pk-design-paper')
        return [
          'x' in want ? near(got.x, want.x) : true,
          'y' in want ? near(got.y, want.y) : true,
          near(got.width, want.width),
          near(got.height, want.height),
        ]
      })
      .toEqual([true, true, true, true])
    const box = await rect(page, '.pk-design-paper')
    const over = await rect(page, '.pk-design-over')
    expect([over.width, over.height]).toEqual([box.width, box.height])

    // the bottom is reachable: at 90 % of its height the paper (or a frame on it) is what stands there
    const hit = await page.evaluate((p) => {
      const y = p.y + p.height * 0.9
      return [p.x + p.width * 0.25, p.x + p.width * 0.75].map((x) =>
        document
          .elementsFromPoint(x, y)
          .some((el) => el.closest('.pk-design-paper, .pk-design-frame')),
      )
    }, box)
    expect(hit).toEqual([true, true])

    // the frame's drawn box (the paper's empty slot), its box in the layer and its handles agree
    const slot = await rect(page, '.pk-design-paper .pk-slot')
    const fb = await rect(page, '.pk-design-frame[data-frame="low"]')
    await page.mouse.click(fb.x + fb.width / 2, fb.y + fb.height / 2)
    await expect(page.locator('.pk-handles')).toHaveCount(1)
    const handles = page.locator('.pk-handles [data-handle]')
    const marks = await handles.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }),
    )
    const xs = marks.map((m) => m.x)
    const ys = marks.map((m) => m.y)
    const spanned = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    }
    for (const b of [fb, spanned]) {
      expect([
        near(b.x, slot.x),
        near(b.y, slot.y),
        near(b.width, slot.width),
        near(b.height, slot.height),
      ]).toEqual([true, true, true, true])
    }
    // and the frame's bottom lies below the sample's 560 / 210 cut, inside the paper
    expect(slot.y + slot.height).toBeGreaterThan(
      box.y + box.width * (210 / 560),
    )
    expect(slot.y + slot.height).toBeLessThanOrEqual(box.y + box.height + 1)
  })
}

test('M310 1440 × 900: the 28 × 21 sample stays 1384 × 519', async ({
  page,
}) => {
  await openProduct(page, SIZES[0], SAMPLE)
  await page.evaluate(() => {
    ;(window as unknown as FitWindow).__polkaFrame?.open(1)
  })
  await expectFits(page, aspectOf(SAMPLE))
  const paper = await rect(page, '.pk-ontable-paper')
  expect(paper.width).toBe(1384)
  expect(paper.height).toBeCloseTo(519, 0)
})
