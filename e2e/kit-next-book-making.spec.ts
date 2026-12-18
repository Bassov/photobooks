import type { Locator, Page } from '@playwright/test'
import { SAMPLE_PHOTOS } from '../uikit/src/frame/demo/sampleBook'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The making of the book in the new kit (redesign stage rd-book, item B17): spec `rd-book` 3 (`Making`), 4.0
// (`Skip`'s place), 4.1, 5 (`book-making` 01 Reading, 02 Sorting) and its B17 check line; hand-off 4.1 (`02e`).
// Boxes ≤ 0.5 px; motion sampled per animation frame.

const NEXT = '/uikit/'
const SLUG = 'book-making'
const TOAST = '91 photos from Thailand 2026'
const COUNT = SAMPLE_PHOTOS.length

/** The table at 1440 × 900 in Arrange on the whole book: under the 56 px bar, above the 98 px tray. */
const TABLE = { x: 0, y: 56, width: 1440, height: 746 }
/** The contact sheet for 91 (hand-off 4.1): 12 columns of 114.67 × 80.75 (1376 / 12, / 1.42), 8 rows, centred. */
const COLS = 12
const ROWS = 8
const CW = (TABLE.width - 64) / COLS
const CH = CW / 1.42
const X0 = (TABLE.width - COLS * CW) / 2
const Y0 = TABLE.y + (TABLE.height - ROWS * CH) / 2
/** A photo in its cell: 7 % of the cell free on each side, its own proportions. */
function expectedBox(cell: number, ratio: number) {
  const pad = Math.max(5, CW * 0.07)
  let w = CW - 2 * pad
  let h = w / ratio
  if (h > CH - 2 * pad) {
    h = CH - 2 * pad
    w = h * ratio
  }
  const cx = X0 + (cell % COLS) * CW + CW / 2
  const cy = Y0 + Math.floor(cell / COLS) * CH + CH / 2
  return { cx, cy, w, h }
}
/** The cell of each photo sorted by date taken. */
const BY_DATE = (() => {
  const ranked = SAMPLE_PHOTOS.map((p, i) => ({ t: p.taken, i })).sort(
    (a, b) => a.t - b.t || a.i - b.i,
  )
  const cell: number[] = []
  ranked.forEach(({ i }, k) => {
    cell[i] = k
  })
  return cell
})()

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, hold: boolean) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}${hold ? '&hold=1' : ''}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const modeSwitch = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Mode' })
const table = (page: Page) => page.locator('main.pk-frame-table')
const tiles = (page: Page) => page.locator('.pk-making .pk-mk-tile')
const status = (page: Page) => table(page).locator('.pk-table-status')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast').filter({ hasText: text })

/** Two seconds of the page's own clock: past the still's 1.2 s. */
const pastTheStill = (page: Page) =>
  page.evaluate(() => new Promise((r) => setTimeout(r, 2000)))

function pick<T>(xs: readonly T[], i: number): T {
  const x = xs[i]
  if (x === undefined) throw new Error(`no item ${String(i)}`)
  return x
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('no box')
  return b
}

/** Every photo on the table: its photo id and centre and size. */
const sheet = (page: Page) =>
  tiles(page).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return {
        id: el.getAttribute('data-photo') ?? '',
        cx: r.x + r.width / 2,
        cy: r.y + r.height / 2,
        w: r.width,
        h: r.height,
      }
    }),
  )

async function expectMakingBar(page: Page) {
  // Skip: 59 × 34 at x 1071, 6 px before Undo, the first thing of the right side
  const skip = btn(page, 'Skip')
  const s = await box(skip)
  expect(s.x).toBeCloseTo(1071, 0)
  expect(Math.abs(s.x - 1071)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(s.width - 59)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(s.height - 34)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(s.y - 11)).toBeLessThanOrEqual(0.5)
  const undo = await box(btn(page, 'Undo'))
  expect(Math.abs(undo.x - (s.x + s.width + 6))).toBeLessThanOrEqual(0.5)
  expect(
    await bar(page)
      .locator('.pk-topbar-r > *')
      .first()
      .evaluate((el) => el.textContent),
  ).toBe('Skip')
  // Undo, Redo, More, Preview and Finish keep their places (spec 4.0, `out/mockup.json` skip)
  for (const [name, x] of [
    ['Undo', 1136],
    ['Redo', 1176],
    ['More', 1216],
    ['Preview', 1262],
    ['Finish', 1355],
  ] as const)
    expect(Math.abs((await box(btn(page, name))).x - x)).toBeLessThanOrEqual(
      0.5,
    )
  // five controls off: the switch, Undo, Redo, Preview, Finish; More stays live
  for (const r of ['Arrange', 'Design'])
    await expect(
      modeSwitch(page).getByRole('radio', { name: r }),
    ).toBeDisabled()
  for (const n of ['Undo', 'Redo'])
    await expect(btn(page, n)).toHaveAttribute('aria-disabled', 'true')
  await expect(btn(page, 'Preview')).toBeDisabled()
  await expect(btn(page, 'Finish')).toBeDisabled()
  await expect(btn(page, 'More')).toBeEnabled()
}

