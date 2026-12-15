import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H3 rd-shelf-phone (spec rd-shelf 5, 6, 7 H3): the shelf of the personal site in a phone's and a tablet's box,
// ported from the Studio's shelf/app.js and shelf.css. SH10 (an upright phone) has the demo's header, count, label,
// Open, strip, hint and footer where the demo has them (out/measure.json `demo-390`, ±0.5 px); SH12 (a phone on its
// side) and SH13 (a tablet upright) where the Studio demo has them at 844 × 390 and 768 × 1024 (measured with the
// probe of the Designer's measure.mjs, touch as its phone run: measure.json holds no run at those sizes); the books
// in the strip and the pile are painted; a thumb run along the strip brings the spine under it to hand; SH19 is the
// markup and the no-script line, no book.

const NEXT = '/uikit/'
const SLUG = 'personal-site'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
// out/measure.json `demo-390`: the demo of eight books on an upright phone, Ruby in hand
const SH10: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 390, h: 34 },
  '.ps-who-name': { x: 18, y: 16, w: 69.66, h: 18 },
  '.ps-count': { x: 263, y: 18, w: 109, h: 15.39 },
  '.ps-room': { x: 0, y: 34, w: 390, h: 384.66 },
  '.ps-label-in': { x: 18, y: 418.66, w: 354, h: 91.34 },
  '.ps-label-title': { x: 18, y: 418.66, w: 241.3, h: 28.86 },
  '.ps-open': { x: 273.3, y: 423.28, w: 98.7, h: 42 },
  '.ps-rack': { x: 0, y: 516, w: 390, h: 277 },
  '.ps-rack-hint': { x: 0, y: 770.61, w: 390, h: 15.39 },
  '.ps-foot': { x: 0, y: 793, w: 390, h: 51 },
  '.ps-make': { x: 258.77, y: 802, w: 113.23, h: 32 },
}
// `demo-390` handStage: the first three spines of the strip (slot 47, Ruby raised), and the book in hand
const SH10_SPINES: Box[] = [
  { x: 30.5, y: 578, w: 163, h: 163 },
  { x: 77.5, y: 542, w: 163, h: 217 },
  { x: 124.5, y: 542, w: 163, h: 217 },
]
const SH10_HAND = { x: 54.2, y: 91.76, w: 289, h: 289 }
// the Studio demo at 844 × 390 (a phone on its side): the row, the short box's label
const SH12: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 844, h: 32.39 },
  '.ps-who-name': { x: 28, y: 12, w: 78.48, h: 20.39 },
  '.ps-count': { x: 701, y: 14, w: 115, h: 16.8 },
  '.ps-room': { x: 0, y: 32.39, w: 844, h: 247.73 },
  '.ps-label-in': { x: 196, y: 280.13, w: 620, h: 50.88 },
  '.ps-label-title': { x: 196, y: 280.13, w: 160, h: 28.08 },
  '.ps-open': { x: 384, y: 285.56, w: 106.7, h: 40 },
  '.ps-foot': { x: 0, y: 339, w: 844, h: 51 },
  '.ps-make': { x: 685.84, y: 346, w: 130.16, h: 36 },
}
// [book on the shelf, its box]: Ruby in hand, The garden year after it, Iceland at the end of the row
const SH12_BOOKS: [number, Box][] = [
  [0, { x: 246.7, y: 103.94, w: 124.76, h: 124.76 }],
  [1, { x: 419.53, y: 62.13, w: 124, h: 166 }],
  [7, { x: 616.03, y: 104.13, w: 166, h: 124 }],
]
// the Studio demo at 768 × 1024 (a tablet upright): the pile
const SH13: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 768, h: 71.14 },
  '.ps-who-name': { x: 28, y: 26, w: 410, h: 20.39 },
  '.ps-count': { x: 625, y: 28, w: 115, h: 16.8 },
  '.ps-room': { x: 0, y: 71.14, w: 768, h: 761.84 },
  '.ps-label-in': { x: 28, y: 832.98, w: 712, h: 106.02 },
  '.ps-label-title': { x: 28, y: 832.98, w: 160, h: 28.08 },
  '.ps-open': { x: 216, y: 838.42, w: 106.7, h: 44 },
  '.ps-foot': { x: 0, y: 961, w: 768, h: 63 },
  '.ps-make': { x: 609.84, y: 974, w: 130.16, h: 36 },
}
// Ruby standing on top, The garden year lying first under it, Iceland at the foot of the pile
const SH13_BOOKS: [number, Box][] = [
  [0, { x: 235.4, y: 6.59, w: 399, h: 399 }],
  [1, { x: 648.29, y: -10.02, w: 399, h: 532 }],
  [7, { x: 585.21, y: 395.48, w: 532, h: 399 }],
]
const PAPER = [243, 244, 242]

