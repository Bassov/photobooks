import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H4 rd-shelf-reader (spec rd-shelf 6, 7 H4): the reader of the personal site in the new kit, ported from the
// Studio's shelf/reader.js and reader.css as accepted (two commands). RD06 All pages, RD07 the end card, RD09 the
// reader's message, RD12 a phone (without Play, item H8); the bar, the book, the strip and the counter where the
// mock-ups have them (out/measure.json `56-reader-tools`, `56e-reader-phone`, ±0.5 px); the open book's pages are
// painted; the reader opens from the shelf's Open and closes back to it.

const NEXT = '/uikit/next/'
const SLUG = 'site-lightbox'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
// out/measure.json `56-reader-tools`: Dublin, on foot at view 4 (`7–8 / 16`) in the 1440 × 900 window. The bar's
// middle column is `1fr auto 1fr`, so the title and the tools' box stand where they do with four commands.
const BAR = { x: 0, y: 0, w: 1440, h: 60 }
const CLOSE = { x: 16, y: 11, w: 84, h: 38 }
const TITLE = { x: 670, y: 19.8, w: 100, h: 20.39 }
const BOOK = { x: 65, y: 188.5, w: 1310, h: 491 }
const WIDE: Record<string, Box> = {
  '.ps-rd-bar': BAR,
  '.ps-rd-close': CLOSE,
  '.ps-rd-title': TITLE,
  '.ps-rd-tools': { x: 782, y: 11, w: 642, h: 38 },
  '.ps-rd-foot': { x: 0, y: 808, w: 1440, h: 92 },
  '.ps-rd-strip': { x: 230, y: 819.5, w: 980, h: 48 },
  '.ps-rd-num': { x: 700.5, y: 876.5, w: 39, h: 12 },
  '.ps-rd-tab.on': { x: 614.37, y: 823.78, w: 105.16, h: 39.44 },
  '.ps-rd-book': BOOK,
}
// spec rd-shelf 3: the accepted two commands, 38 tall, 4 apart, right edge 1424
const COMMANDS = [
  { name: 'All pages', w: 110 },
  { name: 'Copy link', w: 111 },
]
// out/measure.json `56e-reader-phone`: the same view in the 390 × 844 box, page 7 alone
const PHONE: Record<string, Box> = {
  '.ps-rd-bar': { x: 0, y: 0, w: 390, h: 52 },
  '.ps-rd-close': { x: 16, y: 7, w: 40, h: 38 },
  '.ps-rd-title': { x: 146, y: 16.41, w: 98, h: 19.19 },
  '.ps-rd-tools': { x: 256, y: 7, w: 118, h: 38 },
  '.ps-rd-foot': { x: 0, y: 698.69, w: 390, h: 74 },
  '.ps-rd-strip': { x: 0, y: 698.69, w: 390, h: 42 },
  '.ps-rd-tab.on': { x: 148.6, y: 702.29, w: 92.8, h: 34.8 },
  '.ps-rd-book': { x: -8.23, y: 239.43, w: 821.19, h: 308.34 },
}

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site')
const front = (page: Page) => site(page).locator('.ps-reader-front')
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
async function where(page: Page, want: Record<string, Box>) {
  for (const [sel, box] of Object.entries(want))
    near(await boxIn(page, front(page).locator(sel)), box, sel)
}
/** The open book's pages are painted: over a grid of points on `.ps-rd-book`, paper, darker paint of the
 * photographs and more than a handful of tones, none of it the room's dark. */
async function pagesPainted(page: Page, book: Box) {
  const pts = Array.from({ length: 24 * 12 }, (_, i) => ({
    x: book.x + (book.w * ((i % 24) + 0.5)) / 24,
    y: book.y + (book.h * (Math.floor(i / 24) + 0.5)) / 12,
  })).filter((p) => p.x > 0 && p.x < 1440)
  const px = await pixelsAt(site(page), pts)
  const lum = px.map(([r = 0, g = 0, b = 0]) => Math.round((r + g + b) / 3))
  const paper = lum.filter((l) => l > 235).length / lum.length
  const ink = lum.filter((l) => l < 200).length / lum.length
  expect(paper, 'paper shows').toBeGreaterThan(0.05)
  expect(ink, 'photographs show').toBeGreaterThan(0.1)
  expect(new Set(lum.map((l) => l >> 4)).size, 'tones').toBeGreaterThan(5)
}

