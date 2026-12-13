import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import {
  TURN_CURSORS,
  TURN_EDGE,
  TURN_INK,
  TURN_PATH,
  TURNING_CURSORS,
} from '../uikit/src/design/demo/turn'

// Turning a frame from the page in Design in the new kit (redesign stage rd-design, item D23): addendum
// `rd-design-1` 3.1 (`turn.ts`, the 24 images), 3.2 (`TurnCursor`), 3.3 (the card), 4.1 (the place beside a
// corner), 4.2 (the turn: the angle told, Shift, Esc, one step of Undo), 5 (FH12–FH15) and its D23 check lines;
// addendum `rd-masters-1` 4.2 (`turnCorner` with the handle set) and its D23 line (FH16). Numbers are the
// Designer's at 1440 × 900, ≤ 0.5 px; transforms and colours exact.

const NEXT = '/uikit/'
const SLUG = 'frame-selection-handles'
/** The spread at Fit: 1056 × 396 at 42, 223 of the window; 1 mm of the 560 × 210 mm spread. */
const SPREAD = { x: 42.03, y: 222.96 }
const MM = 1056 / 560
/** The hero (05, the whole of page 7: 0, 0, 280 × 210 mm) and `s1` (06 on page 8: 362.6, 18.9, 114.8 × 172.2 mm),
 *  the Thailand book's pages 7–8 (Designer Spec rd-demo-book 4). */
const HERO = { x: SPREAD.x, y: SPREAD.y, width: 280 * MM, height: 210 * MM }
const S1 = {
  x: SPREAD.x + 362.6 * MM,
  y: SPREAD.y + 18.9 * MM,
  width: 114.8 * MM,
  height: 172.2 * MM,
}
/** The hero's upper right corner (FH01), its lower left corner and its middle. */
const NE = { x: HERO.x + HERO.width, y: HERO.y }
const SW = { x: HERO.x, y: HERO.y + HERO.height }
const MIDDLE = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }
/** `p` turned by `deg` (clockwise on the screen) about `c`. */
function turnedBy(
  c: { x: number; y: number },
  p: { x: number; y: number },
  deg: number,
) {
  const t = (deg * Math.PI) / 180
  const [dx, dy] = [p.x - c.x, p.y - c.y]
  return {
    x: c.x + dx * Math.cos(t) - dy * Math.sin(t),
    y: c.y + dx * Math.sin(t) + dy * Math.cos(t),
  }
}
/** A press 11 px out of the hero's upper right corner, and where it lies turned by 6° and by 15°. */
const FROM = { x: NE.x + 11, y: NE.y - 11 }
const AT_6 = turnedBy(MIDDLE, FROM, 6)
const AT_15 = turnedBy(MIDDLE, FROM, 15)
/** 11 px out of the hero's upper left corner, and that turned by −8°. */
const FROM_NW = { x: HERO.x - 11, y: HERO.y - 11 }
const AT_NW_8 = turnedBy(MIDDLE, FROM_NW, -8)
/** 11 px out of `s1`'s corners: upper right, lower right, lower left, upper left. */
const S1_NE = { x: S1.x + S1.width + 11, y: S1.y - 11 }
const S1_CORNERS = [
  [S1_NE.x, S1_NE.y, 0],
  [S1_NE.x, S1.y + S1.height + 11, 90],
  [S1.x - 11, S1.y + S1.height + 11, 180],
  [S1.x - 11, S1_NE.y, 270],
] as const
const TURN_6 = 'matrix(0.994522, 0.104528, -0.104528, 0.994522, 0, 0)'
const TURN_15 = 'matrix(0.965926, 0.258819, -0.258819, 0.965926, 0, 0)'
const WORD = 'rgb(91, 95, 89)'
const INK = 'rgb(18, 19, 17)'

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

const table = (page: Page) => page.locator('.pk-design-table')
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const hoverLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="hover"]')
const status = (page: Page) => page.locator('.pk-table-status')
const turned = (page: Page, id: string) =>
  page.locator(`.pk-design-turned[data-turned="${id}"]`)
