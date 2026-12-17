import type { Locator, Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { build, type Manifest, type Rolldown } from 'vite'
import { pixelsAt } from './fixtures/paintProbe'
import { restingAll, restingIn, type Box } from './fixtures/restingBoxes'
import { near, nearAll } from './fixtures/shelfMeasure'
import { expect, test } from './fixtures/coverage'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// rd-prod-w8 §5 P46c polka-site-mount: `site.html`, the site's own bundle mounting the kit's shelf. M1 the shelf of
// `?books=8` stands where the kit's `8 books` (SH01) stands, rects and computed type within 0.5 px; M2 the bundle holds
// none of the app; M3 cover titles in the book's faces, the chrome in the kit's; M4 a saved interface size changes
// nothing (D8).

const KIT = `/uikit/#/full/personal-site?scenario=${encodeURIComponent('8 books')}&still=1`
const SHELF = '/site.html?books=8'
// arrival: each book lowered from a timer on Book3D's rAF spring, unseen by getAnimations() (kit-next-shelf-row)
const ARRIVED = { frames: 12, quietMs: 600, capMs: 8000 }
const PAPER = [243, 244, 242]
/** The parts M1 names (the label's note is the kit's own words: its box is not compared). */
const PARTS = [
  '.ps-top',
  '.ps-who-name',
  '.ps-count',
  '.ps-room',
  '.ps-label-in',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-foot',
] as const
const TYPED = [
  '.ps-who-name',
  '.ps-count',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-foot',
] as const

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site').first()

interface Measure {
  root: Box
  parts: Record<string, Box>
  type: Record<string, string>
  books: Box[]
  label: string
  count: string
}

async function settle(page: Page, books: number): Promise<Box[]> {
  await expect(site(page).locator('.ps-b3d')).toHaveCount(books)
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  const [boxes] = await restingAll([site(page).locator('.ps-b3d')], ARRIVED)
  return boxes ?? []
}

/** The parts' rects in the site root's px, their computed type, the books at rest. */
async function measure(page: Page, books = 8): Promise<Measure> {
  const rested = await settle(page, books)
  const read = await site(page).evaluate(
    (root, [parts, typed]) => {
      const r = root.getBoundingClientRect()
      const at = (el: Element) => {
        const b = el.getBoundingClientRect()
        return { x: b.x - r.x, y: b.y - r.y, width: b.width, height: b.height }
      }
      const one = (sel: string) => {
        const el = root.querySelector(sel)
        if (!el) throw new Error(`no ${sel}`)
        return el
      }
      const type = (el: Element) => {
        const s = getComputedStyle(el)
        return [
          s.fontFamily,
          s.fontSize,
          s.fontWeight,
          s.fontStyle,
          s.lineHeight,
          s.letterSpacing,
        ].join(' | ')
      }
      return {
        root: { x: r.x, y: r.y, width: r.width, height: r.height },
        parts: Object.fromEntries(parts.map((s) => [s, at(one(s))])),
        type: Object.fromEntries(typed.map((s) => [s, type(one(s))])),
        label: one('.ps-label-meta').textContent,
        count: one('.ps-count').textContent,
      }
    },
    [PARTS, TYPED] as const,
  )
  const inRoot = rested.map((b) => ({
    ...b,
    x: b.x - read.root.x,
    y: b.y - read.root.y,
  }))
  return { ...read, books: inRoot }
}

function centre(box: Box | undefined) {
  if (!box) throw new Error('no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function kitSH01(page: Page): Promise<Measure> {
  await page.goto(KIT)
  await expect(page.locator('main[data-page]')).toBeVisible()
  const m = await measure(page)
  // the kit's full view fills the window: the same box the product's site has
  expect(m.root).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
  return m
}

test('M1 SH01: header, the eight boxes, label, count and footer stand where the kit has them', async ({
  page,
}) => {
  const kit = await kitSH01(page)
  await page.goto(SHELF)
  const ours = await measure(page)
  expect(ours.root).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
  nearAll(
    PARTS.map((s) => ours.parts[s]),
    PARTS.map((s) => kit.parts[s]),
    PARTS,
  )
  expect(ours.books).toHaveLength(8)
  nearAll(
    ours.books,
    kit.books,
    kit.books.map((_, i) => `book ${String(i)}`),
  )
  expect(ours.type).toEqual(kit.type)
  expect(ours.label).toBe(kit.label)
  expect(ours.count).toBe(kit.count)
  expect(ours.count).toMatch(/^8 books/)
  // the footer's words: `Make your own` as the kit's (the sample's origin over https)
  await expect(site(page).locator('.ps-make')).toBeVisible()
  // the book in hand is painted, not the paper
  const [mid] = await pixelsAt(site(page), [centre(ours.books[0])])
  expect(mid?.slice(0, 3)).not.toEqual(PAPER)
})

test('M1: the root is the window; no page scroll; → brings the next book to hand', async ({
  page,
}) => {
  await page.goto(SHELF)
  await settle(page, 8)
  const root = await site(page).evaluate((el) => ({
    position: getComputedStyle(el).position,
    scroll: [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ],
  }))
  expect(root).toEqual({ position: 'fixed', scroll: [1440, 900] })
  const title = site(page).locator('.ps-label-title')
  await expect(title).toHaveText('Ruby')
  await site(page).locator('.ps-app').focus()
  await page.keyboard.press('ArrowRight')
  await expect(title).toHaveText('The garden year')
  // P48a's reader: Open reads the book in hand and opens it (the app reads
  // `is-reading` once its first pictures decode, not on the click itself)
  await site(page).locator('.ps-open').click()
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-reading\b/)
})

test('M3: cover titles compute Inter Variable or Lora Variable; header and footer the chrome face', async ({
  page,
}) => {
  await page.goto(SHELF)
  await settle(page, 8)
  const faces = await site(page).evaluate((root) => ({
    covers: [...root.querySelectorAll('.ps-pb-cover-title')].map(
      (el) => getComputedStyle(el).fontFamily,
    ),
    chrome: ['.ps-who-name', '.ps-foot'].map(
      (s) => getComputedStyle(root.querySelector(s) ?? root).fontFamily,
    ),
  }))
  expect(faces.covers.length).toBeGreaterThan(0)
  for (const face of faces.covers)
    expect(face).toMatch(/^"?(Inter Variable|Lora Variable)"?,/)
  for (const face of faces.chrome)
    expect(face).toMatch(/^"?Schibsted Grotesk"?,/)
  expect(
    await page.evaluate(() =>
      document.fonts.check('600 17px "Schibsted Grotesk"'),
    ),
  ).toBe(true)
})

test('M4: a saved interface size of 150 % changes nothing', async ({
  page,
}) => {
  await page.goto(SHELF)
  const plain = await measure(page)
  await page.addInitScript(() => {
    localStorage.setItem('photobooks.ui.scale.v1', '150')
  })
  await page.reload()
  const scaled = await measure(page)
  expect(scaled.parts).toEqual(plain.parts)
  expect(scaled.books).toEqual(plain.books)
  expect(
    await page.evaluate(() => document.documentElement.dataset.uiScale ?? ''),
  ).toBe('')
})

test('the sample: the product sample site without a query, the empty shelf at ?books=0', async ({
  page,
}) => {
  await page.goto('/site.html')
  await expect(site(page).locator('.ps-b3d').first()).toBeVisible()
  await expect(site(page).locator('.ps-who-name')).toHaveText('A. Photographer')
  await page.goto('/site.html?books=0')
  await expect(site(page).locator('.ps-empty')).toHaveText(
    'No books on this shelf yet.',
  )
  await expect(site(page).locator('.ps-b3d')).toHaveCount(0)
})

/* ───────── P47a: the kit's forms, by the count and the box (rd-prod-w8 §6) ───────── */

// The product sets no form: `site.html?books=<n>` beside the kit's scenario of the same count in the same window,
// rects read in the site root's px (a kit `Boxed` scenario is the window's size here), within 0.5 px.

const kitOf = (slug: string, scenario: string) =>
  `/uikit/#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`
const shelfOf = (books: number) => `/site.html?books=${String(books)}`
// a long row moves on Book3D's rAF spring: at rest = no box changed for 600 ms and 12 frames
const LONG = { frames: 12, quietMs: 600, capMs: 15000 }
const FORMS = ['is-long', 'is-strip', 'is-mapped', 'is-one', 'is-empty']
/** The parts compared when shown (a form shows some of them). */
const SHOWN = [
  '.ps-top',
  '.ps-who-name',
  '.ps-count',
  '.ps-room',
  '.ps-label-in',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-open',
  '.ps-rack',
  '.ps-map',
  '.ps-empty',
  '.ps-foot',
] as const
const INK = [18, 19, 17]
const app = (page: Page) => site(page).locator('.ps-app')
const title = (page: Page) => site(page).locator('.ps-label-title')
/** The books standing on the shelf (not the strip's book in hand). */
const shelfBooks = (page: Page) =>
  site(page).locator('.ps-b3d-stage:not(.ps-hand):not(.ps-hand-out) > .ps-b3d')
const far = (a: number[] = [], b: number[] = []) =>
  a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)
