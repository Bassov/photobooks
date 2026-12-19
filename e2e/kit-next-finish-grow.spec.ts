import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

/* rd-finish N4 (rd-finish-grow): the Finish sheet's growth in the new kit. Designer spec rd-finish 4.1 (the
   table), 5 (finish-sheet FS02–FS05), 6 (N4); numbers from shared/design/rd-finish/out/measure.json `cases`
   (x, y in the frame: the page, or a scenario's window). */
const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(sheet(page)).toBeVisible()
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const right = (page: Page) => sheet(page).locator('.pk-finish-body')
const side = (page: Page) => sheet(page).locator('.pk-finish-book')
const book = (page: Page) => sheet(page).locator('.pk-finish-book-cover')
const cross = (page: Page) => sheet(page).locator('.pk-finish-x')
const optionsHead = (page: Page) =>
  sheet(page)
    .locator('.pk-finish-opts')
    .getByRole('button', { name: /^Options/ })

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

type Box = Partial<Record<'x' | 'y' | 'width' | 'height', number>>

/** The frame's origin: a scenario's window, else the page. */
async function origin(page: Page) {
  const win = page.locator('.pk-finish-win')
  if ((await win.count()) === 0) return { x: 0, y: 0 }
  const b = await win.boundingBox()
  if (b === null) throw new Error('no window box')
  return b
}

/** A box in the frame against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Box) {
  const o = await origin(loc.page())
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  const got = { x: b.x - o.x, y: b.y - o.y, width: b.width, height: b.height }
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(got[k as keyof typeof got] - v),
      `${loc.toString()} ${k} = ${String(got[k as keyof typeof got])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** The right side: seen (its height) of all (its content's height). */
const seenOfAll = (page: Page) =>
  right(page).evaluate((el) => [el.clientHeight, el.scrollHeight])

interface Row {
  name: string
  slug: string
  scenario: string
  viewport?: { width: number; height: number }
  sheet: Box
  seen: [number, number]
  form: 'full' | 'narrow' | 'alone'
  side?: number
  book?: Box
}

