import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A text frame typed in keeps its handles and they size it (redesign stage rd-design, item D26, M241): Designer
// spec `rd-design-2` 1.2 (what the pointer meets while the caret is in: a handle's hit, then the frame's box and its
// 2 px line as the text, then the rest), 1.3 (a handle pulled while typing: `Size frame`, the caret and the focus
// stay; Esc while held gives the size back and keeps typing; keys type nothing while held), §3 D26.
// TX01, TX02 open at 160 % (`07`, `07b`). 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>
interface Point {
  x: number
  y: number
}

async function open(page: Page, scenario: string, slug = 'text-frames') {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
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
  await expect
    .poll(
      async () => {
        const b = await box(loc)
        return Math.max(
          ...Object.entries(want).map(([k, v]) =>
            Math.abs(b[k as keyof Box] - v),
          ),
        )
      },
      `${loc.toString()} ${JSON.stringify(want)}`,
    )
    .toBeLessThanOrEqual(0.5)
}

const table = (page: Page) => page.locator('.pk-design-table')
const frame = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const caret = (page: Page) => page.locator('.pk-text-caret')
const selected = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const handles = (page: Page) => page.locator('.pk-handle')
const field = (page: Page, name: string) =>
  page.getByRole('textbox', { name, exact: true })
const tool = (page: Page, name: string) =>
  page.locator(`.pk-spreadbar .pk-tool[aria-label="${name}"]`)

/** TX01 `Typing` at 160 %: the title frame and its handles' centres (`d-measure.txt`). */
const TX01 = { x: 166.63, y: 162.93, width: 412.65, height: 139 }
const E = { x: 579.28, y: 232.43 }
const SE = { x: 579.28, y: 301.92 }
const N = { x: 372.95, y: 162.93 }
const HANDLES: Record<string, Point & { cursor: string }> = {
  nw: { x: 166.63, y: 162.93, cursor: 'nwse-resize' },
  n: { ...N, cursor: 'ns-resize' },
  ne: { x: 579.28, y: 162.93, cursor: 'nesw-resize' },
  w: { x: 166.63, y: 232.43, cursor: 'ew-resize' },
  e: { ...E, cursor: 'ew-resize' },
  sw: { x: 166.63, y: 301.92, cursor: 'nesw-resize' },
  s: { x: 372.95, y: 301.92, cursor: 'ns-resize' },
  se: { ...SE, cursor: 'nwse-resize' },
}
/** 11 px out of the NE corner: the turn place once typing ends. */
const OUT_NE = { x: 590.28, y: 151.93 }

/** Press at `from`, move by `by` in steps (past the 3 px start), the button left down. */
async function hold(page: Page, from: Point, by: Point) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 8 })
}

async function drag(page: Page, from: Point, by: Point) {
  await hold(page, from, by)
  await page.mouse.up()
}

/** The cursor the pointer shows at a point (the topmost element there). */
async function cursorAt(page: Page, at: Point) {
  await page.mouse.move(at.x, at.y)
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return el ? getComputedStyle(el).cursor : null
  }, at)
}

/** The table's turn place after the pointer comes to a point (from elsewhere, so the move is seen). */
async function turnAt(page: Page, at: Point) {
  await page.mouse.move(700, 700)
  await page.mouse.move(at.x, at.y, { steps: 2 })
  return table(page).evaluate((t: HTMLElement) => t.dataset.turn ?? null)
}

/** The top bar's Undo names `text` in its tooltip. */
async function expectUndo(page: Page, text: string) {
  await page.mouse.move(1153, 28)
  await page.getByRole('button', { name: 'Undo', exact: true }).hover()
  await expect(page.getByRole('tooltip')).toContainText(text)
  await page.mouse.move(700, 120)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
}

/** The selected 2 px line painted at its right edge (ink, not the paper). */
async function expectRightLinePainted(page: Page) {
  const b = await box(selected(page))
  const [px = []] = await pixelsAt(selected(page), [
    // a quarter down: the E handle covers the middle
    { x: b.width - 1, y: b.height / 4 },
  ])
  expect(Math.min(...px.slice(0, 3))).toBeLessThan(90)
}