/** `n` of the page's frames. */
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

interface Form {
  root: Box
  form: string[]
  parts: Record<string, Box>
  ticks: Box[]
  books: Box[]
  count: string
  scroll: number[]
}

/** The shelf at rest: its form classes, the shown parts, the visible map's ticks, the books, the count. */
async function formOf(page: Page): Promise<Form> {
  await expect(app(page)).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  const [rested = []] = await restingAll([site(page).locator('.ps-b3d')], LONG)
  const read = await site(page).evaluate(
    (root, [shown, forms]) => {
      const r = root.getBoundingClientRect()
      const at = (el: Element) => {
        const b = el.getBoundingClientRect()
        return { x: b.x - r.x, y: b.y - r.y, width: b.width, height: b.height }
      }
      const seen = (el: Element) =>
        el.getClientRects().length > 0 &&
        el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      const first = (sel: string) =>
        [...root.querySelectorAll(sel)].find((el) => seen(el))
      const parts: Record<string, Box> = {}
      for (const sel of shown) {
        const el = first(sel)
        if (el) parts[sel] = at(el)
      }
      const map = first('.ps-map')
      const app = root.querySelector('.ps-app')
      return {
        root: { x: r.x, y: r.y, width: r.width, height: r.height },
        form: forms.filter((c) => app?.classList.contains(c)),
        parts,
        ticks: map ? [...map.querySelectorAll('.ps-map-row i')].map(at) : [],
        count: first('.ps-count')?.textContent ?? '',
        scroll: [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ],
      }
    },
    [SHOWN, FORMS] as const,
  )
  const books = rested.map((b) => ({
    ...b,
    x: b.x - read.root.x,
    y: b.y - read.root.y,
  }))
  return { ...read, books }
}

