import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H2 rd-shelf-row (spec rd-shelf 6, 7 H2): the shelf of the personal site in its wide form, ported from the
// Studio's shelf/app.js and shelf.css into the new kit's site box. SH01 has the demo's header, count, label, Open,
// footer and the book in hand where the demo has them (out/measure.json `demo-1440`, ±0.5 px); 3, 6 and 12 books
// fit the box with no map; the keyboard ring, a link to a book, the paper before the shelf is whole and the credits
// sheet; the books on the shelf are painted; every class the shelf writes is under `.pk-site`.

const NEXT = '/uikit/next/'
const SLUG = 'personal-site'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
// out/measure.json `demo-1440`: the demo of eight books in the 1440 × 900 window, Ruby in hand
const SH01: Record<string, Box> = {
  '.ps-top': { x: 0, y: 0, w: 1440, h: 71.14 },
  '.ps-who-name': { x: 28, y: 26, w: 410, h: 20.39 },
  '.ps-count': { x: 1297, y: 28, w: 115, h: 16.8 },
  '.ps-room': { x: 0, y: 71.14, w: 1440, h: 622.73 },
  '.ps-label-in': { x: 350.09, y: 693.88, w: 620, h: 121.13 },
  '.ps-label-title': { x: 350.09, y: 693.88, w: 160, h: 43.19 },
  '.ps-open': { x: 538.09, y: 706.86, w: 106.7, h: 44 },
  '.ps-foot': { x: 0, y: 837, w: 1440, h: 63 },
  '.ps-make': { x: 1281.84, y: 850, w: 130.16, h: 36 },
}
// handStage[0]: the `.b3d` box of Ruby, the book in hand
const RUBY = { x: 357.47, y: 235.25, w: 408.48, h: 408.48 }
const PAPER = [243, 244, 242]

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site')
async function open(page: Page, scenario: string, books = 8) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page).locator('.ps-b3d')).toHaveCount(books)
  await page.evaluate(() => document.fonts.ready)
}
async function ready(page: Page) {
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await settled(page)
}
/** Every book's box in the site's box, once it has not moved for 600 ms and 12 frames: the arrival lowers each
 * book from a timer (90 ms + 38 ms per book), so two reads in one frame, or one quiet gap, are not still. */
async function settled(page: Page) {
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
const far = (a: number[] = [], b: number[] = []) =>
  a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)
const title = (page: Page) => site(page).locator('.ps-label-title')

test('SH01 8 books: header, count, label, Open, footer and Ruby where the demo has them', async ({
  page,
}) => {
  await open(page, '8 books')
  await ready(page)
  near(await boxIn(page, site(page)), { x: 0, y: 0, w: 1440, h: 900 }, 'site')
  for (const [sel, want] of Object.entries(SH01))
    near(await boxIn(page, site(page).locator(sel)), want, sel)
  near(await boxIn(page, site(page).locator('.ps-b3d').first()), RUBY, 'Ruby')
  await expect(site(page).locator('.ps-who-name')).toHaveText('Nora Vale')
  await expect(site(page).locator('.ps-count span')).toHaveText([
    '8 books',
    '2019–2026',
  ])
  await expect(title(page)).toHaveText('Ruby')
  await expect(site(page).locator('.ps-label-meta span')).toHaveText([
    '2026',
    '21 × 21 cm',
    '14 pages',
  ])
  await expect(site(page).locator('.ps-open')).toHaveAccessibleName('Open Ruby')
  // the demo's Open: paper on ink (measure.json `#open` color, backgroundColor), and its word is painted
  await expect(site(page).locator('.ps-open')).toHaveCSS(
    'color',
    'rgb(243, 244, 242)',
  )
  await expect(site(page).locator('.ps-open')).toHaveCSS(
    'background-color',
    'rgb(18, 19, 17)',
  )
  const openBox = { x: 538.09, y: 706.86, h: 44 } // SH01 `.ps-open`
  const row = Array.from({ length: 40 }, (_, k) => ({
    x: openBox.x + 20 + k,
    y: openBox.y + openBox.h / 2,
  }))
  const word = await pixelsAt(site(page), row)
  expect(
    Math.max(...word.map((p) => far(p, [18, 19, 17]))),
    'the word Open is painted on the ink',
  ).toBeGreaterThan(300)
  await expect(title(page)).toHaveCSS('font-size', '40px')
  await expect(site(page).locator('.ps-make')).toHaveCSS('font-size', '13px')
  // the long row and its map are later items: eight books fit the box
  await expect(site(page).locator('.ps-map')).toHaveCount(0)
})

