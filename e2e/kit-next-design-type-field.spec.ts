import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The page and the Text field take turns (redesign stage rd-design, item D30): Designer addendum `rd-design-2-1`
// 1.6 (focus into the field ends typing on the page; typing on the page takes the selection out of the field; the
// field's own pick, a chip's ground), section 2 TX20 and section 3's D30 list. 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const GROUND = 'rgba(18, 19, 17, 0.16)'
const INK = [18, 19, 17] as const
/** TX13's first ground on the page (Spec 2): where a ground would lie on TX20's frame (the same frame, same zoom). */
const TX13_GROUND = { x: 174.45, y: 168.73 }

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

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

const caret = (page: Page) => page.locator('.pk-text-caret')
const picks = (page: Page) => page.locator('.pk-text-pick')
const selected = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const handles = (page: Page) => page.locator('.pk-handle')
const field = (page: Page) =>
  page
    .locator('aside[aria-label="Inspector"]')
    .getByRole('textbox', { name: 'Text' })
const chips = (page: Page) => field(page).locator('.pk-insp-chip')
const words = (page: Page) =>
  page.locator('.pk-text-frame[data-text-id="text"]')

/** The first line's rect of the shown words `needle` in the title frame's lines (a `Range` over its text nodes). */
async function wordRect(page: Page, needle: string): Promise<Box> {
  const r = await words(page).evaluate((el, want) => {
    const inner = el.querySelector('.pk-text-frame-box > div')
    if (!inner) return null
    const walk = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT)
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const at = (t as Text).data.indexOf(want)
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(t, at)
      range.setEnd(t, at + want.length)
      const q = range.getBoundingClientRect()
      return { x: q.left, y: q.top, width: q.width, height: q.height }
    }
    return null
  }, needle)
  if (r === null) throw new Error(`no ${needle} on the page`)
  return r
}

/** Where the document's selection lies: in the field, elsewhere, or nowhere; and whether it holds the first chip
 *  wholly. */
async function fieldSelection(page: Page) {
  return field(page).evaluate((el) => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return { where: 'none', chip: false }
    const chip = el.querySelector('.pk-insp-chip')
    return {
      where: el.contains(sel.anchorNode) ? 'field' : 'elsewhere',
      chip: chip !== null && sel.containsNode(chip, false),
    }
  })
}

/** The first chip's `::after` box, relative to the field (px), and its paint. */
async function chipGround(page: Page) {
  return field(page).evaluate((el) => {
    const chip = el.querySelector('.pk-insp-chip')
    if (!chip) throw new Error('no chip in the field')
    const after = getComputedStyle(chip, '::after')
    const px = (v: string) => Number.parseFloat(v)
    const f = el.getBoundingClientRect()
    const c = chip.getBoundingClientRect()
    const top = c.top + px(after.top)
    const left = c.left + px(after.left)
    return {
      content: after.content,
      background: after.backgroundColor,
      x: left - f.left,
      y: top - f.top,
      width: c.right - px(after.right) - left,
      height: c.bottom - px(after.bottom) - top,
    }
  })
}

/** Each channel of `got` equals `under` with ink at `alpha` over it (± 3). */
function expectInkOver(
  got: number[],
  under: number[],
  alpha: number,
  what: string,
) {
  for (const c of [0, 1, 2]) {
    const want = (under[c] ?? 0) * (1 - alpha) + (INK[c] ?? 0) * alpha
    expect(
      Math.abs((got[c] ?? 0) - want),
      `${what} channel ${String(c)}`,
    ).toBeLessThanOrEqual(3)
  }
}

/** No ground on the page where TX13's first lies: its top edge (above the letters) is the paper beside it. */
async function expectNoPageGround(page: Page) {
  await expect(picks(page)).toHaveCount(0)
  const f = await box(words(page))
  const y = TX13_GROUND.y - f.y + 1.5
  const [inside = [], outside = []] = await pixelsAt(words(page), [
    { x: TX13_GROUND.x - f.x + 1, y },
    { x: TX13_GROUND.x - f.x - 3, y },
  ])
  for (const c of [0, 1, 2])
    expect(
      Math.abs((inside[c] ?? 0) - (outside[c] ?? 0)),
      `page ground channel ${String(c)}`,
    ).toBeLessThanOrEqual(3)
}

