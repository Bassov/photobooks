import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Text frames in Design in the new kit (redesign stage rd-design, item D16): Designer spec `rd-design` 3
// (`TextFrame`), 4.2 (the Text tool's click), 5 (TX01–TX06), 6 D16; addendum `rd-design-1` 4.1 and its D16 line
// (while typing, 11 px out of the frame's corner there is no `data-turn`); addendum `rd-masters-1` 4.5 and its D16
// line (a text frame with a short side, its text left out, selected: the `+` at its resting place, no handle on
// it). Parity p2 M233: a frame typed in keeps its handles (the small-frame set, as any selected frame; spec 4.6
// "the handles leave" withdrawn), and in `07` its `+` stands clear of the corner handle. Numbers at 1440 × 900,
// ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'text-frames'
/** Millimetres to px at Fit: the 560 mm spread is 1056 px wide (and 210 mm 396 px tall). */
const PX = 1056 / 560
/** The camera's zoom at Fit: 1056 of the spread's 1224 px. */
const ZOOM = 1056 / 1224
/** The spread at Fit: 1056 × 396 at 42, 223 of the window. */
const SPREAD = { x: 42, y: 223 }
/** The title frame on page 8 (`F.text`): column 1 of page 8 (301 mm), row 0 (18 mm), 118 × 39.75 mm. */
const TEXT = {
  x: SPREAD.x + 301 * PX,
  y: SPREAD.y + 18 * PX,
  width: 118 * PX,
  height: 39.75 * PX,
}
/** The free columns of page 7 (`FREE.top`): 18 mm in, 77 × 84.5 mm. */
const FREE = {
  x: SPREAD.x + 18 * PX,
  y: SPREAD.y + 18 * PX,
  width: 77 * PX,
  height: 84.5 * PX,
}
/** One cqw of the spread on the screen. */
const CQW = 1056 / 100
const INK = 'rgb(18, 19, 17)'
const SURFACE = [250, 251, 248]

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page, scenario: string, slug = SLUG) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** TX01 and TX02 open at 160 % as `07`, `07b` (r66 M213); Ctrl 0 brings the spread back to Fit, where these
 *  numbers are. */
async function toFit(page: Page) {
  const zoom = page.locator('.pk-spreadbar .pk-zoom')
  await expect(zoom).toHaveText('160 %')
  await page.keyboard.press('Control+0')
  await expect(zoom).toHaveText('86 %')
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
const frames = (page: Page) => page.locator('[data-frame]')
const texts = (page: Page) => page.locator('.pk-text-frame')
const caret = (page: Page) => page.locator('.pk-text-caret')
const over = (page: Page) => page.locator('.pk-text-over')
const outline = (page: Page, state: 'hover' | 'selected') =>
  page.locator(`.pk-frame-outline[data-state="${state}"]`)
const handles = (page: Page) => page.locator('.pk-handle')
const tool = (page: Page, name: string) =>
  page.locator(`.pk-spreadbar .pk-tool[aria-label="${name}"]`)

/** A one-ring box shadow: its colour and spread in screen px (the layer stands under the camera's zoom). */
async function shadow(loc: Locator) {
  const s = await loc.evaluate((el) => getComputedStyle(el).boxShadow)
  const m = /^(rgba?\([^)]*\)) 0px 0px 0px ([\d.]+)px( inset)?$/.exec(s)
  if (!m) throw new Error(`box-shadow ${s}`)
  return {
    colour: m[1],
    px: Math.round(Number(m[2]) * ZOOM * 100) / 100,
    inset: m[3] !== undefined,
  }
}

/** The table's turn place after the pointer comes to a point (from elsewhere, so the move is seen). */
async function turnAt(page: Page, x: number, y: number) {
  await page.mouse.move(700, 700)
  await page.mouse.move(x, y, { steps: 2 })
  return table(page).evaluate((t: HTMLElement) => t.dataset.turn ?? null)
}

/** The darkest channel among points of a locator's box (paint probe). */
async function darkest(loc: Locator, pts: { x: number; y: number }[]) {
  const px = await pixelsAt(loc, pts)
  return Math.min(...px.flatMap((c) => c.slice(0, 3)))
}

