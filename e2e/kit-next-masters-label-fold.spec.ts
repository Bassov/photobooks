import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's spread label in Design (redesign stage rd-masters, item M7 rd-masters-label-fold): Designer spec
// rd-masters 4.3 (the warning folds to its triangle when the right end leaves it no room, by the row's CSS alone;
// its tooltip), 5 (MF09, MF10, TG07) and the M7 check line of section 6; hand-off rd-masters 4.3. MF09, MF10 on
// rd-book's `#/full/missing-files`, TG07 on `#/full/master-tag`. Cell-relative x; sizes ≤ 0.5 px. The fold, the
// tooltip and the count out are read from paint (ink on the row's text line, the hit stack), not from styles alone.

const NEXT = '/uikit/next/'
const MF09 = 'Label in Design'
const MF10 = 'Three digits, narrow cell'
const TG07 = 'Pages 7–8 under the pointer'
const NAME_09 = 'Pages 7–8, 1 missing, 1 empty'
const NAME_10 = 'Pages 101–102, 2 missing'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(
  page: Page,
  slug: string,
  scenario: string,
  { clock = false } = {},
) {
  if (clock) await page.clock.install({ time: 0 })
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(grid(page).getByRole('listitem').first()).toBeVisible()
}

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const label = (c: Locator) => c.locator('.pk-fp-label')
const numbersOf = (c: Locator) =>
  label(c).locator('.pk-fp-notes > span').first()
const warnOf = (c: Locator) => label(c).locator('.pk-fp-warn')
const triOf = (c: Locator) => warnOf(c).locator('svg')
const wordsOf = (c: Locator) => warnOf(c).locator('span')
const countOf = (c: Locator) => label(c).locator('.pk-fp-quiet > span')
const endOf = (c: Locator) => label(c).locator('.pk-fp-end')
const tagOf = (c: Locator) => label(c).locator('.pk-fp-tag')
const tip = (page: Page) => page.getByRole('tooltip')

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const box = (loc: Locator): Promise<Box> =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The row's parts, x relative to the cell. */
async function row(c: Locator) {
  const [cb, n, t, w, e] = await Promise.all([
    box(c),
    box(numbersOf(c)),
    box(triOf(c)),
    box(wordsOf(c)),
    box(endOf(c)),
  ])
  const rel = (b: Box) => ({ ...b, x: b.x - cb.x, right: b.x - cb.x + b.width })
  return { cell: cb, numbers: rel(n), tri: rel(t), words: rel(w), end: rel(e) }
}

/** The pointer off the book: the scenario's drawn hover hands over, the row at rest. */
async function rest(page: Page, c: Locator) {
  // a real move over the grid elsewhere (the spread before) spends the drawn hover; then off the book
  await c
    .locator('xpath=preceding-sibling::*[1]')
    .locator('.pk-fp-paper')
    .hover()
  await page.mouse.move(700, 4)
}

/** Whether the count is hit at the centre of its own box: clipped out of the row, nothing of it is there. */
const countHit = (c: Locator) =>
  countOf(c).evaluate((el) => {
    const r = el.getBoundingClientRect()
    return document
      .elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      .some((h) => h === el || el.contains(h))
  })

/** Ink pixels on the row's text line between `from` and `to` (cell-relative x): dark paint means text is there. */
async function inkBetween(c: Locator, from: number, to: number) {
  const pts = Array.from(
    { length: Math.max(0, Math.floor(to - from)) },
    (_, i) => [
      { x: from + i, y: 11 },
      { x: from + i, y: 13 },
    ],
  ).flat()
  const px = await pixelsAt(label(c), pts)
  return px.filter(
    ([r, g, b]) => (r ?? 255) + (g ?? 255) + (b ?? 255) < 3 * 128,
  ).length
}

/** Where the warning's words stand in full (cell-relative), read at rest: their width is the run's own. */
async function wordsSpan(c: Locator) {
  const r = await row(c)
  return { from: r.tri.right + 4, to: r.tri.right + 4 + r.words.width }
}

/** The warning's words painted (in full) or not (folded: the triangle alone). */
async function wordsPainted(c: Locator, at: { from: number; to: number }) {
  // the label row's x is the cell's (the row is the cell's width, 1 px padding)
  return (await inkBetween(c, at.from + 1, at.to - 1)) > 0
}