async function expectBookMade(page: Page) {
  await expect(page.locator('.pk-making')).toHaveCount(0)
  await expect(page.locator('.pk-flatplan')).toBeVisible()
  await expect(btn(page, 'Skip')).toHaveCount(0)
  await expect(btn(page, 'Preview')).toBeEnabled()
  await expect(btn(page, 'Finish')).toBeEnabled()
  await expect(
    modeSwitch(page).getByRole('radio', { name: 'Design' }),
  ).toBeEnabled()
  await expect(toast(page, TOAST)).toBeVisible()
}

test('BM01 Reading (`?hold=1`): Skip 59 × 34 at x 1071, five controls off, 23 of 38 in the contact sheet of 8 × 172 × 121; it holds', async ({
  page,
}) => {
  await open(page, 'Reading', true)
  expect(await box(table(page))).toEqual(TABLE)
  await expectMakingBar(page)
  await expect(tiles(page)).toHaveCount(23)
  const got = await sheet(page)
  got.forEach((t, i) => {
    const p = SAMPLE_PHOTOS[i]
    expect(t.id).toBe(p?.id)
    const e = expectedBox(i, p?.ratio ?? 0)
    for (const k of ['cx', 'cy', 'w', 'h'] as const)
      expect(Math.abs(t[k] - e[k]), `${t.id} ${k}`).toBeLessThanOrEqual(0.5)
  })
  // the pitch is the cell: 114.67 across, 80.75 down (12 columns)
  const [a, b, c] = [pick(got, 0), pick(got, 1), pick(got, 12)]
  expect(Math.abs(b.cx - a.cx - 114.67)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(c.cy - a.cy - 80.75)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(c.cx - a.cx)).toBeLessThanOrEqual(0.5)
  // the look: radius 2, the contact shadow plus the drop
  const tile = tiles(page).first()
  expect(await tile.evaluate((el) => getComputedStyle(el).borderRadius)).toBe(
    '2px',
  )
  expect(await tile.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(
    'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px, rgba(18, 19, 17, 0.3) 0px 6px 14px -8px',
  )
  // the status line is silent; the tray counts
  await expect(status(page)).toHaveCount(0)
  await expect(page.locator('.pk-frame-tray')).toContainText(
    `23 of ${String(COUNT)}`,
  )
  // the still holds past its 1.2 s
  await pastTheStill(page)
  await expect(tiles(page)).toHaveCount(23)
  await expect(btn(page, 'Skip')).toBeVisible()
})

test('BM01 paint: the contact sheet shows on the table, and the cells still to come are the table', async ({
  page,
}) => {
  await open(page, 'Reading', true)
  const first = expectedBox(0, SAMPLE_PHOTOS[0]?.ratio ?? 1)
  const empty = expectedBox(COUNT - 1, 1)
  // the table's ground is a gradient: each probe is read against the free margin of its own cell (2 px in from
  // the cell's left edge, never painted: the photo stands 12 px in, its shadow reaches 6 px out)
  const margin = (b: { cx: number; cy: number }) => ({
    x: b.cx - CW / 2 + 2 - TABLE.x,
    y: b.cy - TABLE.y,
  })
  const centre = (b: { cx: number; cy: number }) => ({
    x: b.cx - TABLE.x,
    y: b.cy - TABLE.y,
  })
  const [photo, photoGround, rest, restGround] = await pixelsAt(table(page), [
    centre(first),
    margin(first),
    centre(empty),
    margin(empty),
  ])
  const diff = (p: number[] | undefined, q: number[] | undefined) =>
    Math.max(...[0, 1, 2].map((k) => Math.abs((p?.[k] ?? 0) - (q?.[k] ?? -99))))
  // a photo is painted where the first landed; a cell still to come is the table
  expect(diff(photo, photoGround)).toBeGreaterThan(12)
  expect(diff(rest, restGround)).toBeLessThanOrEqual(2)
})

test('BM01 landing: 420 ms on the spring from 46 px above, turned ≤ 6°, 1.22, fading in over 35 %; sampled per frame', async ({
  page,
}) => {
  await open(page, 'Reading', false)
  const id = SAMPLE_PHOTOS[23]?.id ?? ''
  const got = await page.evaluate(
    (id) =>
      new Promise<{
        timing: { duration: number; easing: string }
        frames: {
          offset: number | null
          opacity?: string
          transform?: string
        }[]
        samples: { t: number; cy: number; running: boolean }[]
      }>((resolve) => {
        const samples: { t: number; cy: number; running: boolean }[] = []
        let t0 = -1
        let anim: Animation | undefined
        const tick = (now: number) => {
          const el = document.querySelector<HTMLElement>(
            `.pk-mk-tile[data-photo="${id}"]`,
          )
          if (el) {
            anim ??= el.getAnimations()[0]
            if (t0 < 0) t0 = now
            const r = el.getBoundingClientRect()
            // on the animation's own timeline: it starts when its pending play resolves, which can be a
            // frame or more after the tile first shows; still pending (no start time) counts as 0
            const start = anim?.startTime
            samples.push({
              t: start == null ? 0 : now - Number(start),
              cy: r.y + r.height / 2,
              running: el.getAnimations().length > 0,
            })
          }
          if (t0 >= 0 && now - t0 > 700) {
            const timing = anim?.effect?.getTiming()
            resolve({
              timing: {
                duration: Number(timing?.duration ?? 0),
                easing: timing?.easing ?? '',
              },
              frames:
                anim?.effect instanceof KeyframeEffect
                  ? anim.effect.getKeyframes()
                  : [],
              samples,
            })
          } else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
    id,
  )
  expect(got.timing.duration).toBe(420)
  expect(got.timing.easing).toBe(
    'linear(0 0%, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1 100%)',
  )
  const [from, fade, to] = got.frames
  expect(from?.opacity).toBe('0')
  const m =
    /translate\(([-\d.]+)px, ([-\d.]+)px\) rotate\(([-\d.]+)deg\) scale\(1\.22\)/.exec(
      from?.transform ?? '',
    )
  const n = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(to?.transform ?? '')
  expect(m).not.toBeNull()
  expect(n).not.toBeNull()
  expect(Number(n?.[2]) - Number(m?.[2])).toBeCloseTo(46, 3)
  expect(Number(m?.[1])).toBeCloseTo(Number(n?.[1]), 5)
  expect(Math.abs(Number(m?.[3]))).toBeLessThanOrEqual(6)
  expect(fade?.offset).toBeCloseTo(0.35, 5)
  expect(fade?.opacity).toBe('1')
  // per frame: it starts up to 46 px above its place and is at rest by 420 ms (one frame's slack)
  const rest = got.samples.at(-1)?.cy ?? 0
  const e = expectedBox(23, SAMPLE_PHOTOS[23]?.ratio ?? 1)
  expect(Math.abs(rest - e.cy)).toBeLessThanOrEqual(0.5)
  const first = got.samples[0]
  expect(first).toBeDefined()
  expect(rest - (first?.cy ?? 0)).toBeGreaterThan(30)
  expect(rest - (first?.cy ?? 0)).toBeLessThanOrEqual(46.5)
  for (const s of got.samples) expect(s.cy - rest).toBeGreaterThanOrEqual(-46.5)
  const lastRunning = Math.max(
    ...got.samples.filter((s) => s.running).map((s) => s.t),
  )
  expect(lastRunning).toBeLessThanOrEqual(420 + 17)
  // and not at rest before 420 ms of its own time (a dropped frame under load leaves no sample near the end,
  // so this bounds the first sample at rest, not the last one running)
  const firstAtRest = Math.min(
    ...got.samples.filter((s) => !s.running && s.t > 0).map((s) => s.t),
  )
  expect(firstAtRest).toBeGreaterThanOrEqual(420 - 1)
})

test('BM02 Sorting (`?hold=1`): each photo half-way to its date cell, `Sorted by date taken`; it holds', async ({
  page,
}) => {
  await open(page, 'Sorting', true)
  await expectMakingBar(page)
  await expect(tiles(page)).toHaveCount(COUNT)
  await expect(status(page)).toHaveText('Sorted by date taken')
  const check = async () => {
    const got = await sheet(page)
    got.forEach((t, i) => {
      const p = SAMPLE_PHOTOS[i]
      const a = expectedBox(i, p?.ratio ?? 0)
      const b = expectedBox(BY_DATE[i] ?? i, p?.ratio ?? 0)
      expect(
        Math.abs(t.cx - (a.cx + b.cx) / 2),
        `${t.id} x`,
      ).toBeLessThanOrEqual(0.5)
      expect(
        Math.abs(t.cy - (a.cy + b.cy) / 2),
        `${t.id} y`,
      ).toBeLessThanOrEqual(0.5)
    })
  }
  await check()
  await pastTheStill(page)
  await check()
})

test('BM01 plays on: the rest land, the sort ≤ 460 ms each at most 9 ms apart with `Sorted by date taken`, then the whole book and the toast', async ({
  page,
}) => {
  await open(page, 'Reading', false)
  await expectMakingBar(page)
  const got = await page.evaluate(
    () =>
      new Promise<{
        delays: number[]
        durations: number[]
        moving: Record<string, number[]>
        times: number[]
        status: string
      }>((resolve) => {
        const last = new Map<string, string>()
        // per photo, the frames (indices into `times`) on which it stood elsewhere than on the frame before
        const moving: Record<string, number[]> = {}
        const times: number[] = []
        let delays: number[] = []
        let durations: number[] = []
        let statusText = ''
        let started = false
        const tick = (now: number) => {
          const root = document.querySelector('.pk-making')
          if (!root && started) {
            resolve({ delays, durations, moving, times, status: statusText })
            return
          }
          if (root?.getAttribute('data-phase') === 'sort') {
            const els = [...root.querySelectorAll<HTMLElement>('.pk-mk-tile')]
            if (!started) {
              started = true
              const anims = els.flatMap((el) => el.getAnimations())
              delays = anims.map((a) => Number(a.effect?.getTiming().delay))
              durations = anims.map((a) =>
                Number(a.effect?.getTiming().duration),
              )
              statusText =
                document.querySelector('.pk-table-status')?.textContent ?? ''
            }
            times.push(now)
            for (const el of els) {
              const id = el.dataset.photo ?? ''
              const r = el.getBoundingClientRect()
              const at = `${r.x.toFixed(2)},${r.y.toFixed(2)}`
              if (last.has(id) && last.get(id) !== at)
                (moving[id] ??= []).push(times.length - 1)
              last.set(id, at)
            }
          }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(got.status).toBe('Sorted by date taken')
  expect(got.durations.length).toBeGreaterThan(30)
  for (const d of got.durations) expect(d).toBe(460)
  // one photo after the other, one gap ≤ 9 ms apart (photos already in their cell do not move)
  const delays = [...got.delays].sort((a, b) => a - b)
  const gap = Math.min(
    ...delays
      .slice(1)
      .map((d, i) => d - (delays[i] ?? 0))
      .filter((d) => d > 0.01),
  )
  expect(gap).toBeLessThanOrEqual(9)
  for (const d of delays)
    expect(Math.abs(d / gap - Math.round(d / gap))).toBeLessThan(0.01)
  // per frame: each photo moves for at most 460 ms. A photo first seen moved on frame f0 and last on f1 started
  // before f0's time and was still moving after frame f1 − 1's: it moved at least t[f1 − 1] − t[f0], which a
  // 460 ms sort never exceeds whatever the frames' pace
  const spans = Object.values(got.moving).map(
    (fs) =>
      (got.times[(fs.at(-1) ?? 0) - 1] ?? 0) - (got.times[fs[0] ?? 0] ?? 0),
  )
  expect(spans.length).toBeGreaterThan(30)
  for (const s of spans) expect(s).toBeLessThanOrEqual(460)
  // and it does move for most of it (not a jump)
  expect(Math.max(...spans)).toBeGreaterThan(460 - 3 * 17)
  await expectBookMade(page)
})

// M316 (item design-r106-making, Designer parity rd-prod-w2 p2): the closing toast stands on the frame's region,
// 26 px above the tray as the product's (rd-frame M188): 216 × 36 at y 740, clear of the tray (802–900), painted.
test('M316: the closing toast stands at y 740, 26 px above the tray, on top', async ({
  page,
}) => {
  await open(page, 'Reading', true)
  await btn(page, 'Skip').click()
  const t = toast(page, TOAST)
  await expect(t).toBeVisible()
  // the toast's entry settled: its box stands still
  await expect.poll(() => t.evaluate((el) => el.getAnimations().length)).toBe(0)
  const box = await t.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return {
      y: r.y,
      h: r.height,
      bottom: r.bottom,
      onTop: hit !== null && el.contains(hit),
    }
  })
  const tray = await page
    .locator('.pk-frame-tray')
    .evaluate((el) => el.getBoundingClientRect().top)
  expect(Math.abs(box.y - 740)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.h - 36)).toBeLessThanOrEqual(1)
  expect(Math.abs(tray - box.bottom - 26)).toBeLessThanOrEqual(1)
  expect(box.onTop).toBe(true)
})

for (const [how, act] of [
  ['Skip', (page: Page) => btn(page, 'Skip').click()],
  ['a key', (page: Page) => page.keyboard.press('k')],
  [
    'a click on the table',
    (page: Page) => page.mouse.click(TABLE.width / 2, TABLE.y + 20),
  ],
] as const)
  test(`BM01 ${how} ends the making at once: the whole book, the bar awake, the toast`, async ({
    page,
  }) => {
    await open(page, 'Reading', true)
    await expect(tiles(page)).toHaveCount(23)
    await act(page)
    await expectBookMade(page)
  })