// Spec 4.1's table, the rows the merged cards draw. `Options open` is FS02 (`13b`: a booklet, one line of words,
// the same 676.94). Not here: the rows with Published, website Saved, two runs and three failures (N6).
const ROWS: readonly Row[] = [
  {
    name: '1440 × 900, 13',
    slug: 'finish-sheet',
    scenario: 'At rest',
    sheet: { x: 200, y: 140, width: 1040, height: 620 },
    seen: [620, 620],
    form: 'full',
    side: 400,
    book: { x: 250, y: 314.75, width: 300, height: 225 },
  },
  {
    name: '1440 × 900, Options open (13b)',
    slug: 'finish-sheet',
    scenario: 'Grows down',
    sheet: { x: 200, y: 140, width: 1040, height: 676.94 },
    seen: [677, 677],
    form: 'full',
    side: 400,
    book: { x: 250, y: 314.75, width: 300, height: 225 },
  },
  {
    name: '1440 × 900, 15 check rows',
    slug: 'pdf-export',
    scenario: 'Long list',
    sheet: { x: 200, y: 140, width: 1040, height: 744 },
    seen: [744, 956],
    form: 'full',
    book: { x: 250, y: 314.75 },
  },
  {
    name: '1440 × 700, Options open',
    slug: 'finish-sheet',
    scenario: 'Grows down',
    viewport: { width: 1440, height: 700 },
    sheet: { x: 200, y: 40, width: 1040, height: 644 },
    seen: [644, 677],
    form: 'full',
    book: { x: 250, y: 214.75 },
  },
  {
    name: '1440 × 560, 13 (25)',
    slug: 'finish-sheet',
    scenario: 'Short window',
    sheet: { x: 200, y: 16, width: 1040, height: 528 },
    // the content of 13 is 568.82 tall (measure.json `rest-640x700`, `rest-1440x399`: of 569); the scenario keeps
    // the four rows of `13b` (R3 of Designer Spec rd-demo-book 4: a list of warnings in Finish)
    seen: [528, 569],
    form: 'full',
    book: { x: 250, y: 144.75 },
  },
  {
    name: '1440 × 560, Options open',
    slug: 'finish-sheet',
    scenario: 'Grows down',
    viewport: { width: 1440, height: 560 },
    sheet: { x: 200, y: 16, width: 1040, height: 528 },
    seen: [528, 677],
    form: 'full',
    book: { x: 250, y: 144.75 },
  },
  {
    name: '1440 × 400, Options open',
    slug: 'finish-sheet',
    scenario: 'Grows down',
    viewport: { width: 1440, height: 400 },
    sheet: { x: 200, y: 16, width: 1040, height: 368 },
    seen: [368, 677],
    form: 'full',
    book: { x: 250, y: 64.75, width: 300, height: 225 },
  },
  {
    name: '1440 × 399, Options open',
    slug: 'finish-sheet',
    scenario: 'Grows down',
    viewport: { width: 1440, height: 399 },
    sheet: { x: 400, y: 16, width: 640, height: 367 },
    seen: [367, 677],
    form: 'alone',
  },
  {
    name: '1072 × 768, 13',
    slug: 'finish-sheet',
    scenario: 'At rest',
    viewport: { width: 1072, height: 768 },
    sheet: { x: 16, y: 74, width: 1040, height: 620 },
    seen: [620, 620],
    form: 'full',
    side: 400,
    book: { x: 66, y: 248.75, width: 300, height: 225 },
  },
  {
    name: '1071 × 768, 13',
    slug: 'finish-sheet',
    scenario: 'At rest',
    viewport: { width: 1071, height: 768 },
    sheet: { x: 16, y: 74, width: 1039, height: 620 },
    seen: [620, 620],
    form: 'narrow',
    side: 399,
    book: { x: 66, y: 249.13, width: 299, height: 224.25 },
  },
  {
    name: '1024 × 768 (13g, FS04)',
    slug: 'finish-sheet',
    scenario: 'Window 1024',
    // the folder chosen (N8): the website card 130, the sheet 625.31 (measure.json `folder-1024x768`), over the
    // four rows of `13b` (R3 of Designer Spec rd-demo-book 4)
    sheet: { x: 16, y: 74, width: 992, height: 625.31 },
    seen: [625, 625],
    form: 'narrow',
    side: 352,
    book: { x: 66, y: 266.75, width: 252, height: 189 },
  },
  {
    name: '912 × 768, 13',
    slug: 'finish-sheet',
    scenario: 'At rest',
    viewport: { width: 912, height: 768 },
    sheet: { x: 16, y: 74, width: 880, height: 620 },
    seen: [620, 620],
    form: 'narrow',
    side: 240,
    book: { x: 66, y: 308.75, width: 140, height: 105 },
  },
  {
    name: '911 × 768, 13',
    slug: 'finish-sheet',
    scenario: 'At rest',
    viewport: { width: 911, height: 768 },
    sheet: { x: 135.5, y: 74, width: 640, height: 620 },
    seen: [620, 620],
    form: 'alone',
  },
  {
    name: '880 × 700 (FS05)',
    slug: 'finish-sheet',
    scenario: "No book's side",
    sheet: { x: 120, y: 40, width: 640, height: 620 },
    seen: [620, 620],
    form: 'alone',
  },
]

async function checkRow(page: Page, row: Row) {
  if (row.viewport) await page.setViewportSize(row.viewport)
  await open(page, row.slug, row.scenario)
  await expect(sheet(page)).toHaveAttribute('data-form', row.form)
  await expectBox(sheet(page), row.sheet)
  expect(await seenOfAll(page)).toEqual(row.seen)
  if (row.form === 'alone') await expect(side(page)).toBeHidden()
  if (row.side !== undefined) await expectBox(side(page), { width: row.side })
  if (row.book) await expectBox(book(page), row.book)
  // the cross: 34 × 34, 12 in from the sheet's top right corner, in every form
  const s = row.sheet
  await expectBox(cross(page), {
    x: (s.x ?? 0) + (s.width ?? 0) - 46,
    y: (s.y ?? 0) + 12,
    width: 34,
    height: 34,
  })
}

for (const row of ROWS)
  test(`spec 4.1: ${row.name}: the sheet's box, the right side seen of all, the form`, async ({
    page,
  }) => {
    await checkRow(page, row)
  })

test('spec 4.1: 640 × 700: the box only (the right side alone, 32 clear)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 700 })
  await open(page, 'finish-sheet', 'At rest')
  await expect(sheet(page)).toHaveAttribute('data-form', 'alone')
  await expectBox(sheet(page), { x: 16, y: 40, width: 608, height: 620 })
})