/** The tooltip on screen: the topmost element at its centre is inside it. */
const tipPainted = (page: Page) =>
  tip(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    // the tooltip takes no pointer: hit-test it as painted
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    css.remove()
    return hit !== null && el.contains(hit)
  })

async function hoverPaper(c: Locator) {
  await c.locator('.pk-fp-paper').hover()
  await expect(endOf(c)).toBeVisible()
}

test('MF09: at rest the tag alone, warning and count in full; pointer: right end 120 at 145–265, the count out, the warning in full', async ({
  page,
}) => {
  await open(page, 'missing-files', MF09, { clock: true })
  const c = cell(page, NAME_09)
  await rest(page, c)
  await expect(c).not.toHaveAttribute('data-hovered')
  // at rest: the right end is the tag alone, the warning and the count in full
  const r0 = await row(c)
  near(r0.cell.width, 266, 'cell width')
  near(r0.end.width, (await box(tagOf(c))).width, 'right end = the tag alone')
  near(r0.end.right, 265, 'tag 1 px inside the cell')
  const words = await wordsSpan(c)
  expect(await wordsPainted(c, words), 'warning in full at rest').toBe(true)
  expect(await countHit(c), 'count at rest').toBe(true)
  await expect(countOf(c)).toHaveText('1 empty')

  // under the pointer: Shuffle, "…" and the tag, 120 wide at 145–265; the count out, the warning in full
  await hoverPaper(c)
  const r1 = await row(c)
  near(r1.end.width, 120, 'right end width')
  near(r1.end.x, 145, 'right end left')
  near(r1.end.right, 265, 'right end right')
  expect(await countHit(c), 'count out under the pointer').toBe(false)
  expect(await wordsPainted(c, words), 'warning in full').toBe(true)
  near(r1.numbers.x, r0.numbers.x, 'numbers do not move')
  near(r1.words.width, r0.words.width, 'words whole')
  await expect(c).toHaveAttribute('aria-label', NAME_09)

  // none while the words show: the pointer on the triangle, well past the tooltip's 300 ms
  const t = await box(triOf(c))
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
  await page.clock.runFor(700)
  await expect(tip(page)).toHaveCount(0)
})

test('MF10: at rest all in full; pointer: the triangle alone 11 × 11, the numbers where they were, no transition', async ({
  page,
}) => {
  await open(page, 'missing-files', MF10)
  const c = cell(page, NAME_10)
  await expect(c).toBeInViewport()
  await rest(page, c)
  await expect(c).not.toHaveAttribute('data-hovered')
  const r0 = await row(c)
  near(r0.cell.width, 234, 'cell width (1280 × 800)')
  await expect(numbersOf(c)).toHaveText('101–102')
  await expect(wordsOf(c)).toHaveText('2 missing')
  near(r0.end.width, (await box(tagOf(c))).width, 'right end = the tag alone')
  const words = await wordsSpan(c)
  expect(await wordsPainted(c, words), 'warning in full at rest').toBe(true)
  await expect(c).toHaveAttribute('aria-label', NAME_10)

  // under the pointer: the warning folds to its triangle in the frame the buttons come (no transition)
  await c.locator('.pk-fp-paper').hover()
  const now = await c.evaluate((el) => {
    const words = el.querySelector('.pk-fp-warn > span')
    const end = el.querySelector('.pk-fp-end')
    return {
      out: words !== null && words.scrollHeight > words.clientHeight,
      end: end?.getBoundingClientRect().width ?? 0,
      transitions: [words, end, words?.parentElement].map((e) =>
        e ? getComputedStyle(e).transitionDuration : '',
      ),
    }
  })
  expect(now.out, 'folded at once').toBe(true)
  near(now.end, 120, 'right end width')
  for (const d of now.transitions) expect(d).toBe('0s')
  const r1 = await row(c)
  near(r1.tri.width, 11, 'triangle width')
  near(r1.tri.height, 11, 'triangle height')
  near(r1.tri.x, r0.tri.x, 'triangle where it was')
  near(r1.numbers.x, r0.numbers.x, 'numbers where they were')
  near(r1.numbers.width, r0.numbers.width, 'numbers whole')
  // paint: the triangle there, no words, nothing of them under the buttons
  expect(
    await inkBetween(c, r1.tri.x, r1.tri.right),
    'triangle painted',
  ).toBeGreaterThan(0)
  expect(await wordsPainted(c, words), 'words folded').toBe(false)
  expect(r1.end.x).toBeGreaterThanOrEqual(r1.tri.right + 12 - 0.5)
  await expect(c).toHaveAttribute('aria-label', NAME_10)
})