const site = (page: Page) => page.locator('.pk-site')
// the stage of the books on the shelf (the strip's book in hand stands on a stage of its own)
const shelfBooks = (page: Page) =>
  site(page).locator('.ps-b3d-stage:not(.ps-hand):not(.ps-hand-out) > .ps-b3d')
async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
/** Every book's box in the site's box, once it has not moved for 600 ms and 12 frames (the arrival lowers each book
 * from a timer, and the strip's book in hand settles on its own spring). */
async function settled(page: Page) {
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await expect(shelfBooks(page)).toHaveCount(8)
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const r = root.getBoundingClientRect()
          return JSON.stringify(
            [...root.querySelectorAll('.ps-b3d')].map((el) => {
              const b = el.getBoundingClientRect()
              return [b.x - r.x, b.y - r.y, b.width, b.height].map((v) =>
                Math.round(v * 100),
              )
            }),
          )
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
          else if (now - t0 > 8000) done(false)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(still, 'the books came to rest').toBe(true)
}
/** The middle of a spine's button in the strip, in the page (where a thumb is put). */
async function spineAt(page: Page, i: number) {
  const b = await site(page)
    .locator(`.ps-hit[data-i="${String(i)}"]`)
    .boundingBox()
  if (b === null) throw new Error(`no spine ${String(i)}`)
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.6 }
}
async function booksAt(page: Page, want: [number, Box][]) {
  for (const [i, box] of want)
    near(await boxIn(page, shelfBooks(page).nth(i)), box, `book ${String(i)}`)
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
const title = (page: Page) => site(page).locator('.ps-label-title')
/** The middle of every book's button (the spines of the strip, the lying books of the pile), in the site's pixels. */
const hitMiddles = (page: Page) =>
  site(page).evaluate((root) => {
    const r = root.getBoundingClientRect()
    return [...root.querySelectorAll<HTMLElement>('.ps-hit:not([hidden])')]
      .filter((h) => h.dataset.i !== 'hand')
      .map((h) => {
        const b = h.getBoundingClientRect()
        return { x: b.x - r.x + b.width / 2, y: b.y - r.y + b.height * 0.6 }
      })
  })

test.describe('upright phone, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH10 Phone, 8 books: header, label, Open, strip, hint and footer where the demo has them', async ({
    page,
  }) => {
    await open(page, 'Phone, 8 books')
    await settled(page)
    near(await boxIn(page, site(page)), { x: 0, y: 0, w: 390, h: 844 }, 'site')
    await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-strip\b/)
    await rects(page, SH10)
    await expect(title(page)).toHaveText('Ruby')
    await expect(title(page)).toHaveCSS('font-size', '28.86px')
    await expect(site(page).locator('.ps-rack-hint')).toHaveText(
      'Run your thumb along the spines',
    )
    await expect(site(page).locator('.ps-rack-hint')).toHaveCSS('opacity', '1')
    await expect(site(page).locator('.ps-who-line')).toBeHidden()
    for (const [i, want] of SH10_SPINES.entries())
      near(
        await boxIn(page, shelfBooks(page).nth(i)),
        want,
        `spine ${String(i)}`,
      )
    near(
      await boxIn(page, site(page).locator('.ps-hand > .ps-b3d')),
      SH10_HAND,
      'book in hand',
    )
    // the strip's buttons: Ruby's spine is the current one, the book above opens it
    await expect(site(page).locator('.ps-hit[data-i="0"]')).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(
      site(page).locator('.ps-hit[data-i="1"]'),
    ).toHaveAccessibleName('The garden year, 2025')
    await expect(site(page).locator('.ps-hit.is-hand')).toHaveAccessibleName(
      'Open Ruby',
    )
    // the long row's map is item H7's
    await expect(site(page).locator('.ps-map')).toHaveCount(0)
  })

  test('SH10 Phone, 8 books: the spines and the book in hand are painted', async ({
    page,
  }) => {
    await open(page, 'Phone, 8 books')
    await settled(page)
    const spines = await hitMiddles(page)
    expect(spines).toHaveLength(8)
    const hand = await boxIn(page, site(page).locator('.ps-hit.is-hand'))
    // each spine at four heights above the strip's ground (y 759; the shortest spine stands 163 tall): a spine may
    // be pale in one place (October's sky), never in all four
    const UP = [24, 64, 104, 144]
    const px = await pixelsAt(site(page), [
      ...spines.flatMap((p) => UP.map((up) => ({ x: p.x, y: 759 - up }))),
      { x: hand.x + hand.w / 2, y: hand.y + hand.h / 2 },
      // the paper at 58 % down, where the wash of the book in hand is faintest (2.5 %)
      { x: 8, y: 490 },
    ])
    const paper = px.at(-1)
    expect(far(paper, PAPER)).toBeLessThan(20)
    for (const i of spines.keys())
      expect(
        Math.max(
          ...px
            .slice(i * UP.length, (i + 1) * UP.length)
            .map((p) => far(p, paper)),
        ),
        `spine ${String(i)} painted`,
      ).toBeGreaterThan(40)
    expect(far(px.at(-2), paper), 'book in hand painted').toBeGreaterThan(40)
  })

  test('SH10 Phone, 8 books: a thumb run along the strip brings the spine under it to hand', async ({
    page,
  }) => {
    await open(page, 'Phone, 8 books')
    await settled(page)
    const first = await spineAt(page, 0)
    const third = await spineAt(page, 2)
    const fifth = await spineAt(page, 4)
    await page.mouse.move(first.x, first.y)
    await page.mouse.down()
    // across three spines to the fifth: each one comes to hand on the way, the hint is done
    await page.mouse.move(third.x, third.y, { steps: 6 })
    await expect(title(page)).toHaveText('Tyrol, March')
    await page.mouse.move(fifth.x, fifth.y, { steps: 6 })
    await expect(title(page)).toHaveText('Japan, in the rain')
    await page.mouse.up()
    await expect(site(page).locator('.ps-hit[data-i="4"]')).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(site(page).locator('.ps-hit.is-hand')).toHaveAccessibleName(
      'Open Japan, in the rain',
    )
    await expect(site(page).locator('.ps-rack-hint')).toHaveClass(/\bis-done\b/)
  })
})