/** The product's shelf stands as the kit's: the same form, parts, ticks, books and count. */
function sameForm(ours: Form, kit: Form, byNote = false) {
  expect([ours.root.width, ours.root.height]).toEqual([
    kit.root.width,
    kit.root.height,
  ])
  expect(ours.form, 'the form').toEqual(kit.form)
  expect(Object.keys(ours.parts), 'the parts shown').toEqual(
    Object.keys(kit.parts),
  )
  for (const [sel, box] of Object.entries(kit.parts)) {
    const got = ours.parts[sel]
    if (!got) throw new Error(`no ${sel}`)
    if (!byNote || !NOTE_BOUND.includes(sel)) near(got, box, sel)
  }
  nearAll(
    ours.ticks,
    kit.ticks,
    kit.ticks.map((_, i) => `tick ${String(i)}`),
  )
  expect(ours.books).toHaveLength(kit.books.length)
  if (byNote) {
    // the label and the book stand 100 above the footer as the kit's; its height follows the note the kit's
    // sample book has and a product book has not (no such field in the site's data), the room the rest
    const low = (f: Form) => {
      const l = f.parts['.ps-label-in']
      return l ? l.y + l.height : NaN
    }
    expect(Math.abs(low(ours) - low(kit)), 'label bottom').toBeLessThan(0.5)
    expect(
      Math.abs(centre(ours.books[0]).x - centre(kit.books[0]).x),
      'the book in hand centred',
    ).toBeLessThan(0.5)
  } else
    nearAll(
      ours.books,
      kit.books,
      kit.books.map((_, i) => `book ${String(i)}`),
    )
  expect(ours.count).toBe(kit.count)
}
/** The parts whose box follows the label's height in the one-book phone form (rd-shelf 4.1: 100 above the footer). */
const NOTE_BOUND = [
  '.ps-room',
  '.ps-label-in',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-open',
]

async function both(
  page: Page,
  [slug, scenario, books]: readonly [string, string, number],
) {
  await page.goto(kitOf(slug, scenario))
  await expect(page.locator('main[data-page]')).toBeVisible()
  const kit = await formOf(page)
  await page.goto(shelfOf(books))
  const ours = await formOf(page)
  return { kit, ours }
}

type Row = readonly [
  id: string,
  slug: string,
  scenario: string,
  books: number,
  w: number,
  h: number,
  form: readonly string[],
]
const PS = 'personal-site'
const LONG_ROW = ['is-long']
const STRIP = ['is-strip']
const MAPPED = ['is-strip', 'is-mapped']
/** Each row with S2's form: the one its count and box switch to, as the kit's `decideMode` and `isLong` give it. */
const ROWS: readonly Row[] = [
  ['SH02', PS, '1 book', 1, 1440, 900, []],
  ['SH03', PS, '3 books', 3, 1440, 900, []],
  ['SH04', PS, '6 books', 6, 1440, 900, []],
  ['SH05', PS, '12 books', 12, 1440, 900, []],
  ['SH06', PS, '30 books', 30, 1440, 900, LONG_ROW],
  ['SH07', PS, '100 books', 100, 1440, 900, LONG_ROW],
  ['LM01', 'shelf-limit', '19 books', 19, 1440, 900, []],
  ['LM02', 'shelf-limit', '20 books', 20, 1440, 900, LONG_ROW],
  ['LM03', 'shelf-limit', 'Tablet upright, 9 books', 9, 768, 1024, STRIP],
  ['SH09', PS, 'Phone, 1 book', 1, 390, 844, ['is-one']],
  ['SH10', PS, 'Phone, 8 books', 8, 390, 844, STRIP],
  ['SH11', PS, 'Phone, 100 books', 100, 390, 844, MAPPED],
  ['SH12', PS, 'Phone on its side', 8, 844, 390, []],
  ['SH13', PS, 'Tablet upright, 8 books', 8, 768, 1024, []],
  ['SH14', PS, 'Tablet upright, 100 books', 100, 768, 1024, MAPPED],
]

for (const [id, slug, scenario, books, w, h, form] of ROWS)
  test(`S1/S2 ${id} ${scenario} (${String(w)} × ${String(h)}): ?books=${String(books)} stands as the kit's`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h })
    const { kit, ours } = await both(page, [slug, scenario, books])
    expect(kit.root).toMatchObject({ width: w, height: h })
    sameForm(ours, kit, form.includes('is-one'))
    expect(ours.form, `${id} form`).toEqual(form)
    // the root is the window: no page scroll
    expect(ours.scroll).toEqual([w, h])
  })

test('S1 SH07 100 books: the map 399 × 22 at 1013, 53.8 under the count; ticks 3 wide, 1 apart', async ({
  page,
}) => {
  await page.goto(shelfOf(100))
  const ours = await formOf(page)
  near(
    ours.parts['.ps-map'] ?? { x: 0, y: 0, width: 0, height: 0 },
    { x: 1013, y: 53.8, width: 399, height: 22 },
    'map',
  )
  expect(ours.ticks).toHaveLength(100)
  for (const t of ours.ticks)
    expect(Math.abs(t.width - 3), 'tick width').toBeLessThanOrEqual(0.5)
  for (const [k, t] of ours.ticks.slice(1).entries())
    expect(
      Math.abs(t.x - (ours.ticks[k]?.x ?? 0) - 4),
      `tick ${String(k + 1)} 1 apart`,
    ).toBeLessThanOrEqual(0.5)
  await expect(site(page).locator('.ps-count span')).toHaveText([
    '100 books',
    '2009–2026',
  ])
})

/** The pointer over the visible map at column `col`: the tick raised, its name and year, their boxes. */
async function pointOnMap(page: Page, col: number) {
  const map = site(page).locator('.ps-map:visible')
  const m = await restingIn(site(page), map)
  const r = await site(page).boundingBox()
  await page.mouse.move(
    (r?.x ?? 0) + m.x + col * 4 + 1,
    (r?.y ?? 0) + m.y + m.height / 2,
  )
  const tip = map.locator('.ps-map-tip')
  await expect(tip).toBeVisible()
  const over = map.locator('.ps-map-row i.is-over')
  await expect(over).toHaveCount(1)
  return {
    name: await tip.locator('b').textContent(),
    year: await tip.locator('span').textContent(),
    tip: await restingIn(site(page), tip),
    tick: await restingIn(site(page), over),
  }
}

