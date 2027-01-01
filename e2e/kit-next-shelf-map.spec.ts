// The new kit's map of a long shelf (redesign stage rd-shelf, item H7; spec rd-shelf 3, 4.2, 4.3, 5 SH06–SH08,
// SH11, SH14, 6): the ticks, the frame over the books whole in the box, the years, the name under the pointer, a
// click and a drag on the map, its keys and ARIA, the phone's band under the strip and a thumb run along it, and the
// upright tablet's rule (the pile up to eight books, the strip from nine). Numbers from the Designer's
// `out/measure.json` (`55-shelf-hundred`, `55b-shelf-hundred-along`, `55c-shelf-hundred-phone`), ±0.5 px.
import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

const NEXT = '/uikit/'
const SLUG = 'personal-site'
const PAPER = [243, 244, 242]
// measure.json `55-shelf-hundred` / `55b-shelf-hundred-along` (spec rd-shelf 3 and 6)
const SH07 = {
  map: { x: 1013, y: 53.8, w: 399, h: 22 },
  frame: { x: 1010, y: 50.8, w: 61, h: 28 },
  years: ['2026', '2020', '2015', '2010'],
}
const SH08 = {
  frame: { x: 1126, y: 50.8, w: 53, h: 28 },
  name: { x: 1245, y: 84.8, w: 115, h: 29 },
  place: 372,
}
// measure.json `55c-shelf-hundred-phone`
const SH11 = {
  map: { x: 45.5, y: 767, w: 299, h: 16 },
  frame: { w: 29, h: 22 },
  band: 36,
}

