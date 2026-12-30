import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { photoOf, photoSrc, sampleOf } from '../uikit/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'
import { drawnTile } from './fixtures/trayStrip'

// The new kit's photos in the pointer's hand (redesign stage rd-book, item B5): Designer spec `rd-book` 3 (`Carried`:
// width clamp(110, source, 168), −2°, radius 2, the lifted shadow; the fan 8 / 7 px 5°, 16 / 14 px 10°; the count
// 22 tall, 10 px out; the frame target: 3 px yellow 2 px away, its photo 1.04 in 240 ms on the spring), 4.3, 6 (B5)
// and the hand-off 4.3; scenarios DP03, DP06 on `#/full/drag-place-replace`. Real pointer and keys; sizes ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/'
const YELLOW = 'rgb(255, 212, 0)'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
const FROM_TRAY =
  'Drop on a photo to take its place, or on the white of a page to add it'
const FROM_FRAME =
  'Drop on another photo to swap them, or on the tray to take it out'
const IN_HAND =
  '3 photos in hand. Drop on a frame, a spread, or between two spreads'

/** Pages 7–8 on the table at 1440 × 900: the paper 1384 wide at (28, 133); the spread is 560 × 210 mm. */
const PAPER = { x: 28, y: 133, width: 1384 }
const MM = PAPER.width / 560
const frameBox = (x: number, y: number, w: number, h: number) => ({
  x: PAPER.x + x * MM,
  y: PAPER.y + y * MM,
  width: w * MM,
  height: h * MM,
})
/** kit.js `F.hero` and `F.tall`. */
const HERO = frameBox(100, 18, 159, 84.5)
const TALL = frameBox(424, 18, 118, 174)
const centre = (b: {
  x: number
  y: number
  width: number
  height: number
}) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})

/** Tray tiles by what they show (the Thailand book: 05 the hero of pages 7–8; 88, 89, 90 the tray's three
 *  unplaced; on the R2 `Hero + grid` 7–8, 88 and 89 fill its small frames and 90 is the one left). */
const TILE = {
  '05': photoOf('05').alt,
  '88': photoOf('88').alt,
  '89': photoOf('89').alt,
  '90': photoOf('90').alt,
} as const
/** 90 is upright (2880 × 3840): the carried photo keeps its own ratio. */
const RATIO_90 = 2880 / 3840

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/drag-place-replace?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** The layout box (before any transform): left, top, width, height in window px. */
const layout = (loc: Locator) =>
  loc.evaluate((el: HTMLElement) => {
    const s = getComputedStyle(el)
    return {
      left: parseFloat(s.left),
      top: parseFloat(s.top),
      width: el.offsetWidth,
      height: el.offsetHeight,
    }
  })

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const spread = (page: Page, pages = 'Pages 7–8') =>
  page.getByRole('group', { name: pages })
const slot = (page: Page, i: number, pages?: string) =>
  spread(page, pages).locator(`.pk-slot[data-slot="${String(i)}"]`)
const carried = (page: Page) => page.locator('.pk-carried')
const status = (page: Page) => page.locator('.pk-table-status')
const strip = (page: Page) => page.locator('.pk-tray-strip')
const tile = (page: Page, id: keyof typeof TILE) =>
  page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name: TILE[id], exact: true })
/** The frame's own picture: on a swap the picture drawn before lies under it (`.pk-pic-under`) until it has drawn. */
const pictureIn = (page: Page, i: number, pages?: string) =>
  slot(page, i, pages).locator('img.pk-pic:not(.pk-pic-under)')
const srcIn = (page: Page, i: number, pages?: string) =>
  pictureIn(page, i, pages).getAttribute('src')
/** Frame `i` shows `src`, and once the swap settles it holds that one picture alone. */
const expectPhoto = async (
  page: Page,
  i: number,
  src: string | null,
  pages?: string,
) => {
  await expect(pictureIn(page, i, pages)).toHaveAttribute('src', src ?? '')
  await expect(slot(page, i, pages).locator('img')).toHaveCount(1)
}

/** `rotate(a)` and `translate(x, y) rotate(a)` as getComputedStyle prints them. */
const matrix = (deg: number, x = 0, y = 0) => {
  const r = (deg * Math.PI) / 180
  return [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), x, y]
}
const numbers = (s: string) => (s.match(/-?[\d.e-]+/g) ?? []).map(Number)
async function expectMatrix(loc: Locator, want: number[]) {
  const got = numbers(await css(loc, 'transform'))
  expect(got).toHaveLength(6)
  for (const [i, v] of want.entries())
    expect(
      Math.abs((got[i] ?? NaN) - v),
      `transform[${String(i)}]`,
    ).toBeLessThanOrEqual(1e-4)
}

