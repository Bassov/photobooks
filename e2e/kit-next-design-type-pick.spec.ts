import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Words picked with the pointer and the keys (redesign stage rd-design, item D29): Designer spec `rd-design-2` 1.4
// and its addendum `rd-design-2-1` 1.4 (Shift Home / End, Ctrl A C X V), 1.5 (a drag, a double, a triple and a Shift
// click, `Insert` over a pick), section 2 (TX14–TX16 numbers) and section 3's D29 list. 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/next/'
const GROUND = 'rgba(18, 19, 17, 0.16)'
/** TX14's frame, its box at 160 %. */
const TX14_BOX = { x: 166.63, y: 162.93 }

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>
interface Point {
  x: number
  y: number
}

async function open(page: Page, scenario: string) {
  // the same hash again keeps the last screen: a fresh load each time
  await page.goto('about:blank')
  await page.goto(
    `${NEXT}#/full/text-frames?scenario=${encodeURIComponent(scenario)}`,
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
const hovered = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="hover"]')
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
  needle: string,
  nth = 0,
): Promise<Box[]> {
  return words(page, id).evaluate(
    (el, [want, k]) => {
      const inner = el.querySelector('.pk-text-frame-box > div')
      if (!inner) return []
      const nodes: Text[] = []
      const walk = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode(); t; t = walk.nextNode())
        nodes.push(t as Text)
      const all = nodes.map((t) => t.data).join('')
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
      const range = document.createRange()
      range.setStart(...place(at, false))
      range.setEnd(...place(at + want.length, true))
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

const middle = (r: Box): Point => ({
  x: r.x + r.width / 2,
  y: r.y + r.height / 2,
})

/** Each ground's left and right are those of its words, read in the same page (≤ 0.5 px). */
async function expectOverWords(
  page: Page,
  id: string,
  each: [string, number?][],
) {
  await expect(picks(page)).toHaveCount(each.length)
  for (const [n, [needle, nth = 0]] of each.entries()) {
    const g = await box(picks(page).nth(n))
    const rows = await wordRects(page, id, needle, nth)
    const w = rows.find((r) => r.y + r.height / 2 > g.y && r.y < g.y + g.height)
    expect(w, `${needle} under ground ${String(n)}`).toBeDefined()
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

/** The first ground paints: its colour, and the paper under its top is darkened by ink at 16 % where the paper
 *  beside it is not. */
async function expectGroundPaint(page: Page, id: string) {
  const first = picks(page).first()
  await expect(first).toHaveCSS('background-color', GROUND)
  const f = await box(words(page, id))
  const g = await box(first)
  const y = g.y - f.y + 1.5
  const [inside = [], outside = []] = await pixelsAt(words(page, id), [
    { x: g.x - f.x + 1, y },
    { x: g.x - f.x - 3, y },
  ])
  expectInked(inside, outside)
}

/** `inside` is `paper` × 0.84 + ink (18, 19, 17) × 0.16, each channel ± 3. */
function expectInked(inside: number[], paper: number[]) {
  for (const c of [0, 1, 2]) {
    const ink = [18, 19, 17][c] ?? 0
    expect(
      Math.abs((inside[c] ?? 0) - (paper[c] ?? 0) * 0.84 - ink * 0.16),
    ).toBeLessThanOrEqual(3)
  }
}

/** The frame `id` is what the page paints at `at` (client px), so a hover line there would be its own. */
async function expectFrameUnder(page: Page, at: Point, id: string) {
  const ids = await page.evaluate(
    ([x, y]) =>
      document
        .elementsFromPoint(x, y)
        .map((e) => e.closest('[data-frame]')?.getAttribute('data-frame'))
        .filter((v) => v),
    [at.x, at.y] as const,
  )
  expect(ids[0], `frame under ${JSON.stringify(at)}`).toBe(id)
}

/** TX14's frame with the caret only, at the text's end: TX14 with its pick let go (Esc keeps the frame selected),
 *  then Enter (as TX05's Enter). */
async function openTitleTyped(page: Page) {
  await open(page, 'Picked by a drag')
  await page.keyboard.press('Escape')
  await expect(caret(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(caret(page)).toHaveCount(1)
  await expect(picks(page)).toHaveCount(0)
}

test.describe('D29: words picked with the pointer (rd-design-2-1 1.5)', () => {
  test('TX01: a double click on `night` picks the caption’s part whole; `X` takes its place', async ({
    page,
  }) => {
    await open(page, 'Typing')
    const brk = await wordRect(page, 'text', 'night')
    const at = middle(brk)
    await page.mouse.dblclick(at.x, at.y)
    await expect(picks(page)).toHaveCount(2)
    await expectBox(picks(page).nth(0), { x: 174.45 })
    await expectOverWords(page, 'text', [['Rain at night,'], ['Bangkok']])
    // TX13's grounds: the second ends inside the caret, at `Bangkok`'s right
    await expectBox(picks(page).nth(1), {
      x: 174.45,
      y: 222.26,
      width: 158.65,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 331.8, y: 221.45 })
    await expectGroundPaint(page, 'text')

    await page.keyboard.press('X')
    await expect(words(page, 'text')).toContainText('X. June')
    await expect(words(page, 'text')).not.toContainText('Rain')
    await expect(picks(page)).toHaveCount(0)
  })

  test('TX14’s frame: a drag from `night` to `Bangkok` picks TX14; no marquee, no hover line; under the frame → the text’s end', async ({
    page,
  }) => {
    await openTitleTyped(page)
    const brk = await wordRect(page, 'text', 'night')
    // `Bangkok`'s last letter and the comma after it
    const ea = await wordRect(page, 'text', 'k,')
    // at 160 % the hero lies left of the screen: the drag crosses the photos beside (`tall`) and under (`hand-1`)
    // the title instead, each a frame that shows its hover line when the button is up
    const tall = middle(await box(page.locator('[data-frame="tall"]')))
    await expectFrameUnder(page, tall, 'tall')

    await page.mouse.move(brk.x + 2, brk.y + brk.height / 2)
    await page.mouse.down()
    await page.mouse.move(tall.x, tall.y, { steps: 10 })
    await expect(hovered(page)).toHaveCount(0)
    await expect(page.locator('.pk-marquee')).toHaveCount(0)
    // right of the middle of `Bangkok`'s last letter: its nearer gap is before the comma (TX14's caret, 22)
    await page.mouse.move(ea.x + ea.width * 0.45, ea.y + ea.height / 2, {
      steps: 10,
    })
    // TX14's two grounds and caret, the box where it was
    await expectBox(picks(page).nth(0), {
      x: 308.65,
      y: 168.73,
      width: 103.05,
      height: 53.55,
    })
    await expectBox(picks(page).nth(1), {
      x: 174.45,
      y: 222.26,
      width: 158.65,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 331.8, y: 221.45 })
    await expectOverWords(page, 'text', [['night,'], ['Bangkok']])
    await expectBox(selected(page), TX14_BOX)
    await expect(page.locator('.pk-marquee')).toHaveCount(0)
    await expect(hovered(page)).toHaveCount(0)
    await expectGroundPaint(page, 'text')

    // on 300 px under the frame: the text's end is picked, the hidden third line has no ground
    const frameBox = await box(selected(page))
    const under = {
      x: ea.x + ea.width * 0.5,
      y: frameBox.y + frameBox.height + 300,
    }
    await page.mouse.move(under.x, under.y, { steps: 10 })
    await expectFrameUnder(page, under, 'hand-1')
    await expect(hovered(page)).toHaveCount(0)
    await expectOverWords(page, 'text', [['night,'], ['Bangkok, June']])
    await page.mouse.up()
    await expectOverWords(page, 'text', [['night,'], ['Bangkok, June']])
    await expectBox(selected(page), TX14_BOX)
    await expect(page.locator('.pk-marquee')).toHaveCount(0)
  })

  test('TX14’s frame: a double click on `June` → TX15; on the space before it → the caret only; a triple click → both shown lines', async ({
    page,
  }) => {
    await openTitleTyped(page)
    const feb = await wordRect(page, 'text', 'June')
    const nine = await wordRect(page, 'text', 'Bangkok,')
    await page.mouse.dblclick(feb.x + feb.width / 2, feb.y + feb.height / 2)
    await expectBox(picks(page).first(), {
      x: 348.2,
      y: 222.26,
      width: 83.13,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 430.03, y: 221.45 })
    await expectOverWords(page, 'text', [['June']])
    await expectGroundPaint(page, 'text')

    // the space between `Bangkok,` and `June`
    const space = (nine.x + nine.width + feb.x) / 2
    await page.mouse.dblclick(space, feb.y + feb.height / 2)
    await expect(picks(page)).toHaveCount(0)
    await expect(caret(page)).toHaveCount(1)
    const c = await box(caret(page))
    expect(c.x).toBeGreaterThanOrEqual(nine.x + nine.width - 1.5)
    expect(c.x).toBeLessThanOrEqual(feb.x + 1.5)

    const brk = await wordRect(page, 'text', 'night')
    await page.mouse.click(brk.x + brk.width / 2, brk.y + brk.height / 2, {
      clickCount: 3,
    })
    await expectOverWords(page, 'text', [['Rain at night,'], ['Bangkok, June']])
  })

  test('TX14’s frame: a click at the line’s end, Shift click before `Bangkok` → TX16', async ({
    page,
  }) => {
    await openTitleTyped(page)
    const feb = await wordRect(page, 'text', 'June')
    const nine = await wordRect(page, 'text', 'Bangkok')
    await page.mouse.click(feb.x + feb.width + 12, feb.y + feb.height / 2)
    await expect(picks(page)).toHaveCount(0)
    await page.keyboard.down('Shift')
    await page.mouse.click(nine.x + 0.5, nine.y + nine.height / 2)
    await page.keyboard.up('Shift')
    await expectBox(picks(page).first(), {
      x: 174.47,
      y: 222.26,
      width: 256.88,
      height: 51.68,
    })
    await expectBox(caret(page), { x: 173.18, y: 221.45 })
    await expectOverWords(page, 'text', [['Bangkok, June']])
  })
})

test.describe('D29: words picked with the keys (rd-design-2-1 1.4, 1.5)', () => {
  test('TX11: Ctrl A picks all of the line; Ctrl X, then Ctrl V → the text as before, no ground', async ({
    page,
  }) => {
    const id = 'text-clicked'
    await open(page, 'Small frame, typing')
    await page.keyboard.press('Control+a')
    await expectBox(picks(page).first(), {
      x: 80.15,
      y: 260.04,
      width: 68.08,
      height: 14.1,
    })
    await expectOverWords(page, id, [['Bangkok, June']])
    // the small frame lies over 05 (pages 7–8's left page), whose picture changes from pixel to pixel: the
    // ground's paint is read on its top row, mid line, against the same pixel once Ctrl X has taken it away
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
    await page.keyboard.press('Control+x')
    await expect(words(page, id)).toHaveText('')
    await expect(picks(page)).toHaveCount(0)
    expectInked(grounded, await at())
    await page.keyboard.press('Control+v')
    await expect(words(page, id)).toHaveText('Bangkok, June')
    await expect(picks(page)).toHaveCount(0)
    await expect(caret(page)).toHaveCount(1)
  })

  test('TX14’s frame: Shift Home and Shift End keep where the pick began', async ({
    page,
  }) => {
    await openTitleTyped(page)
    // the caret at the text's end (`2026`, hidden); Shift Home picks back to the line's start
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    // now before the Enter after `June`: Shift Home picks the second line
    await page.keyboard.press('Shift+Home')
    await expectOverWords(page, 'text', [['Bangkok, June']])
    await page.keyboard.press('Shift+End')
    await expect(picks(page)).toHaveCount(0)
  })

  test('TX13’s pick, `Insert` → `Camera`: the part goes in place of the caption, the chips read Camera . Date', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    await page
      .locator('aside[aria-label="Inspector"] .pk-insp-token')
      .filter({ hasText: 'Camera' })
      .click()
    await expect(textField(page).locator('.pk-insp-chip')).toHaveText([
      'Camera',
      'Date',
    ])
    await expect(textField(page)).toHaveText('Camera. Date')
    await expect(words(page, 'text')).not.toContainText('Rain')
    await expect(picks(page)).toHaveCount(0)
  })
})