test('SH08 100 books: the pointer over the map names the book under it, its tick raised, as the kit (D10.10)', async ({
  page,
}) => {
  await page.goto(kitOf(PS, '100 books'))
  await formOf(page)
  const kit = await pointOnMap(page, 74)
  await page.goto(shelfOf(100))
  await formOf(page)
  const ours = await pointOnMap(page, 74)
  expect([ours.name, ours.year]).toEqual([kit.name, kit.year])
  near(ours.tip, kit.tip, 'the name')
  near(ours.tick, kit.tick, 'the tick under the pointer')
  // the tick under the pointer stands 2 higher than the line the others stand on (53.8 + 22)
  expect(Math.abs(ours.tick.y + ours.tick.height - (75.8 - 2))).toBeLessThan(
    0.5,
  )
})

test('SH13/SH14 an upright tablet of 820 × 1180: the pile up to 8 books, the strip with its map from 9', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  for (const [books, form, ticks] of [
    [8, [], 0],
    [9, STRIP, 0],
    [100, MAPPED, 100],
  ] as const) {
    await page.goto(shelfOf(books))
    const ours = await formOf(page)
    expect(ours.form, `${String(books)} books`).toEqual(form)
    expect(ours.scroll).toEqual([820, 1180])
    expect(ours.ticks, `${String(books)} books: ticks`).toHaveLength(ticks)
  }
})

/** The turn about the vertical axis written on `cls` of `book`, in degrees. */
const turnY = (book: Locator, cls: string) =>
  book
    .locator(cls)
    .first()
    .evaluate((el: HTMLElement) =>
      Number(/rotateY\((-?[\d.]+)deg\)/.exec(el.style.transform)?.[1]),
    )

test('BK01–BK03 a product book in the three poses: facing in hand, spine on the shelf, ajar under the pointer', async ({
  page,
}) => {
  await page.goto(kitOf('shelf-book', 'Facing'))
  await expect(site(page).locator('.ps-b3d')).toHaveCount(1)
  const [[facing] = []] = await restingAll(
    [site(page).locator('.ps-b3d')],
    ARRIVED,
  )
  // the kit's shelf of eight: the same poses, read as the product's are below
  await page.goto(KIT)
  const kit = await poses(page)
  await page.goto(SHELF)
  const ours = await poses(page)
  // BK01 facing: Ruby in hand, the pose page's box and its 24° turn
  near(need(ours.hand), need(facing), 'the facing book')
  expect(ours.facing).toBe(24)
  // BK02 spine: each book on the shelf turned to its spine (the long lens turns it a little either way), as the kit's
  expect(ours.spines).toEqual(kit.spines)
  for (const t of ours.spines)
    expect(Math.abs(Math.abs(t) - 90), 'a spine').toBeLessThan(6)
  // BK03 ajar: the pointer on the book in hand opens it, its block and cover turned as the kit's shelf turns them
  expect(Math.abs(ours.ajar.body - kit.ajar.body), 'block').toBeLessThan(0.5)
  expect(Math.abs(ours.ajar.front - kit.ajar.front), 'cover').toBeLessThan(0.5)
  // a leaf per view but the last: the product's 14 pages are 8 spreads (single first and last pages), 10 views;
  // the kit's sample counts its 14 pages as 7 spreads (8 leaves)
  expect([ours.ajar.leaves, kit.ajar.leaves]).toEqual([9, 8])
})

/** The book in hand at rest (box, turn), the shelf's spines, then the book in hand ajar under the pointer. */
async function poses(page: Page) {
  const shelf = await measure(page)
  const hand = shelfBooks(page).first()
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(0)
  const facing = await turnY(hand, '.ps-b3d-body')
  const spines: number[] = []
  for (let i = 1; i < 8; i++)
    spines.push(await turnY(shelfBooks(page).nth(i), '.ps-b3d-body'))
  // from the paper beside it, once the start's hush is over (the shelf hears no pointer its first 700 ms)
  const c = centre(shelf.books[0])
  await page.mouse.move(20, c.y)
  await realTime(page, 800)
  await page.mouse.move(c.x, c.y, { steps: 8 })
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(1)
  await restingAll([site(page).locator('.ps-b3d')], ARRIVED)
  // the root's box can rest while its cover still swings inside it on a spring: wait for the turns themselves
  await turnsAtRest(hand)
  return {
    hand: shelf.books[0],
    facing,
    spines,
    ajar: {
      body: await turnY(hand, '.ps-b3d-body'),
      front: await turnY(hand, '.ps-b3d-front'),
      leaves: await hand.locator('.ps-b3d-leaf').count(),
    },
  }
}

/** Until the transforms `book`'s springs write (block, cover) stay the same for 12 frames and 600 ms (cap 8 s):
 * at rest each spring snaps to its pose's exact target. */