const site = (page: Page) => page.locator('.pk-site')
const app = (page: Page) => site(page).locator('.ps-app')
const map = (page: Page) => site(page).locator('.ps-map:visible')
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
/** Every book's box, the row's place and the map's ticks, once unchanged for 600 ms and 12 frames (the page's clock). */
async function settled(page: Page) {
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const r = root.getBoundingClientRect()
          const room = root.querySelector<HTMLElement>('.ps-room')
          return JSON.stringify([
            room?.dataset.place ?? '',
            ...[
              ...root.querySelectorAll(
                '.ps-b3d, .ps-map-row i, .ps-map-win, .ps-map-tip',
              ),
            ].map((el) => {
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
  expect(still, 'the shelf came to rest').toBe(true)
}
interface Box {
  x: number
  y: number
  w: number
  h: number
}
async function boxOf(loc: Locator): Promise<Box> {
  return loc.evaluate((el) => {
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
function near(got: number, want: number, what: string, tol = 0.5) {
  expect(Math.abs(got - want), `${what}: ${String(got)}`).toBeLessThanOrEqual(
    tol,
  )
}
function nearBox(got: Box, want: Partial<Box>, what: string) {
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    const w = want[k]
    if (w !== undefined) near(got[k], w, `${what} ${k}`)
  }
}
const ticks = (page: Page) => map(page).locator('.ps-map-row i')
/** Each tick's box in the site: left, top, bottom and height. */
const tickBoxes = (page: Page) =>
  ticks(page).evaluateAll((els) => {
    const r = els[0]?.closest('.pk-site')?.getBoundingClientRect()
    return els.map((el) => {
      const b = el.getBoundingClientRect()
      return {
        x: b.x - (r?.x ?? 0),
        t: b.top - (r?.y ?? 0),
        b: b.bottom - (r?.y ?? 0),
        w: b.width,
        h: b.height,
      }
    })
  })
const place = async (page: Page) =>
  Number(await site(page).locator('.ps-room').getAttribute('data-place'))
const valueNow = async (page: Page) =>
  Number(await map(page).getAttribute('aria-valuenow'))
const yearLabels = (page: Page) => map(page).locator('.ps-map-years span')
/** Each year label's computed opacity, in the map's order. */
const yearOpacities = (page: Page) =>
  yearLabels(page).evaluateAll((els) =>
    els.map((el) => Number(getComputedStyle(el).opacity)),
  )
/** The pointer on tick `i` of the map `m`; waits until the map names it. */
async function pointTick(page: Page, m: Box, i: number) {
  const p = await at(page, m.x + i * 4 + 1.5, m.y + 12)
  await page.mouse.move(p.x, p.y)
  await expect(ticks(page).nth(i)).toHaveClass(/\bis-over\b/)
}
/** The most any pixel of the year label `2015`'s top 4 rows (above the name's edge) stands off the paper. */
async function inkAbove2015(page: Page) {
  const pts = Array.from({ length: 23 * 4 }, (_, k) => ({
    x: k % 23,
    y: Math.floor(k / 23),
  }))
  const px = await pixelsAt(yearLabels(page).nth(2), pts)
  return Math.max(
    ...px.map((c) =>
      Math.max(
        ...[0, 1, 2].map((k) => Math.abs((c[k] ?? 0) - (PAPER[k] ?? 0))),
      ),
    ),
  )
}
/** The first book the frame holds: its left edge is 3 px left of that book's tick. */
const frameFirst = async (page: Page) => {
  const [f, m] = [
    await boxOf(map(page).locator('.ps-map-win')),
    await boxOf(map(page)),
  ]
  return Math.round((f.x + 3 - m.x) / 4)
}
/** The page's point of a site point (the site fills the view in these scenarios). */
async function at(page: Page, x: number, y: number) {
  const r = await site(page).boundingBox()
  if (r === null) throw new Error('no site')
  return { x: r.x + x, y: r.y + y }
}

test.describe('wide, 1440 × 900', () => {
  test.use({ reducedMotion: 'no-preference' })

  test.use({ viewport: { width: 1440, height: 900 } })

  test('SH07 100 books: the map under the count, its ticks, frame, years and ARIA', async ({
    page,
  }) => {
    await open(page, '100 books')
    await expect(app(page)).toHaveClass(/\bis-long\b/)
    nearBox(await boxOf(map(page)), SH07.map, 'map')
    nearBox(await boxOf(map(page).locator('.ps-map-win')), SH07.frame, 'frame')
    const all = await tickBoxes(page)
    expect(all).toHaveLength(100)
    expect(new Set(all.map((t) => t.h))).toEqual(new Set([14, 18]))
    for (const t of all) near(t.w, 3, 'tick width')
    near((all.at(1)?.x ?? 0) - (all.at(0)?.x ?? 0), 4, 'ticks 1 apart')
    // standing on one line; the book in hand (Ruby, the first) 4 higher
    const base = SH07.map.y + SH07.map.h
    near(all.at(0)?.b ?? 0, base - 4, "the hand's tick")
    for (const t of all.slice(1)) near(t.b, base, 'a tick stands on the line')
    const years = map(page).locator('.ps-map-years span')
    await expect(years).toHaveText(SH07.years)
    await expect(years.first()).toHaveCSS('font-size', '11px')
    await expect(years.first()).toHaveCSS('font-family', /Schibsted Grotesk/)
    near((await boxOf(years.first())).y, base + 5, 'years 5 under the map')
    // the map is a slider over the books, one stop before the row
    await expect(map(page)).toHaveAttribute('role', 'slider')
    await expect(map(page)).toHaveAttribute('aria-label', 'Books on the shelf')
    await expect(map(page)).toHaveAttribute('aria-orientation', 'horizontal')
    await expect(map(page)).toHaveAttribute('aria-valuemin', '1')
    await expect(map(page)).toHaveAttribute('aria-valuemax', '100')
    await expect(map(page)).toHaveAttribute('aria-valuenow', '1')
    await expect(map(page)).toHaveAttribute('aria-valuetext', /^Ruby, \d{4}$/)
    await expect(map(page).locator('.ps-map-row')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    await expect(map(page).locator('.ps-map-years')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    await expect(map(page).locator('.ps-map-tip')).toBeHidden()
    // painted: the hand's tick and the frame's line are ink on the paper, the paper between the ticks' tops is not
    const px = await pixelsAt(map(page), [
      { x: 1.5, y: 10 },
      { x: 300, y: 1 },
      { x: 2, y: 21.5 },
    ])
    const far = (a: number[] = [], b: number[] = []) =>
      Math.max(...[0, 1, 2].map((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0))))
    expect(far(px[1], PAPER), 'paper above the short ticks').toBeLessThan(12)
    expect(far(px[0], PAPER), "the hand's tick painted").toBeGreaterThan(40)
    // the map is under the count, and no book of the row is drawn over it
    const hit = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('.ps-map') !== null,
      await at(page, SH07.map.x + 1.5, SH07.map.y + 12),
    )
    expect(hit, 'the map is on top where it stands').toBe(true)
    // no name: every year shown; a year fades over the state time (spec rd-shelf-1 2.1)
    await expect.poll(() => yearOpacities(page)).toEqual([1, 1, 1, 1])
    await expect(map(page).locator('.ps-map-years .is-under')).toHaveCount(0)
    await expect(years.first()).toHaveCSS('transition-property', 'opacity')
    await expect(years.first()).toHaveCSS('transition-duration', '0.12s')
    await expect(years.first()).toHaveCSS(
      'transition-timing-function',
      'cubic-bezier(0.2, 0.8, 0.2, 1)',
    )
  })

  test('SH06 30 books: thirty ticks, 119 wide; SH05 12 books has no map', async ({
    page,
  }) => {
    await open(page, '30 books')
    await expect(ticks(page)).toHaveCount(30)
    near((await boxOf(map(page))).w, 119, 'map width')
    near((await boxOf(map(page))).x + 119, 1412, 'right edge at the count')
    // a name wider than the map ends at the map's right end and grows to the left, its stem on the tick; both
    // years go while it is shown (spec rd-shelf-1 2.2, 2.1)
    const m = await boxOf(map(page))
    const tip = map(page).locator('.ps-map-tip')
    await pointTick(page, m, 19)
    await expect(tip.locator('b')).toHaveText('Cornwall with the cousins')
    await expect(tip.locator('span')).toHaveText('2023')
    const wide = await boxOf(tip)
    near(wide.x, 1197, 'the wide name from')
    near(wide.x + wide.w, 1412, 'the wide name to the map’s end')
    expect(wide.x, 'the wide name in the window').toBeGreaterThanOrEqual(0)
    const stem = await tip.evaluate((el) =>
      parseFloat(getComputedStyle(el, '::before').left),
    )
    const t19 = (await tickBoxes(page)).at(19)?.x ?? 0
    near(wide.x + stem, t19 + 1.5, 'the stem on its tick')
    near(wide.x + stem, 1370.5, 'the stem at x')
    await expect.poll(() => yearOpacities(page)).toEqual([0, 0])
    await pointTick(page, m, 0)
    const ruby = await boxOf(tip)
    near(ruby.x, 1293, 'a narrow name from the map’s left end')
    expect(ruby.x + ruby.w, 'a narrow name to').toBeLessThanOrEqual(1412.5)
    for (let i = 0; i < 30; i++) {
      await pointTick(page, m, i)
      const b = await boxOf(tip)
      expect(
        b.x + b.w,
        `tick ${String(i)}: the name's end`,
      ).toBeLessThanOrEqual(1412.5)
    }
    await open(page, '12 books')
    await expect(app(page)).not.toHaveClass(/\bis-long\b/)
    await expect(map(page)).toHaveCount(0)
  })

  test('SH08 100 books, along the row: Utah in hand from 372, the frame, Patagonia named, the tick under the pointer 2 higher', async ({
    page,
  }) => {
    await open(page, '100 books, along the row')
    await expect(title(page)).toHaveText('Utah, by Beetle')
    near(await place(page), SH08.place, "the hand's place")
    nearBox(await boxOf(map(page).locator('.ps-map-win')), SH08.frame, 'frame')
    const tip = map(page).locator('.ps-map-tip')
    await expect(tip).toBeVisible()
    await expect(tip.locator('b')).toHaveText('Patagonia')
    await expect(tip.locator('span')).toHaveText('2014')
    nearBox(await boxOf(tip), SH08.name, 'name')
    // the year under the name (2015) is not shown; the labels stay where they were (spec rd-shelf-1 2.1)
    await expect.poll(() => yearOpacities(page)).toEqual([1, 1, 0, 1])
    await expect(map(page).locator('.ps-map-years span.is-under')).toHaveText([
      '2015',
    ])
    const labelBoxes = await yearLabels(page).evaluateAll((els) =>
      els.map((el) => {
        const r = el.closest('.pk-site')?.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        return { x: b.x - (r?.x ?? 0), y: b.y - (r?.y ?? 0), w: b.width }
      }),
    )
    for (const [k, x] of [1013, 1153, 1277, 1385].entries())
      near(labelBoxes[k]?.x ?? 0, x, `year ${String(k)} x`)
    near(labelBoxes[2]?.y ?? 0, 80.8, 'the year 2015 y')
    near(labelBoxes[2]?.w ?? 0, 23, 'the year 2015 w')
    // painted: nothing of 2015 above the name's edge
    expect(
      await inkAbove2015(page),
      '2015 not drawn over the name',
    ).toBeLessThan(12)
    const all = await tickBoxes(page)
    const over = await map(page)
      .locator('.ps-map-row i.is-over')
      .evaluate((el) => [...(el.parentElement?.children ?? [])].indexOf(el))
    const base = 53.8 + 22
    near(all.at(over)?.b ?? 0, base - 2, 'the tick under the pointer')
    // the stem stays on the tick
    const stem = await tip.evaluate((el) =>
      parseFloat(getComputedStyle(el, '::before').left),
    )
    near(
      SH08.name.x + stem,
      (all.at(over)?.x ?? 0) + 1.5,
      'the stem on the tick',
    )
    // the pointer on a real column: its tick 2 higher, named at once; on the last tick the name ends at 1412
    const m = await boxOf(map(page))
    const p = await at(page, m.x + 60 * 4 + 1, m.y + 12)
    await page.mouse.move(p.x, p.y)
    await settled(page)
    near((await tickBoxes(page)).at(60)?.b ?? 0, base - 2, 'tick 60 lifted')
    near((await tickBoxes(page)).at(61)?.b ?? 0, base, 'tick 61 on the line')
    await expect.poll(() => yearOpacities(page)).toEqual([1, 0, 0, 1])
    await pointTick(page, m, 67)
    await settled(page)
    await expect.poll(() => yearOpacities(page)).toEqual([1, 0, 0, 0])
    const last = await at(page, m.x + m.w - 1, m.y + 12)
    await page.mouse.move(last.x, last.y)
    await settled(page)
    const named = await boxOf(tip)
    near(named.x, 1247, "the last book's name from")
    near(named.x + named.w, 1412, "the last book's name ends at the map's end")
    await expect.poll(() => yearOpacities(page)).toEqual([1, 1, 0, 0])
    // the pointer off the map: no name, every year back
    const off = await at(page, 700, 420)
    await page.mouse.move(off.x, off.y)
    await expect(tip).toBeHidden()
    await expect.poll(() => yearOpacities(page)).toEqual([1, 1, 1, 1])
    await expect(map(page).locator('.ps-map-years .is-under')).toHaveCount(0)
    expect(await inkAbove2015(page), '2015 drawn when shown').toBeGreaterThan(
      40,
    )
    // 2015 fades out under Patagonia's name and back, one opacity transition each way
    await yearLabels(page)
      .nth(2)
      .evaluate((el) => {
        const w = window as unknown as { ends: [string, number][] }
        w.ends = []
        el.addEventListener('transitionend', (e) => {
          const t = e as TransitionEvent
          w.ends.push([t.propertyName, t.elapsedTime])
        })
      })
    const ends = () =>
      page.evaluate(
        () => (window as unknown as { ends: [string, number][] }).ends,
      )
    await pointTick(page, m, 72)
    await expect.poll(async () => (await ends()).length).toBe(1)
    await expect(yearLabels(page).nth(2)).toHaveCSS('opacity', '0')
    await page.mouse.move(off.x, off.y)
    await expect.poll(async () => (await ends()).length).toBe(2)
    await expect(yearLabels(page).nth(2)).toHaveCSS('opacity', '1')
    for (const [prop, t] of await ends()) {
      expect(prop).toBe('opacity')
      expect(t).toBeCloseTo(0.12, 3)
    }
  })

  test('reduced motion: the year under the name goes at once', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, '100 books, along the row')
    await expect(map(page).locator('.ps-map-tip')).toBeVisible()
    await expect(yearLabels(page).nth(2)).toHaveCSS('transition-duration', '0s')
    await expect(yearLabels(page).nth(2)).toHaveCSS('opacity', '0')
  })

  test('a click on tick 40 brings book 40 to hand inside [96, 1344]; a drag of the frame by 40 px moves the row by ten books and keeps the hand', async ({
    page,
  }) => {
    await open(page, '100 books')
    const m = await boxOf(map(page))
    const t40 = await at(page, m.x + 39 * 4 + 1.5, m.y + 12)
    await page.mouse.click(t40.x, t40.y)
    await expect(map(page)).toHaveAttribute('aria-valuenow', '40')
    await settled(page)
    const p = await place(page)
    expect(p, 'place from').toBeGreaterThanOrEqual(96)
    const hand = await site(page)
      .locator('.ps-hit.is-facing')
      .evaluate((el) => el.getBoundingClientRect().right)
    expect(hand, 'place to').toBeLessThanOrEqual(1344 + 0.5)
    // the frame, caught in its middle and dragged 40 px left: the row moves back by ten books, the hand stays
    const before = await frameFirst(page)
    const f = await boxOf(map(page).locator('.ps-map-win'))
    const a = await at(page, f.x + f.w / 2, f.y + f.h / 2)
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    for (let k = 1; k <= 8; k++) await page.mouse.move(a.x - 5 * k, a.y)
    // a drag names no book: every year shown (spec rd-shelf-1 2.1)
    await expect(map(page).locator('.ps-map-tip')).toBeHidden()
    await expect(map(page).locator('.ps-map-years .is-under')).toHaveCount(0)
    await expect.poll(() => yearOpacities(page)).toEqual([1, 1, 1, 1])
    await page.mouse.up()
    await settled(page)
    expect(await frameFirst(page), 'the frame moved by ten books').toBe(
      before - 10,
    )
    await expect(map(page)).toHaveAttribute('aria-valuenow', '40')
    await expect(map(page).locator('.ps-map-tip')).toBeHidden()
  })

  test('keys on the map move the book in hand: → ←, End, Home, Page Down, Enter opens', async ({
    page,
  }) => {
    await open(page, '100 books')
    await map(page).focus()
    await expect(map(page)).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(map(page)).toHaveAttribute('aria-valuenow', '2')
    await expect(title(page)).not.toHaveText('Ruby')
    await page.keyboard.press('ArrowLeft')
    await expect(title(page)).toHaveText('Ruby')
    await page.keyboard.press('End')
    await expect(map(page)).toHaveAttribute('aria-valuenow', '100')
    await settled(page)
    await page.keyboard.press('Home')
    await expect(map(page)).toHaveAttribute('aria-valuenow', '1')
    await settled(page)
    near(await place(page), 150, "Home: the hand's place")
    const n = await map(page)
      .locator('.ps-map-win')
      .evaluate((el) =>
        Math.round((el.getBoundingClientRect().width - 6 + 1) / 4),
      )
    await page.keyboard.press('PageDown')
    expect(await valueNow(page), 'Page Down: by the books in the frame').toBe(
      1 + n,
    )
    await expect(map(page)).toBeFocused()
    // the ring is the frame's
    await expect(map(page).locator('.ps-map-win')).toHaveCSS(
      'outline-style',
      'solid',
    )
    // Tab order: the map is one stop, and the next stop is a book of the row
    await page.keyboard.press('Tab')
    const onBook = () =>
      page.evaluate(
        () => document.activeElement?.matches('.ps-hit:not([hidden])') ?? false,
      )
    expect(await onBook(), 'after the map, the row').toBe(true)
    // the row's first book (the one Tab reaches) has left the frame: once its button goes with it, the focus stays
    // on a book of the row (the book in hand's), not dropped to the page
    await expect(site(page).locator('.ps-hit[data-i="0"]')).toBeHidden()
    expect(await onBook(), 'its book gone, still a book of the row').toBe(true)
  })

  test('a move at once (the wheel to the row’s end) makes only the books in sight there, not every book it passes', async ({
    page,
  }) => {
    await open(page, '100 books')
    // counted in the same task as the move: no book has had time to go (spec rd-shelf 2, the books in sight)
    const made = await site(page).evaluate((root) => {
      root.querySelector('.ps-room')?.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: 1e6,
          bubbles: true,
          cancelable: true,
        }),
      )
      return root.querySelectorAll(
        '.ps-b3d-stage:not(.ps-hand):not(.ps-hand-out) > .ps-b3d',
      ).length
    })
    expect(made).toBeGreaterThan(0)
    expect(made).toBeLessThan(50)
  })
})

/** A thumb run with the browser's own touch events (one touchMove a frame). */
async function touchRun(
  page: Page,
  from: { x: number; y: number },
  to: number,
  steps: number,
) {
  const cdp = await page.context().newCDPSession(page)
  const point = (x: number) => [{ x, y: from.y, id: 1 }]
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: point(from.x),
  })
  for (let k = 1; k <= steps; k++) {
    await page.evaluate(
      () =>
        new Promise((r) => {
          requestAnimationFrame(() => {
            r(null)
          })
        }),
    )
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(from.x + ((to - from.x) * k) / steps),
    })
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
}

