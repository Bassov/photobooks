import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H8 rd-shelf-play-full (spec rd-shelf 4.4, 6, 7 H8): Play and Full screen in the reader of the personal site,
// new kit. RD01 the four commands, RD02 Playing, RD03 / RD04 full screen and at rest, RD10 no full screen, RD11 the
// 1180 rule in a 1024 box, RD12 / RD13 Play at the phone's counter. Boxes from out/measure.json `56-reader-tools`,
// `56b-reader-playing`, `56c-reader-full-screen`, `56e-reader-phone` (±0.5 px); Play's wait is driven by the page
// clock, never by the wall clock.

const NEXT = '/uikit/next/'
const SLUG = 'site-lightbox'
interface Box {
  x: number
  y: number
  w: number
  h: number
}
interface Command {
  name: string
  x: number
  w: number
}
// `56-reader-tools`: Play first, Full screen last, 4 apart, right edge 1424, 38 tall at y 11
const FOUR: Command[] = [
  { name: 'Play', x: 990, w: 79 },
  { name: 'All pages', x: 1073, w: 110 },
  { name: 'Copy link', x: 1187, w: 111 },
  { name: 'Full screen', x: 1302, w: 122 },
]
// `56b-reader-playing`: Pause is wider; the others keep their places
const PLAYING: Command[] = [{ name: 'Pause', x: 979, w: 90 }, ...FOUR.slice(1)]
// `56c-reader-full-screen`: Exit full screen pushes the others left
const FULL: Command[] = [
  { name: 'Play', x: 965, w: 79 },
  { name: 'All pages', x: 1048, w: 110 },
  { name: 'Copy link', x: 1162, w: 111 },
  { name: 'Exit full screen', x: 1277, w: 147 },
]
// spec rd-shelf 6 RD10: three commands, right edge 1424
const THREE: Command[] = [
  { name: 'Play', x: 1424 - 111 - 4 - 110 - 4 - 79, w: 79 },
  { name: 'All pages', x: 1424 - 111 - 4 - 110, w: 110 },
  { name: 'Copy link', x: 1424 - 111, w: 111 },
]
const BAR = { x: 0, y: 0, w: 1440, h: 60 }
const TITLE = { x: 670, y: 19.8, w: 100, h: 20.39 }
const TOOLS = { x: 782, y: 11, w: 642, h: 38 }
const BOOK = { x: 65, y: 188.5, w: 1310, h: 491 }
const TAB_ON = { x: 614.37, y: 823.78, w: 105.16, h: 39.44 }
// `56e-reader-phone`: Play 40 × 36 at the counter, 2 apart, the group 86 × 20 centred
const PHONE_PLAY = { x: 152, y: 740.69, w: 40, h: 36 }
const PHONE_COUNT = { x: 152, y: 748.69, w: 86, h: 20 }
const PHONE_NUM = { x: 194, y: 752.69, w: 44, h: 12 }
const PAUSE_GROUND = 'rgba(255, 255, 255, 0.16)'

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site')
const front = (page: Page) => site(page).locator('.ps-reader-front')
const play = (page: Page) => front(page).locator('.ps-play')
const num = (page: Page) => front(page).locator('.ps-rd-num')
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
/** The bar's commands, in order, with their names and boxes at y 11, 38 tall. */
async function commands(page: Page, want: Command[]) {
  const tools = front(page).locator('.ps-rd-tools > button')
  await expect(tools).toHaveCount(want.length)
  for (const [i, c] of want.entries()) {
    await expect(tools.nth(i)).toHaveAccessibleName(c.name)
    await expect(tools.nth(i).locator('span')).toHaveText(c.name)
    near(
      await boxIn(page, tools.nth(i)),
      { x: c.x, y: 11, w: c.w, h: 38 },
      c.name,
    )
  }
}
/** The wait's line on the current spread's picture: the part of it filled (the `::after` over the `::before`). */
async function linePart(page: Page) {
  return front(page)
    .locator('.ps-rd-tab.on.ps-dwell')
    .evaluate((tab) => {
      const fill = parseFloat(getComputedStyle(tab, '::after').width)
      const track = parseFloat(getComputedStyle(tab, '::before').width)
      return fill / track
    })
}