test('the window changes and the sheet follows: form, top edge, height', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'Grows down')
  await expectBox(sheet(page), { y: 140, height: 676.94 })
  await page.setViewportSize({ width: 1024, height: 560 })
  await expect(sheet(page)).toHaveAttribute('data-form', 'narrow')
  await expectBox(sheet(page), { x: 16, y: 16, width: 992, height: 528 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(sheet(page)).toHaveAttribute('data-form', 'full')
  await expectBox(sheet(page), { x: 200, y: 140, width: 1040, height: 676.94 })
})

interface Opening {
  frames: { t: number; h: number; overflow: string }[]
  start: number | null
}

/** Opens Options in the page and samples the sheet's height and the right side's overflow on every frame for
 *  `ms` from the press. `start`: the height transition's start time from the press (null when none ran): its
 *  frame's time (the vsync the frame began at). From an idle page the first frame comes 30–95 ms after the press
 *  (the browser restarts its frames); a press that lands after a vsync whose frame has not run yet starts the move
 *  before the press (CI run 50469031496: the move ended 238.55 ms after the press). `performance.now()` and the
 *  document timeline share one origin, so frame times and `start` compare directly. `late`: the press lands so by
 *  construction: the main thread stays busy past the next vsync (a frame is 16.7 ms) before it. */
const sampleOpening = (page: Page, ms: number, late = false) =>
  page.evaluate(
    async ({ ms, late }): Promise<Opening> => {
      const el = document.querySelector<HTMLElement>('.pk-finish')
      const body = document.querySelector<HTMLElement>('.pk-finish-body')
      const head = document.querySelector<HTMLElement>(
        '.pk-finish-opts .pk-disc button, .pk-finish-opts button',
      )
      if (!el || !body || !head) throw new Error('no sheet')
      const frames: Opening['frames'] = []
      let start: number | null = null
      if (late) {
        const vsync = await new Promise<number>((r) => requestAnimationFrame(r))
        while (performance.now() < vsync + 20) {
          // busy past the next vsync
        }
      }
      const t0 = performance.now()
      head.click()
      // read after each frame's paint (a task queued from rAF runs after the frame's layout, observers and paint)
      await new Promise<void>((done) => {
        const read = () => {
          const t = performance.now() - t0
          const move = el
            .getAnimations()
            .find(
              (a) =>
                a instanceof CSSTransition && a.transitionProperty === 'height',
            )
          if (start === null && typeof move?.startTime === 'number')
            start = move.startTime - t0
          frames.push({
            t,
            h: el.getBoundingClientRect().height,
            overflow: getComputedStyle(body).overflowY,
          })
          if (t < ms) requestAnimationFrame(tick)
          else done()
        }
        const tick = () => setTimeout(read, 0)
        requestAnimationFrame(tick)
      })
      return { frames, start }
    },
    { ms, late },
  )

/** The move from `13b`'s height to 620 (opening Options, pressed `late` or not): returns its start from the press
 *  and how many frames caught the edge between the heights. */
async function expectMove(page: Page, late: boolean) {
  // from `13b` (Options open over four rows), closing: the sample's list at rest is two rows, so opening
  // Options from it no longer grows the sheet (Designer Spec rd-demo-book 4, R2)
  await open(page, 'finish-sheet', 'Grows down')
  // the sheet's rise (420 ms) is over
  await sheet(page).evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  )
  expect(
    await sheet(page).evaluate((el) => {
      const cs = getComputedStyle(el)
      return [cs.transitionProperty, cs.transitionDuration]
    }),
  ).toEqual(['height', '0.24s'])
  await expect(optionsHead(page)).toBeVisible()
  const opening = await sampleOpening(page, 600, late)
  const { frames } = opening
  const moving = frames.filter((f) => f.h > 620.5 && f.h < 676.44)
  // the right side hidden while the edge passes through heights between
  for (const f of moving) expect(f.overflow).toBe('hidden')
  // the move ends (the transition's end: the right side scrolls again) 240 ms after the transition's start, give or
  // take a few frames, at the new height
  const still = frames.findIndex((f) => f.overflow === 'hidden')
  const end = need(
    frames.slice(still).find((f) => f.overflow === 'auto'),
    'the move’s end',
  )
  const start = need(opening.start, 'the move’s start')
  expect(still).toBeGreaterThanOrEqual(0)
  expect(end.t - start).toBeGreaterThan(240)
  expect(end.t - start).toBeLessThan(360)
  expect(Math.abs(end.h - 620)).toBeLessThanOrEqual(0.5)
  await expect(right(page)).toHaveCSS('overflow-y', 'auto')
  await expect(sheet(page)).not.toHaveAttribute('data-moving')
  return { start, moving: moving.length }
}

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the height moves in 240 ms; the right side is still while it moves, then scrolls', async ({
    page,
  }) => {
    const { moving } = await expectMove(page, false)
    // the edge passes through heights between
    expect(moving).toBeGreaterThan(2)
  })

  test('pressed after a vsync the frame has not run yet: the move still takes its 240 ms from its start', async ({
    page,
  }) => {
    // the transition starts at that vsync, before the press (CI run 50469031496); the busy main thread may eat the
    // move's first frames, so the heights between are the test above's
    const { start } = await expectMove(page, true)
    expect(start).toBeLessThan(0)
  })
})

