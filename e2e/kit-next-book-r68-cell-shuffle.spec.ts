import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Shuffle in a flatplan cell (redesign stage rd-book, Round 68 M224 and M225; hand-off 4.6): the
// photos move to their new frames in 240 ms on the spring, the table's move; with one layout that suits the
// spread's photos (pages 9–10) the button takes the table's off state (--ink-3, aria-disabled) and `S` does
// nothing. Scenarios `Book` and `Keyboard focus` on `#/full/spread-list-panel`.

const NEXT = '/uikit/next/'
const SLUG = 'spread-list-panel'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
/** Pages 9–10, the fifth spread: one layout suits its photos (four frames, as the engine planned; none of the
 *  sheet's ten has four), so the table's Shuffle is off on it too. */
const OFF = 4
/** The spreads with one fitting layout, by index: 9–10, and 17–18 and 19–20 for the same reason. */
const OFF_ALL: readonly number[] = [OFF, 8, 9]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(spreads(page).first()).toBeVisible()
}

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const shuffleOf = (c: Locator) =>
  c.getByRole('button', { name: /^Shuffle pages/ })
const slotsOf = (c: Locator) => c.locator('.pk-fp-paper .pk-slot')

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
interface Sample {
  t: number
  r: Rect
  /** The photo is painted at the rect's middle (topmost hit inside the slot). */
  painted: boolean
}

/** Starts sampling the first slot of `c` every frame for 600 ms, from the next pointerup or keydown. */
async function record(c: Locator) {
  await c
    .locator('.pk-fp-paper .pk-slot')
    .first()
    .evaluate((slot) => {
      const w = window as unknown as {
        __samples?: unknown[]
        __t0?: number | undefined
      }
      w.__samples = []
      w.__t0 = undefined
      const rectOf = (): Rect => {
        const r = slot.getBoundingClientRect()
        return { x: r.x, y: r.y, width: r.width, height: r.height }
      }
      const start = (e: Event) => {
        if (w.__t0 !== undefined) return
        w.__t0 = e.timeStamp
        const tick = (now: number) => {
          const r = rectOf()
          const top = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          )
          w.__samples?.push({
            t: now - (w.__t0 ?? now),
            r,
            painted: top !== null && slot.contains(top),
          })
          if (now - (w.__t0 ?? now) < 600) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }
      window.addEventListener('pointerup', start, { capture: true, once: true })
      window.addEventListener('keydown', start, { capture: true, once: true })
    })
}

async function samples(page: Page): Promise<Sample[]> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (window as unknown as { __samples?: { t: number }[] })
          .__samples
        return s?.at(-1)?.t ?? 0
      }),
    )
    .toBeGreaterThanOrEqual(600)
  return page.evaluate(
    () => (window as unknown as { __samples: Sample[] }).__samples,
  )
}

/** `ms` of the page's own clock: a move, had one started, is over. */
const past = (page: Page, ms: number) =>
  page.evaluate(
    (t) =>
      new Promise<void>((done) => {
        setTimeout(done, t)
      }),
    ms,
  )

const between = (v: number, a: number, b: number) =>
  v > Math.min(a, b) + 0.5 && v < Math.max(a, b) - 0.5

/** The photo flew: a sample within 120 ms strictly between start and end, painted there; at the end by 300 ms. */
function expectFlight(start: Rect, s: Sample[]) {
  const end = s.at(-1)?.r
  if (!end) throw new Error('no samples')
  // the frame changes size: 101 × 68 → 82 × 48 on cell 1–2 (M224)
  expect(Math.abs(end.width - start.width)).toBeGreaterThan(5)
  const early = s.filter((x) => x.t <= 120)
  const mid = early.find(
    (x) =>
      between(x.r.width, start.width, end.width) &&
      between(x.r.height, start.height, end.height),
  )
  expect(
    mid,
    `a sample ≤ 120 ms between ${JSON.stringify(start)} and ${JSON.stringify(end)}: ${JSON.stringify(early)}`,
  ).toBeDefined()
  expect(mid?.painted).toBe(true)
  const late = s.filter((x) => x.t >= 300)
  expect(late.length).toBeGreaterThan(0)
  for (const x of late)
    for (const k of ['x', 'y', 'width', 'height'] as const)
      expect(Math.abs(x.r[k] - end[k])).toBeLessThanOrEqual(0.5)
}

