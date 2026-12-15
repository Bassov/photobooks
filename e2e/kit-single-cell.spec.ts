import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The kit's single sample in the whole book (KS3): Designer Spec rd-prod-w2-1 §3.1 and §5's KS3 row (S4–S8). Page
// `#/full/single-pages`, 1440 × 900; the Studio's measures (`80`, `80b`, `82`, hand-off 4.2, 4.3), ≤ 0.5 px.

const SLUG = 'single-pages'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const page1 = (page: Page) => page.locator('.pk-fp-cell[data-side="right"]')
const last = (page: Page) => page.locator('.pk-fp-cell[data-side="left"]')
const paperOf = (cell: Locator) => cell.locator('.pk-fp-paper')
const numberOf = (cell: Locator) => cell.locator('.pk-fp-notes > span').first()
const endOf = (cell: Locator) => cell.locator('.pk-fp-end')

/** A colour token as the page computes it (`rgb(…)`). */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const probe = document.body.appendChild(document.createElement('span'))
    probe.style.color = `var(${n})`
    const c = getComputedStyle(probe).color
    probe.remove()
    return c
  }, name)

/** The row's need as hand-off 4.3 counts it: the number, then each thing it draws 12 apart (the warning in words or
 *  folded to its 11 px triangle, the count unless it stepped out, the right end while it stands). */
const need = (cell: Locator) =>
  cell.locator('.pk-fp-label').evaluate((row) => {
    const rowBox = row.getBoundingClientRect()
    const width = (el: Element | null) =>
      el === null ? 0 : el.getBoundingClientRect().width
    // on the row's own line: what wrapped under it is out of sight
    const inRow = (el: Element | null) => {
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return (
        r.width > 0 && r.top < rowBox.bottom - 1 && r.bottom > rowBox.top + 1
      )
    }
    let sum = width(row.querySelector('.pk-fp-notes > span'))
    const warn = row.querySelector('.pk-fp-warn')
    if (warn !== null) {
      const words = warn.querySelector('.pk-fp-warn-words')
      const folded = words === null || words.scrollHeight > words.clientHeight
      sum += 12 + (folded ? 11 : width(warn))
    }
    const count = row.querySelector('.pk-fp-quiet > span')
    if (inRow(count)) sum += 12 + width(count)
    const end = row.querySelector('.pk-fp-end')
    if (inRow(end)) sum += 12 + width(end)
    return sum
  })

/** The page-1 cell's paper is the right half (133 × 99.75 of a 266 cell), the last page's the left. */
async function expectHalf(cell: Locator, side: 'left' | 'right') {
  const c = await box(cell)
  const p = await box(paperOf(cell))
  near(c.width, 266, 'cell width')
  near(p.width, 133, 'paper width')
  near(p.height, 99.75, 'paper height')
  near(p.x - c.x, side === 'right' ? 133 : 0, 'paper x in the cell')
  return { c, p }
}

test('S4 Whole book: page 1 in the right half, lifted 4, its row from x 134, the end 98 × 22 at 167–265, Shuffle off', async ({
  page,
}) => {
  await open(page, 'Whole book: single pages')
  const cell = page1(page)
  await expect(cell).toHaveAttribute('aria-label', 'Page 1')
  const { c } = await expectHalf(cell, 'right')
  // under the pointer it lifts 4 px as a spread does
  await expect
    .poll(async () => (await box(paperOf(cell))).y - c.y)
    .toBeCloseTo(-4, 1)
  near((await box(numberOf(cell))).x - c.x, 134, 'number x')
  const end = await box(endOf(cell))
  near(end.width, 98, 'end width')
  near(end.height, 22, 'end height')
  near(end.x - c.x, 167, 'end left')
  near(end.x + end.width - c.x, 265, 'end right')
  const shuffle = cell.getByRole('button', { name: 'Shuffle page 1' })
  await expect(shuffle).toHaveAttribute('aria-disabled', 'true')
  await expect(shuffle).toHaveText('Shuffle')
  expect(await shuffle.evaluate((el) => getComputedStyle(el).color)).toBe(
    await token(page, '--ink-3'),
  )
  // the paper is what the pointer meets in its middle (paint, not the DOM)
  const p = await box(paperOf(cell))
  expect(
    await page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest('.pk-fp-paper')
          ?.parentElement?.parentElement?.getAttribute('data-side') ?? null,
      { x: p.x + p.width / 2, y: p.y + p.height / 2 },
    ),
  ).toBe('right')
  // page 1 is not carried: the row has the default cursor
  expect(
    await cell
      .locator('.pk-fp-label')
      .evaluate((el) => [
        el.hasAttribute('data-carries'),
        getComputedStyle(el).cursor,
      ]),
  ).toEqual([false, 'auto'])
})