test('RD09 Link copied: the bar, the spread, the strip and the message where the mock-ups have them', async ({
  page,
}) => {
  await open(page, 'Link copied')
  await where(page, WIDE)
  await expect(front(page).locator('.ps-rd-title')).toHaveText(
    'Dublin, on foot',
  )
  await expect(front(page).locator('.ps-rd-num')).toHaveText('7–8 / 16')
  await expect(front(page).locator('.ps-rd-tab')).toHaveCount(10)
  // the accepted two commands between this stage's Play and Full screen (item H8), at the bar's right edge, 4 apart
  const tools = front(page).locator('.ps-rd-tools > button')
  await expect(tools).toHaveCount(4)
  const four = [
    { name: 'Play', w: 79 },
    ...COMMANDS,
    { name: 'Full screen', w: 122 },
  ]
  let right = 1424
  for (const [i, c] of [...four.entries()].reverse()) {
    const b = await boxIn(page, tools.nth(i))
    await expect(tools.nth(i)).toHaveAccessibleName(c.name)
    near(b, { x: right - c.w, y: 11, w: c.w, h: 38 }, c.name)
    right -= c.w + 4
  }
  // the message in the reader's form (spec rd-shelf 3, `58` fig 8): 102 × 33 on paper, 13 from the top, centred;
  // the title steps aside for it
  const toast = site(page).locator('.ps-toast')
  await expect(toast).toHaveText('Link copied')
  await expect(toast).toHaveAttribute('role', 'status')
  near(await boxIn(page, toast), { x: 669, y: 13, w: 102, h: 33 }, 'toast')
  await expect(toast).toHaveCSS('background-color', 'rgba(250, 251, 248, 0.95)')
  await expect(toast).toHaveCSS('font-size', '13px')
  await expect(front(page).locator('.ps-rd-title')).toHaveCSS('opacity', '0')
  await pagesPainted(page, BOOK)
  await classesPrefixed(page)
})

/** Every class the reader writes is under the site's root and has the site prefix (spec rd-shelf 2). */
async function classesPrefixed(page: Page) {
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll('[class*="ps-rd"], .ps-toast')].every(
        (el) => el.closest('.pk-site'),
      ),
    ),
  ).toBe(true)
  const leaks = await site(page).evaluate((root) =>
    [...root.querySelectorAll('*')]
      .flatMap((el) => [...el.classList])
      .filter((c) => !/^(ps-|is-)/.test(c) && c !== 'on'),
  )
  expect(leaks).toEqual([])
}

test('RD06 All pages: every spread in one block, the one read ringed; a cell opens its spread, G leaves', async ({
  page,
}) => {
  await open(page, 'All pages')
  await where(page, {
    '.ps-rd-bar': BAR,
    '.ps-rd-close': CLOSE,
    '.ps-rd-title': TITLE,
  })
  const grid = front(page).locator('.ps-rd-grid')
  await expect(grid).toBeVisible()
  near(await boxIn(page, grid), { x: 0, y: 60, w: 1440, h: 840 }, 'grid')
  const cells = grid.locator('.ps-rd-cell')
  await expect(cells).toHaveCount(10)
  await expect(grid.locator('.ps-rd-cell-n')).toHaveText([
    'Title',
    '1–2',
    '3–4',
    '5–6',
    '7–8',
    '9–10',
    '11–12',
    '13–14',
    '15–16',
    'End',
  ])
  await expect(grid.locator('.ps-rd-cell.on .ps-rd-cell-n')).toHaveText('7–8')
  await expect(grid.locator('.ps-rd-cell.on')).toBeFocused()
  // the reader's foot steps away under the grid; the block is centred in the box, every cell inside it
  await expect(front(page).locator('.ps-rd-foot')).toBeHidden()
  const block = await boxIn(page, grid.locator('.ps-rd-grid-in'))
  expect(Math.abs(block.x + block.w / 2 - 720)).toBeLessThanOrEqual(0.5)
  for (let i = 0; i < 10; i++) {
    const c = await boxIn(page, cells.nth(i))
    expect(c.y).toBeGreaterThanOrEqual(60)
    expect(c.y + c.h).toBeLessThanOrEqual(900)
  }
  await classesPrefixed(page)
  // a cell opens its spread at once and the grid goes
  await cells.nth(2).click()
  await expect(grid).toBeHidden()
  await expect(front(page).locator('.ps-rd-num')).toHaveText('3–4 / 16')
  await page.keyboard.press('g')
  await expect(grid).toBeVisible()
  await expect(grid.locator('.ps-rd-cell.on .ps-rd-cell-n')).toHaveText('3–4')
  await page.keyboard.press('g')
  await expect(grid).toBeHidden()
})