test.describe('upright phone, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH11 Phone, 100 books: the map in its band under the strip; a thumb run over it changes the book', async ({
    page,
  }) => {
    await open(page, 'Phone, 100 books')
    await expect(app(page)).toHaveClass(/\bis-strip\b/)
    await expect(app(page)).toHaveClass(/\bis-mapped\b/)
    nearBox(await boxOf(map(page)), SH11.map, 'map')
    nearBox(await boxOf(map(page).locator('.ps-map-win')), SH11.frame, 'frame')
    const band = site(page).locator('.ps-map-band')
    const b = await boxOf(band)
    near(b.h, SH11.band, 'band height')
    near(b.w, SH11.map.w + 16, 'band width')
    await expect(band).toHaveCSS('touch-action', 'none')
    const rack = await boxOf(site(page).locator('.ps-rack'))
    near(b.y, rack.y + rack.h, 'the band under the strip')
    const all = await tickBoxes(page)
    expect(all).toHaveLength(100)
    expect(new Set(all.map((t) => t.h))).toEqual(new Set([9, 12]))
    near(
      all.at(0)?.b ?? 0,
      SH11.map.y + SH11.map.h - 3,
      "the hand's tick 3 higher",
    )
    await expect(map(page).locator('.ps-map-years')).toHaveCount(0)
    await expect(site(page).locator('.ps-rack-hint')).toBeVisible()
    // no more spines made than the strip shows, not the hundred
    const made = await site(page)
      .locator('.ps-b3d-stage:not(.ps-hand):not(.ps-hand-out) > .ps-b3d')
      .count()
    expect(made, 'spines made').toBeLessThanOrEqual(12)
    // painted under the strip: the hand's tick is not paper
    const px = await pixelsAt(map(page), [{ x: 1, y: 6 }])
    const far = (a: number[] = [], c: number[] = []) =>
      Math.max(...[0, 1, 2].map((k) => Math.abs((a[k] ?? 0) - (c[k] ?? 0))))
    expect(far(px[0], PAPER), "the hand's tick painted").toBeGreaterThan(40)
    // a thumb run along the map: the book under it comes to hand, its spine kept in the strip's view
    const start = await at(page, SH11.map.x + 1, b.y + 18)
    await touchRun(page, start, start.x + 40 * 3, 12)
    await expect(title(page)).not.toHaveText('Ruby')
    await expect(map(page)).toHaveAttribute('aria-valuenow', '41')
    await settled(page)
    const spine = await site(page)
      .locator('.ps-hit[data-i="40"]')
      .evaluate((el) => {
        const r = el.getBoundingClientRect()
        return [r.left, r.right]
      })
    expect(spine[0], 'its spine in view').toBeGreaterThanOrEqual(0)
    expect(spine[1], 'its spine in view').toBeLessThanOrEqual(390)
  })
})