/** The frame under the pointer: 3 px of yellow 2 px away, its photo 1.04 in 240 ms on the spring. */
async function expectTarget(page: Page, i: number) {
  const s = slot(page, i)
  await expect(s).toHaveAttribute('data-target', '')
  expect(await css(s, 'outline-style')).toBe('solid')
  expect(await css(s, 'outline-width')).toBe('3px')
  expect(await css(s, 'outline-color')).toBe(YELLOW)
  expect(await css(s, 'outline-offset')).toBe('2px')
  // the photo, or the crop's box that holds it
  const img = s.locator(':scope > *')
  expect(await css(img, 'transition-duration')).toBe('0.24s')
  expect(await css(img, 'transition-timing-function')).toBe(
    'linear(0 0%, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1 100%)',
  )
  await expect.poll(() => css(img, 'scale')).toBe('1.04')
}

/** A tile pressed and carried `to` in real steps (the first 3 px are still a press). */
async function carryTile(
  page: Page,
  id: keyof typeof TILE,
  to: { x: number; y: number },
) {
  const t = tile(page, id)
  await t.scrollIntoViewIfNeeded()
  const c = centre(await resting(t))
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x, c.y - 3)
  await expect(carried(page)).toHaveCount(0)
  await page.mouse.move(c.x, c.y - 12, { steps: 2 })
  await expect(carried(page)).toHaveCount(1)
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