test.describe('phone on its side, 844 × 390', () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH12 Phone on its side: the row, the short label, the books where the demo has them', async ({
    page,
  }) => {
    await open(page, 'Phone on its side')
    await settled(page)
    await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-strip\b/)
    await rects(page, SH12)
    await expect(title(page)).toHaveCSS('font-size', '26px')
    await expect(site(page).locator('.ps-rack')).toBeHidden()
    await expect(site(page).locator('.ps-label-note')).toBeHidden()
    await booksAt(page, SH12_BOOKS)
  })
})

test.describe('tablet upright, 768 × 1024', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: true,
  })

  test('SH13 Tablet upright, 8 books: the book in hand on the pile, painted, and a lying book comes up', async ({
    page,
  }) => {
    await open(page, 'Tablet upright, 8 books')
    await settled(page)
    await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-strip\b/)
    await rects(page, SH13)
    await booksAt(page, SH13_BOOKS)
    // every book on the pile and the one on top are painted
    const lying = await hitMiddles(page)
    expect(lying).toHaveLength(8)
    // (the paper at 58 % down, where the wash of the book in hand is faintest)
    const px = await pixelsAt(site(page), [...lying, { x: 20, y: 594 }])
    const paper = px.at(-1)
    expect(far(paper, PAPER)).toBeLessThan(20)
    for (const [i, p] of px.slice(0, 8).entries())
      expect(far(p, paper), `book ${String(i)} painted`).toBeGreaterThan(40)
    // a tap on the fourth book of the pile brings it up; ↓ is the next one
    await site(page).locator('.ps-hit[data-i="3"]').tap()
    await expect(title(page)).toHaveText('Dublin, on foot')
    await site(page).locator('.ps-app').press('ArrowDown')
    await expect(title(page)).toHaveText('Japan, in the rain')
  })
})

