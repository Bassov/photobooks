import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H5 rd-shelf-one-empty (spec rd-shelf 4.1, 4.6, 6, 7 H5): one book, no books, a lost link and a photo that
// did not load, in the new kit's personal site. SH02 (one book, wide) and SH09 (one book on an upright phone, the
// pile's form with nothing under it) have the mock-ups' header, count, label, Open, book and footer
// (out/measure.json `54-shelf-one`, `54b-shelf-one-phone`, ±0.5 px); SH17 the newest in hand and the message; SH18
// the header, the footer and the line, no count; RD08 the only book's end card, `Close the book` only; RD15 the
// frame of a photo that did not load painted in the empty-frame look.

const NEXT = '/uikit/next/'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
// out/measure.json `54-shelf-one`: Ruby alone on the shelf at 1440 × 900
const SH02: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 1440, h: 71.14 },
  '.ps-who-name': { x: 28, y: 26, w: 410, h: 20.39 },
  '.ps-count': { x: 1335, y: 28, w: 77, h: 16.8 },
  '.ps-room': { x: 0, y: 71.14, w: 1440, h: 622.73 },
  '.ps-label': { x: 0, y: 693.88, w: 1440, h: 143.13 },
  '.ps-label-in': { x: 461.69, y: 693.88, w: 620, h: 121.13 },
  '.ps-label-title': { x: 461.69, y: 693.88, w: 160, h: 43.19 },
  '.ps-open': { x: 649.69, y: 706.86, w: 106.7, h: 44 },
  '.ps-hint': { x: 461.69, y: 799.61, w: 620, h: 15.39 },
  '.ps-foot': { x: 0, y: 837, w: 1440, h: 63 },
  '.ps-make': { x: 1281.84, y: 850, w: 130.16, h: 36 },
}
const SH02_BOOK = { x: 471.61, y: 99.43, w: 544.3, h: 544.3 } // `handStage`
// out/measure.json `54b-shelf-one-phone`: the same at 390 × 844; the label's box ends 100 above the footer
const SH09: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 390, h: 34 },
  '.ps-who-name': { x: 18, y: 16, w: 69.66, h: 18 },
  '.ps-count': { x: 299, y: 18, w: 73, h: 15.39 },
  '.ps-room': { x: 0, y: 34, w: 390, h: 570.91 },
  '.ps-label': { x: 0, y: 604.91, w: 390, h: 88.09 },
  '.ps-label-in': { x: 18, y: 604.91, w: 354, h: 76.09 },
  '.ps-label-title': { x: 18, y: 604.91, w: 241.3, h: 31.16 },
  '.ps-open': { x: 273.3, y: 610.67, w: 98.7, h: 42 },
  '.ps-foot': { x: 0, y: 793, w: 390, h: 51 },
  '.ps-make': { x: 258.77, y: 802, w: 113.23, h: 32 },
}
const SH09_BOOK = { x: 26.21, y: 215.91, w: 343, h: 343 }
const PAPER = [243, 244, 242]
const INK = [18, 19, 17]
const TABLE = [232, 234, 230] // --table, the empty frame's ground

