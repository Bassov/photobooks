import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The locked and the turned frame in Design in the new kit (redesign stage rd-design, item D6): Designer spec
// `rd-design` 3 (`LockMark`), 4.1 (Locked, Turned), 5 (FH05, FH06), 6 (D6); addendum `rd-design-1` 7 and its D6 line
// (no turn place beside a locked corner, the angle with no transition); addendum `rd-masters-1` 4.3, 5 (FH18, FH19)
// and its D6 line (the lock outside on a short side). Numbers are the Studio's `05d`, `37` 1.4 and `53` row 2 at
// 1440 × 900, ≤ 0.5 px; colours and transforms exact.

const NEXT = '/uikit/'
const SLUG = 'frame-selection-handles'
/** The paper's top left corner at Fit and px a mm (1056 / 560). */
const PAPER = { x: 42.03, y: 222.96 }
const PX_MM = 1056 / 560
/** The hero on page 7 (FH01, FH05): 05, the whole page (0, 0, 280 × 210 mm). */
const HERO = { x: PAPER.x, y: PAPER.y, width: 280 * PX_MM, height: 210 * PX_MM }
/** FH17's photo, 40 × 16 mm at X 18, Y 18 mm of the spread (FH18, FH19). */
const SHORT = { x: 75.94, y: 256.94, width: 75.43, height: 30.17 }
const INK: readonly number[] = [18, 19, 17]
const TURN_4 = 'matrix(0.997564, 0.0697565, -0.0697565, 0.997564, 0, 0)'
const TURN_8 = 'matrix(0.990268, 0.139173, -0.139173, 0.990268, 0, 0)'
/** The 2 px ink line in screen pixels: 2 / 0.8627 under the camera at Fit (1056 / 1224). */
const LINE_2PX = 'rgb(18, 19, 17) 0px 0px 0px 2.31818px'
const SENTENCE = 'This frame is locked. Ctrl L unlocks it'

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof Box] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof Box])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** The box `b` turned by `deg` about its middle: the box around it on the screen. */
function turnedBox(b: Box, deg: number): Box {
  const r = (deg * Math.PI) / 180
  const w = b.width * Math.cos(r) + b.height * Math.sin(r)
  const h = b.width * Math.sin(r) + b.height * Math.cos(r)
  return {
    x: b.x + (b.width - w) / 2,
    y: b.y + (b.height - h) / 2,
    width: w,
    height: h,
  }
}

const table = (page: Page) => page.locator('.pk-design-table')
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const handles = (page: Page) => page.locator('.pk-handle')
const lock = (page: Page) => page.locator('.pk-lockmark')
const status = (page: Page) => page.locator('.pk-table-status')
/** The turned box of a frame (photo, line, handles, lock each stand in one). */
const turned = (page: Page, id: string) =>
  page.locator(`.pk-design-turned[data-turned="${id}"]`)

/** The frame's box, still where it was. */
async function expectStays(page: Page, id: string, b: Box) {
  await expectBox(frame(page, id), b)
  await expect(frame(page, id)).toHaveCount(1)
}