test('reduced motion: the height changes at once', async ({ page }) => {
  // from `13b`, closing Options (as the test with motion)
  await open(page, 'finish-sheet', 'Grows down')
  await expect(sheet(page)).toHaveCSS('transition-duration', '0s')
  const { frames, start } = await sampleOpening(page, 100)
  expect(start).toBeNull()
  // the first frame after the press already has the new height
  expect(Math.abs((frames[0]?.h ?? 0) - 620)).toBeLessThanOrEqual(0.5)
  for (const f of frames) expect(f.overflow).toBe('auto')
  await expect(sheet(page)).not.toHaveAttribute('data-moving')
})

test('the right side takes Tab only while it scrolls; its ring is inside', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'At rest')
  await expect(right(page)).not.toHaveAttribute('tabindex')
  await open(page, 'finish-sheet', 'Short window')
  await expect(right(page)).toHaveAttribute('tabindex', '0')
  await expect(right(page)).toHaveCSS('overscroll-behavior-y', 'contain')
  await expect(right(page)).toHaveCSS('scrollbar-width', 'thin')
  await right(page).focus()
  await expect(right(page)).toHaveCSS('outline-offset', '-2px')
  // the title scrolls with the cards; the cross stays
  const crossY = (await cross(page).boundingBox())?.y
  const titleY = (await right(page).locator('h2').boundingBox())?.y ?? 0
  await page.keyboard.press('End')
  await expect
    .poll(() => right(page).evaluate((el) => el.scrollTop))
    .toBeGreaterThan(40)
  expect((await right(page).locator('h2').boundingBox())?.y).toBeLessThan(
    titleY - 40,
  )
  expect((await cross(page).boundingBox())?.y).toBe(crossY)
  // the cards keep their 568 beside the scroll bar
  await expectBox(sheet(page).locator('.pk-out').nth(0), {
    x: 636,
    width: 568,
  })
  // a window tall enough: it no longer scrolls and leaves the Tab order
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${NEXT}#/full/finish-sheet?scenario=Grows%20down`)
  await expect(sheet(page)).toBeVisible()
  await expect(right(page)).not.toHaveAttribute('tabindex')
  await page.setViewportSize({ width: 1440, height: 600 })
  await expect(right(page)).toHaveAttribute('tabindex', '0')
})

test("the cross has the sheet's --surface under it; a card's edge passes under it, not through it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 560 })
  await open(page, 'finish-sheet', 'Grows down')
  await expect(cross(page)).toHaveCSS('background-color', 'rgb(250, 251, 248)')
  await expect(page.locator('.pk-full')).toBeVisible()
  // scroll the right side so the PDF card's right edge (x 1204, its 1 px ring) runs through the cross (y 28–62)
  await right(page).evaluate((el) => {
    el.scrollTop = 120
  })
  const card = await sheet(page).locator('.pk-out').nth(0).boundingBox()
  expect(card?.y).toBeLessThan(28)
  // points of the sheet (its box at 200, 16): the ring beside the cross's top, and the same ring under it
  const [under, beside] = await pixelsAt(sheet(page), [
    { x: 1204.2 - 200, y: 30 - 16 },
    { x: 1204.2 - 200, y: 80 - 16 },
  ])
  expect(under?.slice(0, 3)).toEqual([250, 251, 248])
  for (const c of beside?.slice(0, 3) ?? []) expect(c).toBeLessThan(240)
})