const site = (page: Page) => page.locator('.pk-site')
const books = (page: Page) => site(page).locator('.ps-b3d')
const title = (page: Page) => site(page).locator('.ps-label-title')
const front = (page: Page) => site(page).locator('.ps-reader-front')
async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await settled(page)
}
/** Settled: fonts in, every picture loaded or gone, no animation or transition running, and every book and the
 * reader's book unchanged for 600 ms and 12 frames. */
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const r = root.getBoundingClientRect()
          const boxes = [
            ...root.querySelectorAll('.ps-b3d, .ps-rd-book, .ps-toast'),
          ].map((el) => {
            const b = el.getBoundingClientRect()
            return [b.x - r.x, b.y - r.y, b.width, b.height].map((v) =>
              Math.round(v * 100),
            )
          })
          return JSON.stringify([
            boxes,
            [...root.querySelectorAll('img')].every((im) => im.complete),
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
  expect(still, 'the site came to rest').toBe(true)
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
async function rects(page: Page, want: Record<string, Box>) {
  for (const [sel, box] of Object.entries(want))
    near(await boxIn(page, site(page).locator(sel)), box, sel)
}
const far = (a: number[] = [], b: number[] = []) =>
  a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)

test.describe('wide, 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('SH02 1 book: the demo as it is, the count `1 book` and the year, the book in the middle', async ({
    page,
  }) => {
    await open(page, 'personal-site', '1 book')
    await expect(books(page)).toHaveCount(1)
    await rects(page, SH02)
    near(await boxIn(page, books(page)), SH02_BOOK, 'book')
    await expect(site(page).locator('.ps-count')).toHaveText('1 book2026')
    await expect(title(page)).toHaveText('Ruby')
    await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-one\b/)
    await expect(site(page).locator('.ps-rack')).toBeHidden()
    await expect(site(page).locator('.ps-map')).toHaveCount(0)
    // painted: the book in the middle of the room
    const px = await pixelsAt(site(page), [
      { x: SH02_BOOK.x + SH02_BOOK.w / 2, y: SH02_BOOK.y + SH02_BOOK.h / 2 },
    ])
    expect(far(px[0], PAPER), 'book painted').toBeGreaterThan(40)
  })

  test('SH17 Book not on the shelf: the newest in hand and the message', async ({
    page,
  }) => {
    await open(page, 'personal-site', 'Book not on the shelf')
    await expect(title(page)).toHaveText('Ruby')
    await expect(site(page).locator('.ps-count')).toHaveText('8 books2019–2026')
    const toast = site(page).getByRole('status')
    await expect(toast).toHaveText('That book is not on this shelf any more')
    // spec rd-shelf 3: 272 × 33 on --ink, in the middle of the box, 26 above its foot
    near(
      await boxIn(page, toast),
      { x: 584, y: 900 - 26 - 33, w: 272, h: 33 },
      'message',
    )
    await expect(toast).toHaveCSS('font-size', '13px')
    const px = await pixelsAt(toast, [{ x: 6, y: 16 }])
    expect(far(px[0], INK), 'message on ink').toBeLessThan(12)
  })

  test('SH18 No books: the header without a count, the footer and the line; no row, label or map', async ({
    page,
  }) => {
    await open(page, 'personal-site', 'No books')
    const line = site(page).locator('.ps-empty')
    await expect(line).toHaveText('No books on this shelf yet.')
    // where the no-script line stands (40 % down), 400 15 / 1.45 --ink-2
    near(await boxIn(page, line), { x: 28, y: 360, w: 1384, h: 21.75 }, 'line')
    await expect(line).toHaveCSS('font-size', '15px')
    await expect(line).toHaveCSS('font-weight', '400')
    await expect(line).toHaveCSS('color', 'rgb(91, 95, 89)')
    // the sentence's own width, as `58` fig 8 sets it
    const textW = await line.evaluate((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      return r.getBoundingClientRect().width
    })
    expect(Math.abs(textW - 188)).toBeLessThanOrEqual(0.5)
    await expect(site(page).locator('.ps-who-name')).toHaveText('Nora Vale')
    await expect(site(page).locator('.ps-count')).toBeHidden()
    await expect(site(page).locator('.ps-label')).toBeHidden()
    await expect(books(page)).toHaveCount(0)
    await expect(site(page).locator('.ps-map')).toHaveCount(0)
    await expect(site(page).locator('.ps-hit')).toHaveCount(0)
    near(
      await boxIn(page, site(page).locator('.ps-foot')),
      { x: 0, y: 837, w: 1440, h: 63 },
      'foot',
    )
    await expect(
      site(page).getByRole('link', { name: 'Make your own' }),
    ).toBeVisible()
    // painted: paper where the books would stand, the line's ink on it
    const px = await pixelsAt(site(page), [{ x: 700, y: 200 }])
    expect(far(px[0], PAPER)).toBeLessThan(6)
  })

  test('RD08 End card, the only book: `Close the book` only, and it closes the book', async ({
    page,
  }) => {
    await open(page, 'site-lightbox', 'End card, the only book')
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect(front(page).locator('.ps-rd-title')).toHaveText('Ruby')
    await expect(front(page).locator('.ps-rd-num')).toHaveText('End')
    const end = front(page).locator('.ps-rd-end')
    await expect(end).toBeVisible()
    await expect(end.locator('.ps-rd-end-k')).toHaveText('End of the book')
    await expect(end.getByRole('button')).toHaveCount(1)
    const close = end.getByRole('button', { name: 'Close the book' })
    await expect(close).toBeVisible()
    await expect(end.locator('.ps-rd-next')).toBeHidden()
    await close.click()
    await expect(site(page).locator('.ps-app')).not.toHaveClass(
      /\bis-reading\b/,
    )
    await expect(title(page)).toHaveText('Ruby')
  })

  // Designer Spec rd-demo-book-1 5 replaces RD15's empty-frame look for a photo whose colour is known: the frame
  // keeps the photo's `dominant`, its picture stays (failed, not shown), no `is-empty`, no line
  test('RD15 A photo that did not load: its frame keeps its colour, painted; nothing is said', async ({
    page,
  }) => {
    await open(page, 'site-lightbox', 'A photo that did not load')
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect(front(page).locator('.ps-rd-num')).toHaveText('7–8 / 16')
    const book = front(page).locator('.ps-rd-book')
    const lost = book.locator(
      '.ps-pb-slot[data-photo="dublin-black-and-white/07"]',
    )
    const kept = book.locator(
      '.ps-pb-slot[data-photo="dublin-black-and-white/08"]',
    )
    // (the open book holds each page on the leaf that shows it and on the one turning over it: every copy)
    const state = (els: Element[]) =>
      els.map((e) => [
        e.classList.contains('is-empty') ||
          e.querySelector('.is-empty') !== null,
        e.querySelectorAll('img').length,
        e.querySelector('img')?.getAttribute('data-pic') ?? null,
      ])
    const lostAll = await lost.evaluateAll(state)
    expect(lostAll.length).toBeGreaterThan(0)
    expect(lostAll).toEqual(lostAll.map(() => [false, 1, 'failed']))
    const keptAll = await kept.evaluateAll(state)
    expect(keptAll.length).toBeGreaterThan(0)
    expect(keptAll).toEqual(keptAll.map(() => [false, 1, 'there']))
    await expect(site(page).getByRole('status')).toBeHidden()
    // paint, where the page stands in the site: the lost frame is the photo's colour (its `dominant`, the ground's
    // own colour) to its edge, no line; the frame beside it is a photograph
    const ground = await lost
      .first()
      .evaluate((e) =>
        (
          getComputedStyle(
            e.querySelector('.ps-pb-slot-in') ?? e,
          ).backgroundColor.match(/\d+/g) ?? []
        ).map(Number),
      )
    expect(far(ground, TABLE), 'not the empty-frame ground').toBeGreaterThan(8)
    const b = await boxIn(page, lost.first())
    const kb = await boxIn(page, kept.first())
    const [mid, edge, photo] = await pixelsAt(site(page), [
      { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      { x: b.x + b.w / 2, y: b.y + 1.5 },
      { x: kb.x + kb.w / 2, y: kb.y + kb.h / 2 },
    ])
    expect(far(mid, ground), `ground ${String(mid)}`).toBeLessThan(6)
    expect(
      far(edge, ground),
      `no line inside the edge ${String(edge)}`,
    ).toBeLessThan(6)
    expect(far(photo, TABLE), 'the photograph beside it').toBeGreaterThan(40)
  })
})