test('RD01 Spread: Play, All pages, Copy link and Full screen at the bar right edge; Full screen asks the browser', async ({
  page,
}) => {
  await open(page, 'Spread')
  near(await boxIn(page, front(page).locator('.ps-rd-bar')), BAR, 'bar')
  near(await boxIn(page, front(page).locator('.ps-rd-title')), TITLE, 'title')
  near(await boxIn(page, front(page).locator('.ps-rd-tools')), TOOLS, 'tools')
  near(await boxIn(page, front(page).locator('.ps-rd-book')), BOOK, 'book')
  await commands(page, FOUR)
  await expect(play(page)).toHaveCSS(
    'background-color',
    'rgba(255, 255, 255, 0)',
  )
  // the icons are the Studio's: 16 box, stroke 1.5
  await expect(play(page).locator('svg path')).toHaveAttribute(
    'stroke-width',
    '1.5',
  )
  // a press is what the browser wants: the site's root goes full screen and the word follows
  const full = front(page).locator('.ps-full')
  await full.click()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.fullscreenElement?.classList.contains('pk-site') ?? false,
      ),
    )
    .toBe(true)
  await expect(full).toHaveAccessibleName('Exit full screen')
  await full.click()
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true)
  await expect(full).toHaveAccessibleName('Full screen')
})

test('RD02 Playing: Pause held light, the line at 45 % until the pointer moves; the next spread after the wait; a key stops it', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Playing')
  await commands(page, PLAYING)
  await expect(play(page)).toHaveClass(/\bis-on\b/)
  await expect(play(page)).toHaveCSS('background-color', PAUSE_GROUND)
  await expect(num(page)).toHaveText('7–8 / 16')
  // the line under the ringed spread's picture: on-ink 22 % track, 92 % fill, 2 tall, 5 under; held at 45 %
  near(await boxIn(page, front(page).locator('.ps-rd-tab.on')), TAB_ON, 'tab')
  const tab = front(page).locator('.ps-rd-tab.on.ps-dwell')
  await expect(tab).toHaveCount(1)
  const line = await tab.evaluate((t) => {
    const a = getComputedStyle(t, '::after')
    const b = getComputedStyle(t, '::before')
    return [a.height, a.bottom, a.backgroundColor, b.backgroundColor]
  })
  expect(line).toEqual([
    '2px',
    '-5px',
    'rgba(244, 245, 241, 0.92)',
    'rgba(244, 245, 241, 0.22)',
  ])
  expect(Math.abs((await linePart(page)) - 0.45)).toBeLessThan(0.002)
  await page.clock.runFor(1500)
  expect(Math.abs((await linePart(page)) - 0.45)).toBeLessThan(0.002)
  // the first move over the demo lets the clock run on from 45 %
  await page.mouse.move(720, 400)
  await page.mouse.move(740, 420)
  await page.clock.runFor(1000)
  const grown = await linePart(page)
  expect(grown).toBeGreaterThan(0.6)
  expect(grown).toBeLessThan(1)
  // the rest of the wait (1.2 s), the turn, and the next spread's wait begun: 9–10 within 4 s of the move
  await page.clock.runFor(3000)
  await expect(num(page)).toHaveText('9–10 / 16')
  await expect(play(page)).toHaveAccessibleName('Pause')
  // any key stops it: the word is Play again, the line goes, the spread stays
  await page.keyboard.press('x')
  await expect(play(page)).toHaveAccessibleName('Play')
  await expect(play(page)).not.toHaveClass(/\bis-on\b/)
  await expect(front(page).locator('.ps-dwell')).toHaveCount(0)
  await page.clock.runFor(6000)
  await expect(num(page)).toHaveText('9–10 / 16')
  // pressed again it plays; a press on the book stops it, as any press but on Pause
  await play(page).click()
  await expect(play(page)).toHaveAccessibleName('Pause')
  await page.mouse.click(300, 450)
  await expect(play(page)).toHaveAccessibleName('Play')
})