// rd-prod-w8-1 §2.4, 1440 × 900, eight books (Ruby's page 21 of the tallest 28)
const SH19: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 1440, h: 71.1 },
  '.ps-ns-line': { x: 28, y: 360, w: 1384, h: 21.75 },
  '.ps-ns-list': { x: 28, y: 399.8, w: 640, h: 288 },
  '.ps-ns-list li >> nth=0': { x: 28, y: 399.8, w: 640, h: 36 },
  '.ps-ns-list li >> nth=7': { x: 28, y: 651.8, w: 640, h: 36 },
  // the 18-tall marks; the drawn ticks stand at their foot (TICKS: 14 → 28, 410.8; 18 → 28, 442.8)
  '.ps-ns-tick >> nth=0': { x: 28, y: 406.8, w: 4, h: 18 },
  '.ps-ns-tick >> nth=1': { x: 28, y: 442.8, w: 4, h: 18 },
  '.ps-ns-list a >> nth=0': { x: 44, y: 406.8, w: 40.3, h: 21 },
  '.ps-ns-y >> nth=0': { x: 98.3, y: 411.8, w: 32, h: 15 },
  '.ps-foot': { x: 0, y: 837, w: 1440, h: 63 },
}

test('SH19 No script: the owner, the no-script line and the eight titles as a list, the footer; no book', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'No script')
  const line = site(page).locator('.ps-ns-line')
  await expect(line).toHaveText(
    'The books on this shelf are stood up by a script, and scripts are turned off in this browser.',
  )
  // the page a browser without scripts reads (rd-prod-w8-1 §2.3, mock-up 85): the header with the owner, the line
  // 40 % down, the list of the eight under it, the footer at the foot
  await expect(site(page).locator('.ps-who-name')).toHaveText('Nora Vale')
  for (const [sel, xy] of [
    ['.ps-who-name', { x: 28, y: 26 }],
    ['.ps-who-line', { x: 28, y: 49.4 }],
  ] as const) {
    const b = await boxIn(page, site(page).locator(sel))
    expect(Math.abs(b.x - xy.x), `${sel} x`).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.y - xy.y), `${sel} y`).toBeLessThanOrEqual(0.5)
  }
  await rects(page, SH19)
  const ticks = site(page).locator('.ps-ns-tick rect')
  const want: [string, string][] = [
    ['4', '14'],
    ['0', '18'],
  ]
  for (const [i, [y, h]] of want.entries()) {
    await expect(ticks.nth(i)).toHaveAttribute('y', y)
    await expect(ticks.nth(i)).toHaveAttribute('height', h)
  }
  const list = site(page).getByRole('list', { name: 'Books' })
  await expect(list.getByRole('listitem')).toHaveCount(8)
  await expect(list.getByRole('link').first()).toHaveText('Ruby')
  await expect(site(page).locator('.ps-ns-y').first()).toHaveText('2026')
  await expect(site(page).locator('.ps-b3d')).toHaveCount(0)
  await expect(site(page).locator('.ps-label-in')).toHaveCount(0)
  await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-ready\b/)
  // painted: paper where the books would stand; Ruby's tick in its cloth
  const px = await pixelsAt(site(page), [
    { x: 700, y: 200 },
    { x: 30, y: 418 },
  ])
  expect(far(px[0], PAPER)).toBeLessThan(6)
  expect(far(px[1], PAPER), 'tick painted').toBeGreaterThan(40)
  await expect(
    site(page).getByRole('link', { name: 'Make your own' }),
  ).toBeVisible()
})

test('SH18 No books at 390 × 844: the line under the name, at 18', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'No books')
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  const line = site(page).locator('.ps-empty')
  await expect(line).toHaveText('No books on this shelf yet.')
  // the empty shelf is the same page with scripts or without (rd-prod-w8-1 §2.2): 40 % down, the phone's 18
  near(await boxIn(page, line), { x: 18, y: 337.6, w: 354, h: 21.75 }, 'line')
  const name = await boxIn(page, site(page).locator('.ps-who-name'))
  expect(
    Math.abs(name.x - 18),
    `name x: ${String(name.x)}`,
  ).toBeLessThanOrEqual(0.5)
})