test.describe('FH05 Locked', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the hero locked and selected: its 2 px line, no handles, the lock 6 px inside its top right corner, the sentence', async ({
    page,
  }) => {
    await open(page, 'Locked')
    await expectBox(frame(page, 'hero'), HERO)
    await expect(frame(page, 'hero')).toHaveAttribute('data-locked', '')
    await expectBox(selectedLine(page), HERO)
    await expect(selectedLine(page)).toHaveCSS('box-shadow', LINE_2PX)
    await expect(handles(page)).toHaveCount(0)
    await expect(page.locator('[data-hit]')).toHaveCount(0)

    // rd-design 3, 6 D6: 20 × 20 at right − 26, top + 6; radius 6, ink, the 12 px lock in `--on-ink`, stroke 1.6
    const mark = lock(page)
    await expect(mark).toHaveCount(1)
    await expect(mark).toHaveAttribute('data-at', 'in')
    await expectBox(mark, {
      x: HERO.x + HERO.width - 26,
      y: HERO.y + 6,
      width: 20,
      height: 20,
    })
    // radius 6 screen px: 6 / 0.8627 under the camera at Fit
    await expect(mark).toHaveCSS('border-radius', '6.95455px')
    await expect(mark).toHaveCSS('background-color', 'rgb(18, 19, 17)')
    const glyph = mark.locator('svg[data-icon="lock"]')
    await expectBox(glyph, { width: 12, height: 12 })
    await expect(glyph).toHaveCSS('stroke', 'rgb(244, 245, 241)')
    await expect(glyph).toHaveCSS('stroke-width', '1.6px')
    await expect(mark).toHaveCSS('pointer-events', 'none')

    // painted: ink on both sides of the glyph, inside the square
    const t = await box(table(page))
    const m = await box(mark)
    const px = await pixelsAt(table(page), [
      { x: m.x - t.x + 2.5, y: m.y - t.y + 10 },
      { x: m.x - t.x + 17.5, y: m.y - t.y + 10 },
    ])
    for (const p of px) expect(p.slice(0, 3)).toEqual(INK)

    // `05d`: the sentence on the status line, `Ctrl L` in 600 ink
    await expect(status(page)).toHaveText(SENTENCE)
    const key = status(page).locator('b')
    await expect(key).toHaveText('Ctrl L')
    await expect(key).toHaveCSS('font-weight', '600')
    await expect(key).toHaveCSS('color', 'rgb(18, 19, 17)')
  })

  test('11 px out of a locked corner there is no turn place; a drag from there leaves the frame and its angle', async ({
    page,
  }) => {
    await open(page, 'Locked')
    const corners = [
      { x: HERO.x + HERO.width + 11, y: HERO.y - 11 },
      { x: HERO.x - 11, y: HERO.y - 11 },
      { x: HERO.x + HERO.width + 11, y: HERO.y + HERO.height + 11 },
      { x: HERO.x - 11, y: HERO.y + HERO.height + 11 },
    ]
    for (const c of corners) {
      await page.mouse.move(c.x, c.y)
      await expect(page.locator('[data-turn]')).toHaveCount(0)
    }
    const c = { x: HERO.x + HERO.width + 11, y: HERO.y - 11 }
    await page.mouse.move(c.x, c.y)
    await page.mouse.down()
    await page.mouse.move(c.x + 20, c.y + 30, { steps: 4 })
    await page.mouse.up()
    await expectStays(page, 'hero', HERO)
    await expect(turned(page, 'hero')).toHaveCount(0)
    await expect(frame(page, 'hero')).toHaveCSS('transform', 'none')
  })

  test('a drag, the arrows and Del leave X, Y and the frame, and the sentence stands 2.5 s', async ({
    page,
  }) => {
    await open(page, 'Locked')
    const mid = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }

    // the scenario's sentence is a still: the first press takes it away
    await page.mouse.click(mid.x, mid.y)
    await expect(status(page)).toHaveCount(0)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')

    // a drag past 3 px: nothing moves, the sentence comes
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    await page.mouse.move(mid.x + 60, mid.y + 40, { steps: 6 })
    await expectStays(page, 'hero', HERO)
    await expectBox(selectedLine(page), HERO)
    await page.mouse.up()
    await expect(status(page)).toHaveText(SENTENCE)
    await expectStays(page, 'hero', HERO)

    for (const k of [
      'ArrowRight',
      'ArrowDown',
      'Shift+ArrowLeft',
      'Shift+ArrowUp',
    ]) {
      await page.keyboard.press(k)
      await expectStays(page, 'hero', HERO)
    }
    for (const k of ['Delete', 'Backspace']) {
      await page.keyboard.press(k)
      await expectStays(page, 'hero', HERO)
    }
    await expect(status(page)).toHaveText(SENTENCE)

    // 2.5 s from the last key the line starts to leave (rd-frame's fade), then it is gone
    await page.evaluate(() => {
      const w = window as unknown as {
        lockNote?: { pressed: number; out?: number }
      }
      w.lockNote = { pressed: 0 }
      const note = w.lockNote
      window.addEventListener(
        'keydown',
        () => (note.pressed = performance.now()),
        { capture: true, once: true },
      )
      new MutationObserver((_, obs) => {
        if (
          note.out === undefined &&
          document.querySelector('.pk-table-status.is-out')
        ) {
          note.out = performance.now()
          obs.disconnect()
        }
      }).observe(document.body, {
        subtree: true,
        attributes: true,
        childList: true,
      })
    })
    await page.keyboard.press('ArrowRight')
    await expect(status(page)).toHaveText(SENTENCE)
    const stood = () =>
      page.evaluate(() => {
        const n = (
          window as unknown as { lockNote: { pressed: number; out?: number } }
        ).lockNote
        return n.out === undefined ? -1 : n.out - n.pressed
      })
    await expect.poll(stood, { timeout: 5000 }).toBeGreaterThan(0)
    const ms = await stood()
    expect(ms).toBeGreaterThanOrEqual(2450)
    expect(ms).toBeLessThan(2900)
    await expect(status(page)).toHaveCount(0)
    await expectStays(page, 'hero', HERO)
  })

  test('Ctrl L unlocks the selection and locks it again', async ({ page }) => {
    await open(page, 'Locked')
    await table(page).focus()
    await page.keyboard.press('Control+l')
    await expect(frame(page, 'hero')).not.toHaveAttribute('data-locked', '')
    await expect(lock(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(8)
    // unlocked, an arrow moves it 1 mm
    await page.keyboard.press('ArrowRight')
    await expectBox(frame(page, 'hero'), { ...HERO, x: HERO.x + 1056 / 560 })
    await page.keyboard.press('ArrowLeft')
    await expectBox(frame(page, 'hero'), HERO)

    await page.keyboard.press('Control+l')
    await expect(frame(page, 'hero')).toHaveAttribute('data-locked', '')
    await expect(handles(page)).toHaveCount(0)
    await expectBox(lock(page), {
      x: HERO.x + HERO.width - 26,
      y: HERO.y + 6,
      width: 20,
      height: 20,
    })
  })
})