test('RD02 Play stops at the end card; on the end card it starts again from the cover; All pages stops it', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'End card')
  await expect(num(page)).toHaveText('End')
  await play(page).click()
  await expect(play(page)).toHaveAccessibleName('Pause')
  await page.clock.runFor(1500)
  await expect(num(page)).toHaveText('Title')
  // the cover's view waits, then turns on; G opens All pages and Play stops
  await page.clock.runFor(5000)
  await expect(num(page)).toHaveText('1–2 / 16')
  await page.keyboard.press('g')
  await expect(front(page).locator('.ps-rd-grid')).toBeVisible()
  await expect(play(page)).toHaveAccessibleName('Play')
  await page.keyboard.press('g')
  // from the last spread Play turns to the end card and stops there
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.clock.runFor(1500)
  await expect(num(page)).toHaveText('15–16 / 16')
  await play(page).click()
  await page.clock.runFor(6000)
  await expect(num(page)).toHaveText('End')
  await expect(play(page)).toHaveAccessibleName('Play')
})

test('RD03 Full screen: Exit full screen, the bar shown; at rest 2 s after a move; Esc leaves full screen before the book', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Full screen')
  await commands(page, FULL)
  await expect(front(page).locator('.ps-rd-bar')).toHaveCSS('opacity', '1')
  await expect(front(page).locator('.ps-rd-foot')).toHaveCSS('opacity', '1')
  near(await boxIn(page, front(page).locator('.ps-rd-book')), BOOK, 'book')
  // held for the still until the pointer moves; then 2 s without a move puts the reader at rest
  await page.clock.runFor(5000)
  await expect(front(page)).not.toHaveClass(/\bis-rest\b/)
  await page.mouse.move(700, 400)
  await page.mouse.move(710, 410)
  await page.clock.runFor(1900)
  await expect(front(page)).not.toHaveClass(/\bis-rest\b/)
  await page.clock.runFor(200)
  await expect(front(page)).toHaveClass(/\bis-rest\b/)
  // a key brings the bar back and does nothing else: the spread stays
  await page.keyboard.press('ArrowRight')
  await expect(front(page)).not.toHaveClass(/\bis-rest\b/)
  await expect(num(page)).toHaveText('7–8 / 16')
  // Esc: full screen first, the book stays open; the next Esc closes the book
  await page.keyboard.press('Escape')
  await expect(front(page).locator('.ps-full')).toHaveAccessibleName(
    'Full screen',
  )
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await page.clock.runFor(3000)
  await expect(front(page)).not.toHaveClass(/\bis-rest\b/)
  await page.keyboard.press('Escape')
  await expect(front(page)).not.toHaveClass(/\bis-revealed\b/)
})