test.describe('upright phone, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH09 Phone, 1 book: the pile form, nothing under the book, the label 100 above the footer', async ({
    page,
  }) => {
    await open(page, 'personal-site', 'Phone, 1 book')
    near(await boxIn(page, site(page)), { x: 0, y: 0, w: 390, h: 844 }, 'site')
    const app = site(page).locator('.ps-app')
    await expect(app).toHaveClass(/\bis-one\b/)
    await expect(app).not.toHaveClass(/\bis-strip\b/)
    await expect(books(page)).toHaveCount(1)
    await rects(page, SH09)
    near(await boxIn(page, books(page)), SH09_BOOK, 'book')
    const label = await boxIn(page, site(page).locator('.ps-label'))
    const foot = await boxIn(page, site(page).locator('.ps-foot'))
    expect(Math.abs(label.y + label.h - 693)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(foot.y - label.y - label.h - 100)).toBeLessThanOrEqual(0.5)
    // no strip, no hint line
    await expect(site(page).locator('.ps-rack')).toBeHidden()
    await expect(site(page).locator('.ps-rack-hint')).toBeHidden()
    await expect(site(page).locator('.ps-hint')).toBeHidden()
    await expect(site(page).locator('.ps-count')).toHaveText('1 book2026')
    // painted: the book, and paper under the label where a strip would stand (the page's foot takes 6.5 % of the
    // book's wash there, no spine)
    const px = await pixelsAt(site(page), [
      { x: SH09_BOOK.x + SH09_BOOK.w / 2, y: SH09_BOOK.y + SH09_BOOK.h / 2 },
      { x: 195, y: 745 },
    ])
    expect(far(px[1], PAPER)).toBeLessThan(40)
    expect(far(px[0], px[1]), 'book painted').toBeGreaterThan(40)
  })
})