test('Ctrl L locks a frame; the lock shows while selected or under the pointer, never at rest', async ({
  page,
}) => {
  await open(page, 'Frame selected')
  await expect(handles(page)).toHaveCount(8)
  await table(page).focus()
  await page.keyboard.press('Control+l')
  await expect(handles(page)).toHaveCount(0)
  await expectBox(lock(page), {
    x: HERO.x + HERO.width - 26,
    y: HERO.y + 6,
    width: 20,
    height: 20,
  })

  await page.keyboard.press('Escape')
  await expect(frame(page, 'hero')).not.toHaveAttribute('data-selected', '')
  await page.mouse.move(1300, 160)
  await expect(lock(page)).toHaveCount(0)
  await page.mouse.move(HERO.x + HERO.width / 2, HERO.y + HERO.height / 2)
  await expect(
    page.locator('.pk-frame-outline[data-state="hover"]'),
  ).toHaveCount(1)
  await expectBox(lock(page), {
    x: HERO.x + HERO.width - 26,
    y: HERO.y + 6,
    width: 20,
    height: 20,
  })
  await page.mouse.move(1300, 160)
  await expect(lock(page)).toHaveCount(0)
})

test.describe('FH06 Turned 4°', () => {
  test('Angle 4: photo, line, handles and the frame turned by the same matrix, no transition; nothing else moves', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const s1 = await box(frame(page, 's1'))
    await expect(frame(page, 's1')).toHaveCSS('transform', 'none')

    await open(page, 'Turned 4°')
    await expect(frame(page, 's1')).toHaveAttribute('data-selected', '')
    // the photo's box, the line's box and the handles' box each turn about the frame's middle
    const boxes = turned(page, 's1')
    await expect(boxes).toHaveCount(3)
    for (const b of await boxes.all()) {
      await expect(b).toHaveCSS('transform', TURN_4)
      await expect(b).toHaveCSS('transition-duration', '0s')
    }
    await expect(frame(page, 's1')).toHaveCSS('transform', TURN_4)
    await expect(frame(page, 's1')).toHaveCSS('transition-duration', '0s')

    const around = turnedBox(s1, 4)
    const photo = page.locator(
      '.pk-design-paper .pk-design-turned[data-turned="s1"] > .pk-slot',
    )
    await expect(photo.locator('img')).toHaveCount(1)
    await expectBox(photo, around)
    await expectBox(
      page.locator('.pk-design-turned[data-turned="s1"] > .pk-frame-outline'),
      around,
    )
    await expectBox(frame(page, 's1'), around)
    await expect(selectedLine(page)).toHaveCSS('box-shadow', LINE_2PX)

    // the eight handles on the turned line: each on its point of the box turned about the middle
    await expect(handles(page)).toHaveCount(8)
    const r = (4 * Math.PI) / 180
    const mid = { x: s1.x + s1.width / 2, y: s1.y + s1.height / 2 }
    const pts = [
      ['nw', 0, 0],
      ['n', 0.5, 0],
      ['ne', 1, 0],
      ['w', 0, 0.5],
      ['e', 1, 0.5],
      ['sw', 0, 1],
      ['s', 0.5, 1],
      ['se', 1, 1],
    ] as const
    for (const [id, fx, fy] of pts) {
      const u = (fx - 0.5) * s1.width
      const v = (fy - 0.5) * s1.height
      const c = {
        x: mid.x + u * Math.cos(r) - v * Math.sin(r),
        y: mid.y + u * Math.sin(r) + v * Math.cos(r),
      }
      const h = await box(page.locator(`.pk-handle[data-handle="${id}"]`))
      expect(Math.abs(h.x + h.width / 2 - c.x), `${id} x`).toBeLessThanOrEqual(
        0.5,
      )
      expect(Math.abs(h.y + h.height / 2 - c.y), `${id} y`).toBeLessThanOrEqual(
        0.5,
      )
    }

    // the hero is not turned
    await expect(turned(page, 'hero')).toHaveCount(0)
    await expect(frame(page, 'hero')).toHaveCSS('transform', 'none')
  })
})

