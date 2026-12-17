import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

/* C8 rd-cover-drop (redesign stage rd-cover): the front as a target for a tray photo on the Cover screen. Designer
   spec rd-cover 3 ("Front as a target": `outline: 3px solid --yellow; outline-offset: 3px`), 4.2 (*Type only*: no
   outline, its sentence, the photo back in 240 ms), 5 CV08, 6 "C8:"; rd-cover-2 6 "C8, one line" (the near-black
   book's front keeps the same outline). Hand-off rd-cover 4.3 (the status sentence, the drop is the cover's photo).
   1440 × 900, the sample book's 110 pages. Colours exact, sizes ≤ 0.5 px. */

const NEXT = '/uikit/'
const YELLOW = 'rgb(255, 212, 0)'
const YELLOW_RGB = [255, 212, 0]
const NEAR_BLACK = '#1d1d1f'
const OVER_FRONT = 'Drop on the front to make it the cover’s photo'
const TYPE_ONLY = 'Type only has no photo. Pick another design to add one'
/** The tile carried (88, unplaced) and the file the front draws once dropped: its full size (Round 65, M205). */
const CARRIED =
  'Longtail boats and ferries scattered on darkening water at dusk'
const CARRIED_SRC =
  'https://polka-demo-photos.photobooks-bassov.workers.dev/4a13e4286770/88-1600.webp'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    )
  })
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
const rect = (l: Locator): Promise<Rect> =>
  l.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const style = (l: Locator, prop: string) =>
  l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
const near = (v: number, want: number) => {
  expect(Math.abs(v - want)).toBeLessThanOrEqual(0.5)
}
/** How far a pixel is from a colour (largest channel gap). */
const gap = (px: number[] | undefined, rgb: number[]) =>
  Math.max(...rgb.map((c, i) => Math.abs((px?.[i] ?? 0) - c)))
const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })

const face = (page: Page, side: 'front' | 'back' | 'spine') =>
  page.locator(`.pk-coverset-face[data-face="${side}"]`)
const table = (page: Page) => page.locator('.pk-coverset-table')
const img = (page: Page) => face(page, 'front').locator('.pk-cover img')
const status = (page: Page) => page.locator('.pk-table-status')
const carried = (page: Page) => page.locator('.pk-carried')
const lit = (page: Page) => page.locator('[data-target]')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const pick = (page: Page, group: string, name: string) =>
  bar(page)
    .getByRole('group', { name: group, exact: true })
    .getByRole('button', { name, exact: true })
    .click()
const tile = (page: Page, alt: string) =>
  page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name: alt, exact: true })

/** A tray tile pressed and carried to `to` in real steps (the first 3 px are still a press). */
async function carryTile(page: Page, to: { x: number; y: number }) {
  const t = tile(page, CARRIED)
  await t.scrollIntoViewIfNeeded()
  const c = centre(await rect(t))
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x, c.y - 3)
  await expect(carried(page)).toHaveCount(0)
  await page.mouse.move(c.x, c.y - 12, { steps: 2 })
  await expect(carried(page)).toHaveCount(1)
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

/** The front lit: 3 px of `--yellow`, 3 px away; the back and the spine never. */
async function expectFrontTarget(page: Page) {
  const front = face(page, 'front')
  await expect(front).toHaveAttribute('data-target', '')
  await expect(lit(page)).toHaveCount(1)
  expect(await style(front, 'outline-style')).toBe('solid')
  expect(await style(front, 'outline-width')).toBe('3px')
  expect(await style(front, 'outline-color')).toBe(YELLOW)
  expect(await style(front, 'outline-offset')).toBe('3px')
  for (const side of ['back', 'spine'] as const)
    expect(await style(face(page, side), 'outline-style')).toBe('none')
}

/** Paint 4.5 px outside the edges of each face (the middle of the 3 px band 3 px away), in the table's box. */
async function edgePaint(page: Page) {
  const t = await rect(table(page))
  const points: { x: number; y: number }[] = []
  // left, right and bottom of the back and the front; the spine's right edge is 10 px from the front, whose
  // band lies there, so the spine is read on its left and its bottom
  for (const side of ['back', 'spine', 'front'] as const) {
    const f = await rect(face(page, side))
    const midY = f.y + f.height / 2 - t.y
    points.push({ x: f.x - 4.5 - t.x, y: midY })
    if (side !== 'spine') points.push({ x: f.x + f.width + 4.5 - t.x, y: midY })
    points.push({
      x: f.x + f.width * 0.2 - t.x,
      y: f.y + f.height + 4.5 - t.y,
    })
  }
  const px = await pixelsAt(table(page), points)
  return { back: px.slice(0, 3), spine: px.slice(3, 5), front: px.slice(5, 8) }
}