async function turnsAtRest(book: Locator) {
  const still = await book.evaluate(
    (el) =>
      new Promise<boolean>((done) => {
        const parts = [
          ...el.querySelectorAll<HTMLElement>('.ps-b3d-body, .ps-b3d-front'),
        ]
        const t0 = performance.now()
        let [prev, since, frames] = ['', t0, 0]
        const tick = (now: number) => {
          const cur = parts.map((p) => p.style.transform).join('|')
          ;[since, frames] = cur === prev ? [since, frames + 1] : [now, 0]
          prev = cur
          if (now - since >= 600 && frames >= 12) done(true)
          else if (now - t0 > 8000) done(false)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(still, 'the book in hand stopped turning').toBe(true)
}

/** Where the focus goes on Tab from the shelf's root, while it stays in the site: class, index and name. */
async function tabOrder(page: Page, presses = 12) {
  await app(page).focus()
  const order: string[] = []
  for (let k = 0; k < presses; k++) {
    await page.keyboard.press('Tab')
    const at = await page.evaluate(() => {
      const el = document.activeElement
      if (!(el instanceof HTMLElement) || !el.closest('.pk-site')) return null
      return [
        [...el.classList].sort().join('.'),
        el.dataset.i ?? '',
        el.getAttribute('aria-label') ?? el.textContent.trim(),
      ].join(' | ')
    })
    if (at === null) break
    order.push(at)
  }
  return order
}

/** Tab from the shelf's root until `target` holds the focus (at most `presses`). */
async function tabTo(page: Page, target: Locator, presses = 12) {
  await app(page).focus()
  for (let k = 0; k < presses; k++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
}

/** A value the test cannot go on without. */
function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

/** Real time on the page's own clock (no Playwright clock): what the page shows after `ms`. */
const realTime = (page: Page, ms: number) =>
  page.evaluate(
    (t) =>
      new Promise<void>((done) => {
        setTimeout(done, t)
      }),
    ms,
  )

/** The keys from Ruby in hand: → ← End Home, each the book in hand after it. */
async function keyRun(page: Page) {
  await app(page).focus()
  await expect(app(page)).toBeFocused()
  for (const [key, book] of KEY_RUN) {
    await page.keyboard.press(key)
    await expect(title(page), key).toHaveText(book)
  }
}
/** The eight's order (newest first): each key and the book it brings to hand. */
const KEY_RUN = [
  ['ArrowRight', 'The garden year'],
  ['ArrowRight', 'Tyrol, March'],
  ['ArrowLeft', 'The garden year'],
  ['End', 'Iceland, ring road'],
  ['Home', 'Ruby'],
] as const

test('S3 SH15 the keys: Tab order as the kit, a spine ring 2 px --ink 3 px off, ← → Home End', async ({
  page,
}) => {
  // Enter on the book in hand opens it only once the reader is mounted (P48a): that case is P48a's
  await page.goto(kitOf(PS, '8 books'))
  await formOf(page)
  const kitTabs = await tabOrder(page)
  await page.goto(kitOf(PS, '8 books'))
  await formOf(page)
  await keyRun(page) // the kit's keys: the run below is the same on the product
  await page.goto(kitOf(PS, 'Keyboard'))
  await formOf(page)
  const kitHit = site(page).locator('.ps-hit[data-i="3"]')
  const kitRing = {
    box: await restingIn(site(page), kitHit),
    outline: await outlineOf(kitHit),
  }

  await page.goto(SHELF)
  await formOf(page)
  const tabs = await tabOrder(page)
  expect(tabs.length).toBeGreaterThan(3)
  // the kit's sample site has `Photo credits` in its footer; a real site has none (S6, SH21)
  expect(tabs).toEqual(kitTabs.filter((t) => !t.includes('Photo credits')))
  // the ring on the fourth spine, reached by Tab as the kit's `Keyboard` holds it
  await app(page).focus()
  const ring = site(page).locator('.ps-hit[data-i="3"]')
  await tabTo(page, ring)
  await expect(ring).toBeFocused()
  await expect(app(page)).toHaveClass(/\bis-kbd\b/)
  // a spine's ring is the kit's `.is-kbd .ps-hit:focus-visible` (2 px --ink, 3 px off the spine's place)
  expect(await outlineOf(ring)).toEqual(kitRing.outline)
  expect(kitRing.outline).toEqual(['solid', '2px', '3px', INK_RGB])
  near(await restingIn(site(page), ring), kitRing.box, 'the ring')
  // painted: ink 3–5 px above the spine's place, over the paper
  await expect
    .poll(async () => {
      const b = await restingIn(site(page), ring)
      const above = [3, 4, 5].map((d) => ({
        x: b.x + b.width / 2,
        y: b.y - d,
      }))
      const ink = await pixelsAt(site(page), above)
      return Math.min(...ink.map((p) => far(p, INK)))
    })
    .toBeLessThan(60)
  await page.goto(SHELF)
  await formOf(page)
  await keyRun(page)
})

test('S3 SH15 100 books: the map takes the keys in the Tab order; its ring 2 px --ink 1 px off the frame', async ({
  page,
}) => {
  await page.goto(kitOf(PS, '100 books'))
  await formOf(page)
  const kitTabs = await tabOrder(page, 30)
  await page.goto(shelfOf(100))
  await formOf(page)
  const tabs = await tabOrder(page, 30)
  expect(tabs).toEqual(kitTabs.filter((t) => !t.includes('Photo credits')))
  const map = site(page).locator('.ps-map:visible')
  await tabTo(page, map, 30)
  await expect(map).toBeFocused()
  const frame = map.locator('.ps-map-win')
  expect(await outlineOf(frame)).toEqual(['solid', '2px', '1px', INK_RGB])
  // → on the map brings the next book to hand, as on the shelf
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('Krabi, February')
})

const INK_RGB = `rgb(${INK.join(', ')})`
/** The computed ring of `loc`: style, width, offset, colour. */
const outlineOf = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el)
    return [s.outlineStyle, s.outlineWidth, s.outlineOffset, s.outlineColor]
  })

test('S4 100 books: only the books within 40 px of the window are made; the wheel moves the row 1 px per px', async ({
  page,
}) => {
  await page.goto(shelfOf(100))
  await formOf(page)
  /** The made books, and the boxes of the buttons a made book shows (a button is hidden until its book is made). */
  const sight = async () => {
    await restingAll([site(page).locator('.ps-b3d')], LONG)
    return {
      made: await shelfBooks(page).count(),
      // (the book in hand, Ruby, stays made wherever the row has gone: it is not a shelf book in sight)
      hand: await site(page).locator('.ps-hit.is-facing:not([hidden])').count(),
      hits: await site(page)
        .locator('.ps-hit:not(.is-hand):not(.is-facing):not([hidden])')
        .evaluateAll((els) =>
          els.map((el) => {
            const b = el.getBoundingClientRect()
            return [b.left, b.right]
          }),
        ),
    }
  }
  const check = async (what: string) => {
    const { made, hand, hits } = await sight()
    expect(made, `${what}: books made`).toBeLessThan(100)
    expect(hand, `${what}: the book in hand`).toBe(1)
    expect(hits, `${what}: one button per book made`).toHaveLength(made - 1)
    for (const [l = 0, r = 0] of hits) {
      expect(r, `${what}: within 40 px of the left`).toBeGreaterThan(-40)
      expect(l, `${what}: within 40 px of the right`).toBeLessThan(1440 + 40)
    }
  }
  await check('at the start')
  const place = async () =>
    Number(await site(page).locator('.ps-room').getAttribute('data-place'))
  const before = await place()
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 400)
  await frames(page)
  expect(Math.abs((await place()) - (before - 400))).toBeLessThanOrEqual(0.5)
  await page.mouse.wheel(0, 1600)
  await frames(page)
  expect(Math.abs((await place()) - (before - 2000))).toBeLessThanOrEqual(0.5)
  await expect(title(page)).toHaveText('Ruby')
  await check('2000 px along')
})

// the perf lane (`frame-budget gates` in the title): a frame target, not a functional check.
// What `src/shelf` controls is the work its scripts do per frame: (a) no long animation frame's scripts (their
// duration holds their forced style and layout) over 50 ms; (b) the drawn frame no slower than the kit's own
// `100 books` page on the same wheel run (median within 1.25× or one 16.7 ms frame over it, whichever is looser:
// Owner, Q-51). The drawn frame itself (CSS 3D books on CI's software compositor) is the kit's; since
// kit-shelf-unseen-faces it meets the kit's own gate (kit-shelf-frames):
// (c) every frame our scripts make long under 58 ms (frames come in 16.7 ms steps: three meet it, four do not), the
// median of all frames at most 34 ms. A frame counts for the worst line when a long animation frame over it ran
// scripts for more than one 16.7 ms step (Owner, Q-49): a frame long only on the compositor's side is not counted.
test.describe('S4 shelf frame-budget gates', () => {
  test('S4 100 books: scripts under 50 ms a frame, frames as the kit in a 3 s wheel run', async ({
    page,
  }) => {
    const kit = await wheelRun(
      page,
      `/uikit/#/full/${PS}?scenario=${encodeURIComponent('100 books')}`,
    )
    const ours = await wheelRun(page, shelfOf(100))
    const note = `ours: ${runNote(ours)}; kit: ${runNote(kit)}`
    test.info().annotations.push({ type: 'S4 wheel run', description: note })
    for (const r of [kit, ours])
      expect(r.wheels, 'the run turned the wheel').toBeGreaterThan(10)
    expect(
      ours.scriptHeavy,
      `(a) frames whose scripts ran over 50 ms — ${note}`,
    ).toEqual([])
    const kitMedian = median(kit.frames)
    expect(
      median(ours.frames),
      `(b) median frame within 1.25× the kit's or one 16.7 ms frame over it — ${note}`,
    ).toBeLessThanOrEqual(Math.max(1.25 * kitMedian, kitMedian + 16.7))
    expect(
      Math.max(0, ...ours.scripted),
      `(c) every frame our scripts make long under 58 ms — ${note}`,
    ).toBeLessThan(58)
    expect(
      median(ours.frames),
      `(c) median frame at most 34 ms — ${note}`,
    ).toBeLessThanOrEqual(34)
  })
})

interface WheelRun {
  /** Each rAF-to-rAF frame of the run, ms. */
  frames: number[]
  /** The frames a long animation frame's scripts ran over for more than one 16.7 ms step, ms. */
  scripted: number[]
  /** Long animation frames whose scripts (forced style and layout within) ran over 50 ms. */
  scriptHeavy: string[]
  /** The largest script time of any long animation frame, and the long frames seen. */
  maxScript: number
  long: number
  wheels: number
}
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? 0
}
const runNote = (r: WheelRun) =>
  `median frame ${median(r.frames).toFixed(1)} ms, worst ${Math.max(...r.frames).toFixed(1)} ms, ` +
  `worst with scripts over 16.7 ms ${Math.max(0, ...r.scripted).toFixed(1)} ms, ${String(r.long)} long frames, ` +
  `max scripts ${r.maxScript.toFixed(1)} ms, ${String(r.wheels)} wheels`

