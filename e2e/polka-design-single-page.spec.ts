import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 112 M326 (design-r112-design-single-page): in Design a single page (page 1, the last page) is its own half
// of the spread's place, on its side; the paper is the page alone and the frame, its line and its handles stand on
// one box. The camera, Fit and zoom stay the spread's: at 1440 × 900 an A5 portrait pair is 972.2 × 689.73 at
// 83.78, 76 (M322), the last page its left half, page 1 its right half.

const PAGES = 20
const A5 = { widthMm: 148, heightMm: 210 }
const SIZE = { width: 1440, height: 900 }
/** An empty frame on the page (mm of the page): clear of the page's middles and edges, so no snap catches it. */
const FRAME = { x: 23, y: 37, width: 61, height: 83 }

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface SingleWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: { id: string }[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as SingleWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

async function rect(page: Page, sel: string): Promise<Box> {
  const b = await page.locator(sel).first().boundingBox()
  if (b === null) throw new Error(`${sel} not drawn`)
  return b
}

const near = (a: number, b: number, by = 1) => Math.abs(a - b) <= by

/** The test library's book, 20 A5 portrait pages, spread `index` holding one empty frame, open in Design. */
async function openInDesign(page: Page, index: 'first' | 'last') {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as SingleWindow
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
  await dispatch(page, { type: 'setTrim', ...A5 })
  await dispatch(page, { type: 'setPageCount', pages: PAGES })
  const { at, spread } = await page.evaluate((which) => {
    const spreads = (
      window as unknown as SingleWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads
    if (spreads === undefined) throw new Error('no book')
    const i = which === 'first' ? 0 : spreads.length - 1
    const found = spreads[i]
    if (found === undefined) throw new Error('no spread')
    return { at: i, spread: found }
  }, index)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    rect: FRAME,
    id: 'one',
  })
  await page.evaluate((i) => {
    ;(window as unknown as SingleWindow).__polkaFrame?.open(i)
  }, at)
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-paper')).toBeVisible()
}

/** The box the handles' middles span. */
async function handlesBox(page: Page): Promise<Box> {
  const marks = await page
    .locator('.pk-handles [data-handle]')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }),
    )
  const xs = marks.map((m) => m.x)
  const ys = marks.map((m) => m.y)
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  }
}

const same = (a: Box, b: Box, by: number) => [
  near(a.x, b.x, by),
  near(a.y, b.y, by),
  near(a.width, b.width, by),
  near(a.height, b.height, by),
]

const CASES = [
  {
    which: 'last',
    name: 'Page 20',
    // the empty half: right of the last page, left of page 1
    away: 1,
    paper: { x: 83.78, y: 76, width: 486.1, height: 689.73 },
  },
  {
    which: 'first',
    name: 'Page 1',
    away: -1,
    paper: { x: 569.88, y: 76, width: 486.1, height: 689.73 },
  },
] as const

for (const { which, name, away, paper: want } of CASES) {
  test(`M326 1440 × 900: ${name} in Design is the page alone on its side, the frame on its handles`, async ({
    page,
  }) => {
    await openInDesign(page, which)
    const paper = page.locator('.pk-design-paper')
    await expect(paper).toHaveAttribute('aria-label', name)
    await expect
      .poll(async () => same(await rect(page, '.pk-design-paper'), want, 1))
      .toEqual([true, true, true, true])
    const box = await rect(page, '.pk-design-paper')
    const over = await rect(page, '.pk-design-over')
    expect(same(over, box, 0.5)).toEqual([true, true, true, true])

    // the page's paint stands in the paper's box: the drawn frame (its empty slot) is where the layer's frame is
    const slot = await rect(page, '.pk-design-paper .pk-slot')
    const frame = page.locator('.pk-design-frame[data-frame="one"]')
    const fb = await rect(page, '.pk-design-frame[data-frame="one"]')
    expect(same(fb, slot, 0.5)).toEqual([true, true, true, true])

    // a press on the pair's empty half picks nothing (what stands there is not the paper)
    const empty = {
      x: box.x + box.width / 2 + away * (box.width / 2 + 200),
      y: fb.y + fb.height / 2,
    }
    const there = await page.evaluate(
      (p) =>
        document
          .elementsFromPoint(p.x, p.y)
          .some((el) => el.closest('.pk-design-paper, .pk-design-frame')),
      empty,
    )
    expect(there).toBe(false)
    await page.mouse.click(empty.x, empty.y)
    await expect(frame).not.toHaveAttribute('data-selected', '')
    await expect(page.locator('.pk-handles')).toHaveCount(0)

    // a press 20 px inside the frame's left edge picks it; its handles stand on its box
    await page.mouse.click(fb.x + 20, fb.y + fb.height / 2)
    await expect(frame).toHaveAttribute('data-selected', '')
    await expect(page.locator('.pk-handles')).toHaveCount(1)
    expect(same(await handlesBox(page), fb, 0.5)).toEqual([
      true,
      true,
      true,
      true,
    ])

    // a carry of 60, 30 px moves the frame 60, 30 px (snap off: nothing catches it)
    await page.keyboard.press('Shift+S')
    await expect(
      page.getByRole('button', { name: 'Snap', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false')
    const from = { x: fb.x + fb.width / 2, y: fb.y + fb.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let step = 1; step <= 6; step++) {
      await page.mouse.move(from.x + step * 10, from.y + step * 5)
    }
    await page.mouse.up()
    await expect
      .poll(async () => {
        const moved = await rect(page, '.pk-design-frame[data-frame="one"]')
        return [near(moved.x - fb.x, 60), near(moved.y - fb.y, 30)]
      })
      .toEqual([true, true])
    const moved = await rect(page, '.pk-design-frame[data-frame="one"]')
    expect(same(await handlesBox(page), moved, 0.5)).toEqual([
      true,
      true,
      true,
      true,
    ])
    expect(
      same(await rect(page, '.pk-design-paper .pk-slot'), moved, 0.5),
    ).toEqual([true, true, true, true])
  })
}