test.describe('D30: the page and the Text field (rd-design-2-1 1.6)', () => {
  test('TX20: the field focused with its first chip picked; no caret, no ground on the page', async ({
    page,
  }) => {
    await open(page, 'Field: a part picked')
    const fld = field(page)
    await expect(fld).toBeFocused()
    // the field's 1.5 px edge in its own ink
    const ink = await fld.evaluate((el) => getComputedStyle(el).color)
    await expect(fld).toHaveCSS('box-shadow', `${ink} 0px 0px 0px 1.5px inset`)
    expect(
      await fld.evaluate(
        (el) => getComputedStyle(el, '::selection').backgroundColor,
      ),
    ).toBe(GROUND)
    expect(await fieldSelection(page)).toEqual({ where: 'field', chip: true })

    // the first chip (`Caption`) picked: its ground 56 × 22 at 8, 7 of the field; the second chip is not
    await expect(chips(page).first()).toHaveText('Caption')
    await expect(chips(page).first()).toHaveAttribute('data-picked', '')
    await expect(chips(page).nth(1)).not.toHaveAttribute('data-picked')
    await expect(chips(page).first()).toHaveCSS('position', 'relative')
    expect(
      await chips(page)
        .first()
        .evaluate((el) => getComputedStyle(el, '::selection').backgroundColor),
    ).toBe('rgba(0, 0, 0, 0)')
    const g = await chipGround(page)
    expect(g.content).toBe('""')
    expect(g.background).toBe(GROUND)
    for (const [k, want] of [
      ['x', 8],
      ['y', 7],
      ['width', 56],
      ['height', 22],
    ] as const)
      expect(Math.abs(g[k] - want), `chip ground ${k}`).toBeLessThanOrEqual(0.5)

    // paint: above the chip, the ground over the field's surface; in the chip's padding, over the chip's 9 % too
    const [surface = [], above = [], inChip = []] = await pixelsAt(fld, [
      { x: 4, y: 4 },
      { x: g.x + 3, y: g.y + 1 },
      { x: g.x + 2, y: g.y + 4 },
    ])
    expectInkOver(above, surface, 0.16, 'ground above the chip')
    const chipOnly = surface.map((v, c) => v * 0.91 + (INK[c] ?? 0) * 0.09)
    expectInkOver(inChip, chipOnly, 0.16, 'ground over the chip')

    // the page: the frame selected, not typed in
    await expect(caret(page)).toHaveCount(0)
    await expectNoPageGround(page)
    await expect(selected(page)).toHaveCount(1)
    await expect(handles(page)).toHaveCount(8)
  })

  test('TX20: the chip’s ground goes with the field’s focus and its pick', async ({
    page,
  }) => {
    await open(page, 'Field: a part picked')
    await expect(chips(page).first()).toHaveAttribute('data-picked', '')
    // the caret alone in the field: no chip picked
    await page.keyboard.press('End')
    await expect(chips(page).first()).not.toHaveAttribute('data-picked')
    // all picked, then the focus away: none
    await page.keyboard.press('ControlOrMeta+a')
    await expect(chips(page)).toHaveCount(2)
    for (const c of await chips(page).all())
      await expect(c).toHaveAttribute('data-picked', '')
    await field(page).blur()
    for (const c of await chips(page).all())
      await expect(c).not.toHaveAttribute('data-picked')
  })

  test('TX13: a click in the field ends typing on the page; a double click on its words types there again', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    await expect(caret(page)).toHaveCount(1)
    await expect(picks(page)).toHaveCount(2)

    await field(page).click()
    await expect(field(page)).toBeFocused()
    await expect(caret(page)).toHaveCount(0)
    await expectNoPageGround(page)
    await expect(selected(page)).toHaveCount(1)
    await expect(handles(page)).toHaveCount(8)
    expect((await fieldSelection(page)).where).toBe('field')

    // a frame not typed in takes the caret by a double click (Spec 1.4)
    const r = await wordRect(page, 'break')
    await page.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2)
    await expect(caret(page)).toHaveCount(1)
    await expect(field(page)).not.toBeFocused()
    expect((await fieldSelection(page)).where).not.toBe('field')
    for (const c of await chips(page).all())
      await expect(c).not.toHaveAttribute('data-picked')
  })

  test('TX13: `Insert`’s buttons are not the field: typing on the page goes on', async ({
    page,
  }) => {
    await open(page, 'Live part picked')
    await page
      .locator('aside[aria-label="Inspector"]')
      .getByRole('button', { name: 'Camera', exact: true })
      .click()
    await expect(caret(page)).toHaveCount(1)
    await expect(field(page)).not.toBeFocused()
  })
})