/** 100 books at `url`, warmed by one turn; then 3 s of the wheel on the row, 12 px a frame, along and back. */
async function wheelRun(page: Page, url: string): Promise<WheelRun> {
  await page.goto(url)
  await formOf(page)
  await expect(site(page).locator('.ps-hit')).toHaveCount(100)
  // a warm-up turn of the wheel: the first gesture's own costs are not the run's
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 200)
  await frames(page, 30)
  return site(page).evaluate(
    (root) =>
      new Promise<WheelRun>((done) => {
        const room = root.querySelector('.ps-room')
        if (!room) throw new Error('no room')
        const run: WheelRun = {
          frames: [],
          scripted: [],
          scriptHeavy: [],
          maxScript: 0,
          long: 0,
          wheels: 0,
        }
        const obs = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            const scripts =
              (
                e as PerformanceEntry & {
                  scripts?: {
                    duration: number
                    forcedStyleAndLayoutDuration: number
                  }[]
                }
              ).scripts ?? []
            const script = scripts.reduce((n, s) => n + s.duration, 0)
            const forced = scripts.reduce(
              (n, s) => n + s.forcedStyleAndLayoutDuration,
              0,
            )
            run.long++
            if (script > 16.7)
              scripted.push({
                start: e.startTime,
                end: e.startTime + e.duration,
              })
            run.maxScript = Math.max(run.maxScript, script)
            if (script > 50)
              run.scriptHeavy.push(
                `${String(Math.round(e.duration))} ms frame: scripts ${String(Math.round(script))} ms ` +
                  `(forced style and layout ${String(Math.round(forced))} ms)`,
              )
          }
        })
        /** Long animation frames whose scripts ran over one 16.7 ms step: the frames they cover are ours. */
        const scripted: { start: number; end: number }[] = []
        obs.observe({ type: 'long-animation-frame' })
        const stamps: number[] = []
        const t0 = performance.now()
        let prev = t0
        const tick = (now: number) => {
          if (now > t0) {
            run.frames.push(now - prev)
            stamps.push(now)
          }
          prev = now
          // along the row and back, 12 px a frame: ~1.4 s each way
          const dy = now - t0 < 1500 ? 12 : -12
          room.dispatchEvent(
            new WheelEvent('wheel', {
              deltaY: dy,
              bubbles: true,
              cancelable: true,
            }),
          )
          run.wheels++
          if (now - t0 < 3000) requestAnimationFrame(tick)
          else
            setTimeout(() => {
              obs.disconnect()
              run.frames.forEach((f, i) => {
                const end = stamps[i] ?? 0
                if (scripted.some((x) => x.end > end - f && x.start < end))
                  run.scripted.push(f)
              })
              done(run)
            }, 500)
        }
        requestAnimationFrame(tick)
      }),
  )
}

