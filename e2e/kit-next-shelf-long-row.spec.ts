// The new kit's shelf when its row is too long for the box (redesign stage rd-shelf, item H6; spec rd-shelf 4.2,
// 5 SH06 / SH07, 6): the 75 % rule, the long row at the size the room's height gives, cut by the box's edge with no
// fade, the books made only in sight, and the row's motion (picks, ← → Home End, the wheel). Numbers from the
// Designer's `out/measure.json` (`55-shelf-hundred`) and `out/limit.json`. The map is item H7's, checked in
// kit-next-shelf-map.spec.ts; here only that it stands in its place.
import type { Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

const NEXT = '/uikit/next/'
const SLUG = 'personal-site'
const W = 1440
const PAPER = [243, 244, 242]
// measure.json `55-shelf-hundred` (the header with the map's height, the room under it), spec rd-shelf 3 and 6
const SH07 = {
  top: 75.8,
  room: { y: 75.8, h: 618.08 },
  count: { x: 1283, y: 28, w: 129, h: 16.8 },
  // the label begins where the book in hand is drawn: its place + 0.15 × its width × 1.12 (the demo's sum), Ruby
  // 21 cm wide at 19.15 px per cm: 150 + 67.55. (measure.json's 218.09 is the Studio's still, which read the room
  // before its map was added and drew the row at 19.31 px per cm; the size is the spec's Designer decision.)
  labelX: 217.55,
  place: 150,
  tallest: 536, // 28 cm at 19.15 px per cm (spec rd-shelf 4.2: (618.08 − 82) / 28)
}

test.use({ viewport: { width: W, height: 900 } })

const site = (page: Page) => page.locator('.pk-site')
const app = (page: Page) => site(page).locator('.ps-app')
const shelfBooks = (page: Page) =>
  site(page).locator('.ps-b3d-stage:not(.ps-hand):not(.ps-hand-out) > .ps-b3d')
const title = (page: Page) => site(page).locator('.ps-label-title')

async function open(page: Page, scenario: string, slug = SLUG) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(app(page)).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  await settled(page)
}
/** Every book's box and the row's place, once they have not changed for 600 ms and 12 frames (the page's clock). */
async function settled(page: Page) {
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const r = root.getBoundingClientRect()
          const room = root.querySelector<HTMLElement>('.ps-room')
          return JSON.stringify([
            room?.dataset.place ?? '',
            ...[...root.querySelectorAll('.ps-b3d')].map((el) => {
              const b = el.getBoundingClientRect()
              return [b.x - r.x, b.y - r.y, b.width, b.height].map((v) =>
                Math.round(v * 100),
              )
            }),
          ])
        }
        const t0 = performance.now()
        let prev = read()
        let since = t0
        let frames = 0
        const tick = (now: number) => {
          const cur = read()
          if (cur !== prev) {
            prev = cur
            since = now
            frames = 0
          } else frames++
          if (now - since >= 600 && frames >= 12) done(true)
          else if (now - t0 > 15000) done(false)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(still, 'the row came to rest').toBe(true)
}
/** Two of the page's frames. */
const frames = (page: Page, n = 2) =>
  page.evaluate(
    (k) =>
      new Promise<void>((done) => {
        const step = (left: number) => {
          if (left)
            requestAnimationFrame(() => {
              step(left - 1)
            })
          else done()
        }
        step(k)
      }),
    n,
  )
const place = async (page: Page) =>
  Number(await site(page).locator('.ps-room').getAttribute('data-place'))
async function boxOf(page: Page, sel: string) {
  return site(page)
    .locator(sel)
    .evaluate((el) => {
      const r = el.closest('.pk-site')?.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      return {
        x: b.x - (r?.x ?? 0),
        y: b.y - (r?.y ?? 0),
        w: b.width,
        h: b.height,
      }
    })
}
/** Each shown hit (a spine's place, the book in hand's drawn box), by book index, in the site's pixels. */
const hits = (page: Page) =>
  site(page).evaluate((root) => {
    const r = root.getBoundingClientRect()
    return [...root.querySelectorAll<HTMLElement>('.ps-hit:not([hidden])')].map(
      (h) => {
        const b = h.getBoundingClientRect()
        return {
          i: Number(h.dataset.i),
          l: b.left - r.left,
          r: b.right - r.left,
          t: b.top - r.top,
          h: b.height,
        }
      },
    )
  })