/** M233: the typed frame's eight handles, each 9 × 9 and painted. */
async function expectEightHandles(page: Page) {
  await expect(handles(page)).toHaveCount(8)
  for (const h of await handles(page).all()) {
    const b = await box(h)
    expect(Math.abs(b.width - 9)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.height - 9)).toBeLessThanOrEqual(0.5)
  }
  // paint, in the first handle's 15 px hit square: the 1.5 px ink ring left of the 9 px handle, and its surface
  // over the line at its centre
  const hit = page.locator('.pk-handle-hit').first()
  expect(await darkest(hit, [{ x: 2.25, y: 7.5 }])).toBeLessThan(90)
  expect(await darkest(hit, [{ x: 7.5, y: 7.5 }])).toBeGreaterThan(200)
}

/** M233: the `+` against the selected line as `07`: its right edge 6.5 px outside the line's right, its bottom
 *  12.5 px above the line's bottom (± 1 px). */
async function expectOverClear(page: Page) {
  const line = await box(outline(page, 'selected'))
  const o = await box(over(page))
  expect(
    Math.abs(o.x + o.width - (line.x + line.width) - 6.5),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(line.y + line.height - (o.y + o.height) - 12.5),
  ).toBeLessThanOrEqual(1)
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height

test.describe('kit next: Design, text frames (rd-design D16)', () => {
  test('TX03 At rest: the type alone, no line; whole lines; the + inside the lower right corner (paint)', async ({
    page,
  }) => {
    await open(page, 'At rest')
    const t = texts(page).first()
    await expectBox(t, TEXT)
    await expect(page.locator('.pk-frame-outline')).toHaveCount(0)
    await expect(handles(page)).toHaveCount(0)
    const type = await t.locator('.pk-text-frame-box').evaluate((el) => {
      const s = getComputedStyle(el)
      return {
        size: parseFloat(s.fontSize),
        line: parseFloat(s.lineHeight),
        weight: s.fontWeight,
        family: s.fontFamily,
        spacing: parseFloat(s.letterSpacing),
        color: s.color,
        shadow: s.boxShadow,
      }
    })
    // Title 500 2.2cqw / 1.2, −0.01em, #232220 (computed in the spread's own px, 1224 wide)
    expect(type.size).toBeCloseTo(0.022 * 1224, 2)
    expect(type.line / type.size).toBeCloseTo(1.2, 3)
    expect(type.spacing / type.size).toBeCloseTo(-0.01, 3)
    expect(type.weight).toBe('500')
    expect(type.family).toContain('Newsreader')
    expect(type.color).toBe('rgb(35, 34, 32)')
    expect(type.shadow).toBe('none')
    // two whole lines of three: the third is left out
    await expectBox(t.locator('.pk-text-frame-box > div'), {
      height: 2 * 1.2 * 2.2 * CQW,
    })
    // the + 13 × 13, 2 px in from the lower right corner, over the type
    await expectBox(over(page), {
      x: TEXT.x + TEXT.width - 2 - 13,
      y: TEXT.y + TEXT.height - 2 - 13,
      width: 13,
      height: 13,
    })
    await expect(over(page)).toHaveAttribute('data-mark', 'rest')
    await expect(over(page)).toHaveText('+')
    expect(await shadow(over(page))).toEqual({
      colour: INK,
      px: 1.5,
      inset: false,
    })
    const mark = await over(page).evaluate((el) => {
      const s = getComputedStyle(el)
      return { size: parseFloat(s.fontSize), weight: s.fontWeight }
    })
    expect(mark.size * ZOOM).toBeCloseTo(12, 1)
    expect(mark.weight).toBe('500')
    // painted (read on the frame's box it stands in): the ground --surface inside, the ring ink just outside its
    // left edge, the + ink in its middle
    const holder = page.locator('.pk-text-over-box')
    const ox = TEXT.width - 2 - 13
    const oy = TEXT.height - 2 - 13
    const [inside] = await pixelsAt(holder, [{ x: ox + 2, y: oy + 2 }])
    expect(inside?.slice(0, 3)).toEqual(SURFACE)
    expect(
      await darkest(
        holder,
        [-1.5, -1, -0.5].map((x) => ({ x: ox + x, y: oy + 9 })),
      ),
      // 1.5 px on a part pixel: half ink at least, the page round it is 255
    ).toBeLessThan(130)
    expect(
      await darkest(
        holder,
        [-0.5, 0, 0.5].map((d) => ({ x: ox + 6.5 + d, y: oy + 6.5 })),
      ),
    ).toBeLessThan(90)
  })

  test('TX04 Under the pointer: 1 px ink outside the edge', async ({
    page,
  }) => {
    await open(page, 'Under the pointer')
    await expectBox(outline(page, 'hover'), TEXT)
    expect(await shadow(outline(page, 'hover'))).toEqual({
      colour: INK,
      px: 1,
      inset: false,
    })
    await expect(handles(page)).toHaveCount(0)
    // the real pointer too
    await open(page, 'At rest')
    await page.mouse.move(TEXT.x + 40, TEXT.y + 30)
    await expectBox(outline(page, 'hover'), TEXT)
  })

  test('TX05 Selected: 2 px and eight handles; the + clear of the corner handle', async ({
    page,
  }) => {
    await open(page, 'Selected')
    await expectBox(outline(page, 'selected'), TEXT)
    expect(await shadow(outline(page, 'selected'))).toEqual({
      colour: INK,
      px: 2,
      inset: false,
    })
    await expect(handles(page)).toHaveCount(8)
    await expect(over(page)).toHaveAttribute('data-mark', 'handle')
    // centred on the right edge, 19 px over the lower right corner
    await expectBox(over(page), {
      x: TEXT.x + TEXT.width - 6.5,
      y: TEXT.y + TEXT.height - 19 - 6.5,
      width: 13,
      height: 13,
    })
    const plus = await box(over(page))
    for (const h of await handles(page).all())
      expect(overlaps(plus, await box(h))).toBe(false)
  })

  test('TX06 Empty, at rest: 1 px ink 18 % inside and the word Text 7 px in', async ({
    page,
  }) => {
    await open(page, 'Empty, at rest')
    const empty = page.locator('.pk-text-frame[data-empty]')
    await expectBox(empty, FREE)
    expect(await shadow(empty.locator('.pk-text-frame-box'))).toEqual({
      colour: 'rgba(18, 19, 17, 0.18)',
      px: 1,
      inset: true,
    })
    const word = await empty.locator('.pk-text-frame-box').evaluate((el) => {
      const s = getComputedStyle(el, '::after')
      return {
        content: s.content,
        left: parseFloat(s.left),
        top: parseFloat(s.top),
        size: parseFloat(s.fontSize),
        color: s.color,
        family: s.fontFamily,
      }
    })
    expect(word.content).toBe('"Text"')
    expect(word.left * ZOOM).toBeCloseTo(7, 1)
    expect(word.top * ZOOM).toBeCloseTo(7, 1)
    expect(word.size * ZOOM).toBeCloseTo(11, 1)
    expect(word.color).toBe('rgb(91, 95, 89)')
    expect(word.family).toContain('Schibsted Grotesk')
    await expect(page.locator('.pk-frame-outline')).toHaveCount(0)
    // no + on it: the one + is the title frame's
    await expect(over(page)).toHaveCount(1)
    await expectBox(page.locator('.pk-text-over-box'), TEXT)
  })

  test('TX01 Typing: the caret (paint), 2 px, eight handles and the + clear of the corner (M233), no turn place 11 px out of the corner; Esc keeps it selected', async ({
    page,
  }) => {
    await open(page, 'Typing')
    // at 160 % as `07`: the eight handles stay while typing, the + stands clear of the corner handle
    await expect(caret(page)).toHaveCount(1)
    await expectEightHandles(page)
    await expect(over(page)).toHaveAttribute('data-mark', 'handle')
    await expectOverClear(page)
    await toFit(page)
    await expect(caret(page)).toHaveCount(1)
    await expectBox(outline(page, 'selected'), TEXT)
    await expectEightHandles(page)
    // the caret: max(1.5px, .06em) × 1em ink, on the second line
    const c = await box(caret(page))
    expect(Math.abs(c.width - 1.5)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(c.height - 2.2 * CQW)).toBeLessThanOrEqual(0.5)
    const line2 = TEXT.y + 0.35 * CQW + 1.2 * 2.2 * CQW
    expect(c.y + c.height / 2).toBeGreaterThan(line2)
    expect(c.y + c.height / 2).toBeLessThan(line2 + 1.2 * 2.2 * CQW)
    expect(
      await darkest(
        caret(page),
        [0, 0.5, 1, 1.5].map((x) => ({ x, y: c.height / 2 })),
      ),
    ).toBeLessThan(90)
    // rd-design-1 D16: while typing, 11 px out of the frame's corner there is no data-turn
    const out = { x: TEXT.x + TEXT.width + 11, y: TEXT.y - 11 }
    expect(await turnAt(page, out.x, out.y)).toBeNull()
    // keys type at the caret; arrows move the caret, not the frame
    await page.keyboard.type('!')
    await expect(texts(page).first()).toContainText('Waimea.! 9 February')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Backspace')
    await expect(texts(page).first()).toContainText('Waimea! 9 February')
    await expectBox(outline(page, 'selected'), TEXT)
    // Esc ends typing; the frame stays selected with its handles and its turn place
    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
    await expect(frame(page, 'text')).toHaveAttribute('data-selected', '')
    await expect(handles(page)).toHaveCount(8)
    expect(await turnAt(page, out.x, out.y)).toBe('ne')
    await page.keyboard.press('Escape')
    await expect(frame(page, 'text')).not.toHaveAttribute('data-selected', '')
  })

  test('TX02 New text frame: Body, the caret and no words, eight handles (M233); a press elsewhere ends typing', async ({
    page,
  }) => {
    await open(page, 'New text frame')
    await toFit(page)
    const t = page.locator('.pk-text-frame[data-style="body"]')
    await expectBox(t, FREE)
    await expect(t).not.toHaveAttribute('data-empty', '')
    await expect(caret(page)).toHaveCount(1)
    await expectBox(outline(page, 'selected'), FREE)
    // M233 (`07b`): the eight handles stay while typing; no + of the empty frame (the one + is the title's, at rest)
    await expectEightHandles(page)
    await expect(over(page)).toHaveCount(1)
    await expect(over(page)).toHaveAttribute('data-mark', 'rest')
    const type = await t.locator('.pk-text-frame-box').evaluate((el) => {
      const s = getComputedStyle(el)
      return {
        size: parseFloat(s.fontSize),
        line: parseFloat(s.lineHeight),
        weight: s.fontWeight,
      }
    })
    // Body 400 0.92cqw / 1.45
    expect(type.size).toBeCloseTo(0.0092 * 1224, 2)
    expect(type.line / type.size).toBeCloseTo(1.45, 3)
    expect(type.weight).toBe('400')
    expect(
      await turnAt(page, FREE.x + FREE.width + 11, FREE.y + FREE.height + 11),
    ).toBeNull()
    // the tool keys type
    await page.keyboard.type('vft')
    await expect(t).toHaveText('vft')
    await expect(table(page)).not.toHaveAttribute('data-tool', /.+/)
    // a press on the paper elsewhere: typing ends, the frame stays selected
    await page.mouse.click(SPREAD.x + 700, SPREAD.y + 380)
    await expect(caret(page)).toHaveCount(0)
    await expect(frame(page, 'text-new')).toHaveAttribute('data-selected', '')
    await expect(handles(page)).toHaveCount(8)
  })

  test('Enter and a double click put the caret into a text frame', async ({
    page,
  }) => {
    await open(page, 'Selected')
    await page.locator('body').press('Enter')
    await expect(caret(page)).toHaveCount(1)
    // M233: the caret in, the handles and the + clear of the corner stay
    await expectEightHandles(page)
    await expectOverClear(page)
    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
    await open(page, 'At rest')
    await page.mouse.dblclick(TEXT.x + 60, TEXT.y + 30)
    await expect(caret(page)).toHaveCount(1)
    await expect(frame(page, 'text')).toHaveAttribute('data-selected', '')
    await expectEightHandles(page)
    await expectOverClear(page)
    // a photo frame takes no caret: Enter moves its photo instead (D20, its handles leave)
    await open(page, 'Frame selected', 'frame-selection-handles')
    await page.locator('body').press('Enter')
    await expect(caret(page)).toHaveCount(0)
    await expect(page.locator('[data-crop]')).toHaveCount(1)
    await expect(handles(page)).toHaveCount(0)
  })

  test('D16 the Text tool: a click makes 60 × 14 mm with the caret, moved inside the page; Esc keeps it selected', async ({
    page,
  }) => {
    await open(page, 'At rest')
    const before = await frames(page).count()
    await tool(page, 'Text').click()
    await expect(table(page)).toHaveAttribute('data-tool', 'text')
    await page.mouse.click(100, 300)
    await expect(frames(page)).toHaveCount(before + 1)
    const made = frames(page).last()
    await expectBox(made, { x: 100, y: 300, width: 60 * PX, height: 14 * PX })
    await expect(caret(page)).toHaveCount(1)
    await expect(made).toHaveAttribute('data-selected', '')
    // M233: 26.4 px tall, the caret in: the four handles of `sides` (rd-masters-1 handleSet)
    await expect(handles(page)).toHaveCount(4)
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'sides',
    )
    // the tool goes back to Select
    await expect(table(page)).not.toHaveAttribute('data-tool', /.+/)
    await expect(tool(page, 'Select')).toHaveAttribute('data-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
    await expect(made).toHaveAttribute('data-selected', '')
    // left empty it stays, its edge and the word once let go
    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-text-frame[data-empty]')).toHaveCount(1)
    // near page 7's lower right corner: moved inside the page
    await page.locator('body').press('t')
    await page.mouse.click(560, 610)
    await expectBox(frames(page).last(), {
      x: SPREAD.x + 280 * PX - 60 * PX,
      y: SPREAD.y + 396 - 14 * PX,
      width: 60 * PX,
      height: 14 * PX,
    })
    await expect(caret(page)).toHaveCount(1)
  })

  test('D16 the Text tool: a drag draws a text frame with the caret', async ({
    page,
  }) => {
    await open(page, 'At rest')
    const before = await frames(page).count()
    await page.locator('body').press('t')
    await page.mouse.move(100, 300)
    await page.mouse.down()
    await page.mouse.move(190, 360, { steps: 8 })
    await page.mouse.up()
    await expect(frames(page)).toHaveCount(before + 1)
    const made = await box(frames(page).last())
    expect(made.width).toBeGreaterThan(60)
    expect(made.height).toBeGreaterThan(40)
    await expect(caret(page)).toHaveCount(1)
    await page.keyboard.type('Hi')
    await expect(page.locator('.pk-text-frame[data-style="body"]')).toHaveText(
      'Hi',
    )
  })

  test('rd-masters-1 D16: a short side, text left out, selected: the + at its resting place, no handle on it', async ({
    page,
  }) => {
    await open(page, 'At rest')
    await page.locator('body').press('t')
    await page.mouse.click(100, 300)
    // three lines in a 14 mm frame: text is left out
    await page.keyboard.type('One')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Two')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Three')
    await page.keyboard.press('Escape')
    const made = await box(frames(page).last())
    // 26.4 px tall: a short side, the four handles of `sides`
    await expect(handles(page)).toHaveCount(4)
    // its + after the title frame's
    await expect(over(page)).toHaveCount(2)
    const mark = over(page).last()
    await expect(mark).toHaveAttribute('data-mark', 'rest')
    await expectBox(mark, {
      x: made.x + made.width - 2 - 13,
      y: made.y + made.height - 2 - 13,
    })
    const plus = await box(mark)
    for (const h of await handles(page).all())
      expect(overlaps(plus, await box(h))).toBe(false)
  })
})
