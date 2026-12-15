import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The words follow the box (redesign stage rd-design, item D27): Designer spec `rd-design-2` 1.4's lines (a Title
// shows the whole lines its height holds, counted from millimetres; the `+` and `N line(s) hidden` come and go
// during a handle drag), section 2 (TX09–TX12, `parent-spreads` nn 11), §3 D27. TX01, TX09, TX12 and nn 11 open at
// 160 %, TX10, TX11 at Fit. 1440 × 900, ≤ 0.5 px.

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

/** A handle's box against its centre, ≤ 0.5 px. */
async function expectCentre(loc: Locator, at: Point) {
  await expect
    .poll(
      async () => {
        const b = await box(loc)
        return Math.max(
          Math.abs(b.x + b.width / 2 - at.x),
          Math.abs(b.y + b.height / 2 - at.y),
        )
      },
      `${loc.toString()} centre ${JSON.stringify(at)}`,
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
const handleSet = (page: Page) => page.locator('.pk-handles')
const over = (page: Page) => page.locator('.pk-text-over')
const warn = (page: Page) => page.locator('.pk-insp-warn')
const field = (page: Page, name: string) =>
  page.getByRole('textbox', { name, exact: true })
/** A Title's lines: the first child of its box, clipped at `--pk-lines`. */
const titleLines = (scope: Page | Locator) =>
  scope.locator('.pk-text-frame[data-style="title"] .pk-text-frame-box > div')

/** The lines a frame's lines' box shows (its height in lines) and holds (all of them). */
async function lines(inner: Locator) {
  return inner.evaluate((el) => {
    const lh = parseFloat(getComputedStyle(el).lineHeight)
    return {
      shown: Math.round(el.clientHeight / lh),
      all: Math.round(el.scrollHeight / lh),
    }
  })
}

/** TX01 `Typing` at 160 %: the title frame, its S handle's centre, the caret's corner (`d-measure.txt`). */
const TX01 = { x: 166.63, y: 162.93, width: 412.65, height: 139 }
const S = { x: 372.95, y: 301.92 }
/** The caret after `Bangkok.` (the caption's part and its full stop, on the sample book's Title). */
const CARET = { x: 340.95, y: 221.45 }
/** S dragged 155 to row 2's bottom (102.5 mm; the lying guide was there before it moved to 06's top, Designer Spec
 *  rd-demo-book 4): the box, the snap line and its label `row 2` (Spec §3, `07c`). */
const TALL = { ...TX01, height: 295.5 }
const GUIDE = { x: 93.2, y: 457.45, width: 486.1, height: 1 }
const GUIDE_LABEL = { x: 43.2, y: 448.45, width: 42, height: 19 }
const CAUGHT = 'row 2'

/** Dark ink (the Title's #232220) in the title's third line's band, y 285–315 of the window; x 174–360 leaves out
 *  the frame's line, its handles and the `+`. Read from one clipped screenshot of the selected frame. */
async function thirdLineInk(page: Page) {
  const b = await box(selected(page))
  const points: Point[] = []
  for (let y = 285; y <= 315; y += 2)
    for (let x = 174; x <= 360; x += 2) points.push({ x: x - b.x, y: y - b.y })
  const rgba = await pixelsAt(selected(page), points)
  return rgba.filter((c) => Math.max(...c.slice(0, 3)) < 90).length
}

async function expectHidden(page: Page, n: number) {
  if (n === 0) {
    await expect(over(page)).toHaveCount(0)
    await expect(warn(page)).toHaveCount(0)
    return
  }
  await expect(over(page)).toHaveCount(1)
  await expect(warn(page)).toHaveText(
    `Text overflows the frame, ${String(n)} line${n === 1 ? '' : 's'} hidden`,
  )
}

test.describe('D27: a Title shows the whole lines its frame holds (rd-design-2 1.4)', () => {
  test('TX01: S dragged to the guide while typing: three lines painted, no + nor warning; read live on the way; Ctrl Z gives them back', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expectBox(selected(page), TX01)
    await expect(caret(page)).toHaveCount(1)
    await expect(lines(titleLines(page))).resolves.toEqual({ shown: 2, all: 3 })
    await expectHidden(page, 1)
    await expect(field(page, 'H')).toHaveValue('39.8')

    // 26 px down: row 2's top (H 44.75) catches the bottom within the grid's 16 px (rd-prod-w3 KD6; H 47.2 with
    // the old 6 px): still two lines, the + and the warning
    await page.mouse.move(S.x, S.y)
    await page.mouse.down()
    await page.mouse.move(S.x, S.y + 26, { steps: 8 })
    await expect(field(page, 'H')).toHaveValue('44.7')
    await expect.poll(async () => (await lines(titleLines(page))).shown).toBe(2)
    await expectHidden(page, 1)
    expect(await thirdLineInk(page)).toBe(0)

    // 40 px (H 51.2): the third line needs H ≥ 48.3, so it shows, and neither the + nor the warning
    await page.mouse.move(S.x, S.y + 40, { steps: 4 })
    await expect(field(page, 'H')).toHaveValue('51.2')
    await expect.poll(async () => (await lines(titleLines(page))).shown).toBe(3)
    await expectHidden(page, 0)

    // 155 (to the guide), held
    await page.mouse.move(S.x, S.y + 155, { steps: 12 })
    await expectBox(selected(page), TALL)
    await expect(selected(page)).toHaveAttribute('data-open', 'b')
    await expect(lines(titleLines(page))).resolves.toEqual({ shown: 3, all: 3 })
    expect(await thirdLineInk(page)).toBeGreaterThan(20)
    await expectHidden(page, 0)
    await expectBox(page.locator('.pk-snap-line'), GUIDE)
    await expect(page.locator('.pk-snap-label')).toHaveText(CAUGHT)
    await expectBox(caret(page), CARET)
    await page.mouse.up()

    // let go, Ctrl Z: H 39.8, the + back, the words and the caret stay
    await expect(field(page, 'H')).toHaveValue('84.5')
    await page.keyboard.press('Control+z')
    await expect(field(page, 'H')).toHaveValue('39.8')
    await expectBox(selected(page), TX01)
    await expectHidden(page, 1)
    await expect(lines(titleLines(page))).resolves.toEqual({ shown: 2, all: 3 })
    await expect(page.locator('.pk-text-frame').first()).toContainText(
      'Bangkok. June',
    )
    await expect(caret(page)).toHaveCount(1)
    await expectBox(caret(page), CARET)
    await expect(table(page)).toBeFocused()
  })

  test('TX09 Sized while typing: the box at the guide, three lines, no +, no warning, the guide caught', async ({
    page,
  }) => {
    await open(page, 'Sized while typing')
    await expectBox(selected(page), TALL)
    await expect(selected(page)).toHaveAttribute('data-open', 'b')
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'line')
    await expect(handles(page)).toHaveCount(8)
    await expect(lines(titleLines(page))).resolves.toEqual({ shown: 3, all: 3 })
    expect(await thirdLineInk(page)).toBeGreaterThan(20)
    await expect(caret(page)).toHaveCount(1)
    await expectBox(caret(page), { ...CARET, width: 2.57, height: 43.08 })
    await expectHidden(page, 0)
    await expectBox(page.locator('.pk-snap-line'), GUIDE)
    await expectBox(page.locator('.pk-snap-label'), GUIDE_LABEL)
    await expect(page.locator('.pk-snap-label')).toHaveText(CAUGHT)
    await expect(field(page, 'H')).toHaveValue('84.5')
  })

  test('TX10 A click of the Text tool: the small Body frame at Fit, sides, the caret in, no word Text; E 30 → W 77 at the column edge, sides held and after', async ({
    page,
  }) => {
    await open(page, 'A click of the Text tool')
    const b = { x: 75.93, y: 256.93, width: 113.14, height: 26.39 }
    await expectBox(selected(page), b)
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expect(handles(page)).toHaveCount(4)
    const at: Record<string, Point> = {
      n: { x: 132.49, y: 250.43 },
      e: { x: 195.57, y: 270.13 },
      s: { x: 132.49, y: 289.82 },
      w: { x: 69.43, y: 270.13 },
    }
    for (const [side, c] of Object.entries(at))
      await expectCentre(page.locator(`.pk-handle[data-handle="${side}"]`), c)
    await expectBox(caret(page), {
      x: 79.87,
      y: 260.89,
      width: 1.5,
      height: 9.71,
    })
    await expect(page.locator('.pk-text-frame[data-empty]')).toHaveCount(0)
    await expect(field(page, 'W')).toHaveValue('60')

    const e = at.e ?? { x: 0, y: 0 }
    await page.mouse.move(e.x, e.y)
    await page.mouse.down()
    await page.mouse.move(e.x + 30, e.y, { steps: 8 })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    // Spec §3 reads 75.9 (60 + 30 px at Fit, 1.886 px/mm) unsnapped; the kit's snap (on by default, rd-design 4.5)
    // catches the column edge at X 95 mm, 2.1 px further, so the field reads 77
    await expect(page.locator('.pk-snap-line')).toHaveCount(1)
    await expect(field(page, 'W')).toHaveValue('77')
    await page.mouse.up()
    await expect(field(page, 'W')).toHaveValue('77')
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expect(caret(page)).toHaveCount(1)
  })

  test('TX10 with Snap off in the bar: E 30 → W 75.9 (Spec §3), sides held and after', async ({
    page,
  }) => {
    await open(page, 'A click of the Text tool')
    const snap = page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('group', { name: 'View' })
      .getByRole('button', { name: 'Snap' })
    await snap.click()
    await expect(snap).toHaveAttribute('aria-pressed', 'false')
    await expect(caret(page)).toHaveCount(1)
    const e = { x: 195.57, y: 270.13 }
    await page.mouse.move(e.x, e.y)
    await page.mouse.down()
    await page.mouse.move(e.x + 30, e.y, { steps: 8 })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expect(page.locator('.pk-snap-line')).toHaveCount(0)
    await expect(field(page, 'W')).toHaveValue('75.9')
    await page.mouse.up()
    await expect(field(page, 'W')).toHaveValue('75.9')
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expect(caret(page)).toHaveCount(1)
  })

  test('TX11 Small frame, typing: the line typed, the caret after its last letter, the box of TX10', async ({
    page,
  }) => {
    await open(page, 'Small frame, typing')
    await expectBox(selected(page), {
      x: 75.93,
      y: 256.93,
      width: 113.14,
      height: 26.39,
    })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    const words = page.locator('.pk-text-frame[data-style="body"]').last()
    await expect(words).toHaveText('Bangkok, June')
    await expect(caret(page)).toHaveCount(1)
    const [c, w] = [
      await box(caret(page)),
      await box(words.locator('.pk-text-frame-box > div')),
    ]
    // after the last letter: nothing of the line to its right
    expect(c.x).toBeGreaterThan(w.x + 40)
    // its one line shows (the `+` on the page is the spread's Title's, left out at rest)
    await expect(warn(page)).toHaveCount(0)
  })

  test('TX12 Small frame at 160 %: the box and the line set with 8 handles', async ({
    page,
  }) => {
    await open(page, 'Small frame at 160 %')
    await expectBox(selected(page), {
      x: 126.93,
      y: 162.93,
      width: 209.83,
      height: 48.96,
    })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'line')
    await expect(handles(page)).toHaveCount(8)
    await expect(caret(page)).toHaveCount(1)
  })

  test('parent-spreads Item typed in: the running head at 160 %, sides, the caret at its end', async ({
    page,
  }) => {
    await open(page, 'Item typed in', 'parent-spreads')
    // the head's box as wide as the page's type area, 244 mm (M279; was 79.6 mm, 279.33)
    await expectBox(frame(page, 'head-l'), {
      x: 159.13,
      y: 157.69,
      width: 855.91,
      height: 30.17,
    })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    // at the end of the head's `Thailand, summer 2026` (rd-demo-book: the sample's title; the Studio's shorter one
    // put it at 429.53)
    await expectBox(caret(page), {
      x: 462.51,
      y: 162.58,
      width: 1.48,
      height: 20.41,
    })
  })

  for (const scenario of [
    'At rest',
    'Under the pointer',
    'Selected',
    'Empty, at rest',
  ])
    test(`${scenario}: the Title paints two lines as before`, async ({
      page,
    }) => {
      await open(page, scenario)
      const inner = titleLines(page)
      await expect(lines(inner)).resolves.toEqual({ shown: 2, all: 3 })
      // the second line is painted: ink in its band
      const b = await box(inner)
      const lh = b.height / 2
      const points: Point[] = []
      for (let y = lh + 2; y < 2 * lh - 2; y += 1)
        for (let x = 1; x < b.width - 1; x += 2) points.push({ x, y })
      const rgba = await pixelsAt(inner, points)
      expect(
        rgba.filter((c) => Math.max(...c.slice(0, 3)) < 120).length,
      ).toBeGreaterThan(5)
    })

  // the sample book's Title is on pages 1–2 (`Thailand,` / `summer 2026`); pages 7–8 have none at rest
  test('the whole book’s cell of pages 1–2: the Title shows its two lines', async ({
    page,
  }) => {
    await open(page, 'Book', 'spread-list-panel')
    const paper = page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('list')
      .getByRole('listitem')
      .filter({
        has: page.getByRole('group', { name: 'Pages 1–2', exact: true }),
      })
      .locator('.pk-spread')
    await expect(lines(titleLines(paper))).resolves.toEqual({
      shown: 2,
      all: 2,
    })
  })
})