type Hit = Awaited<ReturnType<typeof hits>>[number]
function near(got: number, want: number, what: string, tol = 0.5) {
  expect(Math.abs(got - want), `${what}: ${String(got)}`).toBeLessThanOrEqual(
    tol,
  )
}
function must<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`missing: ${what}`)
  return v
}
/** How far each spine shown in both reads has moved (the book in hand left out). */
const moved = (a: Hit[], b: Hit[], hand: number) =>
  a
    .filter((h) => h.i !== hand)
    .flatMap((h) => {
      const g = b.find((x) => x.i === h.i)
      return g ? [{ i: h.i, d: g.l - h.l }] : []
    })
/** The gap between each two neighbouring places. */
const gaps = (shown: Hit[]) =>
  shown.slice(1).map((h, k) => ({ i: h.i, g: h.l - (shown.at(k)?.r ?? NaN) }))

/** SH07's numbers: the size, the hand's place, the label, the header and the room, no scrollbar. */
async function sh07(page: Page) {
  await expect(title(page)).toHaveText('Ruby')
  near(await place(page), SH07.place, "the hand's place")
  const label = await boxOf(page, '.ps-label-in')
  near(label.x, SH07.labelX, 'label x')
  // a book's own height (its box before the camera's perspective): the tallest format, 28 cm
  const tall = await shelfBooks(page).evaluateAll((els) =>
    Math.max(...els.map((el) => (el as HTMLElement).offsetHeight)),
  )
  near(tall, SH07.tallest, 'tallest spine', 1)
  near((await boxOf(page, '.ps-top')).h, SH07.top, 'header')
  const room = await boxOf(page, '.ps-room')
  near(room.y, SH07.room.y, 'room y')
  near(room.h, SH07.room.h, 'room h')
  const count = await boxOf(page, '.ps-count')
  for (const k of ['x', 'y', 'w', 'h'] as const)
    near(count[k], SH07.count[k], `count ${k}`)
  const scroll = await page.evaluate(() => {
    const root = document.querySelector('.pk-site')
    const doc = document.scrollingElement
    return [
      root?.scrollWidth,
      root?.clientWidth,
      doc?.scrollWidth,
      doc?.clientWidth,
    ]
  })
  expect(scroll[0], 'no scrollbar in the site').toBe(scroll[1])
  expect(scroll[2], 'no scrollbar on the page').toBe(scroll[3])
}

test('SH07 100 books: the long row at the size the room gives, Ruby in hand from x 150, no map', async ({
  page,
}) => {
  await open(page, '100 books')
  await expect(app(page)).toHaveClass(/\bis-long\b/)
  await expect(site(page).locator('.ps-count span')).toHaveText([
    '100 books',
    '2009–2026',
  ])
  await sh07(page)
  // the map (item H7, kit-next-shelf-map.spec.ts) stands in the place H6 kept for it under the count, 22 tall
  const map = site(page).locator('.ps-top-r .ps-map')
  await expect(map).toBeVisible()
  near((await boxOf(page, '.ps-top-r .ps-map')).h, 22, 'the map in its place')
  // the books made are those in sight, not the hundred
  const made = await shelfBooks(page).count()
  expect(made, 'books made').toBeLessThan(100)
  expect(made, 'books made').toBeLessThanOrEqual(20)
  expect(made, 'books made').toBeGreaterThanOrEqual(10)
  // every spine runs on: from the hand's place, one after another 2 apart, out of the box on the right
  const shown = (await hits(page))
    .filter((h) => h.i !== 0)
    .sort((a, b) => a.i - b.i)
  for (const { i, g } of gaps(shown))
    near(g, 2, `gap before book ${String(i)}`, 0.2)
  expect(shown.at(-1)?.r ?? 0).toBeGreaterThan(W)
})

test('SH07 100 books: the row is cut by the box edge, no fade', async ({
  page,
}) => {
  await open(page, '100 books')
  const cut = must(
    (await hits(page)).find((h) => h.l < W - 6 && h.r > W + 1),
    'a spine running over the right edge',
  )
  // the box's last pixel column, down the spine's middle band, is the book's paint, not the paper: a fade would end
  // on the paper there
  const ys = [0.35, 0.5, 0.65].map((k) => cut.t + cut.h * k)
  const px = await pixelsAt(site(page), [
    ...ys.map((y) => ({ x: W - 1, y })),
    { x: 40, y: 400 },
  ])
  const paper = px.at(-1) ?? []
  const far = (a: number[] = [], b: number[] = []) =>
    a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)
  expect(far(paper, PAPER), 'paper').toBeLessThan(20)
  for (const p of px.slice(0, ys.length))
    expect(far(p, paper), 'the edge column is the spine').toBeGreaterThan(40)
})