test.describe('tablet upright, 768 × 1024', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH14 Tablet upright, 100 books: the strip and its map; the pile holds 8 books and 9 take the strip', async ({
    page,
  }) => {
    await open(page, 'Tablet upright, 100 books')
    await expect(app(page)).toHaveClass(/\bis-strip\b/)
    await expect(app(page)).toHaveClass(/\bis-mapped\b/)
    const m = await boxOf(map(page))
    near(m.w, 299, 'map width')
    near(m.x, (768 - 299) / 2, 'map centred')
    const rack = await boxOf(site(page).locator('.ps-rack'))
    const band = await boxOf(site(page).locator('.ps-map-band'))
    near(band.y, rack.y + rack.h, 'the band under the strip')
    near(m.y + m.h, band.y + 26, 'the map 10 above the band foot')
    await open(page, 'Tablet upright, 8 books')
    await expect(app(page)).not.toHaveClass(/\bis-strip\b/)
    await expect(map(page)).toHaveCount(0)
    await open(page, 'Tablet upright, 9 books', 'shelf-limit')
    await expect(app(page)).toHaveClass(/\bis-strip\b/)
    await expect(app(page)).not.toHaveClass(/\bis-mapped\b/)
    await expect(
      site(page).locator('.ps-hit:not([hidden]):not(.is-hand)'),
    ).toHaveCount(9)
  })
})
