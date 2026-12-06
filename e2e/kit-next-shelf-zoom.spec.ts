import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H9 rd-shelf-zoom (spec rd-shelf 4.5, 6, 7 H9): zoom in the reader of the personal site, new kit. RD05
// `Zoomed 2×` and RD14 `Phone, zoomed`; Ctrl with the wheel, `+` `−` `0`, Fit, the 102 % return, the pan's limit,
// a pinch, the Esc layers, Play stops on zoom, no zoom on the end card or in All pages. Boxes from out/measure.json
// `56d-reader-zoom` (±0.5 px); the wheel's end is driven by the page clock, eased moves are settled by their
// transitions ending, never by the wall clock.

const NEXT = '/uikit/next/'
const SLUG = 'site-lightbox'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
// `56-reader-tools`: the spread at fit
const BOOK = { x: 65, y: 188.5, w: 1310, h: 491 }
// `56d-reader-zoom`: 200 %, the spread's point (0.31, 0.52) in the middle of the box
const ZOOMED = { x: -92.2, y: -60.64, w: 2620, h: 982 }
const ZBAR = { x: 668.5, y: 842, w: 103, h: 36 }
const ZNUM = { x: 680.5, y: 854, w: 40, h: 12 }
const ZRULE = { x: 728.5, y: 853, w: 1, h: 14 }
const ZFIT = { x: 733.5, y: 846, w: 34, h: 28 }
const MID = { x: 720, y: 450 }

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site')
const front = (page: Page) => site(page).locator('.ps-reader-front')
const area = (page: Page) => front(page).locator('.ps-rd-area')
const book = (page: Page) => front(page).locator('.ps-rd-book')
const zbar = (page: Page) => front(page).locator('.ps-zoombar')
const znum = (page: Page) => zbar(page).locator('.ps-zoom-n')
const num = (page: Page) => front(page).locator('.ps-rd-num')
const play = (page: Page) => front(page).locator('.ps-play')
async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await settled(page)
}
/** Settled: fonts in, every picture of the reader decoded, no animation or transition running, and the book, the
 * strip's ringed tab and the strip's scroll unchanged for 600 ms and 12 frames. */