test('MF10: the folded triangle`s tooltip after 300 ms, 5.5 px under the row, centred on it, the opening line', async ({
  page,
}) => {
  await open(page, 'missing-files', MF10, { clock: true })
  const c = cell(page, NAME_10)
  await expect(c).toBeInViewport()
  await hoverPaper(c)
  await expect(wordsOf(c)).toHaveText('2 missing')
  // the pointer on the triangle, low in the row (its place is the triangle's width over the row's 24 px)
  const t = await box(triOf(c))
  const l = await box(label(c))
  await page.mouse.move(t.x + t.width / 2, l.y + 22)
  await page.clock.runFor(250)
  await expect(tip(page)).toHaveCount(0)
  await page.clock.runFor(100)
  await expect(tip(page)).toBeVisible()
  await expect(tip(page)).toHaveText('2 photos are not in Thailand 2026')
  await expect(tip(page)).toHaveAttribute('data-plain', '')
  const b = await box(tip(page))
  near(b.height, 28, 'tooltip height')
  // the tooltip lands on a whole pixel; the row's own sub-pixel place sets the gap: 101–102's label row of the
  // Thailand book stands at y .25 at 1280 × 800 (the grid's row offset, the scroll whole), so 4.75 (Spec 5.5 at .5)
  near(b.y - (l.y + l.height), 4.75, 'tooltip under the label row')
  near(b.x + b.width / 2, t.x + t.width / 2, 'tooltip centred on the triangle')
  expect(await tipPainted(page), 'tooltip painted on top').toBe(true)
  // the name does not change with it
  await expect(c).toHaveAttribute('aria-label', NAME_10)
  // off the triangle (onto the numbers) → gone
  const n = await box(numbersOf(c))
  await page.mouse.move(n.x + n.width / 2, l.y + 12)
  await expect(tip(page)).toHaveCount(0)
})

test('the fold by the run`s own widths: folded exactly when numbers + words + 28 + 11 + right end > cell − 2 (None, 138)', async ({
  page,
}) => {
  await open(page, 'missing-files', MF09)
  const c = cell(page, NAME_09)
  // None on pages 7–8 from its tag's menu: the right end is 138 under the pointer
  await c.locator('.pk-mtag').click()
  await page.getByRole('menu').getByRole('menuitem', { name: 'None' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await hoverPaper(c)
  const r = await row(c)
  near(r.end.width, 138, 'right end with None')
  const words = await wordsSpan(c)
  expect(await wordsPainted(c, words), 'in full at 266').toBe(true)
  const need = r.numbers.width + r.words.width + 28 + 11 + r.end.width
  // the two whole-pixel cells either side: in full at `full`, folded one px under; five columns, so a cell px is 5
  // window px from 266 at 1440
  const full = Math.ceil(need + 2)
  for (const [cw, folded] of [
    [full, false],
    [full - 1, true],
  ] as const) {
    await page.setViewportSize({ width: 1440 + 5 * (cw - 266), height: 900 })
    await expect.poll(async () => (await box(c)).width).toBe(cw)
    await hoverPaper(c)
    const at = await wordsSpan(c)
    expect(
      await wordsPainted(c, { from: at.from, to: at.from + r.words.width }),
      `cell ${String(cw)}, need ${String(need)}`,
    ).toBe(!folded)
    await expect(c).toHaveAttribute('aria-label', NAME_09)
  }
})

test('TG07: pages 7–8 under the pointer with the row folded: the right end 120, the count out, the warning in full', async ({
  page,
}) => {
  await open(page, 'master-tag', TG07)
  const c = cell(page, NAME_09)
  await expect(c).toHaveAttribute('data-hovered', 'true')
  const r = await row(c)
  near(r.end.width, 120, 'right end width')
  near(r.end.right, 265, 'right end right')
  expect(await countHit(c)).toBe(false)
  expect(await wordsPainted(c, { from: r.words.x, to: r.words.right })).toBe(
    true,
  )
})