test('SH06 30 books: long, arriving with the newest in hand at x 150', async ({
  page,
}) => {
  await open(page, '30 books')
  await expect(app(page)).toHaveClass(/\bis-long\b/)
  await expect(site(page).locator('.ps-count span').first()).toHaveText(
    '30 books',
  )
  await expect(title(page)).toHaveText('Ruby')
  near(await place(page), SH07.place, "the hand's place")
  near((await boxOf(page, '.ps-label-in')).x, SH07.labelX, 'label x')
  near((await boxOf(page, '.ps-top')).h, SH07.top, 'header')
  expect(await shelfBooks(page).count()).toBeLessThan(30)
  // (the map, item H7, is under the count: kit-next-shelf-map.spec.ts)
  await expect(site(page).locator('.ps-top-r .ps-map')).toBeVisible()
})

// out/limit.json: with the hundred newest first the row is long from 20 books at 1440 × 900, 31 at 1280 × 720, 17 at
// 1024 × 768. At 1440 × 900 the hidden page `shelf-limit` holds 19 and 20 books, the two sides of the limit; the
// other windows are checked where the 30 of SH06 meet theirs: 30 still fits at 1280 × 720 (one under its limit), 30
// is long at 1024 × 768.
test('the 75 % limit (limit.json): at 1440 × 900, 19 books fit and 20 are long', async ({
  page,
}) => {
  await open(page, '19 books', 'shelf-limit')
  await expect(app(page)).not.toHaveClass(/\bis-long\b/)
  await expect(shelfBooks(page)).toHaveCount(19)
  const fit = await hits(page)
  expect(Math.min(...fit.map((h) => h.l))).toBeGreaterThanOrEqual(40)
  expect(Math.max(...fit.map((h) => h.r))).toBeLessThanOrEqual(W - 40)
  await open(page, '20 books', 'shelf-limit')
  await expect(app(page)).toHaveClass(/\bis-long\b/)
  near(await place(page), SH07.place, "the hand's place")
  await expect(title(page)).toHaveText('Ruby')
})

test('the 75 % limit (limit.json): 30 books fit at 1280 × 720 (long from 31), are long at 1024 × 768 (from 17)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page, '30 books')
  await expect(app(page)).not.toHaveClass(/\bis-long\b/)
  await expect(shelfBooks(page)).toHaveCount(30)
  const fit = await hits(page)
  expect(Math.min(...fit.map((h) => h.l))).toBeGreaterThanOrEqual(40)
  expect(Math.max(...fit.map((h) => h.r))).toBeLessThanOrEqual(1280 - 40)
  near((await boxOf(page, '.ps-top')).h, 71.14, 'header without the map')
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page, '30 books')
  await expect(app(page)).toHaveClass(/\bis-long\b/)
  near(await place(page), Math.round(0.104 * 1024), "the hand's place")
  expect(await shelfBooks(page).count()).toBeLessThan(30)
})

