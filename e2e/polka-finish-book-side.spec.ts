import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Round 98, M292 (Designer parity rd-prod-w6 p1): the book's side box takes the book's proportion at height 225
// (width = 225 × w / h); past 300 wide it is 300 × (300 × h / w); centred where it stands; crop marks on the box.
// An A5 portrait book (14.8 × 21 cm) is 158.57 × 225, centred where the kit's 300 × 225 sample stands (FS01), its
// eight crop marks painted at the box's corners, `14.8 × 21 cm` 34 under it. Rects from the scrim, ≤ 0.5 px.

const W900 = { width: 1440, height: 900 }
const HALF = 0.5
const A5 = { width: (225 * 14.8) / 21, height: 225 }

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface ProductWindow {
  __polkaFinish?: unknown
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
  }
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const book = (page: Page) => sheet(page).locator('.pk-finish-book-cover')

async function rectFrom(page: Page, loc: Locator): Promise<Rect> {
  const s = await page.locator('.pk-finish-scrim').boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, width: b.width, height: b.height }
}

function expectRect(got: Rect, want: Partial<Rect>, what: string) {
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(got[k as keyof Rect] - v),
      `${what} ${k} = ${String(got[k as keyof Rect])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(HALF)
}

const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })

async function openKit(page: Page, scenario: string): Promise<Rect> {
  await page.setViewportSize(W900)
  await page.goto(
    `/uikit/#/full/finish-sheet?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return rectFrom(page, book(page))
}

/** `?ui=polka` opens the test library's book; the book is set to A5 portrait, then Finish. */
async function openProductA5(page: Page) {
  await page.setViewportSize(W900)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as ProductWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFinish !== undefined
        )
      }),
    )
    .toBe(true)
  await page.evaluate(() => {
    const api = (window as unknown as ProductWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests({
      type: 'setTrim',
      widthMm: 148,
      heightMm: 210,
    })
  })
  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Finish' })
    .click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Every crop mark's middle and a point 5 px off it (across the mark), from the side's corner: 1 px lines, 16 long,
 *  7 clear of the box. A 3 px run across each line, so a mark snapped to either device pixel is found. */
function cropProbes(box: Rect, side: Rect) {
  const [l, t] = [box.x - side.x, box.y - side.y]
  const [r, b] = [l + box.width, t + box.height]
  const across = (x: number, y: number, dx: number, dy: number) =>
    [-1, 0, 1].map((d) => ({
      x: Math.round(x + d * dx),
      y: Math.round(y + d * dy),
    }))
  // horizontal marks at the top and bottom edge, left and right of the box; vertical ones above and below
  const marks = [
    { at: [l - 15, t], horizontal: true },
    { at: [r + 15, t], horizontal: true },
    { at: [l - 15, b - 1], horizontal: true },
    { at: [r + 15, b - 1], horizontal: true },
    { at: [l, t - 15], horizontal: false },
    { at: [r - 1, t - 15], horizontal: false },
    { at: [l, b + 15], horizontal: false },
    { at: [r - 1, b + 15], horizontal: false },
  ] as const
  return marks.map(({ at: [x, y], horizontal }) => ({
    on: horizontal ? across(x, y, 0, 1) : across(x, y, 1, 0),
    off: horizontal
      ? [{ x: Math.round(x), y: Math.round(y + (y > t ? 6 : -6)) }]
      : [{ x: Math.round(x + (x > l ? 6 : -6)), y: Math.round(y) }],
  }))
}

const dark = (p: number[] | undefined) =>
  p !== undefined && Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255) < 120

test.describe('M292 the book side box takes the book proportion', () => {
  test('kit: the sample 28 × 21 is 300 × 225, the A5 portrait story 158.57 × 225 at the same centre', async ({
    page,
  }) => {
    const sample = await openKit(page, 'At rest')
    expectRect(sample, { width: 300, height: 225 }, 'sample')
    const a5 = await openKit(page, 'A5 portrait')
    expectRect(a5, { ...A5, ...centreBox(centre(sample)) }, 'A5')
    await expect(
      sheet(page).locator('.pk-finish-book-facts > :first-child'),
    ).toHaveText('14.8 × 21 cm')
  })

  test('prod: an A5 portrait book is 158.57 × 225, centred at the kit centre, crop marks painted on its corners', async ({
    page,
  }) => {
    const kit = await openKit(page, 'At rest')
    await openProductA5(page)
    const box = await rectFrom(page, book(page))
    expectRect(box, { ...A5, ...centreBox(centre(kit)) }, 'book')
    // the cover face fills the box
    expectRect(
      await rectFrom(page, book(page).locator('.pk-cover')),
      box,
      'cover face',
    )
    // `14.8 × 21 cm` under it, 34 below the box, centred on it
    const size = sheet(page).locator('.pk-finish-book-facts > :first-child')
    await expect(size).toHaveText('14.8 × 21 cm')
    const facts = await rectFrom(
      page,
      sheet(page).locator('.pk-finish-book-facts'),
    )
    expectRect(facts, { y: box.y + box.height + 34 }, 'facts')
    expect(
      Math.abs(centre(facts).x - centre(box).x),
      'facts centred under the book',
    ).toBeLessThanOrEqual(HALF)
    // paint: each of the eight crop marks is ink at the box's corners, the paper 5 px off it
    const sideLoc = sheet(page).locator('.pk-finish-book')
    const side = await rectFrom(page, sideLoc)
    for (const [i, probe] of cropProbes(box, side).entries()) {
      const on = await pixelsAt(sideLoc, probe.on)
      expect(
        on.some(dark),
        `mark ${String(i + 1)}: ${JSON.stringify(on)}`,
      ).toBe(true)
      const off = await pixelsAt(sideLoc, probe.off)
      expect(
        off.some(dark),
        `beside mark ${String(i + 1)}: ${JSON.stringify(off)}`,
      ).toBe(false)
    }
  })
})

/** The box whose centre is `c`, as x / y for an A5 book. */
function centreBox(c: { x: number; y: number }) {
  return { x: c.x - A5.width / 2, y: c.y - A5.height / 2 }
}