const rects = (c: Locator) =>
  slotsOf(c).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10))
    }),
  )

/** The darkest channel sum of the button's paint: its text's ink. */
async function darkest(button: Locator) {
  const b = await button.boundingBox()
  if (!b) throw new Error('not visible')
  const points = Array.from(
    { length: Math.floor(b.width) * Math.floor(b.height) },
    (_, i) => ({
      x: i % Math.floor(b.width),
      y: Math.floor(i / Math.floor(b.width)),
    }),
  )
  const px = await pixelsAt(button, points)
  return Math.min(...px.map(([r = 0, g = 0, bl = 0]) => r + g + bl))
}

test('M224: Shuffle on cell 1–2 by the button moves the photo to its new frame in 240 ms', async ({
  page,
}) => {
  await open(page, 'Book')
  const c = spreads(page).first()
  await c.hover()
  const button = shuffleOf(c)
  await expect(button).toBeVisible()
  const start = await slotsOf(c)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    })
  await record(c)
  await button.click()
  expectFlight(start, await samples(page))
})

test('M224: S on cell 1–2 from keyboard focus moves the photo the same way', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  await page.keyboard.press('Home')
  const c = spreads(page).first()
  await expect(c).toBeFocused()
  const start = await slotsOf(c)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    })
  await record(c)
  await page.keyboard.press('s')
  expectFlight(start, await samples(page))
  await expect(c).toBeFocused()
})

test('M225: Shuffle on 9–10 is off (--ink-3, aria-disabled); the others keep ink', async ({
  page,
}) => {
  await open(page, 'Book')
  const all = spreads(page)
  await expect(all).toHaveCount(13)
  const states = await all.evaluateAll((els) =>
    els.map((el) => {
      const b = el.querySelector('.pk-fp-end .pk-shuffle')
      return b
        ? `${getComputedStyle(b).color} ${b.getAttribute('aria-disabled') ?? '-'}`
        : 'none'
    }),
  )
  expect(states).toEqual(
    Array.from({ length: 13 }, (_, i) =>
      OFF_ALL.includes(i) ? `${INK_3} true` : `${INK} -`,
    ),
  )
  // paint: the off button's text is drawn in --ink-3, an active one's in ink
  const off = all.nth(OFF)
  await off.hover()
  // text rendering draws glyph cores a little darker than the colour (--ink-3 sums 427; seen 337); ink sums 54
  expect(await darkest(shuffleOf(off))).toBeGreaterThan(250)
  const on = all.nth(OFF - 1)
  await on.hover()
  expect(await darkest(shuffleOf(on))).toBeLessThan(150)
})

test('M225: click and S on 9–10 leave its frames unchanged', async ({
  page,
}) => {
  await open(page, 'Book')
  const c = spreads(page).nth(OFF)
  await expect(c).toHaveAccessibleName(/^Pages 9–10/)
  // the paper lifts under the pointer: measure once it stands
  await c.hover()
  await past(page, 400)
  const before = await rects(c)
  // aria-disabled keeps it focusable and pressable; Playwright's actionability counts it disabled
  await shuffleOf(c).click({ force: true })
  await past(page, 400)
  expect(await rects(c)).toEqual(before)
  expect(await c.locator('.pk-lays-move[data-moving]').count()).toBe(0)

  await open(page, 'Keyboard focus')
  await page.keyboard.press('Home')
  for (let i = 0; i < OFF; i++) await page.keyboard.press('ArrowRight')
  const k = spreads(page).nth(OFF)
  await expect(k).toBeFocused()
  await past(page, 400)
  const was = await rects(k)
  await page.keyboard.press('s')
  await past(page, 400)
  expect(await rects(k)).toEqual(was)
  expect(await k.locator('.pk-lays-move[data-moving]').count()).toBe(0)
})