test('S5 SH18 ?books=0: the line `No books on this shelf yet.` where the kit has it; no book, count or map', async ({
  page,
}) => {
  await page.goto(kitOf(PS, 'No books'))
  await expect(app(page)).toHaveClass(/\bis-ready\b/)
  const kit = await formOf(page)
  await page.goto(shelfOf(0))
  const ours = await formOf(page)
  sameForm(ours, kit)
  await expect(site(page).locator('.ps-empty')).toHaveText(
    'No books on this shelf yet.',
  )
  await expect(site(page).locator('.ps-b3d')).toHaveCount(0)
  await expect(site(page).locator('.ps-count')).toBeHidden()
  await expect(site(page).locator('.ps-map')).toHaveCount(0)
  const [px] = await pixelsAt(site(page), [{ x: 700, y: 200 }])
  expect(far(px, PAPER)).toBeLessThan(6)
})

/** Paint probes over the window: the header, the room, the label's and the footer's places (as the kit's SH20). */
const HELD_AT = [
  { x: 60, y: 36 },
  { x: 1350, y: 36 },
  { x: 560, y: 440 },
  { x: 900, y: 440 },
  { x: 400, y: 715 },
  { x: 1340, y: 868 },
]
async function paperAlone(page: Page, what: string) {
  // Playwright's own screenshot waits for the fonts (held here): the window's paint straight from CDP
  const cdp = await page.context().newCDPSession(page)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  await cdp.detach()
  const px = await page.evaluate(
    async ({ png, pts }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const k = img.width / window.innerWidth
      return pts.map((p) => [
        ...ctx.getImageData(Math.round(p.x * k), Math.round(p.y * k), 1, 1)
          .data,
      ])
    },
    { png: data, pts: HELD_AT },
  )
  for (const [i, p] of px.entries())
    expect(far(p, PAPER), `${what}: point ${String(i)} paper`).toBeLessThan(6)
  await expect(site(page).locator('.ps-b3d:visible')).toHaveCount(0)
}

/** Holds the responses `match` picks until `release()`; real time, no page clock. */
async function hold(page: Page, url: string, match: (body: Buffer) => boolean) {
  const opener: { open?: () => void } = {}
  const gate = new Promise<void>((done) => {
    opener.open = done
  })
  const release = () => opener.open?.()
  let held = 0
  await page.route(url, async (route) => {
    const response = await route.fetch()
    const body = await response.body()
    if (match(body)) {
      held++
      await gate
    }
    await route.fulfill({ response, body })
  })
  return { release, held: () => held }
}

test('S5 SH20 while the data is held: the paper alone; then the shelf whole', async ({
  page,
}) => {
  // the data seam of the sample page: the module that carries the shelf's books (its table of titles); the site's
  // own script and styles come, the data does not
  const data = await hold(page, '**/*.js', (b) => b.includes('Krabi, February'))
  await page.goto(SHELF, { waitUntil: 'commit' })
  await expect.poll(data.held).toBeGreaterThan(0)
  await realTime(page, 1500) // the paper stays while the data is out
  await paperAlone(page, 'data held')
  data.release()
  await settle(page, 8)
})

test('S5 SH20 while the chrome face is held: the paper alone; then the shelf whole', async ({
  page,
}) => {
  const face = await hold(page, '**/schibsted-grotesk-*.woff2', () => true)
  await page.goto(SHELF, { waitUntil: 'commit' })
  await expect.poll(face.held).toBeGreaterThan(0)
  await realTime(page, 1500)
  await paperAlone(page, 'chrome face held')
  await expect(app(page)).not.toHaveClass(/\bis-ready\b/)
  face.release()
  await settle(page, 8)
})