test('SH07 100 books: the wheel moves the row 1 px per px at once, stops at its ends; Ctrl+wheel is the browser’s', async ({
  page,
}) => {
  await open(page, '100 books')
  await page.mouse.move(700, 400)
  const before = await hits(page)
  const five = before.find((h) => h.i === 5)
  expect(five).toBeTruthy()
  await page.mouse.wheel(0, 400)
  await frames(page)
  near(await place(page), SH07.place - 400, "the hand's place")
  const after = await hits(page)
  const went = moved(before, after, 0)
  expect(went.length).toBeGreaterThan(0)
  for (const { i, d } of went) near(d, -400, `spine ${String(i)}`)
  await expect(title(page)).toHaveText('Ruby') // the book in hand stays in hand
  // the label stops at the box's padding (the demo's clamp)
  near((await boxOf(page, '.ps-label-in')).x, 28, 'label x at the padding')
  // sideways is the same, and the row stops at its start
  await page.mouse.wheel(-1000, 0)
  await frames(page)
  near(await place(page), SH07.place, "the hand's place at the start")
  // Ctrl with the wheel is left to the browser: not taken, the row does not move
  const taken = await site(page).evaluate((root) => {
    const e = new WheelEvent('wheel', {
      deltaY: 300,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    root.querySelector('.ps-room')?.dispatchEvent(e)
    return e.defaultPrevented
  })
  expect(taken).toBe(false)
  await frames(page)
  near(await place(page), SH07.place, "the hand's place after Ctrl+wheel")
  // far along the row it stops with the last place's right edge 96 from the box's right side
  await site(page).evaluate((root) => {
    root.querySelector('.ps-room')?.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: 1e6,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await frames(page)
  const last = (await hits(page)).find((h) => h.i === 99)
  expect(last, 'the last book is made at the row’s end').toBeTruthy()
  near(last?.r ?? 0, W - 96, "the last place's right edge")
  expect(await shelfBooks(page).count()).toBeLessThan(100)
})

test('SH07 100 books: a pick and the arrows bring a book to hand with the row following; End then Home return to SH07', async ({
  page,
}) => {
  await open(page, '100 books')
  // along the row (away from its start, where it stops), a picked spine comes to hand where its place began
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 800)
  await settled(page)
  const pick = must(
    (await hits(page)).find((h) => h.i !== 0 && h.l > 300 && h.l < 600),
    'a spine between 300 and 600',
  )
  await site(page)
    .locator(`.ps-hit[data-i="${String(pick.i)}"]`)
    .click()
  await settled(page)
  near(await place(page), pick.l, "the picked book's place")
  await expect(
    site(page).locator(`.ps-hit[data-i="${String(pick.i)}"]`),
  ).toHaveClass(/\bis-facing\b/)
  // near the start the row stops: the second book picked has its place from 150 + Ruby's spine + 2
  await page.keyboard.press('Home')
  await settled(page)
  await site(page).locator('.ps-hit[data-i="1"]').click()
  await settled(page)
  const ruby = must(
    (await hits(page)).find((h) => h.i === 0),
    "Ruby's spine",
  )
  near(ruby.l, SH07.place, "Ruby's spine at the row's start")
  near(await place(page), ruby.r + 2, "the second book's place")
})

test('SH07 100 books: → brings the next book to hand and the row follows; End then Home return to SH07', async ({
  page,
}) => {
  await open(page, '100 books')
  // → many times: each book comes to hand and the row follows so its place stays inside [96, W − 96]
  for (let k = 0; k < 14; k++) await page.keyboard.press('ArrowRight')
  await settled(page)
  const p = await place(page)
  expect(p).toBeGreaterThanOrEqual(96)
  expect(p).toBeLessThanOrEqual(W - 96)
  await expect(site(page).locator('.ps-hit[data-i="14"]')).toHaveClass(
    /\bis-facing\b/,
  )
  // the spine before it stands right before its place: the row has followed
  const left = must(
    (await hits(page)).find((h) => h.i === 13),
    'the spine before the book in hand',
  )
  near(p, left.r + 2, "the book in hand's place")
  const fifteen = await title(page).textContent()
  expect(fifteen).not.toBe('Ruby')
  // End: the last book to hand, the row at its end
  await page.keyboard.press('End')
  await settled(page)
  const end = await place(page)
  expect(end).toBeLessThan(W - 96)
  const before = must(
    (await hits(page)).find((h) => h.i === 98),
    'the spine before the last',
  )
  near(end, before.r + 2, "the last book's place, after its neighbour")
  await expect(title(page)).not.toHaveText(fifteen ?? '')
  expect(await shelfBooks(page).count()).toBeLessThan(100)
  // Home: the first book to hand, and every SH07 number again
  await page.keyboard.press('Home')
  await settled(page)
  await sh07(page)
})

test('SH07 100 books: under reduced motion the row is where it goes at once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, '100 books')
  await page.keyboard.press('End')
  await frames(page)
  const now = await place(page)
  const boxes = await hits(page)
  await settled(page)
  expect(await place(page)).toBe(now)
  const rest = await hits(page)
  const went = moved(boxes, rest, 99)
  expect(went.length).toBeGreaterThan(0)
  for (const { i, d } of went) near(d, 0, `spine ${String(i)} at once`)
})