async function settled(page: Page) {
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(front(page)).toHaveClass(/\bis-on\b/)
  await page.evaluate(() => document.fonts.ready)
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const r = root.getBoundingClientRect()
          const at = (sel: string) => {
            const b = root.querySelector(sel)?.getBoundingClientRect()
            return b
              ? [b.x - r.x, b.y - r.y, b.width, b.height].map((v) =>
                  Math.round(v * 100),
                )
              : null
          }
          const imgs = [
            ...root.querySelectorAll<HTMLImageElement>('.ps-reader-front img'),
          ]
          return JSON.stringify([
            at('.ps-rd-book'),
            at('.ps-rd-tab.on'),
            root.querySelector('.ps-rd-strip')?.scrollLeft,
            imgs.every((im) => im.complete),
            document.getAnimations().filter((a) => a.playState === 'running')
              .length,
          ])
        }
        const t0 = performance.now()
        let prev = read()
        let since = t0
        let frames = 0
        const tick = (now: number) => {
          const cur = read()
          const calm = cur.endsWith(',true,0]')
          if (cur !== prev || !calm) {
            prev = cur
            since = now
            frames = 0
          } else frames++
          if (now - since >= 600 && frames >= 12) done(true)
          else if (now - t0 > 10000) done(false)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(still, 'the reader came to rest').toBe(true)
}
async function boxIn(page: Page, loc: Locator) {
  const s = await site(page).boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, w: b.width, h: b.height }
}
function near(got: Box, want: Box, what: string) {
  for (const k of ['x', 'y', 'w', 'h'] as const)
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])}`,
    ).toBeLessThanOrEqual(0.5)
}
/** Ctrl with the wheel over the book at (x, y), without a key press (a key would stop Play by itself). */
async function ctrlWheel(page: Page, x: number, y: number, deltaY: number) {
  await area(page).evaluate(
    (a, w) => {
      const r = a.closest('.pk-site')?.getBoundingClientRect() ?? {
        x: 0,
        y: 0,
      }
      a.dispatchEvent(
        new WheelEvent('wheel', {
          ctrlKey: true,
          deltaY: w.deltaY,
          clientX: r.x + w.x,
          clientY: r.y + w.y,
          bubbles: true,
          cancelable: true,
        }),
      )
    },
    { x, y, deltaY },
  )
}
/** Touch pointers on the book: `[type, id, x, y]` in the site's pixels, dispatched in order. */
async function touches(page: Page, steps: [string, number, number, number][]) {
  await area(page).evaluate((a, list) => {
    const r = a.closest('.pk-site')?.getBoundingClientRect() ?? { x: 0, y: 0 }
    for (const [type, id, x, y] of list)
      a.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType: 'touch',
          isPrimary: id === 1,
          clientX: r.x + x,
          clientY: r.y + y,
          bubbles: true,
          cancelable: true,
        }),
      )
  }, steps)
}
async function expectFit(page: Page) {
  await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)
  await expect(zbar(page)).toBeHidden()
  await settled(page)
  near(await boxIn(page, book(page)), BOOK, 'book at fit')
}
const inert = (loc: Locator) => loc.evaluate((el) => (el as HTMLElement).inert)

test('RD05 Zoomed 2×: the book at 200 %, the zoom bar at the foot, bar and strip gone and inert; Fit returns', async ({
  page,
}) => {
  await open(page, 'Zoomed 2×')
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  near(await boxIn(page, book(page)), ZOOMED, 'book')
  near(await boxIn(page, zbar(page)), ZBAR, 'zoom bar')
  near(await boxIn(page, znum(page)), ZNUM, 'number')
  near(await boxIn(page, zbar(page).locator('i')), ZRULE, 'rule')
  near(await boxIn(page, zbar(page).locator('.ps-zoom-fit')), ZFIT, 'Fit')
  await expect(znum(page)).toHaveText('200 %')
  await expect(zbar(page)).toHaveCSS('background-color', 'rgb(18, 19, 17)')
  await expect(zbar(page)).toHaveCSS('border-radius', '10px')
  await expect(zbar(page)).toHaveCSS(
    'box-shadow',
    'rgba(244, 245, 241, 0.16) 0px 0px 0px 1px',
  )
  await expect(znum(page)).toHaveCSS('font-weight', '600')
  await expect(znum(page)).toHaveCSS('font-size', '12px')
  const bar = front(page).locator('.ps-rd-bar')
  const foot = front(page).locator('.ps-rd-foot')
  await expect(bar).toHaveCSS('opacity', '0')
  await expect(foot).toHaveCSS('opacity', '0')
  expect(await inert(bar)).toBe(true)
  expect(await inert(foot)).toBe(true)
  await expect(area(page)).toHaveCSS('cursor', 'grab')
  // paint: the zoom bar is drawn, dark with its light figures; the zoomed page fills the box with paper and photos
  const inBar = Array.from({ length: 50 * 6 }, (_, i) => ({
    x: ZBAR.x + 2 + ((ZBAR.w - 4) * ((i % 50) + 0.5)) / 50,
    y: ZBAR.y + 2 + ((ZBAR.h - 4) * (Math.floor(i / 50) + 0.5)) / 6,
  }))
  const barLum = (await pixelsAt(site(page), inBar)).map(
    ([r = 0, g = 0, b = 0]) => (r + g + b) / 3,
  )
  expect(
    barLum.filter((l) => l < 40).length / barLum.length,
    'the bar ground',
  ).toBeGreaterThan(0.6)
  expect(
    barLum.filter((l) => l > 150).length / barLum.length,
    'the bar figures',
  ).toBeGreaterThan(0.03)
  const pts = Array.from({ length: 24 * 12 }, (_, i) => ({
    x: (1440 * ((i % 24) + 0.5)) / 24,
    y: (820 * (Math.floor(i / 24) + 0.5)) / 12,
  }))
  const onBook = (await pixelsAt(site(page), pts)).map(
    ([r = 0, g = 0, b = 0]) => Math.round((r + g + b) / 3),
  )
  expect(
    onBook.filter((l) => l > 235).length / onBook.length,
    'paper shows',
  ).toBeGreaterThan(0.05)
  expect(
    onBook.filter((l) => l < 200).length / onBook.length,
    'photographs show',
  ).toBeGreaterThan(0.1)
  // Fit: the whole spread again, the bar and the strip back
  await zbar(page).getByRole('button', { name: 'Fit' }).click()
  await expectFit(page)
  await expect(bar).toHaveCSS('opacity', '1')
  await expect(foot).toHaveCSS('opacity', '1')
  expect(await inert(bar)).toBe(false)
  expect(await inert(foot)).toBe(false)
})

test('RD05 keys: + and − step 1.5 about the middle up to 300 %, 0 fits; Ctrl wheel zooms about the pointer; Esc leaves zoom, then the book', async ({
  page,
}) => {
  await open(page, 'Spread')
  await page.keyboard.press('+')
  await settled(page)
  await expect(znum(page)).toHaveText('150 %')
  near(
    await boxIn(page, book(page)),
    {
      x: MID.x - 1.5 * (MID.x - BOOK.x),
      y: MID.y - 1.5 * (MID.y - BOOK.y),
      w: 1.5 * BOOK.w,
      h: 1.5 * BOOK.h,
    },
    'book at 150 %',
  )
  await page.keyboard.press('+')
  await expect(znum(page)).toHaveText('225 %')
  await page.keyboard.press('+')
  await expect(znum(page)).toHaveText('300 %')
  await page.keyboard.press('+')
  await expect(znum(page)).toHaveText('300 %')
  await settled(page)
  expect((await boxIn(page, book(page))).w).toBeCloseTo(3 * BOOK.w, 1)
  await page.keyboard.press('-')
  await expect(znum(page)).toHaveText('200 %')
  await page.keyboard.press('0')
  await expectFit(page)
  // Ctrl with the wheel, 100 px up: exp(1) about the pointer, the point of the book under it stays under it
  await page.mouse.move(400, 300)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -100)
  await page.keyboard.up('Control')
  await expect(znum(page)).toHaveText('272 %')
  const fx = (400 - BOOK.x) / BOOK.w
  const fy = (300 - BOOK.y) / BOOK.h
  const b = await boxIn(page, book(page))
  expect(Math.abs(b.w - Math.E * BOOK.w)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.x + fx * b.w - 400)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.y + fy * b.h - 300)).toBeLessThanOrEqual(0.5)
  // Esc: zoom first, the book stays open; the next Esc closes it
  await page.keyboard.press('Escape')
  await expectFit(page)
  await page.keyboard.press('Escape')
  await expect(front(page)).not.toHaveClass(/\bis-revealed\b/)
})

test('RD05 the 102 % return: a wheel gesture that ends under 102 % returns to fit 160 ms after its last event', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Spread')
  await ctrlWheel(page, 400, 300, -1)
  await expect(znum(page)).toHaveText('101 %')
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await page.clock.runFor(100)
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await page.clock.runFor(100)
  await expectFit(page)
  // over 102 % it stays
  await ctrlWheel(page, 400, 300, -3)
  await expect(znum(page)).toHaveText('103 %')
  await page.clock.runFor(1000)
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await expect(znum(page)).toHaveText('103 %')
})

test('RD05 pan: a drag moves the book, never past the box middle on either axis; a click turns nothing; a turn key fits first', async ({
  page,
}) => {
  await open(page, 'Zoomed 2×')
  await expect(num(page)).toHaveText('7–8 / 16')
  await page.mouse.move(100, 850)
  await page.mouse.down()
  await page.mouse.move(800, 450, { steps: 4 })
  await expect(area(page)).toHaveClass(/\bis-panning\b/)
  await expect(area(page)).toHaveCSS('cursor', 'grabbing')
  await page.mouse.move(1400, 50, { steps: 4 })
  await page.mouse.up()
  await expect(area(page)).not.toHaveClass(/\bis-panning\b/)
  // the book's left edge and bottom edge stop at the box's middle
  near(
    await boxIn(page, book(page)),
    { x: MID.x, y: MID.y - ZOOMED.h, w: ZOOMED.w, h: ZOOMED.h },
    'book at the limit',
  )
  await expect(num(page)).toHaveText('7–8 / 16')
  // a click on the zoomed book turns no page
  await page.mouse.click(1000, 300)
  await settled(page)
  await expect(num(page)).toHaveText('7–8 / 16')
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  // → first returns to fit, then turns
  await page.keyboard.press('ArrowRight')
  await expect(num(page)).toHaveText('9–10 / 16')
  await expectFit(page)
})

test('RD05 pinch: two fingers apart zoom about their middle; closed under 102 % back to fit', async ({
  page,
}) => {
  await open(page, 'Spread')
  await touches(page, [
    ['pointerdown', 1, 620, 450],
    ['pointerdown', 2, 820, 450],
    ['pointermove', 1, 520, 450],
    ['pointermove', 2, 920, 450],
  ])
  await expect(znum(page)).toHaveText('200 %')
  near(
    await boxIn(page, book(page)),
    {
      x: MID.x - 2 * (MID.x - BOOK.x),
      y: MID.y - 2 * (MID.y - BOOK.y),
      w: 2 * BOOK.w,
      h: 2 * BOOK.h,
    },
    'book at 200 %',
  )
  await touches(page, [
    ['pointerup', 1, 520, 450],
    ['pointerup', 2, 920, 450],
  ])
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await expect(num(page)).toHaveText('7–8 / 16')
  await touches(page, [
    ['pointerdown', 3, 520, 450],
    ['pointerdown', 4, 920, 450],
    ['pointermove', 3, 621, 450],
    ['pointermove', 4, 819, 450],
    ['pointerup', 3, 621, 450],
    ['pointerup', 4, 819, 450],
  ])
  await expectFit(page)
  await expect(num(page)).toHaveText('7–8 / 16')
})

test('RD05 Esc layers: full screen first, then zoom, then the book', async ({
  page,
}) => {
  await open(page, 'Full screen')
  await page.keyboard.press('+')
  await expect(znum(page)).toHaveText('150 %')
  await page.keyboard.press('Escape')
  await expect(front(page).locator('.ps-full')).toHaveAccessibleName(
    'Full screen',
  )
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await page.keyboard.press('Escape')
  await expectFit(page)
  await page.keyboard.press('Escape')
  await expect(front(page)).not.toHaveClass(/\bis-revealed\b/)
})

test('RD05 Play stops when zoom begins; no zoom on the end card or in All pages', async ({
  page,
}) => {
  await open(page, 'Playing')
  await expect(play(page)).toHaveAccessibleName('Pause')
  await ctrlWheel(page, 700, 400, -60)
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  await expect(play(page)).toHaveAccessibleName('Play')

  await open(page, 'End card')
  await expect(num(page)).toHaveText('End')
  await page.keyboard.press('+')
  await ctrlWheel(page, 700, 400, -60)
  await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)
  await expect(zbar(page)).toBeHidden()

  await open(page, 'All pages')
  await expect(front(page).locator('.ps-rd-grid')).toBeVisible()
  await page.keyboard.press('+')
  await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)
  await expect(zbar(page)).toBeHidden()
})

test('RD14 Phone, zoomed: the same bar centred 22 from the foot; the page at 200 % about the middle; Fit returns', async ({
  page,
}) => {
  await open(page, 'Phone, zoomed')
  await expect(front(page)).toHaveClass(/\bis-narrow\b/)
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
  near(
    await boxIn(page, zbar(page)),
    { x: (390 - ZBAR.w) / 2, y: 844 - 22 - ZBAR.h, w: ZBAR.w, h: ZBAR.h },
    'zoom bar',
  )
  await expect(znum(page)).toHaveText('200 %')
  const foot = front(page).locator('.ps-rd-foot')
  await expect(foot).toHaveCSS('opacity', '0')
  expect(await inert(foot)).toBe(true)
  await expect(front(page).locator('.ps-rd-bar')).toHaveCSS('opacity', '0')
  const zoomed = await boxIn(page, book(page))
  await zbar(page).getByRole('button', { name: 'Fit' }).click()
  await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)
  await settled(page)
  await expect(num(page)).toHaveText('7 / 16')
  const fit = await boxIn(page, book(page))
  expect(Math.abs(zoomed.w - 2 * fit.w)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(195 - zoomed.x - 2 * (195 - fit.x))).toBeLessThanOrEqual(0.5)
  expect(Math.abs(422 - zoomed.y - 2 * (422 - fit.y))).toBeLessThanOrEqual(0.5)
  expect(await inert(foot)).toBe(false)
})