test('SH01 8 books: the books on the shelf are painted, and a spine brings its book to hand', async ({
  page,
}) => {
  await open(page, '8 books')
  await ready(page)
  // the middle of every spine's place and of the cover in hand, in the site's pixels
  const hits = await site(page).evaluate((root) => {
    const r = root.getBoundingClientRect()
    return [...root.querySelectorAll<HTMLElement>('.ps-hit')].map((h) => {
      const b = h.getBoundingClientRect()
      return { x: b.x - r.x + b.width / 2, y: b.y - r.y + b.height * 0.6 }
    })
  })
  expect(hits).toHaveLength(8)
  const px = await pixelsAt(site(page), [...hits, { x: 40, y: 400 }])
  const paper = px.at(-1)
  expect(far(paper, PAPER)).toBeLessThan(20)
  for (const [i, p] of px.slice(0, 8).entries())
    expect(far(p, paper), `book ${String(i)} painted`).toBeGreaterThan(40)

  // a click on the third book's spine: Tyrol, March comes to hand, its label under it
  await site(page).locator('.ps-hit[data-i="2"]').click()
  await expect(title(page)).toHaveText('Tyrol, March')
  await expect(site(page).locator('.ps-hit[data-i="2"]')).toHaveClass(
    /\bis-facing\b/,
  )
  await expect(site(page).locator('.ps-hit[data-i="0"]')).toHaveAccessibleName(
    'Pull out Ruby, 2026',
  )
})

for (const [scenario, n, years] of [
  ['3 books', 3, '2024–2026'],
  ['6 books', 6, '2021–2026'],
  ['12 books', 12, /^\d{4}–2026$/],
] as const) {
  test(`SH03–SH05 ${scenario}: the row fits the box, no map`, async ({
    page,
  }) => {
    await open(page, scenario, n)
    await ready(page)
    await expect(site(page).locator('.ps-count span').first()).toHaveText(
      `${String(n)} books`,
    )
    await expect(site(page).locator('.ps-count span').nth(1)).toHaveText(years)
    await expect(site(page).locator('.ps-map')).toHaveCount(0)
    const room = await boxIn(page, site(page).locator('.ps-room'))
    // each book's place as the shelf hits it: a spine's slot, the book in hand's drawn corners (Book3D rect())
    const books = await site(page)
      .locator('.ps-hit')
      .evaluateAll((els) => {
        const root = els.at(0)?.closest('.pk-site')?.getBoundingClientRect()
        return els.map((el) => {
          const b = el.getBoundingClientRect()
          return {
            l: b.left - (root?.left ?? 0),
            r: b.right - (root?.left ?? 0),
          }
        })
      })
    // every book whole in the box, 48 px clear of each side at least (the demo's fit leaves 96 between them)
    const left = Math.min(...books.map((b) => b.l))
    const right = Math.max(...books.map((b) => b.r))
    expect(left).toBeGreaterThanOrEqual(40)
    expect(right).toBeLessThanOrEqual(1440 - 40)
    // no scrollbar: the site is the box
    const scroll = await site(page).evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
    ])
    expect(scroll[0]).toBe(scroll[1])
    expect(room.h).toBeGreaterThan(500)
  })
}