test('S5 Whole book, the last page with focus: the left half, the ring 2 px ink around the half (−6…139 × −6…+6, radius 9)', async ({
  page,
}) => {
  await open(page, 'Whole book: the last page, focus')
  const cell = last(page)
  await expect(cell).toBeFocused()
  await expect(cell).toHaveAttribute('aria-label', 'Page 110')
  const { c } = await expectHalf(cell, 'left')
  const ring = await cell.evaluate((el) => {
    const s = getComputedStyle(el, '::after')
    return {
      content: s.content,
      left: s.left,
      right: s.right,
      top: s.top,
      bottom: s.bottom,
      width: s.borderTopWidth,
      radius: s.borderTopLeftRadius,
      colour: s.borderTopColor,
      outline: getComputedStyle(el).outlineStyle,
    }
  })
  expect(ring).toEqual({
    content: '""',
    left: '-6px',
    right: `${String(c.width / 2 - 6)}px`,
    top: '-6px',
    bottom: '-6px',
    width: '2px',
    radius: '9px',
    colour: await token(page, '--ink'),
    outline: 'none',
  })
  // painted, inside the cell's box: the ring's right stroke (x 137–139 of the cell) is ink; the 4 px between the
  // paper and the ring (x 135) and the empty half past it (x 160) are the table
  const [gap, stroke, beyond] = await pixelsAt(cell, [
    { x: 135, y: 50 },
    { x: 138, y: 50 },
    { x: 160, y: 50 },
  ])
  const ink = (rgba: number[] | undefined) => {
    expect(rgba, 'a pixel read').toHaveLength(4)
    return (rgba ?? []).slice(0, 3).every((v) => v < 60)
  }
  expect(ink(stroke), `the ring ${String(stroke)}`).toBe(true)
  expect(ink(gap), `between paper and ring ${String(gap)}`).toBe(false)
  expect(ink(beyond), `beyond the ring ${String(beyond)}`).toBe(false)
})

test('S6 Notes in a half row: 129 at rest; under the pointer 89 with the triangle and the sign 24 × 22 (`Shuffle` `S`); 110 at 1280: 77', async ({
  page,
}) => {
  await open(page, 'Single page, notes')
  const rest = page1(page)
  await expect(rest).toHaveAttribute('aria-label', 'Page 1, 1 missing, 1 empty')
  near(await need(rest), 129, 'need at rest')

  await open(page, 'Single page, notes under the pointer')
  const cell = page1(page)
  await expect(endOf(cell)).toHaveAttribute('data-sign', '')
  const shuffle = cell.getByRole('button', { name: 'Shuffle page 1' })
  const s = await box(shuffle)
  near(s.width, 24, 'sign width')
  near(s.height, 22, 'sign height')
  await expect(shuffle).toHaveText('')
  // the count stepped out, the warning folded to its triangle
  await expect(cell.locator('.pk-fp-quiet > span')).not.toBeInViewport()
  near(await need(cell), 89, 'need under the pointer')
  // React Aria opens a tooltip by the pointer's own move (its hover modality): into the paper, then onto the sign
  const p = await box(paperOf(cell))
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2, { steps: 4 })
  const tip = page.locator('.pk-tip')
  await expect(tip).toBeVisible()
  await expect(tip).toContainText('Shuffle')
  await expect(tip.locator('.pk-tip-key')).toHaveText('S')

  await open(page, 'Single page, narrow cell')
  const narrow = last(page)
  near((await box(narrow)).width, 234, 'narrow cell')
  await expect(endOf(narrow)).toHaveAttribute('data-sign', '')
  near(await need(narrow), 77, 'need of 110 at 1280')
})

test('S7 The empty half is the table: elementFromPoint at its middle is outside the cell, a click opens nothing', async ({
  page,
}) => {
  await open(page, 'Whole book: single pages')
  const cell = page1(page)
  const c = await box(cell)
  const p = await box(paperOf(cell))
  const at = { x: c.x + c.width / 4, y: p.y + p.height / 2 }
  expect(
    await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('.pk-fp-cell') === null,
      at,
    ),
  ).toBe(true)
  await page.mouse.click(at.x, at.y)
  await expect(page.locator('.pk-ontable-paper')).toHaveCount(0)
  await expect(cell).toBeVisible()
  // the paper itself opens the page
  await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2)
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
})

test('S8 Endpapers off: the Cover and page 1 neighbours, each in the right half of its own cell, 18 apart', async ({
  page,
}) => {
  await open(page, 'Endpapers off')
  const cover = page.locator('.pk-fp-cell[data-kind="cover"]').first()
  const one = page1(page)
  const cc = await box(cover)
  const oc = await box(one)
  near(oc.x - (cc.x + cc.width), 18, 'gap between the cells')
  near(oc.y, cc.y, 'same row')
  for (const [cell, b] of [
    [cover, cc],
    [one, oc],
  ] as const) {
    const p = await box(paperOf(cell))
    near(p.x - b.x, b.width / 2, 'paper in the right half')
    near(p.width, b.width / 2, 'paper half wide')
    // painted: the paper's middle is its own cell's; the left half's middle is no cell's
    expect(
      await page.evaluate(
        ({ x, y, cx }) => {
          const hit = document.elementFromPoint(x, y)?.closest('.pk-fp-cell')
          const left = document.elementFromPoint(cx, y)?.closest('.pk-fp-cell')
          return [
            hit?.getAttribute('data-kind') ?? null,
            left?.getAttribute('data-kind') ?? null,
          ]
        },
        { x: p.x + p.width / 2, y: p.y + p.height / 2, cx: b.x + b.width / 4 },
      ),
    ).toEqual([
      cell === cover ? 'cover' : 'spread',
      cell === cover ? 'cover' : null,
    ])
  }
})
