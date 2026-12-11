import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H10 rd-shelf-preview (spec rd-shelf 4.7, 5, 6, 7 H10): Preview's book inside rd-frame's PreviewHost, new kit.
// PV01 the book closed and turned 24° in the hand, PV02 ajar under the pointer, PV03 the reader's Preview form at
// view 2, PV04 its full screen, PV05 its end card. Boxes from out/measure.json `57-preview-reader` and `58-shelf-states`
// fig 4 (±0.5 px); the book in the hand from the Studio's editor/preview.js `place()` sums. Motion settled by the
// book's and the reader's own state, never by the wall clock.

const NEXT = '/uikit/next/'
const SLUG = 'site-preview-mode'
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
// `57-preview-reader`: Close the book on the left, three commands to the right edge 1424, 38 tall at y 11
const CLOSE = { x: 16, y: 11, w: 146, h: 38 }
const THREE: Command[] = [
  { name: 'Play', x: 1105, w: 79 },
  { name: 'All pages', x: 1188, w: 110 },
  { name: 'Full screen', x: 1302, w: 122 },
]
// `58-shelf-states` fig 3 and 4: Exit full screen is 147 wide and pushes the others left
const FULL: Command[] = [
  { name: 'Play', x: 1424 - 147 - 4 - 110 - 4 - 79, w: 79 },
  { name: 'All pages', x: 1424 - 147 - 4 - 110, w: 110 },
  { name: 'Exit full screen', x: 1424 - 147, w: 147 },
]
const BAR = { x: 0, y: 0, w: 1440, h: 60 }
// the title of the book Preview shows (`Thailand, summer 2026`), in the middle of the bar
const TITLE = { x: 636, y: 19.8, w: 168, h: 20.39 }
const BOOK = { x: 65, y: 188.5, w: 1310, h: 491 }
const LAYER = { x: 0, y: 0, w: 1440, h: 900 }

test.use({ viewport: { width: 1440, height: 900 } })

const layer = (page: Page) => page.locator('.pk-preview')
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
const front = (page: Page) => site(page).locator('.ps-reader-front')
const hit = (page: Page) => site(page).locator('.ps-pv-hit')
const book3d = (page: Page) => site(page).locator('.ps-b3d-stage .ps-b3d')

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page)).toHaveAttribute('data-state', /^(hand|reading)$/)
}
/** Settled: fonts in, pictures decoded, no animation running and the watched boxes unchanged for 600 ms and 12
 * frames (the book's springs and the reader's fades have come to rest). */
