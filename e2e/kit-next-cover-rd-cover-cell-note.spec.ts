import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The Cover cell's font note in a narrow cell and its tooltip (redesign stage rd-cover, item C22): Designer spec
// rd-cover-3 3.2, 4.10.2, 4.10.3, 6 "C22": CV49, CV50, CV18 at 1280 × 800. Sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const LINE = 'The title font Lato did not load'
const LONG =
  'The title font Source Serif 4 Variable Semibold Italic did not load'
const CV47 = 'Whole book: font missing, no photo'
const CV49 = 'Whole book, narrow cell'
const CV50 = 'Cover note under the pointer'

test.use({ viewport: { width: 1440, height: 900 } })

/** The scenario; with `clock` the page's clock installed first (the tooltip's 300 ms run on it). */
async function open(page: Page, scenario: string, { clock = false } = {}) {
  if (clock) await page.clock.install({ time: 0 })
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const coverCell = (page: Page) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .locator('.pk-fp-cell[data-kind="cover"]')
const name = (page: Page) =>
  coverCell(page).locator('.pk-fp-notes > span').first()
const warn = (page: Page) => coverCell(page).locator('.pk-fp-warn')
const quiet = (page: Page) => coverCell(page).locator('.pk-fp-quiet > span')
const row = (page: Page) => coverCell(page).locator('.pk-fp-label')
const paper = (page: Page) => coverCell(page).locator('.pk-fp-paper')
const tip = (page: Page) => page.getByRole('tooltip')
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** A note's left and right in the cell. */
async function span(page: Page, note: Locator) {
  const c = await box(coverCell(page))
  const n = await box(note)
  return { left: n.x - c.x, right: n.x + n.width - c.x, cell: c.width }
}

/** The tooltip under the note: 194 × 28 (`wide`), plain, its words, top 5.5 px under the label row, centred on the
 *  note. Returns its box. */
async function tipUnderNote(page: Page, words = LINE, wide = 194) {
  await expect(tip(page)).toBeVisible()
  await expect(tip(page)).toHaveText(words)
  await expect(tip(page)).toHaveAttribute('data-plain', '')
  const t = await box(tip(page))
  near(t.width, wide, 'tooltip width')
  near(t.height, 28, 'tooltip height')
  const r = await box(row(page))
  near(t.y - (r.y + r.height), 5.5, 'tooltip under the label row')
  const n = await box(warn(page))
  near(t.x + t.width / 2, n.x + n.width / 2, 'tooltip centred on the note')
  return t
}

/** The pointer at `at` in the locator's box (default: its centre). */
async function pointAt(
  page: Page,
  loc: Locator,
  at?: { x: number; y: number },
) {
  const b = await box(loc)
  await page.mouse.move(
    b.x + (at?.x ?? b.width / 2),
    b.y + (at?.y ?? b.height / 2),
  )
}

/** The keyboard's focus on the Cover cell by Tab: the cell made the book's Tab stop, Tab out, Shift Tab back. */
async function tabToCover(page: Page) {
  await page.keyboard.press('Shift')
  await coverCell(page).focus()
  await page.keyboard.press('Tab')
  await expect(coverCell(page)).not.toBeFocused()
  await expect(tip(page)).toHaveCount(0)
  await page.keyboard.press('Shift+Tab')
  await expect(coverCell(page)).toBeFocused()
}

test('CV49 a narrow cell: `Cover` ▲ `font` at 234; name and description unshortened', async ({
  page,
}) => {
  await open(page, CV49)
  const s = await span(page, warn(page))
  near(s.cell, 234, 'cell width')
  const n = await span(page, name(page))
  near(n.left, 118, 'Cover left')
  near(n.right, 149, 'Cover right')
  await expect(warn(page)).toHaveText('font')
  near(s.left, 161, 'note left')
  near(s.right, 197, 'note right')
  await expect(coverCell(page)).toHaveAttribute(
    'aria-label',
    'Cover, font missing, no photo',
  )
  await expect(coverCell(page)).toHaveAccessibleDescription(LINE)
  await expect(quiet(page)).toHaveCount(0)
})

test('CV49 by paint: the short note is drawn whole, its last letter inside the cell', async ({
  page,
}) => {
  await open(page, CV49)
  const word = warn(page).locator('span')
  const w = await box(word)
  const c = await box(coverCell(page))
  expect(w.x + w.width).toBeLessThanOrEqual(c.x + c.width)
  // ink in the word's last 4 px (the `t`): the word is not cut at its end
  const points = Array.from({ length: 4 * 11 }, (_, i) => ({
    x: w.width - 4 + (i % 4) + 0.5,
    y: Math.floor(i / 4) + 0.5,
  }))
  const px = await pixelsAt(word, points)
  expect(px.some((p) => Math.max(...p.slice(0, 3)) < 120)).toBe(true)
})

test('the window dragged from CV47: 1350 `font missing`, 1349 `font`, 1024 `font`, 880 `font missing`', async ({
  page,
}) => {
  await open(page, CV47)
  for (const [width, height, text] of [
    [1350, 900, 'font missing'],
    [1349, 900, 'font'],
    [1024, 768, 'font'],
    [880, 900, 'font missing'],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect(warn(page), `window ${String(width)}`).toHaveText(text)
    const c = await box(coverCell(page))
    expect(c.width < 248, `cell ${String(c.width)}`).toBe(text === 'font')
    await expect(coverCell(page)).toHaveAttribute(
      'aria-label',
      'Cover, font missing, no photo',
    )
  }
})

test.describe('at 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('CV18: ▲ `missing` 161–216 and `no photo` 161–207 whole in a cell of 234, no tooltip', async ({
    page,
  }) => {
    await open(page, 'Whole book: cover with no photo', { clock: true })
    await expect(quiet(page)).toHaveText('no photo')
    const q = await span(page, quiet(page))
    near(q.cell, 234, 'cell width')
    near(q.left, 161, 'no photo left')
    near(q.right, 207, 'no photo right')
    await pointAt(page, quiet(page))
    await page.clock.runFor(600)
    await expect(tip(page)).toHaveCount(0)

    await open(page, 'File missing')
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(warn(page)).toHaveText('missing')
    const m = await span(page, warn(page))
    near(m.left, 161, 'missing left')
    near(m.right, 216, 'missing right')
    await pointAt(page, warn(page))
    await page.clock.runFor(600)
    await expect(tip(page)).toHaveCount(0)
    await tabToCover(page)
    await expect(tip(page)).toHaveCount(0)
  })

  test('a font of 39 letters: one line, kept 12 px inside the window', async ({
    page,
  }) => {
    await open(page, `${CV50}: a long font name`)
    await expect(warn(page)).toHaveText('font')
    await expect(tip(page)).toHaveText(LONG)
    const t = await box(tip(page))
    near(t.height, 28, 'one line')
    near(t.x, 12, 'tooltip left edge')
  })
})