test('SH15 Keyboard: the ring on the third spine, the arrows move the book in hand', async ({
  page,
}) => {
  await open(page, 'Keyboard')
  await ready(page)
  const ring = site(page).locator('.ps-hit[data-i="3"]')
  await expect(ring).toBeFocused()
  await expect(ring).toHaveAccessibleName('Pull out Dublin, on foot, 2023')
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-kbd\b/)
  await expect(ring).toHaveCSS('outline-style', 'solid')
  await expect(ring).toHaveCSS('outline-width', '2px')
  await expect(ring).toHaveCSS('outline-color', 'rgb(18, 19, 17)')
  // the ring is painted: ink 3–5 px above the spine's place, over the paper, at its middle
  // (the hit areas follow the books frame by frame: read the place and its paint together until they agree)
  await expect
    .poll(async () => {
      const b = await boxIn(page, ring)
      const above = [3, 4, 5].map((d) => ({ x: b.x + b.w / 2, y: b.y - d }))
      const ink = await pixelsAt(site(page), above)
      return Math.min(...ink.map((p) => far(p, [18, 19, 17])))
    })
    .toBeLessThan(60)
  // → brings the next book to hand and the focus follows it; Enter on a spine pulls it out
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('The garden year')
  await expect(site(page).locator('.ps-hit[data-i="1"]')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(site(page).locator('.ps-hit[data-i="2"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(title(page)).toHaveText('Tyrol, March')
})

test('SH16 Link to a book: the shelf opens with that book in hand', async ({
  page,
}) => {
  await open(page, 'Link to a book')
  await ready(page)
  await expect(title(page)).toHaveText('Japan, in the rain')
  await expect(site(page).locator('.ps-hit[data-i="4"]')).toHaveClass(
    /\bis-facing\b/,
  )
  await expect(site(page).locator('.ps-open')).toHaveAccessibleName(
    'Open Japan, in the rain',
  )
  // the label stands under the book in hand, right of the four spines before it
  const label = await boxIn(page, site(page).locator('.ps-label-in'))
  expect(label.x).toBeGreaterThan(350.09 + 100) // SH01's label stands at 350.09
})

test('SH20 Before the shelf is whole: the paper only', async ({ page }) => {
  await open(page, 'Before the shelf is whole')
  // the shelf has been stood up behind the paper (the label filled, held where it would be shown), and is not shown
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-held\b/)
  await expect(title(page)).toHaveText('Ruby')
  await settled(page)
  await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-ready\b/)
  const px = await pixelsAt(site(page), [
    { x: 60, y: 36 },
    { x: 1350, y: 36 },
    { x: 560, y: 440 },
    { x: 900, y: 440 },
    { x: 400, y: 715 },
    { x: 1340, y: 868 },
  ])
  for (const [i, p] of px.entries())
    expect(far(p, PAPER), `point ${String(i)} paper`).toBeLessThan(6)
})

test('SH21 Photo credits: the sheet is open over the shelf and Escape closes it', async ({
  page,
}) => {
  await open(page, 'Photo credits')
  await ready(page)
  const sheet = site(page).getByRole('dialog', { name: 'Photo credits' })
  await expect(sheet).toBeVisible()
  // min(700px, 100%) wide, in the middle of the box
  const b = await boxIn(page, sheet)
  near({ ...b, y: 0, h: 0 }, { x: 370, y: 0, w: 700, h: 0 }, 'sheet')
  await expect(sheet.locator('.ps-sheet-list > li')).toHaveCount(8)
  await expect(sheet.locator('.ps-sheet-list > li b').first()).toHaveText(
    'Ruby',
  )
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(
    site(page).getByRole('button', { name: 'Photo credits' }),
  ).toBeFocused()
})

test('Shelf: every class under .pk-site has the site prefix, every site rule is under .pk-site', async ({
  page,
}) => {
  for (const scenario of ['8 books', 'Photo credits']) {
    await open(page, scenario)
    await ready(page)
    const leaks = await site(page).evaluate((root) =>
      [...root.querySelectorAll('*')]
        .flatMap((el) => [...el.classList])
        .filter((c) => !/^(ps-|is-)/.test(c) && c !== 'on'),
    )
    expect(leaks).toEqual([])
  }
  const rules = await page.evaluate(() => {
    const out: string[] = []
    const walk = (list: CSSRuleList) => {
      for (const r of list) {
        if (r instanceof CSSStyleRule && r.selectorText.includes('.ps-'))
          out.push(r.selectorText)
        if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
      }
    }
    for (const sh of document.styleSheets) walk(sh.cssRules)
    return out
  })
  expect(rules.some((sel) => sel.includes('.ps-label-title'))).toBe(true)
  const outside = rules.filter((sel) =>
    sel.split(',').some((part) => !part.trim().startsWith('.pk-site ')),
  )
  expect(outside).toEqual([])
})