const pictures = (page: Page) => page.locator('.pk-turncur')
const magenta = (page: Page) =>
  page.locator('.pk-snap-line, .pk-snap-label, .pk-gap-mark')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })
const fieldBox = (page: Page, name: string) =>
  panel(page)
    .locator('.pk-fld')
    .filter({ has: page.getByRole('textbox', { name, exact: true }) })

/** What the pointer meets at a point: the cursor of the element under it and the table's place. */
async function at(page: Page, x: number, y: number) {
  await page.mouse.move(x, y)
  return page.evaluate(
    ({ px, py }) => {
      const el = document.elementFromPoint(px, py)
      const t = document.querySelector<HTMLElement>('.pk-design-table')
      return {
        cursor: el ? getComputedStyle(el).cursor : '',
        turn: t?.dataset.turn ?? null,
        image: t?.dataset.turnImage ?? null,
      }
    },
    { px: x, py: y },
  )
}

/** The picture's middle (its hot spot) and its image. */
async function expectPicture(
  loc: Locator,
  x: number,
  y: number,
  image: number,
) {
  await expectBox(loc, { x: x - 12, y: y - 12, width: 24, height: 24 })
  await expect(loc).toHaveAttribute('data-turn-cursor', String(image))
}

/** Every turned box of a frame (photo, line, handles) has the matrix. */
async function expectTurned(page: Page, id: string, matrix: string) {
  const boxes = turned(page, id)
  expect(await boxes.count()).toBeGreaterThanOrEqual(3)
  for (const b of await boxes.all())
    await expect(b).toHaveCSS('transform', matrix)
  await expect(turned(page, id).locator('.pk-handle')).toHaveCount(8)
  await expect(turned(page, id).locator('.pk-slot')).toHaveCount(1)
  await expect(
    turned(page, id).locator('.pk-frame-outline[data-state="selected"]'),
  ).toHaveCount(1)
}