test('RD04 Full screen, at rest: bar and strip gone and take no pointer, the spread painted alone; a move brings them back', async ({
  page,
}) => {
  await open(page, 'Full screen, at rest')
  await expect(front(page)).toHaveClass(/\bis-rest\b/)
  const bar = front(page).locator('.ps-rd-bar')
  const foot = front(page).locator('.ps-rd-foot')
  await expect(bar).toHaveCSS('opacity', '0')
  await expect(foot).toHaveCSS('opacity', '0')
  // the spread keeps its place and size
  near(await boxIn(page, front(page).locator('.ps-rd-book')), BOOK, 'book')
  // paint: over the bar's commands and the strip only the dark room; on the book paper and photographs
  const dark = (y0: number, y1: number, x0: number, x1: number) =>
    Array.from({ length: 40 * 4 }, (_, i) => ({
      x: x0 + ((x1 - x0) * ((i % 40) + 0.5)) / 40,
      y: y0 + ((y1 - y0) * (Math.floor(i / 40) + 0.5)) / 4,
    }))
  const room = await pixelsAt(site(page), [
    ...dark(11, 49, 16, 1424),
    ...dark(824, 864, 235, 1205),
  ])
  const lum = room.map(([r = 0, g = 0, b = 0]) => (r + g + b) / 3)
  expect(Math.max(...lum), 'nothing drawn over the room').toBeLessThan(60)
  const pts = Array.from({ length: 24 * 12 }, (_, i) => ({
    x: BOOK.x + (BOOK.w * ((i % 24) + 0.5)) / 24,
    y: BOOK.y + (BOOK.h * (Math.floor(i / 24) + 0.5)) / 12,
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
  // at rest the commands take no pointer: a press where Play stands reaches the book, not the button
  const hit = await site(page).evaluate((root) => {
    const r = root.getBoundingClientRect()
    return document
      .elementFromPoint(r.x + 1030, r.y + 30)
      ?.closest('.ps-play, .ps-rd-area')?.className
  })
  expect(hit).toContain('ps-rd-area')
  // a move brings them back
  await page.mouse.move(700, 400)
  await page.mouse.move(712, 404)
  await expect(front(page)).not.toHaveClass(/\bis-rest\b/)
  await expect(bar).toHaveCSS('opacity', '1')
  await expect(foot).toHaveCSS('opacity', '1')
})

test('RD10 No full screen: three commands, right edge 1424, no .ps-full', async ({
  page,
}) => {
  await open(page, 'No full screen')
  await expect(front(page).locator('.ps-full')).toHaveCount(0)
  await commands(page, THREE)
  near(await boxIn(page, front(page).locator('.ps-rd-title')), TITLE, 'title')
})

test('RD11 Window 1024: under 1180 px the four commands are icons, 40 × 38, their word in title and name', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  near(await boxIn(page, site(page)), { x: 0, y: 0, w: 1024, h: 768 }, 'site')
  await expect(front(page)).toHaveClass(/\bis-icons\b/)
  await expect(front(page)).not.toHaveClass(/\bis-narrow\b/)
  const tools = front(page).locator('.ps-rd-tools > button')
  const names = ['Play', 'All pages', 'Copy link', 'Full screen']
  await expect(tools).toHaveCount(4)
  for (const [i, name] of names.entries()) {
    const b = tools.nth(i)
    await expect(b).toHaveAccessibleName(name)
    await expect(b).toHaveAttribute('title', name)
    await expect(b.locator('span')).toBeHidden()
    near(
      await boxIn(page, b),
      { x: 1008 - (4 - i) * 40 - (3 - i) * 4, y: 11, w: 40, h: 38 },
      name,
    )
  }
  // the way back keeps its word; the title stands whole in the bar's middle
  await expect(front(page).locator('.ps-rd-close span')).toBeVisible()
  const title = front(page).locator('.ps-rd-title')
  await expect(title).toHaveText('Dublin, on foot')
  const cut = await title.evaluate((t) => t.scrollWidth > t.clientWidth)
  expect(cut).toBe(false)
  const t = await boxIn(page, title)
  expect(Math.abs(t.x + t.w / 2 - 512)).toBeLessThanOrEqual(0.5)
})

test('RD12 Phone: Play 40 × 36 beside the counter, the group 86 × 20 centred; no Full screen', async ({
  page,
}) => {
  await open(page, 'Phone')
  await expect(front(page)).toHaveClass(/\bis-narrow\b/)
  await expect(front(page).locator('.ps-full')).toHaveCount(0)
  await expect(front(page).locator('.ps-rd-tools > button')).toHaveCount(2)
  const count = front(page).locator('.ps-rd-count')
  await expect(count.locator('.ps-play')).toHaveAccessibleName('Play')
  near(await boxIn(page, count), PHONE_COUNT, 'count')
  near(await boxIn(page, play(page)), PHONE_PLAY, 'play')
  near(await boxIn(page, num(page)), PHONE_NUM, 'counter')
  await expect(num(page)).toHaveText('7 / 16')
  await expect(play(page).locator('span')).toBeHidden()
})

test('RD13 Phone, playing: the pause icon held white 16 %, the line under the page picture; the next page after the wait', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Phone, playing')
  near(await boxIn(page, play(page)), PHONE_PLAY, 'pause')
  near(
    await boxIn(page, front(page).locator('.ps-rd-count')),
    PHONE_COUNT,
    'count',
  )
  await expect(play(page)).toHaveAccessibleName('Pause')
  await expect(play(page)).toHaveCSS('background-color', PAUSE_GROUND)
  expect(Math.abs((await linePart(page)) - 0.45)).toBeLessThan(0.002)
  await page.mouse.move(195, 300)
  await page.mouse.move(200, 310)
  await page.clock.runFor(4000)
  await expect(num(page)).toHaveText('8 / 16')
})