test('CV50: the tooltip under the note, 194 × 28 at x 138.5; the paper lifted 4 px', async ({
  page,
}) => {
  await open(page, CV50)
  await expect(warn(page)).toHaveText('font missing')
  const t = await tipUnderNote(page)
  near(t.x, 138.5, 'tooltip left')
  await expect
    .poll(() => paper(page).evaluate((el) => getComputedStyle(el).transform))
    .toBe('matrix(1, 0, 0, 1, 0, -4)')
  await expect(coverCell(page)).toHaveAttribute('data-hovered', 'true')
})

test('CV50 by paint: the tooltip is drawn in ink over the book', async ({
  page,
}) => {
  await open(page, CV50)
  await expect(tip(page)).toBeVisible()
  // the ink ground at the tooltip's left padding and right padding, once its fade is over
  await expect
    .poll(async () => {
      const px = await pixelsAt(tip(page), [
        { x: 4, y: 14 },
        { x: 190, y: 14 },
      ])
      return px.every((p) => Math.max(...p.slice(0, 3)) < 40)
    })
    .toBe(true)
})

test('live: the pointer on the note (300 ms), the row`s height, never the paper or `Cover`; leave, Tab, Esc, Enter', async ({
  page,
}) => {
  await open(page, CV47, { clock: true })
  await expect(tip(page)).toHaveCount(0)
  // on the note: nothing at 250 ms, there at 350
  await pointAt(page, warn(page))
  await page.clock.runFor(250)
  await expect(tip(page)).toHaveCount(0)
  await page.clock.runFor(100)
  const byPointer = await tipUnderNote(page, LINE, 194)
  // leaves (onto `Cover`) → gone, and `Cover` does not open it
  await pointAt(page, name(page))
  await expect(tip(page)).toHaveCount(0)
  await page.clock.runFor(600)
  await expect(tip(page)).toHaveCount(0)
  // 6 px under the note's text, inside the row → opens
  const n = await box(warn(page))
  const r = await box(row(page))
  expect(n.y + n.height + 6).toBeLessThan(r.y + r.height)
  await pointAt(page, warn(page), { x: n.width / 2, y: n.height + 6 })
  await page.clock.runFor(350)
  await expect(tip(page)).toBeVisible()
  // the paper → gone, and the paper does not open it
  await pointAt(page, paper(page))
  await expect(tip(page)).toHaveCount(0)
  await page.clock.runFor(600)
  await expect(tip(page)).toHaveCount(0)

  // Tab to the cell → at once, the same box
  await page.mouse.move(2, 2)
  await tabToCover(page)
  await expect(tip(page)).toBeVisible()
  const byFocus = await box(tip(page))
  for (const k of ['x', 'y', 'width', 'height'] as const)
    near(byFocus[k], byPointer[k], `focus tooltip ${k}`)
  // Esc → gone, the focus stays on the cell
  await page.keyboard.press('Escape')
  await expect(tip(page)).toHaveCount(0)
  await expect(coverCell(page)).toBeFocused()
  // Enter → the Cover
  await page.keyboard.press('Enter')
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Lato, did not load',
  )
  await expect(tip(page)).toHaveCount(0)
})

test('CV49 by Tab: the tooltip centred on the short note, x 101–295 of the window', async ({
  page,
}) => {
  await open(page, CV49)
  await tabToCover(page)
  const t = await tipUnderNote(page)
  const win = await box(page.locator('.pk-frame-win'))
  near(t.x - win.x, 101, 'tooltip left')
  near(t.x + t.width - win.x, 295, 'tooltip right')
})