test('CV08: the front lit by the carried photo, 3 px --yellow 3 px away, front only; the sentence; a click drops it as the cover’s photo', async ({
  page,
}) => {
  await open(page, 'Photo carried to the front')
  await expect(carried(page)).toBeVisible()
  await expectFrontTarget(page)
  await expect(status(page)).toHaveText(OVER_FRONT)

  // paint: yellow around the front on its three free edges; none around the back or the spine
  const paint = await edgePaint(page)
  for (const px of paint.front)
    expect(gap(px, YELLOW_RGB)).toBeLessThanOrEqual(8)
  for (const px of [...paint.back, ...paint.spine])
    expect(gap(px, YELLOW_RGB)).toBeGreaterThan(60)

  // the photo's paint on the front before the drop, away from the carried photo in the middle
  const f = await rect(face(page, 'front'))
  const probe = {
    x: Math.round(f.width * 0.12),
    y: Math.round(f.height * 0.85),
  }
  const [before] = await pixelsAt(face(page, 'front'), [probe])
  const oldSrc = await img(page).getAttribute('src')

  await page.mouse.click(f.x + f.width / 2, f.y + f.height / 2)
  await expect(carried(page)).toHaveCount(0)
  await expect(img(page)).toHaveAttribute('src', CARRIED_SRC)
  await expect(lit(page)).toHaveCount(0)
  expect(await style(face(page, 'front'), 'outline-style')).toBe('none')
  // the status line leaves over 240 ms
  await expect(status(page)).toHaveCount(0)

  // paint: the dropped photo shows on the front
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.pk-coverset img')].map((i) =>
        (i as HTMLImageElement).decode().catch(() => undefined),
      ),
    ),
  )
  const [after] = await pixelsAt(face(page, 'front'), [probe])
  const diff = (before ?? []).reduce(
    (s, v, i) => s + Math.abs(v - (after?.[i] ?? 0)),
    0,
  )
  expect(diff).toBeGreaterThan(60)
  expect(oldSrc).not.toBe(CARRIED_SRC)

  // one step of the top bar's Undo puts the old photo back
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(img(page)).toHaveAttribute('src', oldSrc ?? '')
})

test('a real drag from the tray: the back and the spine take nothing; the front lights and the drop sets the photo', async ({
  page,
}) => {
  await open(page, 'Cover')
  await carryTile(page, centre(await rect(face(page, 'back'))))
  await expect(status(page)).toHaveText(OVER_FRONT)
  await expect(lit(page)).toHaveCount(0)
  const spine = centre(await rect(face(page, 'spine')))
  await page.mouse.move(spine.x, spine.y, { steps: 4 })
  await expect(lit(page)).toHaveCount(0)
  const front = centre(await rect(face(page, 'front')))
  await page.mouse.move(front.x, front.y, { steps: 4 })
  await expectFrontTarget(page)
  await expect(status(page)).toHaveText(OVER_FRONT)
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)
  await expect(img(page)).toHaveAttribute('src', CARRIED_SRC)
  await expect(status(page)).toHaveCount(0)
})

test('rd-cover-2: on the near-black book the front’s carry outline is the Spec’s, 3 px --yellow 3 px away', async ({
  page,
}) => {
  await open(page, 'Cover')
  await pick(page, 'Colour', NEAR_BLACK)
  await expect(face(page, 'spine')).toHaveCSS(
    'background-color',
    'rgb(29, 29, 31)',
  )
  await carryTile(page, centre(await rect(face(page, 'front'))))
  await expectFrontTarget(page)
  await expect(status(page)).toHaveText(OVER_FRONT)
  const paint = await edgePaint(page)
  for (const px of paint.front)
    expect(gap(px, YELLOW_RGB)).toBeLessThanOrEqual(8)
  await page.mouse.up()
  await expect(img(page)).toHaveAttribute('src', CARRIED_SRC)
})

test('Type only: no outline, its sentence; the photo goes back to the tray in 240 ms; the cover’s photo is kept', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Cover')
  const oldSrc = await img(page).getAttribute('src')
  await pick(page, 'Design', 'Type only')
  await expect(img(page)).toHaveCount(0)
  await carryTile(page, centre(await rect(face(page, 'front'))))
  await expect(status(page)).toHaveText(TYPE_ONLY)
  await expect(lit(page)).toHaveCount(0)
  expect(await style(face(page, 'front'), 'outline-style')).toBe('none')
  const paint = await edgePaint(page)
  for (const px of paint.front) expect(gap(px, YELLOW_RGB)).toBeGreaterThan(60)

  // the way back's own animation: 240 ms, to the tray tile
  type Watched = Window & { back?: Promise<number> }
  await page.evaluate(() => {
    ;(window as Watched).back = new Promise<number>((resolve) => {
      new MutationObserver((_, mo) => {
        const now = document.querySelector('.pk-carried[data-back]')
        const a = now?.getAnimations()[0]
        if (!a) return
        mo.disconnect()
        resolve(Number(a.effect?.getComputedTiming().duration ?? -1))
      }).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
      })
    })
  })
  await page.mouse.up()
  const duration = await page.evaluate(
    () => (window as Watched).back ?? Promise.reject(new Error('no watch')),
  )
  expect(duration).toBe(240)
  await expect(carried(page)).toHaveCount(0)
  await expect(img(page)).toHaveCount(0)

  // another design shows the cover's photo again: the drop changed nothing
  await pick(page, 'Design', 'Photo all over')
  await expect(img(page)).toHaveAttribute('src', oldSrc ?? '')
})

test('CV08 paint: the yellow band is 3 px wide and starts 3 px outside the front (646.7 × 485 at 110 pages)', async ({
  page,
}) => {
  await open(page, 'Photo carried to the front')
  await expectFrontTarget(page)
  const f = await rect(face(page, 'front'))
  // the face itself: rd-cover 4.1 at 110 pages (the 30 mm spine takes its share of the table)
  near(f.width, 646.7)
  near(f.height, 485)
  const t = await rect(table(page))
  const y = f.y + f.height / 2 - t.y
  const right = f.x + f.width - t.x
  // 1.5 px out: the gap; 3.5 and 5.5 px out: the band; 7.5 px out: the table again (both sides)
  const px = await pixelsAt(
    table(page),
    [1.5, 3.5, 5.5, 7.5].flatMap((d) => [
      { x: f.x - t.x - d, y },
      { x: right + d, y },
    ]),
  )
  const yellow = px.map((p) => gap(p, YELLOW_RGB) <= 8)
  expect(yellow).toEqual([false, false, true, true, true, true, false, false])
})