test.describe('drag-place-replace: carrying', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('DP03 Photo carried to a frame: the box, turn and shadow; the tile at 20 %; the frame lit; the status line; no bar', async ({
    page,
  }) => {
    await open(page, 'Photo carried to a frame')
    const c = carried(page)
    await expect(c).toBeVisible()
    // the upright tile is narrower than 110 at 1.5: the carried photo is 110 wide at its own 3 : 4
    const at = { x: TALL.x + TALL.width * 0.36, y: TALL.y + TALL.height * 0.6 }
    const b = await layout(c)
    near(b.width, 110, 'width')
    near(b.height, 110 / RATIO_90, 'height')
    near(b.left + b.width / 2, at.x, 'centre x')
    near(b.top + b.height / 2, at.y, 'centre y')
    await expectMatrix(c, matrix(-2))
    expect(await css(c, 'pointer-events')).toBe('none')
    const img = c.locator('img')
    await expect(img).toHaveCount(1)
    await expect(img).toHaveAttribute('src', photoSrc('90', 160))
    expect(await css(img, 'border-radius')).toBe('2px')
    expect(await css(img, 'box-shadow')).toBe(LIFTED)
    expect(await css(img, 'object-fit')).toBe('cover')
    await expect(c.locator('.pk-carried-n')).toHaveCount(0)

    await expect.poll(() => css(tile(page, '90'), 'opacity')).toBe('0.2')
    expect(await css(tile(page, '90'), 'outline-style')).toBe('none')
    await expectTarget(page, 3)
    await expect(status(page)).toHaveText(FROM_TRAY)
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    await expect(page.getByRole('toolbar', { name: 'Photo' })).toHaveCount(0)

    // by paint, once: the yellow 3.5 px left of the tall frame, the carried photo over the frame
    const paper = page.locator('.pk-ontable-paper')
    const [ring = [], photo = []] = await pixelsAt(paper, [
      { x: TALL.x - PAPER.x - 3.5, y: TALL.y - PAPER.y + TALL.height * 0.2 },
      { x: at.x - PAPER.x, y: at.y - PAPER.y },
    ])
    expect(ring.slice(0, 3)).toEqual([255, 212, 0])
    // the carried photo is painted over the frame: once it is gone the same point shows the frame's own photo
    await page.keyboard.press('Escape')
    await expect(carried(page)).toHaveCount(0)
    const [bare = []] = await pixelsAt(paper, [
      { x: at.x - PAPER.x, y: at.y - PAPER.y },
    ])
    expect(photo).toHaveLength(4)
    expect(photo).not.toEqual(bare)
  })

  test('DP03: a click drops it, the photo takes the frame and the one there goes back to the tray; one Undo', async ({
    page,
  }) => {
    await open(page, 'Photo carried to a frame')
    await expect(carried(page)).toBeVisible()
    const tall = await srcIn(page, 3)
    await expect(page.locator('.pk-tray-l1')).toContainText('90 of 91 placed')
    await page.mouse.click(centre(TALL).x, centre(TALL).y)
    await expect(carried(page)).toHaveCount(0)
    await expectPhoto(page, 3, photoSrc('90', 1600))
    await expect(slot(page, 3)).not.toHaveAttribute('data-target', '')
    // the strip draws the tiles near its view (perf-thumb-warm-slice): 90 among the placed, scrolled to
    await drawnTile(strip(page), '90')
    await expect(tile(page, '90')).toHaveAttribute('data-placed', '')
    await expect.poll(() => css(tile(page, '90'), 'opacity')).toBe('0.38')
    // the photo that was there is unplaced now; the count holds
    await expect(page.locator('.pk-tray-l1')).toContainText('90 of 91 placed')
    // nothing is selected after a drop
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expectPhoto(page, 3, tall)
    await drawnTile(strip(page), '90')
    await expect(tile(page, '90')).not.toHaveAttribute('data-placed', '')
  })

  test('DP03: Esc puts it back in 240 ms and nothing changes', async ({
    page,
  }) => {
    await open(page, 'Photo carried to a frame')
    await expect(carried(page)).toBeVisible()
    const tall = await srcIn(page, 3)
    const t = await resting(tile(page, '90'))
    // the 240 ms is pinned on the way back's animation itself (document timeline), and the
    // frames between the key and its start, and between its end and the photo gone, are counted:
    // wall-clock key → removal stretches on a loaded runner, the animation's own time does not.
    // The watchers are in place before the key: an evaluate left running and a key press travel
    // separate channels, and the key can land first (keyFrame −1, the start counted from the
    // watchers: 14 "frames" in CI on #851 and #861)
    interface Timing {
      keyFrame: number
      duration: number
      to: string
      lead: number
      ms: number
      startFrames: number
      goneFrames: number
    }
    type Watched = Window & { carryBack?: Promise<Timing> }
    await page.evaluate(() => {
      ;(window as Watched).carryBack = new Promise<Timing>((resolve) => {
        let frame = 0
        let ticking = true
        const tick = () => {
          frame += 1
          if (ticking) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        let t0 = -1
        let keyFrame = -1
        let duration = -1
        let to = ''
        let start = -1
        let startFrame = -1
        let end = -1
        let endFrame = -1
        window.addEventListener(
          'keydown',
          (e) => {
            if (e.key !== 'Escape') return
            t0 = e.timeStamp
            keyFrame = frame
          },
          { capture: true, once: true },
        )
        new MutationObserver((_, mo) => {
          const now = document.querySelector('.pk-carried')
          if (now && duration < 0 && now.hasAttribute('data-back')) {
            const a = now.getAnimations()[0]
            duration = Number(a?.effect?.getComputedTiming().duration ?? -1)
            const kf = (a?.effect as KeyframeEffect | undefined)
              ?.getKeyframes()
              .at(-1)
            to = `${String(kf?.left)} ${String(kf?.top)} ${String(kf?.width)}`
            void a?.ready.then((r) => {
              start = Number(r.startTime ?? -1)
              startFrame = frame
            })
            void a?.finished.then(() => {
              end = Number(document.timeline.currentTime ?? -1)
              endFrame = frame
            })
          }
          if (!now) {
            mo.disconnect()
            ticking = false
            resolve({
              keyFrame,
              duration,
              to,
              lead: start - t0,
              ms: end - start,
              startFrames: startFrame - keyFrame,
              goneFrames: frame - endFrame,
            })
          }
        }).observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
        })
      })
    })
    await page.keyboard.press('Escape')
    const timing = await page.evaluate(
      () =>
        (window as Watched).carryBack ?? Promise.reject(new Error('no watch')),
    )
    // the key was seen by the watchers, so the frames below count from it
    expect(timing.keyFrame).toBeGreaterThanOrEqual(0)
    expect(timing.duration).toBe(240)
    // it ran its 240 ms on the timeline: from its start to its end
    expect(timing.ms).toBeGreaterThanOrEqual(235)
    // it starts after the key, within a frame or two of it
    expect(timing.lead).toBeGreaterThanOrEqual(0)
    expect(timing.startFrames).toBeLessThanOrEqual(2)
    // and the photo is gone within two frames of its end
    expect(timing.goneFrames).toBeGreaterThanOrEqual(0)
    expect(timing.goneFrames).toBeLessThanOrEqual(2)
    // it flew onto the tile's box
    const [l = 0, tp = 0, w = 0] = timing.to
      .split(' ')
      .map((v) => parseFloat(v))
    near(l, t.x, 'back left')
    near(tp, t.y, 'back top')
    near(w, t.width, 'back width')
    // what is left once the way back and the tile's return have run: DOM state, not a wall-clock wait
    await animationsSettled(tile(page, '90'))
    await expectPhoto(page, 3, tall)
    await expect(slot(page, 3)).not.toHaveAttribute('data-target', '')
    await expect.poll(() => css(tile(page, '90'), 'opacity')).toBe('1')
    await expect(status(page)).toHaveCount(0)
  })

  test('a tile carried by the pointer: 4 px before it lifts; the frame lit under the pointer; dropped on nothing it goes back', async ({
    page,
  }) => {
    await open(page, 'Photos placed')
    const hero = await srcIn(page, 0)
    await carryTile(page, '90', centre(HERO))
    await expectTarget(page, 0)
    await expect(status(page)).toHaveText(FROM_TRAY)
    // centred on the pointer
    const b = await layout(carried(page))
    near(b.left + b.width / 2, centre(HERO).x, 'centre x')
    near(b.top + b.height / 2, centre(HERO).y, 'centre y')
    // off the frame: nothing lit; let go on the table's bare wood: back, nothing changes
    await page.mouse.move(14, PAPER.y + 200, { steps: 4 })
    await expect(slot(page, 0)).not.toHaveAttribute('data-target', '')
    await page.mouse.up()
    await expect(carried(page)).toHaveAttribute('data-back', '')
    await expect(carried(page)).toHaveCount(0)
    await expectPhoto(page, 0, hero)
    await expect(tile(page, '90')).not.toHaveAttribute('data-placed', '')

    // carried again and dropped on the hero: replaced
    await carryTile(page, '90', centre(HERO))
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expectPhoto(page, 0, photoSrc('90', 1600))
    await expect(tile(page, '05')).not.toHaveAttribute('data-placed', '')
  })

  test('three tiles picked: the fan and the count; the first takes the frame, the next the empty frame, the toast counts', async ({
    page,
  }) => {
    await open(page, 'Empty frames')
    await tile(page, '88').click()
    await tile(page, '89').click({ modifiers: ['ControlOrMeta'] })
    await tile(page, '90').click({ modifiers: ['ControlOrMeta'] })
    await expect(page.locator('.pk-tray-picked')).toHaveText('3 selected')
    // pages 7–8 after Remove on page 8 (rd-demo-book R2): 05's frame takes the first, page 8's empty frame the next
    const to = centre(await resting(slot(page, 0)))
    await carryTile(page, '89', to)
    const c = carried(page)
    const imgs = c.locator('img')
    await expect(imgs).toHaveCount(3)
    // the pressed tile on top (last in paint order), the two behind fanned out
    await expect(imgs.nth(2)).toHaveAttribute('src', photoSrc('89', 160))
    await expect(imgs.nth(1)).toHaveAttribute('data-n', '1')
    await expect(imgs.nth(0)).toHaveAttribute('data-n', '2')
    await expectMatrix(imgs.nth(1), matrix(5, 8, 7))
    await expectMatrix(imgs.nth(0), matrix(10, 16, 14))
    const b = await layout(c)
    const n = c.locator('.pk-carried-n')
    await expect(n).toHaveText('3')
    const nb = await n.evaluate((el: HTMLElement) => ({
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
    }))
    near(nb.height, 22, 'count height')
    near(nb.width, 22, 'count width')
    near(nb.top, -10, 'count top')
    near(nb.left + nb.width, b.width + 10, 'count right')
    expect(await css(n, 'background-color')).toBe('rgb(18, 19, 17)')
    expect(await css(n, 'color')).toBe('rgb(244, 245, 241)')
    expect(await css(n, 'font-size')).toBe('12px')
    expect(await css(n, 'font-weight')).toBe('600')
    expect(await css(n, 'border-radius')).toBe('7px')
    expect(await css(n, 'padding-left')).toBe('6px')
    // all three tiles at 20 %
    for (const id of ['88', '89', '90'] as const)
      await expect.poll(() => css(tile(page, id), 'opacity')).toBe('0.2')
    await expect(status(page)).toHaveText(IN_HAND)
    await expect(status(page).locator('b')).toHaveText('3 photos')

    await page.mouse.up()
    await expect(c).toHaveCount(0)
    await expectPhoto(page, 0, photoSrc('89', 1600))
    await expectPhoto(page, 1, photoSrc('88', 1600))
    await expect(tile(page, '90')).not.toHaveAttribute('data-placed', '')
    await expect(tile(page, '05')).not.toHaveAttribute('data-placed', '')
    await expect(
      page.locator('.pk-toast', {
        hasText: '2 of 3 photos added. The rest stay in the tray',
      }),
    ).toBeVisible()
  })

  test('DP06 Photo taken from a frame: its frame at 32 %, another lit, the status line; a click swaps the two', async ({
    page,
  }) => {
    await open(page, 'Photo taken from a frame')
    const c = carried(page)
    await expect(c).toBeVisible()
    // the hero is 393 wide: the carried photo is 168
    const b = await layout(c)
    near(b.width, 168, 'width')
    near(b.left + b.width / 2, centre(TALL).x, 'centre x')
    await expect(slot(page, 0)).toHaveAttribute('data-source', '')
    expect(await css(slot(page, 0), 'opacity')).toBe('0.32')
    await expectTarget(page, 3)
    await expect(status(page)).toHaveText(FROM_FRAME)
    const [hero, tall] = [await srcIn(page, 0), await srcIn(page, 3)]
    // the same photo: the paper draws its full-size file, the hand its tile (rd-demo M229)
    const drawn = sampleOf(hero ?? '')
    expect(drawn?.width).toBe(1600)
    await expect(c.locator('img')).toHaveAttribute(
      'src',
      photoSrc(drawn?.id ?? '', 160),
    )
    await page.mouse.click(centre(TALL).x, centre(TALL).y)
    await expect(c).toHaveCount(0)
    await expectPhoto(page, 0, tall)
    await expectPhoto(page, 3, hero)
    await expect(slot(page, 0)).not.toHaveAttribute('data-source', '')
    expect(await css(slot(page, 0), 'opacity')).toBe('1')
    await page.keyboard.press('Control+z')
    await expectPhoto(page, 0, hero)
    await expectPhoto(page, 3, tall)
  })

  test('DP06: onto the tray the frame is left empty and the photo unplaced', async ({
    page,
  }) => {
    await open(page, 'Photo taken from a frame')
    await expect(carried(page)).toBeVisible()
    const tray = await resting(page.locator('.pk-frame-tray'))
    await expect(tile(page, '05')).toHaveAttribute('data-placed', '')
    await page.mouse.move(tray.x + tray.width / 2, tray.y + 6, { steps: 4 })
    await expect(slot(page, 3)).not.toHaveAttribute('data-target', '')
    await page.mouse.down()
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expect(slot(page, 0)).toHaveAttribute('data-kind', 'empty')
    await expect(tile(page, '05')).not.toHaveAttribute('data-placed', '')
  })

  test('a frame photo dragged: the selected photo and its bar are away meanwhile; a drop swaps', async ({
    page,
  }) => {
    await open(page, 'Photos placed')
    await page.mouse.click(centre(HERO).x, centre(HERO).y)
    await expect(page.getByRole('toolbar', { name: 'Photo' })).toBeVisible()
    const [hero, tall] = [await srcIn(page, 0), await srcIn(page, 3)]
    const from = centre(TALL)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 3, from.y)
    await expect(carried(page)).toHaveCount(0)
    await page.mouse.move(from.x - 40, from.y, { steps: 2 })
    await expect(carried(page)).toBeVisible()
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    await expect(page.getByRole('toolbar', { name: 'Photo' })).toHaveCount(0)
    await expect(status(page)).toHaveText(FROM_FRAME)
    await expect(slot(page, 3)).toHaveAttribute('data-source', '')
    await page.mouse.move(centre(HERO).x, centre(HERO).y, { steps: 8 })
    await expectTarget(page, 0)
    await page.mouse.up()
    await expect(carried(page)).toHaveCount(0)
    await expectPhoto(page, 0, tall)
    await expectPhoto(page, 3, hero)
    // the click that ended the carry selects nothing
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    // the status line leaves over 240 ms
    await expect(status(page)).toHaveCount(0)
  })
})
