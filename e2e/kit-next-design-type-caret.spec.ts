import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A click puts the caret, picked words get their ground (redesign stage rd-design, item D28): Designer spec
// `rd-design-2` 1.4 (the click) and its addendum `rd-design-2-1` 1.1–1.4 (the pick, its ground, the keys), section 2
// (TX13–TX19, `parent-spreads` nn 12) and section 3's D28 list. 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
const GROUND = 'rgba(18, 19, 17, 0.16)'
/* The Title's lines are the sample book's (`Rain at night,` / `Bangkok, June` / `2026`, the hero's caption
   `Rain at night, Bangkok`, its date `June 2026`); the words' x and widths were read live on this book (Designer
   Spec rd-demo-book 4, R2), the lines' y and heights are the Spec's. Each ground is also checked against its words. */
/** The caret after `June` on the Title's second line (TX15, TX16). */
const JUNE_END = 430.04
/** A line without the caret's box stands this much higher (Spec rd-design-2-1 §0: 1.84). */
const CARET_LIFT = 1.84

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>
interface Point {
  x: number
  y: number
}

async function open(page: Page, scenario: string, slug = 'text-frames') {
  // the same hash again keeps the last screen: a fresh load each time
  await page.goto('about:blank')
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

const caret = (page: Page) => page.locator('.pk-text-caret')
const picks = (page: Page) => page.locator('.pk-text-pick')
const selected = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const handles = (page: Page) => page.locator('.pk-handle')
const handleSet = (page: Page) => page.locator('.pk-handles')
const warn = (page: Page) =>
  page.locator('aside[aria-label="Inspector"] .pk-insp-warn')
const textField = (page: Page) =>
  page
    .locator('aside[aria-label="Inspector"]')
    .getByRole('textbox', { name: 'Text' })
/** A text frame's type on the page (`PaperText`, by its frame's id). */
const words = (page: Page, id: string) =>
  page.locator(`.pk-text-frame[data-text-id="${id}"]`)

/** The client rects (one per line) of the shown words `needle` (its `nth` match) in a frame's lines, read by a
 *  `Range` over the text nodes (the caret's span and the `<br>`s hold no character of it). */
async function wordRects(
  page: Page,
  id: string,
  needle: string | null,
  nth = 0,
): Promise<Box[]> {
  return words(page, id).evaluate(
    (el, [n, k]) => {
      const inner = el.querySelector('.pk-text-frame-box > div')
      if (!inner) return []
      const nodes: Text[] = []
      const walk = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode(); t; t = walk.nextNode())
        nodes.push(t as Text)
      const all = nodes.map((t) => t.data).join('')
      const range = document.createRange()
      // null: the whole text (its characters only, not the caret's box)
      const want = n ?? all
      {
        let at = -1
        for (let i = 0; i <= k; i++) at = all.indexOf(want, at + 1)
        if (at < 0) return []
        const place = (o: number, end: boolean): [Text, number] => {
          let rest = o
          for (const t of nodes) {
            if (rest < t.data.length || (end && rest === t.data.length))
              return [t, rest]
            rest -= t.data.length
          }
          const last = nodes.at(-1)
          if (!last) throw new Error('no text')
          return [last, last.data.length]
        }
        range.setStart(...place(at, false))
        range.setEnd(...place(at + want.length, true))
      }
      const rows: { x: number; y: number; width: number; height: number }[] = []
      for (const r of range.getClientRects()) {
        if (r.width === 0) continue
        const row = rows.find((q) => Math.abs(q.y - r.top) < 2)
        if (row) {
          const right = Math.max(row.x + row.width, r.right)
          row.x = Math.min(row.x, r.left)
          row.width = right - row.x
        } else
          rows.push({ x: r.left, y: r.top, width: r.width, height: r.height })
      }
      return rows
    },
    [needle, nth] as const,
  )
}

/** The first line's rect of the shown words `needle` (its `nth` match); throws when they are not there. */
async function wordRect(
  page: Page,
  id: string,
  needle: string,
  nth = 0,
): Promise<Box> {
  const [r] = await wordRects(page, id, needle, nth)
  if (!r) throw new Error(`no ${needle} in ${id}`)
  return r
}