async function expectTyping(page: Page) {
  await expect(caret(page)).toHaveCount(1)
  await expect(table(page)).toBeFocused()
}

test.describe('D26: a text frame typed in is sized by its handles (M241)', () => {
  test('TX01: E 40 sizes while typing, one Size frame step, the next key goes in at the caret; Ctrl Z gives W back', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    await expectBox(selected(page), TX01)
    await expect(field(page, 'W')).toHaveValue('118')

    await hold(page, E, { x: 40, y: 0 })
    await expectBox(selected(page), { ...TX01, width: 452.65 })
    await expect(table(page)).toHaveAttribute('data-typing-on', '')
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'line',
    )
    await expect(caret(page)).toHaveCount(1)
    await expect(field(page, 'W')).toHaveValue('129.4')
    await page.mouse.up()
    await expectBox(selected(page), { ...TX01, width: 452.65 })
    await expectRightLinePainted(page)
    await expectTyping(page)
    await expectUndo(page, 'Undo Size frame')

    // Ctrl Z gives the size back only: W 118, the words as they were, one caret
    const words = page.locator('.pk-text-frame').first()
    await page.keyboard.press('Control+z')
    await expectBox(selected(page), TX01)
    await expect(field(page, 'W')).toHaveValue('118')
    await expect(words).toContainText('Bangkok. June')
    await expectTyping(page)

    // typing goes on at the caret
    await page.keyboard.press('Z')
    await expect(words).toContainText('Bangkok.Z June')
  })

  test('TX01: after the E drag the next key goes in at the caret', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    await drag(page, E, { x: 40, y: 0 })
    await expectBox(selected(page), { ...TX01, width: 452.65 })
    await page.keyboard.press('Z')
    await expect(page.locator('.pk-text-frame').first()).toContainText(
      'Bangkok.Z June',
    )
    await expectTyping(page)
  })

  test('TX01: SE 30, 30 and N 30 up size by those amounts; Esc while held gives the size back and keeps typing; keys type nothing while held', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    // SE 40, 40 (title kept for the test ratchet): 30 px across and down now end within the grid's 16 px pull of a
    // column and of row 2's top (rd-prod-w3 KD6); 40 px each way (W as the E drag below, H 51.2) are clear of them
    await drag(page, SE, { x: 40, y: 40 })
    await expectBox(selected(page), { ...TX01, width: 452.65, height: 179 })
    await expectTyping(page)
    await drag(page, { x: N.x + 15, y: N.y }, { x: 0, y: -30 })
    await expectBox(selected(page), {
      ...TX01,
      y: TX01.y - 30,
      width: 452.65,
      height: 209,
    })
    await expectTyping(page)

    const words = page.locator('.pk-text-frame').first()
    const before = await words.textContent()
    const now = await box(selected(page))
    await hold(
      page,
      { x: now.x + now.width, y: now.y + now.height / 2 },
      {
        x: 40,
        y: 0,
      },
    )
    await expectBox(selected(page), { ...now, width: now.width + 40 })
    await page.keyboard.press('Q')
    await page.keyboard.press('Backspace')
    await expect(words).toHaveText(before ?? '')
    await page.keyboard.press('Escape')
    await expectBox(selected(page), now)
    await expect(caret(page)).toHaveCount(1)
    await page.mouse.up()
    await expectBox(selected(page), now)
    await expectTyping(page)
    await expect(words).toHaveText(before ?? '')
    // the next Esc ends typing
    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
  })

  test('TX01: the words, the box and the 2 px line are the text; each handle its sizing cursor; no turn place; a press on the words moves nothing; Esc brings the turn place back', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    await expect(frame(page, 'text')).toHaveAttribute('data-typing', '')
    // the line probed on the frame's left edge: its top edge lies on the lying guide (18 mm, the arranged spread's
    // top), whose own cursor is row-resize
    for (const at of [
      { x: 288, y: 195 },
      { x: 537, y: 290 },
      { x: 166, y: 270 },
    ])
      expect(await cursorAt(page, at), JSON.stringify(at)).toBe('text')
    for (const [id, h] of Object.entries(HANDLES))
      expect(await cursorAt(page, h), id).toBe(h.cursor)
    expect(await turnAt(page, OUT_NE)).toBeNull()

    await drag(page, { x: 288, y: 195 }, { x: 60, y: 30 })
    await expectBox(selected(page), TX01)
    await expectTyping(page)

    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(8)
    await expect(frame(page, 'text')).not.toHaveAttribute('data-typing', '')
    expect(await turnAt(page, OUT_NE)).toBe('ne')
  })

  test('TX01: a press outside the frame ends typing and leaves it selected', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    await page.mouse.click(372.95, 380)
    await expect(caret(page)).toHaveCount(0)
    await expect(frame(page, 'text')).toHaveAttribute('data-selected', '')
    await expect(table(page)).not.toHaveAttribute('data-typing-on', '')
  })

  test('TX01 with the Text tool held: E handle ew-resize, the words text, the table under the frame crosshair; the E drag sizes', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(caret(page)).toHaveCount(1)
    await tool(page, 'Text').click()
    await expect(table(page)).toHaveAttribute('data-tool', 'text')
    await expect(caret(page)).toHaveCount(1)
    expect(await cursorAt(page, E)).toBe('ew-resize')
    expect(await cursorAt(page, { x: 288, y: 195 })).toBe('text')
    expect(await cursorAt(page, { x: N.x, y: SE.y + 40 })).toBe('crosshair')
    await drag(page, E, { x: 40, y: 0 })
    await expectBox(selected(page), { ...TX01, width: 452.65 })
    await expect(caret(page)).toHaveCount(1)
  })

  test('TX02 New text frame: SE 40, 30 → W 88.4, H 93.1, the caret stays', async ({
    page,
  }) => {
    await open(page, 'New text frame')
    await expect(caret(page)).toHaveCount(1)
    const b = await box(selected(page))
    // SE 40, 50 (title kept for the test ratchet): 30 px down (H 93.1) now lies within the grid's 16 px of the row
    // line at H 89.5 and is caught there (rd-prod-w3 KD6); 50 px down lands clear of the rows
    await drag(page, { x: b.x + b.width, y: b.y + b.height }, { x: 40, y: 50 })
    await expect(field(page, 'W')).toHaveValue('88.4')
    await expect(field(page, 'H')).toHaveValue('98.8')
    await expectTyping(page)
  })

  // Spec §3 read 79.6 → 88.1; since M279 (Round 93 hand-off C4) the head is as wide as the page's type area, 244 mm
  // (`HEAD_W`), and 30 px at 160 % are 8.54 mm, so the field reads 244 → 252.6 (the 30 px drag lands a hair past 8.54 mm; the test keeps its first name)
  test('parent-spreads: the item selected, Enter, E 30 → W 79.6 → 88.2 (+30 px), sides, one caret', async ({
    page,
  }) => {
    await open(page, 'Item selected', 'parent-spreads')
    const head = frame(page, 'head-l')
    await expect.poll(async () => Math.round((await box(head)).width)).toBe(856)
    await expect(field(page, 'W')).toHaveValue('244')
    await table(page).focus()
    await page.keyboard.press('Enter')
    await expect(caret(page)).toHaveCount(1)
    const b = await box(head)
    await drag(
      page,
      { x: b.x + b.width, y: b.y + b.height / 2 },
      {
        x: 30,
        y: 0,
      },
    )
    await expectBox(head, { ...b, width: b.width + 30 })
    await expect(field(page, 'W')).toHaveValue('252.6')
    await expect(page.locator('.pk-handles')).toHaveAttribute(
      'data-handles',
      'sides',
    )
    await expect(caret(page)).toHaveCount(1)
    await expect(table(page)).toBeFocused()
  })
})