test.describe('FH18 Small and locked, FH19 One short side, turned 8°', () => {
  test('FH18: the 2 px line, no handles, the lock outside the right edge, 8 px away, its top 2 px above', async ({
    page,
  }) => {
    await open(page, 'Small and locked')
    await expectBox(frame(page, 'short'), SHORT)
    await expectBox(selectedLine(page), SHORT)
    await expect(handles(page)).toHaveCount(0)
    await expect(lock(page)).toHaveAttribute('data-at', 'out')
    await expectBox(lock(page), { x: 159.37, y: 254.94, width: 20, height: 20 })
    await expectBox(lock(page), {
      x: SHORT.x + SHORT.width + 8,
      y: SHORT.y - 2,
    })
    // no turn place beside a locked corner, at any size
    await page.mouse.move(SHORT.x - 11, SHORT.y - 11)
    await expect(page.locator('[data-turn]')).toHaveCount(0)
  })

  test('FH19: photo, line and four handles turned 8°, `sides`', async ({
    page,
  }) => {
    await open(page, 'One short side, turned 8°')
    const boxes = turned(page, 'short')
    await expect(boxes).toHaveCount(3)
    for (const b of await boxes.all())
      await expect(b).toHaveCSS('transform', TURN_8)
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'sides',
    )
    await expect(handles(page)).toHaveCount(4)
    await expect(
      page.locator(
        '.pk-design-paper .pk-design-turned[data-turned="short"] > .pk-slot img',
      ),
    ).toHaveCount(1)
    await expectBox(frame(page, 'short'), turnedBox(SHORT, 8))
    // the `n` handle 6.5 px out of the top's middle, in the frame's own axes
    const r = (8 * Math.PI) / 180
    const mid = { x: SHORT.x + SHORT.width / 2, y: SHORT.y + SHORT.height / 2 }
    const v = -SHORT.height / 2 - 6.5
    const n = await box(page.locator('.pk-handle[data-handle="n"]'))
    expect(
      Math.abs(n.x + n.width / 2 - (mid.x - v * Math.sin(r))),
    ).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(n.y + n.height / 2 - (mid.y + v * Math.cos(r))),
    ).toBeLessThanOrEqual(0.5)
  })

  test('the lock turns with a turned frame, outside on its short side', async ({
    page,
  }) => {
    await open(page, 'One short side, turned 8°')
    await table(page).focus()
    await page.keyboard.press('Control+l')
    await expect(handles(page)).toHaveCount(0)
    const mark = page.locator(
      '.pk-design-turned[data-turned="short"] > .pk-lockmark',
    )
    await expect(mark).toHaveAttribute('data-at', 'out')
    await expect(
      page.locator(
        '.pk-design-turned[data-turned="short"]:has(> .pk-lockmark)',
      ),
    ).toHaveCSS('transform', TURN_8)
  })
})