/** A press 11 px out of a corner, a drag in steps to `to`; the button stays down. */
async function turnFrom(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

test.describe('rd-design D23: turning a frame from the page', () => {
  test('turn.ts: 24 images, the drawing of cursors/turn.svg, the two colours of the tokens', async ({
    page,
  }) => {
    for (const set of [TURN_CURSORS, TURNING_CURSORS])
      expect(set).toHaveLength(24)
    for (const c of TURN_CURSORS) {
      expect(c.startsWith('url("data:image/svg+xml,')).toBe(true)
      expect(c.endsWith('") 12 12, grab')).toBe(true)
    }
    for (const c of TURNING_CURSORS)
      expect(c.endsWith('") 12 12, grabbing')).toBe(true)
    const svg = decodeURIComponent(
      (TURN_CURSORS[0] ?? '').slice(
        'url("data:image/svg+xml,'.length,
        -'") 12 12, grab'.length,
      ),
    )
    expect(TURN_PATH).toBe(
      'M8.5 4.5 5 8l3.5 3.5M5 8a11 11 0 0 1 11 11M12.5 15.5 16 19l3.5-3.5',
    )
    expect(svg).toContain('<g transform="rotate(0 12 12)">')
    expect(svg).toContain(
      `<path d="${TURN_PATH}" stroke="#fafbf8" stroke-width="4.5"/><path d="${TURN_PATH}" stroke="#121311" stroke-width="1.5"/>`,
    )
    expect(svg).toContain('width="24" height="24" viewBox="0 0 24 24"')
    expect(svg).toContain('stroke-linecap="round" stroke-linejoin="round"')
    // each image turns the one drawing by its 15°
    TURN_CURSORS.forEach((c, i) => {
      expect(decodeURIComponent(c)).toContain(`rotate(${String(i * 15)} 12 12)`)
    })
    await open(page, 'Frame selected')
    const tokens = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement)
      return [
        s.getPropertyValue('--surface').trim(),
        s.getPropertyValue('--ink').trim(),
      ]
    })
    expect(tokens.map((t) => t.toLowerCase())).toEqual([TURN_EDGE, TURN_INK])
  })

  test('the place beside the hero’s corners: the image, the handle before it, nothing drawn', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const before = await table(page).locator('*').count()
    for (const [dx, dy] of [
      [11, -11],
      [8, -8],
      [19, -19],
      [-10, -6],
    ] as const) {
      const p = await at(page, NE.x + dx, NE.y + dy)
      expect(p, `${String(dx)}, ${String(dy)}`).toEqual({
        cursor: TURN_CURSORS[0],
        turn: 'ne',
        image: '0',
      })
      await expect(hoverLine(page)).toHaveCount(0)
    }
    expect(await table(page).locator('*').count()).toBe(before)
    // the corner handle's hit first
    expect(await at(page, NE.x + 7, NE.y - 8)).toEqual({
      cursor: 'nesw-resize',
      turn: null,
      image: null,
    })
    // past the band, and inside the frame's box
    for (const [dx, dy] of [
      [20, -20],
      [-20, -6],
    ] as const)
      expect((await at(page, NE.x + dx, NE.y + dy)).turn).toBeNull()
    const own = await at(page, MIDDLE.x, MIDDLE.y)
    expect(own.turn).toBeNull()
    const inside = await at(page, NE.x - 10, NE.y + 6)
    expect(inside).toEqual(own)
    // the lower left corner: image 180
    expect(await at(page, SW.x - 11, SW.y + 11)).toEqual({
      cursor: TURN_CURSORS[12],
      turn: 'sw',
      image: '180',
    })
    // the bar under the spread keeps its own cursor
    const bar = await box(page.getByRole('toolbar').last())
    expect(
      (await at(page, bar.x + bar.width / 2, bar.y + bar.height / 2)).turn,
    ).toBeNull()
  })

  test('a click in the place acts on what lies under: the paper lets the hero go, the hero is taken over s2', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await page.mouse.click(NE.x + 11, NE.y - 11)
    await expect(selectedLine(page)).toHaveCount(0)
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)

    // pages 7–8 as Arrange shows them (the title's s2 is now s1, 88 under the hero on page 7): s1 selected, the
    // place beside its upper right corner lies over the hero
    await open(page, 'Three frames')
    await page.keyboard.press('Escape')
    const s2 = await box(frame(page, 's1'))
    await page.mouse.click(s2.x + s2.width / 2, s2.y + s2.height / 2)
    await expect(frame(page, 's1')).toHaveAttribute('data-selected', '')
    // with Guides off nothing but the hero lies under that point
    await page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: 'Guides', exact: true })
      .click()
    await expect(page.locator('[data-guide]')).toHaveCount(0)
    await page.mouse.move(s2.x + s2.width + 11, s2.y - 11)
    await expect(table(page)).toHaveAttribute('data-turn', 'ne')
    await page.mouse.click(s2.x + s2.width + 11, s2.y - 11)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expect(page.locator('[data-frame][data-selected]')).toHaveCount(1)
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
  })

  test('a turn: Angle 6° told, the frame turned, the field runs; let go: one step Turn frame', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const tooltip = page.getByRole('tooltip')
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    await turnFrom(page, FROM, AT_6)
    await expect(status(page)).toHaveText('Angle 6°')
    const line = status(page)
    await expect(line).toHaveCSS('color', WORD)
    await expect(line).toHaveCSS('font-weight', '500')
    await expect(line).toHaveCSS('font-size', '12.5px')
    await expect(line.locator('b')).toHaveCSS('color', INK)
    await expect(line.locator('b')).toHaveCSS('font-weight', '600')
    await expectBox(line, { x: 532, y: 68, width: 76, height: 28 })
    await expectTurned(page, 'hero', TURN_6)
    await expect(frame(page, 'hero')).toHaveCSS('transform', TURN_6)
    await expect(field(page, 'Angle')).toHaveValue('6°')
    await expect(field(page, 'Angle')).not.toBeFocused()
    for (const [name, value] of [
      ['X', '0'],
      ['Y', '0'],
      ['W', '280'],
      ['H', '210'],
    ] as const)
      await expect(field(page, name)).toHaveValue(value)
    await expect(magenta(page)).toHaveCount(0)
    await expect(hoverLine(page)).toHaveCount(0)
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains('pk-turning'),
      ),
    ).toBe(true)
    // the image holds over everything, the inspector too, and follows the corner at the angle of the moment
    const over = await page.evaluate((p) => {
      const fld = document.querySelector('.pk-insp-xy') ?? document.body
      return [
        getComputedStyle(document.elementFromPoint(p.x, p.y) ?? document.body)
          .cursor,
        getComputedStyle(fld).cursor,
      ]
    }, AT_6)
    expect(over).toEqual([TURNING_CURSORS[0], TURNING_CURSORS[0]])
    expect(over[0]?.endsWith('grabbing')).toBe(true)

    await page.mouse.up()
    await expect(status(page)).toHaveCount(0, { timeout: 500 })
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains('pk-turning'),
      ),
    ).toBe(false)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expectTurned(page, 'hero', TURN_6)
    await page.mouse.move(1153, 28)
    await undo.hover()
    await expect(tooltip).toContainText('Undo Turn frame')
    await undo.click()
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
    await expect(field(page, 'Angle')).toHaveValue('0°')
    await page.keyboard.press('Control+Shift+z')
    await expectTurned(page, 'hero', TURN_6)
  })

  test('from the upper left corner: Angle −8°, image 255', async ({ page }) => {
    await open(page, 'Frame selected')
    expect((await at(page, FROM_NW.x, FROM_NW.y)).image).toBe('270')
    await turnFrom(page, FROM_NW, AT_NW_8)
    await expect(status(page)).toHaveText('Angle −8°')
    const cursor = await page.evaluate(
      () => getComputedStyle(document.documentElement).cursor,
    )
    expect(cursor).toBe(TURNING_CURSORS[17])
    await expect(field(page, 'Angle')).toHaveValue('-8°')
    await page.mouse.up()
  })

  test('Shift: steps of 15°, read as it goes down and up', async ({ page }) => {
    await open(page, 'Frame selected')
    await turnFrom(page, FROM, AT_6)
    await page.keyboard.down('Shift')
    await page.mouse.move(AT_15.x, AT_15.y, { steps: 4 })
    await expect(status(page)).toHaveText('Angle 15°')
    await expectTurned(page, 'hero', TURN_15)
    await page.mouse.move(AT_6.x, AT_6.y, { steps: 4 })
    await expect(status(page)).toHaveText('Angle 0°')
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
    await page.keyboard.up('Shift')
    await expect(status(page)).toHaveText('Angle 6°')
    await expect(magenta(page)).toHaveCount(0)
    await page.mouse.up()
  })

  test('Esc gives the angle back, the frame stays selected, no step', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    const redo = page.getByRole('button', { name: 'Redo', exact: true })
    const tooltip = page.getByRole('tooltip')
    await page.mouse.move(700, 600)
    await page.mouse.move(1153, 28)
    await undo.hover()
    await expect(tooltip).toBeVisible()
    const was = await tooltip.textContent()
    await expect(redo).toHaveAttribute('aria-disabled', 'true')
    await page.mouse.move(700, 600)
    await turnFrom(page, FROM, AT_6)
    await expect(status(page)).toHaveText('Angle 6°')
    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
    await expect(status(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
    await page.mouse.move(1153, 28)
    await undo.hover()
    await expect(tooltip).toHaveText(was ?? '')
    await expect(redo).toHaveAttribute('aria-disabled', 'true')
  })

  test('another zoom and a smaller window: the same pixels beside a corner', async ({
    page,
  }) => {
    const probe = async () => {
      const b = await box(frame(page, 'hero'))
      // the lower left corner stays on the table at every size here
      expect((await at(page, b.x - 11, b.y + b.height + 11)).turn).toBe('sw')
      expect((await at(page, b.x - 20, b.y + b.height + 20)).turn).toBeNull()
    }
    await open(page, 'Frame selected')
    // Ctrl + wheel at the hero's lower left corner: the corner stays under the pointer, the hero grows to 200 %
    await page.mouse.move(SW.x, SW.y)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -441)
    await page.mouse.wheel(0, -441)
    await page.keyboard.up('Control')
    await expect(page.getByRole('button', { name: /Zoom/ })).toContainText(
      '200',
    )
    await probe()
    await page.setViewportSize({ width: 1024, height: 768 })
    await open(page, 'Frame selected')
    await probe()
  })

  test('no place on a locked frame or with several frames selected', async ({
    page,
  }) => {
    await open(page, 'Locked')
    expect((await at(page, NE.x + 11, NE.y - 11)).turn).toBeNull()
    await page.mouse.down()
    await page.mouse.move(AT_6.x, AT_6.y, { steps: 6 })
    await page.mouse.up()
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)

    await open(page, 'Frame selected')
    const s1 = await box(frame(page, 's1'))
    await page.keyboard.down('Shift')
    await page.mouse.click(s1.x + s1.width / 2, s1.y + s1.height / 2)
    await page.keyboard.up('Shift')
    await expect(selectedLine(page)).toHaveCount(2)
    expect((await at(page, NE.x + 11, NE.y - 11)).turn).toBeNull()
    expect((await at(page, s1.x + s1.width + 11, s1.y - 11)).turn).toBeNull()
  })

  test('FH12 Beside a corner: s1 selected, the picture 11 px out of its upper right corner, image 0', async ({
    page,
  }) => {
    await open(page, 'Beside a corner')
    await expect(pictures(page)).toHaveCount(1)
    await expectPicture(pictures(page), S1_NE.x, S1_NE.y, 0)
    await expect(status(page)).toHaveCount(0)
    // the picture by paint: ink on its arc, the surface's edge just outside it
    const [ink, edge] = await pixelsAt(pictures(page), [
      { x: 12.8, y: 11.2 },
      { x: 14.3, y: 9.7 },
    ])
    const lum = (p: number[] | undefined) =>
      ((p?.[0] ?? 0) + (p?.[1] ?? 0) + (p?.[2] ?? 0)) / 3
    expect(lum(ink)).toBeLessThan(90)
    expect(lum(edge)).toBeGreaterThan(200)
    // a still: it goes with the first pointer move over the table
    await page.mouse.move(700, 700)
    await expect(pictures(page)).toHaveCount(0)
  })

  test('FH13 Turning, 6°: the hero held at 6°, the line, the field, the picture', async ({
    page,
  }) => {
    await open(page, 'Turning, 6°')
    await expectTurned(page, 'hero', TURN_6)
    await expectPicture(pictures(page), AT_6.x, AT_6.y, 0)
    await expect(status(page)).toHaveText('Angle 6°')
    await expectBox(status(page), { x: 532, y: 68, width: 76, height: 28 })
    for (const [name, value] of [
      ['X', '0'],
      ['Y', '0'],
      ['W', '280'],
      ['H', '210'],
      ['Angle', '6°'],
    ] as const)
      await expect(field(page, name)).toHaveValue(value)
    await expect(fieldBox(page, 'Angle')).toHaveCount(1)
    await expectBox(fieldBox(page, 'Angle'), { width: 184, height: 28 })
    await expect(field(page, 'Angle')).not.toBeFocused()
    // pages 7–8 as the book has them: the hero under 06
    await expect(panel(page)).toContainText('layer 1 of 2')
    // the held turn ends at the first key: the angle stays, the line leaves
    await table(page).focus()
    await page.keyboard.press('Shift')
    await expect(status(page)).toHaveCount(0)
    await expectTurned(page, 'hero', TURN_6)
    // Esc on the held turn gives back 0° (the same address: load it afresh)
    await page.reload()
    await expect(status(page)).toHaveText('Angle 6°')
    await table(page).focus()
    await page.keyboard.press('Escape')
    await expect(status(page)).toHaveCount(0)
    await expect(page.locator('.pk-design-turned')).toHaveCount(0)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  })

  test('FH14 Turning with Shift, 15°: s1 held at 15°, the picture image 15', async ({
    page,
  }) => {
    await open(page, 'Turning with Shift, 15°')
    await expectTurned(page, 's1', TURN_15)
    const s1At15 = turnedBy(
      { x: S1.x + S1.width / 2, y: S1.y + S1.height / 2 },
      S1_NE,
      15,
    )
    await expectPicture(pictures(page), s1At15.x, s1At15.y, 15)
    await expect(status(page)).toHaveText('Angle 15°')
    await expectBox(status(page), {
      x: 570 - 40.5,
      y: 68,
      width: 81,
      height: 28,
    })
    // the first press on the table ends it: the angle stays
    await page.mouse.click(700, 760)
    await expect(status(page)).toHaveCount(0)
    await expect(turned(page, 's1').first()).toHaveCSS('transform', TURN_15)
  })

  test('FH15 The cursor at each corner: four pictures, images 0, 90, 180, 270', async ({
    page,
  }) => {
    await open(page, 'The cursor at each corner')
    await expect(pictures(page)).toHaveCount(4)
    for (const [i, [x, y, image]] of S1_CORNERS.entries())
      await expectPicture(pictures(page).nth(i), x, y, image)
  })

  test('FH16, FH17 (rd-masters-1 D23): the place beside a small frame’s handles; none on one short side', async ({
    page,
  }) => {
    await open(page, 'Small frame, four corners')
    await expectPicture(pictures(page), 102.87, 239.44, 0)
    expect(await at(page, 102.87, 239.44)).toEqual({
      cursor: TURN_CURSORS[0],
      turn: 'ne',
      image: '0',
    })
    expect((await at(page, 96.87, 245.44)).cursor).toBe('nesw-resize')
    expect((await at(page, 111.87, 230.44)).turn).toBeNull()
    expect((await at(page, 82.66, 240.44)).turn).toBe('ne')
    expect(await at(page, 78.66, 240.44)).toEqual({
      cursor: TURN_CURSORS[18],
      turn: 'nw',
      image: '270',
    })
    const b = await box(frame(page, 'small'))
    const mid = await at(page, b.x + b.width / 2, b.y + b.height / 2)
    expect(mid.turn).toBeNull()
    expect(mid.cursor.startsWith('url(')).toBe(false)

    await open(page, 'One short side')
    const s = await box(frame(page, 'short'))
    for (const [x, y] of [
      [s.x + s.width + 11, s.y - 11],
      [s.x + s.width + 11, s.y + s.height + 11],
      [s.x - 11, s.y + s.height + 11],
      [s.x - 11, s.y - 11],
    ] as const)
      expect((await at(page, x, y)).turn).toBeNull()
  })

  test('the card Turn cursor: three figures 230, 330, 340 wide, stages 230 tall', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/components`)
    const card = page.locator('#card-turn-cursor')
    await expect(card).toBeVisible()
    await card.scrollIntoViewIfNeeded()
    const figures = card.locator('figure')
    await expect(figures).toHaveCount(3)
    for (const [i, w] of [230, 330, 340].entries()) {
      await expectBox(figures.nth(i), { width: w })
      await expectBox(figures.nth(i).locator('.pk-tstage'), {
        width: w,
        height: 230,
      })
    }
    await expect(card.locator('.pk-tgrounds .pk-turncur')).toHaveCount(4)
    await expect(card.locator('.pk-tlabels span')).toHaveText([
      'the table',
      'a page',
      'a light photo',
      'a dark photo',
    ])
  })
})