test('S6 no Photo credits; Made with Polka; Make your own absent on localhost', async ({
  page,
}, info) => {
  for (const books of [8, 100]) {
    await page.goto(shelfOf(books))
    await formOf(page)
    // (the kit writes the button and its sheet hidden: nothing of them is seen, heard or reached)
    await expect(
      site(page).getByText('Photo credits').filter({ visible: true }),
    ).toHaveCount(0)
    await expect(
      site(page).getByRole('button', { name: 'Photo credits' }),
    ).toHaveCount(0)
    await expect(site(page).locator('.ps-sheet')).toBeHidden()
    await expect(site(page).locator('.ps-credits-btn')).toBeHidden()
    await expect(site(page).locator('.ps-made')).toContainText('Made with')
    await expect(site(page).locator('.ps-made-logo svg')).toBeVisible()
  }
  // the same server under the name `localhost`: the sample stands for a site written at https://localhost
  const base = new URL(String(info.project.use.baseURL))
  base.hostname = 'localhost'
  await page.goto(new URL(SHELF, base).href)
  await formOf(page)
  await expect(site(page).locator('.ps-made')).toContainText('Made with')
  await expect(site(page).getByText('Make your own')).toHaveCount(0)
  await expect(site(page).locator('.ps-make')).toHaveCount(0)
})

/* ───────── M2: the site.html bundle, from the real build's manifest ───────── */

const root = fileURLToPath(new URL('..', import.meta.url))
const APP = /\/src\/(?:polka|ui|editor)\//
const REACT =
  /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:react|react-dom|scheduler)\//
const THREE =
  /\/three(?:\.module)?(?:\.min)?\.js$|\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?three\//
const FACES = '/src/shelf/faces/'
/**
 * The one `src/ui` file allowed, and only in the lazy faces' chunks: pure icon path data with no
 * imports, reached only through `src/render/SpreadView.tsx` (R3 of P48a requires the product face;
 * P46b forbids editing `src/render`). Never in a chunk loaded up front.
 */
const GLYPHS = '/src/ui/icons/glyphs.ts'

/** `vite.config.ts` reads these at load: no Istanbul (e2e coverage), no Codecov bundle upload */
async function withCleanEnv<T>(run: () => Promise<T>): Promise<T> {
  const saved = {
    VITE_COVERAGE: process.env.VITE_COVERAGE,
    CODECOV_TOKEN: process.env.CODECOV_TOKEN,
  }
  process.env.VITE_COVERAGE = '0'
  delete process.env.CODECOV_TOKEN
  try {
    return await run()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Reflect.deleteProperty(process.env, key)
      else process.env[key] = value
    }
  }
}

async function shelfBundle() {
  const result = await withCleanEnv(() =>
    build({
      root,
      logLevel: 'silent',
      plugins: [
        {
          name: 'shelf-bundle-probe',
          config(config) {
            config.build ??= {}
            config.build.rolldownOptions = {
              ...config.build.rolldownOptions,
              input: { site: 'site.html' },
            }
          },
        },
      ],
      build: { write: false, manifest: true },
    }),
  )
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) =>
    'output' in r ? r.output : [],
  )
  const manifestAsset = outputs.find(
    (o): o is Rolldown.OutputAsset =>
      o.type === 'asset' && o.fileName === '.vite/manifest.json',
  )
  const manifest = JSON.parse(String(manifestAsset?.source)) as Manifest
  const chunks = new Map(
    outputs.flatMap((o) => (o.type === 'chunk' ? [[o.fileName, o]] : [])),
  )
  const modulesOf = (key: string) =>
    chunks.get(manifest[key]?.file ?? '')?.moduleIds ?? []
  /** manifest keys reachable from `key` through static (and with `lazy`, dynamic) imports */
  const walk = (key: string, lazy: boolean, seen = new Set<string>()) => {
    if (seen.has(key)) return seen
    seen.add(key)
    const m = manifest[key]
    for (const k of [
      ...(m?.imports ?? []),
      ...(lazy ? (m?.dynamicImports ?? []) : []),
    ])
      walk(k, lazy, seen)
    return seen
  }
  return { manifest, modulesOf, walk }
}

test('M2: the site.html bundle holds none of the app, React only under the faces, no three.js', async () => {
  test.setTimeout(240_000)
  const { manifest, modulesOf, walk } = await shelfBundle()
  expect(manifest['site.html']).toBeDefined()
  const all = [...walk('site.html', true)]
  const upFront = walk('site.html', false)
  const ids = all.flatMap(modulesOf)
  expect(ids.some((id) => id.includes('/src/shelf/mountSite.ts'))).toBe(true)
  expect(ids.filter((id) => APP.test(id) && !id.endsWith(GLYPHS))).toEqual([])
  expect(ids.filter((id) => THREE.test(id))).toEqual([])
  // React: in no chunk loaded up front, and in a lazy one only when the faces' chunk leads there
  expect(
    [...upFront].flatMap(modulesOf).filter((id) => REACT.test(id)),
  ).toEqual([])
  expect(
    [...upFront].flatMap(modulesOf).filter((id) => id.endsWith(GLYPHS)),
  ).toEqual([])
  const underFaces = new Set(
    all
      .filter((k) => modulesOf(k).some((id) => id.includes(FACES)))
      .flatMap((k) => [...walk(k, true)]),
  )
  const withGlyphs = all.filter((k) =>
    modulesOf(k).some((id) => id.endsWith(GLYPHS)),
  )
  expect(withGlyphs.filter((k) => !underFaces.has(k))).toEqual([])
  const withReact = all.filter((k) => modulesOf(k).some((id) => REACT.test(id)))
  expect(withReact.filter((k) => !underFaces.has(k))).toEqual([])
})