/** The `n`-th ground's box. */
const ground = (page: Page, n: number) => box(picks(page).nth(n))

/** `a` equals `b` within 0.5 px. */
const near = (a: number, b: number, what: string) => {
  expect(
    Math.abs(a - b),
    `${what}: ${String(a)} ≠ ${String(b)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Each ground's left and right are those of its words, read in the same page (≤ 0.5 px). */
async function expectOverWords(
  page: Page,
  id: string,
  each: [string | null, number?][],
) {
  await expect(picks(page)).toHaveCount(each.length)
  for (const [n, [needle, nth = 0]] of each.entries()) {
    const g = await box(picks(page).nth(n))
    const rows = await wordRects(page, id, needle, nth)
    const w = rows.find((r) => r.y + r.height / 2 > g.y && r.y < g.y + g.height)
    expect(w, `${String(needle)} under ground ${String(n)}`).toBeDefined()
    if (!w) continue
    expect(Math.abs(g.x - w.x), `ground ${String(n)} left`).toBeLessThanOrEqual(
      0.5,
    )
    expect(
      Math.abs(g.x + g.width - (w.x + w.width)),
      `ground ${String(n)} right`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** The grounds: their colour, their place after the lines' `<div>`, and their paint (the paper under the top of
 *  the first ground is darkened by ink at 16 %; the paper beside it is not). */
async function expectGroundPaint(page: Page, id: string, out = 3) {
  const first = picks(page).first()
  await expect(first).toHaveCSS('background-color', GROUND)
  const order = await words(page, id).evaluate((el) => {
    const b = el.querySelector('.pk-text-frame-box')
    return [...(b?.children ?? [])].map((c) => c.tagName + c.className)
  })
  expect(order[0]).toBe('DIV')
  expect(order.slice(1).every((t) => t === 'Ipk-text-pick')).toBe(true)
  const f = await box(words(page, id))
  const g = await box(first)
  const y = g.y - f.y + 1.5
  const [inside = [], outside = []] = await pixelsAt(words(page, id), [
    { x: g.x - f.x + 1, y },
    { x: g.x - f.x - out, y },
  ])
  // paper × 0.84 + ink (18, 19, 17) × 0.16, each channel ± 3
  for (const c of [0, 1, 2]) {
    const paper = outside[c] ?? 0
    const ink = [18, 19, 17][c] ?? 0
    expect(
      Math.abs((inside[c] ?? 0) - (paper * 0.84 + ink * 0.16)),
    ).toBeLessThanOrEqual(3)
  }
}

/** The caret on a hidden line is not drawn (rd-design-2 1.4): it lies wholly under the lines' clip, so nothing
 *  of it paints (its span stays: Enter at Fit puts the caret there too, `kit-next-design-text` holds one). */
async function expectCaretClipped(page: Page, id: string) {
  await expect(caret(page)).toHaveCount(1)
  const lines = await box(words(page, id).locator('.pk-text-frame-box > div'))
  const c = await box(caret(page))
  expect(c.y).toBeGreaterThanOrEqual(lines.y + lines.height - 0.5)
}

/** A click in a frame's words, then a key; the frame's words after it. */
async function clickType(page: Page, at: Point, key: string) {
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press(key)
}

test.describe('D28: a click puts the caret (rd-design-2 1.4)', () => {
  test('TX11: between `Bangkok,` and `June`, 2 px inside the left edge, right of the last letter', async ({
    page,
  }) => {
    const id = 'text-clicked'
    await open(page, 'Small frame, typing')
    const june = await wordRect(page, id, 'J')
    const mid = june.y + june.height / 2
    await clickType(page, { x: june.x + 0.5, y: mid }, 'X')
    await expect(words(page, id)).toHaveText('Bangkok, XJune')

    await open(page, 'Small frame, typing')
    const b = await box(selected(page))
    await clickType(page, { x: b.x + 2, y: mid }, 'X')
    await expect(words(page, id)).toHaveText('XBangkok, June')

    await open(page, 'Small frame, typing')
    const last = await wordRect(page, id, 'e')
    await clickType(page, { x: last.x + last.width + 12, y: mid }, 'X')
    await expect(words(page, id)).toHaveText('Bangkok, JuneX')
    await expect(caret(page)).toHaveCount(1)
  })

  test('TX01: a click on `night` → before `Rain`; on the last letters of `Bangkok` → before the full stop', async ({
    page,
  }) => {
    await open(page, 'Typing')
    const brk = await wordRect(page, 'text', 'night')
    await page.mouse.click(brk.x + brk.width / 2, brk.y + brk.height / 2)
    const c1 = await box(caret(page))
    expect(Math.abs(c1.x - 174.5)).toBeLessThanOrEqual(2)
    expect(c1.y).toBeLessThan(brk.y + brk.height)
    expect(c1.y + c1.height).toBeGreaterThan(brk.y)
    await expect(picks(page)).toHaveCount(0)

    const ea = await wordRect(page, 'text', 'ok')
    await page.mouse.click(ea.x + ea.width * 0.75, ea.y + ea.height / 2)
    const c2 = await box(caret(page))
    expect(c2.x).toBeGreaterThanOrEqual(325)
    expect(c2.x).toBeLessThanOrEqual(339)
    expect(Math.abs(c2.y - 221.45)).toBeLessThanOrEqual(0.5)
    // the box never moved
    await expectBox(selected(page), { x: 166.63, y: 162.93 })
  })
})

test.describe('D28: picked words and their ground (rd-design-2-1 1.1–1.3, 2)', () => {
  const TX01_BOX = { x: 166.63, y: 162.93, width: 412.65, height: 139 }

  test('TX13 Live part picked: two grounds under the caption, the caret after it, the `+` and the warning stay', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    await expectBox(picks(page).nth(0), {
      x: 174.45,
      y: 168.73,
      width: 237.24,
      height: 53.53,
    })
    await expectBox(picks(page).nth(1), {
      x: 174.45,
      y: 222.26,
      width: 158.65,
      height: 51.68,
    })
    await expectBox(caret(page), {
      x: 331.78,
      y: 221.45,
      width: 2.58,
      height: 43.08,
    })
    await expectBox(selected(page), TX01_BOX)
    await expect(handles(page)).toHaveCount(8)
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'line')
    await expect(page.locator('.pk-text-over')).toHaveCount(1)
    await expect(warn(page)).toContainText('1 line hidden')
    await expectOverWords(page, 'text', [['Rain at night,'], ['Bangkok']])
    await expectGroundPaint(page, 'text')
  })

  test('TX14 Picked by a drag: `night,` and `Bangkok`', async ({ page }) => {
    await open(page, 'Picked by a drag')
    await expectBox(picks(page).nth(0), {
      x: 308.65,
      y: 168.73,
      width: 103.05,
      height: 53.53,
    })
    await expectBox(picks(page).nth(1), {
      x: 174.45,
      y: 222.26,
      width: 158.65,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 331.78, y: 221.45 })
    await expectOverWords(page, 'text', [['night,'], ['Bangkok']])
  })

  test('TX15 Word picked: `June`', async ({ page }) => {
    await open(page, 'Word picked')
    await expectBox(picks(page).first(), {
      x: 348.2,
      y: 222.26,
      width: 83.13,
      height: 51.68,
    })
    await expectBox(caret(page), { x: JUNE_END, y: 221.45 })
    await expectOverWords(page, 'text', [['June']])
  })

  test('TX16 Picked with Shift and the arrows: `Bangkok, June`, the caret at its left end', async ({
    page,
  }) => {
    await open(page, 'Picked with Shift and the arrows')
    await expectBox(picks(page).first(), {
      x: 174.45,
      y: 222.26,
      width: 256.88,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 173.18, y: 221.45 })
    await expectOverWords(page, 'text', [['Bangkok, June']])
  })

  test('TX17 Pick into the hidden line: one ground, no caret, the `+` and the warning stay', async ({
    page,
  }) => {
    await open(page, 'Pick into the hidden line')
    // the caret is not on the second line, so its words stand 1.84 px higher than with it (Spec 2-1 §0, 1.3)
    await expectBox(picks(page).first(), {
      x: 348.2,
      y: 222.26 - CARET_LIFT,
      width: 83.13,
      height: 51.68,
    })
    await expectCaretClipped(page, 'text')
    await expect(page.locator('.pk-text-over')).toHaveCount(1)
    await expect(warn(page)).toContainText('1 line hidden')
    await expectOverWords(page, 'text', [['June']])
  })

  test('TX18 Body: a picked Enter: two grounds 26.17 tall and meeting, the Enter’s piece 4.51', async ({
    page,
  }) => {
    const id = 'text-new'
    await open(page, 'Body: a picked Enter')
    await expectBox(selected(page), {
      x: 126.93,
      y: 162.93,
      width: 269.28,
      height: 295.5,
    })
    // the note's two lines: `gold mist,` ends the first one's row, so its ground carries the Enter; `a pale poncho`
    // starts the second line
    await expect(picks(page)).toHaveCount(2)
    await expectBox(picks(page).nth(0), { x: 155.5, y: 194.81, height: 26.17 })
    await expectBox(picks(page).nth(1), { x: 134.75, y: 220.94, height: 26.17 })
    // the first is `gold mist,` + 4.51 (the Enter), the second ends at `poncho`
    const mist = await wordRect(page, id, 'gold mist,')
    const pale = await wordRect(page, id, 'a pale poncho')
    const [g1, g2] = [await ground(page, 0), await ground(page, 1)]
    near(g1.x, mist.x, 'first left')
    near(g1.x + g1.width, mist.x + mist.width + 4.51, 'first right (the Enter)')
    near(g2.x, pale.x, 'second left')
    near(g2.x + g2.width, pale.x + pale.width, 'second right')
    // the rows meet
    near(g1.y + g1.height, g2.y, 'first meets second')
    // the caret after `poncho`
    const c = await box(caret(page))
    expect(Math.abs(c.x - (pale.x + pale.width))).toBeLessThanOrEqual(2)
    await expectGroundPaint(page, id)
  })

  test('TX19 Small frame, a word picked: `June` 22.4 × 14.1', async ({
    page,
  }) => {
    await open(page, 'Small frame, a word picked')
    await expectBox(picks(page).first(), {
      x: 125.82,
      y: 260.04,
      width: 22.4,
      height: 14.1,
    })
    await expectBox(selected(page), {
      x: 75.93,
      y: 256.93,
      width: 113.14,
      height: 26.39,
    })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expectBox(caret(page), {
      x: 148.02,
      y: 260.89,
      width: 1.5,
      height: 9.71,
    })
    await expectOverWords(page, 'text-clicked', [['June']])
    // the small frame lies over 05 (pages 7–8's left page), whose picture changes from pixel to pixel: the
    // ground's paint is read on its top row, mid word, against the same pixel once → has let the pick go
    const id = 'text-clicked'
    await expect(picks(page).first()).toHaveCSS('background-color', GROUND)
    const g = await box(picks(page).first())
    const at = async () => {
      const f = await box(words(page, id))
      const [px = []] = await pixelsAt(words(page, id), [
        { x: g.x - f.x + g.width / 2, y: g.y - f.y + 0.5 },
      ])
      return px
    }
    const grounded = await at()
    await page.keyboard.press('ArrowRight')
    await expect(picks(page)).toHaveCount(0)
    const bare = await at()
    // paper × 0.84 + ink (18, 19, 17) × 0.16, each channel ± 3
    for (const c of [0, 1, 2]) {
      const ink = [18, 19, 17][c] ?? 0
      expect(
        Math.abs((grounded[c] ?? 0) - (bare[c] ?? 0) * 0.84 - ink * 0.16),
      ).toBeLessThanOrEqual(3)
    }
  })

  test("parent-spreads nn 12 Item's words picked: the running head grounded whole", async ({
    page,
  }) => {
    await open(page, "Item's words picked", 'parent-spreads')
    // the head's whole `Thailand, summer 2026` (rd-demo-book: the sample's title; the Studio's shorter one picked
    // 265.11, its caret at 429.53)
    await expectBox(picks(page).first(), {
      x: 165.02,
      y: 162.69,
      width: 297.98,
      height: 20.44,
    })
    await expect(picks(page)).toHaveCount(1)
    await expectBox(caret(page), {
      x: 462.51,
      y: 162.58,
      width: 1.48,
      height: 20.41,
    })
    // the head's box as wide as the page's type area, 244 mm (M279; was 79.6 mm, 279.33)
    await expectBox(selected(page), {
      x: 159.13,
      y: 157.69,
      width: 855.91,
      height: 30.17,
    })
    await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
    await expectOverWords(page, 'head-l', [[null]])
    await expectGroundPaint(page, 'head-l')
  })
})

test.describe('D28: the keys over a pick (rd-design-2-1 1.4)', () => {
  test('TX01: Shift ← picks the full stop; Shift → lets it go', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(picks(page)).toHaveCount(0)
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(picks(page)).toHaveCount(1)
    // the full stop after `Bangkok`: its own `Range` rect, 7.58 wide
    await expectBox(picks(page).first(), {
      x: 333.13,
      y: 222.26,
      width: 7.58,
      height: 51.68,
    })
    await expectOverWords(page, 'text', [['.']])
    await expectBox(caret(page), { x: 331.78 })
    await page.keyboard.press('Shift+ArrowRight')
    await expect(picks(page)).toHaveCount(0)
    await expectBox(caret(page), { x: 340.96 })
  })

  test('TX13: `X` goes in place of the part; Backspace takes it out', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    await page.keyboard.press('X')
    await expect(words(page, 'text')).toContainText('X. June')
    await expect(picks(page)).toHaveCount(0)
    await expect(textField(page)).toContainText('X.')
    await expect(textField(page).locator('.pk-insp-chip')).toHaveText(['Date'])

    await open(page, 'Live part picked')
    await page.keyboard.press('Backspace')
    await expect(words(page, 'text')).toContainText('. June')
    await expect(words(page, 'text')).not.toContainText('Rain')
    await expect(picks(page)).toHaveCount(0)
  })

  test('TX16: ← → the caret to the pick’s ends, the pick gone', async ({
    page,
  }) => {
    await open(page, 'Picked with Shift and the arrows')
    await page.keyboard.press('ArrowLeft')
    await expect(picks(page)).toHaveCount(0)
    await expectBox(caret(page), { x: 173.18 })

    await open(page, 'Picked with Shift and the arrows')
    await page.keyboard.press('ArrowRight')
    await expect(picks(page)).toHaveCount(0)
    await expectBox(caret(page), { x: JUNE_END })
  })

  test('TX13: the E handle held 40 right keeps both grounds; Esc gives the size back, the next Esc ends typing', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    const before = await Promise.all([0, 1].map((n) => box(picks(page).nth(n))))
    await page.mouse.move(579.28, 232.43)
    await page.mouse.down()
    await page.mouse.move(619.28, 232.43, { steps: 8 })
    await expectBox(selected(page), { width: 452.65 })
    await expect(picks(page)).toHaveCount(2)
    for (const [n, b] of before.entries())
      await expectBox(picks(page).nth(n), { x: b.x, width: b.width })
    await expect(caret(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(picks(page)).toHaveCount(0)
    await expect(caret(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(8)
  })

  test('TX13: Align centre moves the grounds with the words', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    const before = await box(picks(page).nth(1))
    await page
      .locator('aside[aria-label="Inspector"] [aria-label="Align centre"]')
      .click()
    await expect
      .poll(async () => (await box(picks(page).nth(1))).x)
      .toBeGreaterThan(before.x + 20)
    await expectOverWords(page, 'text', [['Rain at night,'], ['Bangkok']])
  })

  test('TX17: S held 40 down (H 51.2, three lines): a third ground under `2026`, the caret after it', async ({
    page,
  }) => {
    await open(page, 'Pick into the hidden line')
    await expectCaretClipped(page, 'text')
    await page.mouse.move(372.95, 301.92)
    await page.mouse.down()
    await page.mouse.move(372.95, 341.92, { steps: 8 })
    await expect(
      page.locator('aside[aria-label="Inspector"]').getByRole('textbox', {
        name: 'H',
        exact: true,
      }),
    ).toHaveValue('51.2')
    await expect(picks(page)).toHaveCount(2)
    await expectOverWords(page, 'text', [['June'], ['2026']])
    await expect(caret(page)).toHaveCount(1)
    const year = await wordRect(page, 'text', '2026')
    const c = await box(caret(page))
    expect(Math.abs(c.x - (year.x + year.width))).toBeLessThanOrEqual(2)
    await page.mouse.up()
  })
})