async function settled(page: Page, sels: string[]) {
  await page.evaluate(() => document.fonts.ready)
  const still = await site(page).evaluate(
    (root, watched) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const at = (sel: string) => {
            const b = root.querySelector(sel)?.getBoundingClientRect()
            return b
              ? [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100))
              : null
          }
          const imgs = [...root.querySelectorAll<HTMLImageElement>('img')]
          return JSON.stringify([
            watched.map(at),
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
    sels,
  )
  expect(still, 'the Preview came to rest').toBe(true)
}
async function inHand(page: Page) {
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await settled(page, ['.ps-b3d-stage .ps-b3d', '.ps-b3d-stage .ps-b3d-body'])
}
async function reading(page: Page) {
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(front(page)).toHaveClass(/\bis-on\b/)
  await settled(page, ['.ps-rd-book', '.ps-rd-tab.on'])
}
async function boxIn(page: Page, loc: Locator) {
  const s = await layer(page).boundingBox()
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

test('PV01 Preview: the book closed and turned 24° in the hand, inside the host, under its strip; the hint', async ({
  page,
}) => {
  await open(page, 'Preview')
  await inHand(page)
  // the book covers the host's layer, under the strip with Back to editing
  near(await boxIn(page, site(page)), LAYER, 'site root')
  await expect(page.locator('.pk-preview-top')).toBeVisible()
  await expect(page.locator('.pk-preview-under').first()).toHaveAttribute(
    'inert',
    '',
  )
  await expect(page.locator('.pk-preview-slot .pk-empty')).toHaveCount(0)
  await expect(site(page)).not.toHaveClass(/\bis-ajar\b/)
  await expect(site(page).locator('.ps-pv-hint')).toHaveText(
    'Move across the book to thumb through it. Click to open it.',
  )
  // the Studio's place(): the area that listens for the pointer is 1.8 book widths centred on the box and 1.2 book
  // heights from 1.1 above the ground; the ground stands 45.5 % down the room under the strip plus half the book
  const area = await boxIn(page, hit(page))
  const { W, H } = { W: area.w / 1.8, H: area.h / 1.2 }
  const ground = area.y + 1.1 * H
  near(
    area,
    { x: 720 - 0.9 * W, y: ground - 1.1 * H, w: 1.8 * W, h: 1.2 * H },
    'hit',
  )
  expect(
    Math.abs(ground - Math.round(60 + 840 * 0.455 + H / 2)),
    `ground ${String(ground)}`,
  ).toBeLessThanOrEqual(0.5)
  // the book takes 70 % of the room's height (or 66 % of the width for a page and a half)
  expect(H).toBeGreaterThan(0)
  expect(H).toBeLessThanOrEqual(840 * 0.7 + 0.5)
  // closed and turned 24° away (book3d `facing`), the cover shut
  await expect(book3d(page).locator('.ps-b3d-body')).toHaveAttribute(
    'style',
    /transform: rotateY\(24deg\);/,
  )
  await expect(book3d(page).locator('.ps-b3d-front')).not.toHaveAttribute(
    'style',
    /rotateY/,
  )
  // paint: the book shows inside the host, unlike the layer's paper beside it
  const px = await pixelsAt(layer(page), [
    { x: 720, y: ground - H / 2 },
    { x: 40, y: ground - H / 2 },
  ])
  const [mid = [], side = []] = px
  const diff = Math.max(
    ...[0, 1, 2].map((i) => Math.abs((mid[i] ?? 0) - (side[i] ?? 0))),
  )
  expect(
    diff,
    `book ${mid.join(',')} vs paper ${side.join(',')}`,
  ).toBeGreaterThan(40)
})

test('PV02 In the hand: the pointer on the book opens it ajar; leaving shuts it; a click opens the reader at the cover', async ({
  page,
}) => {
  await open(page, 'In the hand')
  await inHand(page)
  await expect(site(page)).toHaveClass(/\bis-ajar\b/)
  // the Studio's HAND: the block towards you (ry 10), the cover leaning out (126°)
  await expect(book3d(page).locator('.ps-b3d-body')).toHaveAttribute(
    'style',
    /transform: rotateY\(10deg\);/,
  )
  await expect(book3d(page).locator('.ps-b3d-front')).toHaveAttribute(
    'style',
    /rotateY\(-126deg\)/,
  )
  const ajar = await boxIn(page, book3d(page))

  await open(page, 'Preview')
  await inHand(page)
  const shut = await boxIn(page, book3d(page))
  expect(Math.abs(ajar.x - shut.x)).toBeGreaterThan(1)
  // the layer fills the viewport from 0, 0 (PV01), so its boxes are the page's
  const h = await boxIn(page, hit(page))
  await page.mouse.move(h.x + h.w / 2, h.y + h.h * 0.6)
  await expect(site(page)).toHaveClass(/\bis-ajar\b/)
  await page.mouse.move(h.x + h.w / 2, h.y - 30)
  await expect(site(page)).not.toHaveClass(/\bis-ajar\b/)
  await hit(page).click()
  await reading(page)
  await expect(front(page).locator('.ps-rd-tab').first()).toHaveClass(/\bon\b/)
  await expect(front(page).locator('.ps-rd-title')).toHaveText(
    'Thailand, summer 2026',
  )
})

test('PV03 Spread 2: Close the book, three commands, no Copy link; Esc returns to the hand, a second Esc closes the Preview', async ({
  page,
}) => {
  await open(page, 'Spread 2')
  await reading(page)
  near(await boxIn(page, front(page).locator('.ps-rd-bar')), BAR, 'bar')
  const close = front(page).locator('.ps-rd-close')
  await expect(close).toHaveText('Close the book')
  near(await boxIn(page, close), CLOSE, 'Close the book')
  await commands(page, THREE)
  await expect(front(page).locator('.ps-rd-share')).toHaveCount(0)
  await expect(
    front(page).getByRole('button', { name: 'Copy link' }),
  ).toHaveCount(0)
  near(await boxIn(page, front(page).locator('.ps-rd-title')), TITLE, 'title')
  near(await boxIn(page, front(page).locator('.ps-rd-book')), BOOK, 'book')
  await expect(front(page).locator('.ps-rd-num')).toHaveText('3–4 / 110')
  // the reader's bar stands over the Preview's strip
  const [onBar = []] = await pixelsAt(layer(page), [{ x: 720, y: 5 }])
  expect(Math.max(...onBar.slice(0, 3)), `bar ${onBar.join(',')}`).toBeLessThan(
    90,
  )

  const frame = page.locator('.pk-preview-under').first().locator('.pk-frame')
  const before = await frame.evaluate((f) => [
    f.getAttribute('data-mode'),
    f.getAttribute('data-view'),
    f.querySelector('.pk-title')?.textContent,
    f.querySelectorAll('*').length,
  ])
  await page.keyboard.press('Escape')
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await expect(layer(page)).toBeVisible()
  await inHand(page)
  await expect(hit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(layer(page)).toHaveCount(0)
  await expect(page.locator('.pk-preview-under').first()).not.toHaveAttribute(
    'inert',
    '',
  )
  // the editor is as it was, and its Preview button has the focus back (rd-frame 4.9)
  expect(
    await frame.evaluate((f) => [
      f.getAttribute('data-mode'),
      f.getAttribute('data-view'),
      f.querySelector('.pk-title')?.textContent,
      f.querySelectorAll('*').length,
    ]),
  ).toEqual(before)
  await expect(frame.locator('.pk-topbar-preview')).toBeFocused()
})

test('PV04 Full screen: Exit full screen last; Esc leaves full screen first, then the book', async ({
  page,
}) => {
  await open(page, 'Full screen')
  await reading(page)
  near(
    await boxIn(page, front(page).locator('.ps-rd-close')),
    CLOSE,
    'Close the book',
  )
  await commands(page, FULL)
  await expect(front(page).locator('.ps-rd-share')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(front(page).locator('.ps-full')).toHaveAccessibleName(
    'Full screen',
  )
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await expect(layer(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await expect(layer(page)).toBeVisible()
})

test('PV05 End card: Close the book only; it returns the book to the hand', async ({
  page,
}) => {
  await open(page, 'End card')
  await reading(page)
  const end = front(page).locator('.ps-rd-end')
  await expect(end).toBeVisible()
  await expect(end.locator('.ps-rd-end-close')).toBeVisible()
  await expect(end.locator('.ps-rd-end-close')).toHaveText('Close the book')
  await expect(end.locator('.ps-rd-next')).toBeHidden()
  await commands(page, THREE)
  await end.locator('.ps-rd-end-close').click()
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await expect(layer(page)).toBeVisible()
})

test('PV01 Open the book in the strip opens the reader at the cover', async ({
  page,
}) => {
  await open(page, 'Preview')
  await inHand(page)
  await page
    .locator('.pk-preview-top')
    .getByRole('button', { name: 'Open the book' })
    .click()
  await reading(page)
  await expect(front(page).locator('.ps-rd-tab').first()).toHaveClass(/\bon\b/)
  await expect(front(page)).toBeFocused()
})

test('Preview: every class under its site root has the site prefix (spec rd-shelf 2)', async ({
  page,
}) => {
  for (const scenario of ['In the hand', 'Spread 2']) {
    await open(page, scenario)
    const leaks = await site(page).evaluate((root) =>
      [...root.querySelectorAll('*')]
        .flatMap((el) => [...el.classList])
        .filter((c) => !/^(ps-|is-)/.test(c) && c !== 'on'),
    )
    expect(leaks).toEqual([])
  }
})