test('RD07 End card: Close the book and the next book on the endpaper; the next book opens', async ({
  page,
}) => {
  await open(page, 'End card')
  await where(page, {
    '.ps-rd-bar': BAR,
    '.ps-rd-book': BOOK,
  })
  await expect(front(page).locator('.ps-rd-num')).toHaveText('End')
  const end = front(page).locator('.ps-rd-end')
  await expect(end).toBeVisible()
  // on the right page of the book: from the gutter to the inset, inside the boards (inset = 0.3 × px per cm)
  const book = BOOK
  const inset = Math.max(1.5, (0.3 * book.w) / 2 / 28)
  near(
    await boxIn(page, end),
    { x: 720, y: book.y + inset, w: book.w / 2 - inset, h: book.h - 2 * inset },
    'end card',
  )
  await expect(end.locator('.ps-rd-end-k')).toHaveText('End of the book')
  const close = end.getByRole('button', { name: 'Close the book' })
  await expect(close).toBeVisible()
  expect((await boxIn(page, close)).h).toBeCloseTo(42, 1)
  const next = end.locator('.ps-rd-next')
  await expect(next).toBeVisible()
  const title = (await next.locator('.ps-rd-next-t').textContent()) ?? ''
  expect(title).not.toBe('')
  expect(title).not.toBe('Dublin, on foot')
  await expect(next).toHaveAccessibleName(`Next on the shelf: ${title}`)
  // the next book's cover is drawn beside its title
  const cover = await boxIn(page, next.locator('.ps-rd-next-c'))
  expect(cover.h).toBeCloseTo(Math.min(96, Math.max(54, 491 * 0.19)), 1)
  await next.click()
  await expect(front(page).locator('.ps-rd-title')).toHaveText(title)
  await expect(front(page).locator('.ps-rd-num')).toHaveText('Title')
  await expect(site(page).locator('.ps-label-title')).toHaveText(title)
})

test('RD12 Phone: one page at a time, two icon commands, the strip and the counter under the page', async ({
  page,
}) => {
  await open(page, 'Phone')
  near(await boxIn(page, site(page)), { x: 0, y: 0, w: 390, h: 844 }, 'site')
  await expect(front(page)).toHaveClass(/\bis-narrow\b/)
  await where(page, PHONE)
  await expect(front(page).locator('.ps-rd-num')).toHaveText('7 / 16')
  // the commands are icons, their word in the name
  const tools = front(page).locator('.ps-rd-tools > button')
  await expect(tools).toHaveCount(2)
  for (const [i, c] of COMMANDS.entries()) {
    await expect(tools.nth(i)).toHaveAccessibleName(c.name)
    await expect(tools.nth(i).locator('span')).toBeHidden()
    near(
      await boxIn(page, tools.nth(i)),
      { x: 290 + i * 44, y: 7, w: 40, h: 38 },
      c.name,
    )
  }
  // the counter with Play at its left (item H8): the group centred, 8 under the strip (`56e`: 194, 752.69)
  const n = await boxIn(page, front(page).locator('.ps-rd-num'))
  expect(Math.abs(n.x - 194)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(n.y - 752.69)).toBeLessThanOrEqual(0.5)
  // a click on the right of the page turns to page 8
  await page.mouse.click(300, 400)
  await expect(front(page).locator('.ps-rd-num')).toHaveText('8 / 16')
})

test('the shelf opens the reader at its book; Shelf and Esc close it again, keys turn the pages', async ({
  page,
}) => {
  await page.goto(
    `${NEXT}#/full/personal-site?scenario=${encodeURIComponent('8 books')}`,
  )
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  const name = (await site(page).locator('.ps-label-title').textContent()) ?? ''
  await site(page).locator('.ps-open').click()
  await settled(page)
  await expect(front(page).locator('.ps-rd-title')).toHaveText(name)
  await expect(front(page).locator('.ps-rd-num')).toHaveText('Title')
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-reading\b/)
  await page.keyboard.press('ArrowRight')
  await expect(front(page).locator('.ps-rd-num')).toHaveText(/^1–2 \/ \d+$/)
  // the shelf under the reader hears no key: the book in hand stays
  await expect(site(page).locator('.ps-label-title')).toHaveText(name)
  await front(page).getByRole('button', { name: 'Shelf' }).click()
  await expect(front(page)).toBeHidden()
  await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-reading\b/)
  await site(page).locator('.ps-open').click()
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await page.keyboard.press('Escape')
  await expect(front(page)).toBeHidden()
  await expect(site(page).locator('.ps-label-title')).toHaveText(name)
})
