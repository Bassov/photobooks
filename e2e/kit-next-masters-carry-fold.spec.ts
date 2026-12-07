import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's carried master and folded Masters row (redesign stage rd-masters, item M5): Designer spec
// `rd-masters` 3 (`CarriedMaster`: the master's picture 132 × 49.5, turned −2°, --shadow-lifted, the ink chip 22
// tall with its letter on the top right corner; the taking spread: the paper's outline 3 px --yellow 3 px off it,
// `Use master B` 99 × 24.5 centred on the paper; the status line `Master B in hand. Drop it on a spread to use it
// there` 326 × 28; `MastersRow` folded: 35 tall, the grid at y 117, the right chevron, `2 masters`, the word
// underlined under the pointer, offset 3), 4.1 (Carried: only spreads without the master take it; Folded: kept per
// book), 5 (MR08, MR09) and 6 (M5); hand-off 4.1 *Carried*, *Folded*; Studio `09c`, `09d`. 1440 × 900, ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/next/'
const MR01 = 'Masters row'
const MR08 = 'Master carried'
const MR09 = 'Row folded'
const YELLOW = 'rgb(255, 212, 0)'
const INK = 'rgb(18, 19, 17)'
const IN_HAND = 'Master B in hand. Drop it on a spread to use it there'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/masters-row?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

/** The layout box (before any transform). */
const size = (loc: Locator) =>
  loc.evaluate((el) => {
    const h = el as HTMLElement
    return { width: h.offsetWidth, height: h.offsetHeight }
  })

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const row = (page: Page) => page.locator('.pk-mrow')
const head = (page: Page) => row(page).getByRole('button', { name: 'Masters' })
const masterPaper = (page: Page, letter: string) =>
  page.locator(`.pk-mcell[data-letter="${letter}"] > .pk-master-paper`)
const cell = (page: Page, pages: string) =>
  page.locator(`.pk-fp-cell[aria-label^="Pages ${pages}"]`)
const paperOf = (page: Page, pages: string) =>
  cell(page, pages).locator('.pk-fp-paper')
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const carried = (page: Page) => page.locator('.pk-carried-master')
const taking = (page: Page) => page.locator('.pk-fp-cell[data-take]')
const line = (page: Page) => page.locator('.pk-fp-status')

/** Press on master `letter`'s picture and carry it to `to` (window px), the button still down. */
async function carry(page: Page, letter: string, to: { x: number; y: number }) {
  const b = await box(masterPaper(page, letter))
  const x0 = b.x + b.width / 2
  const y0 = b.y + b.height / 2
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x0 + 2, y0)
  // under 3 px a press is still a click
  await expect(carried(page)).toHaveCount(0)
  await page.mouse.move(x0 + 8, y0 + 6)
  await expect(carried(page)).toHaveCount(1)
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

/** A painted pixel is --yellow (255, 212, 0), within 2. */
const yellow = ([r = 0, g = 0, b = 255]: number[] = []) =>
  Math.abs(r - 255) <= 2 && Math.abs(g - 212) <= 2 && b <= 2

/** The turn of a `matrix(a, b, …)` transform, in degrees. */
function turnOf(transform: string) {
  const [a = 1, b = 0] = transform.match(/-?[\d.e-]+/g)?.map(Number) ?? []
  return (Math.atan2(b, a) * 180) / Math.PI
}

/** The middle of a spread's paper. */
async function middleOf(page: Page, pages: string) {
  const p = await box(paperOf(page, pages))
  return { x: p.x + p.width / 2, y: p.y + p.height / 2 }
}

test('MR08: master B in hand over pages 11–12, the spread outlined in yellow with its word', async ({
  page,
}) => {
  await open(page, MR08)
  await expect(carried(page)).toHaveCount(1)

  // the master keeps its place in the row: its paper at 32 %, no shadow
  const src = masterPaper(page, 'B')
  await expect.poll(() => css(src, 'opacity')).toBe('0.32')
  await expect.poll(() => css(src, 'box-shadow')).toBe('none')
  expect(await css(masterPaper(page, 'A'), 'opacity')).toBe('1')

  // in hand: B's picture 132 × 49.5, turned −2°, on the lifted shadow, its letter's chip on the top right corner
  const c = carried(page)
  const s = await size(c)
  near(s.width, 132, 'carried width')
  near(s.height, 49.5, 'carried height')
  near(turnOf(await css(c, 'transform')), -2, 'carried turn')
  const paper = c.locator('.pk-master-paper')
  expect(await paper.getAttribute('data-master')).toBe('B')
  near((await size(paper)).width, 132, 'carried paper width')
  expect(await css(paper, 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px',
  )
  const chip = c.locator('.pk-carried-n')
  await expect(chip).toHaveText('B')
  const k = await chip.evaluate((el) => {
    const h = el as HTMLElement
    return {
      left: h.offsetLeft,
      top: h.offsetTop,
      width: h.offsetWidth,
      height: h.offsetHeight,
    }
  })
  near(k.height, 22, 'chip height')
  expect(k.width).toBeGreaterThanOrEqual(22)
  near(k.top, -10, 'chip top')
  near(k.left + k.width, 132 + 10, 'chip right')
  expect(await css(chip, 'background-color')).toBe(INK)
  expect(await css(chip, 'border-top-left-radius')).toBe('7px')
  expect(await css(chip, 'font-weight')).toBe('600')
  expect(await css(chip, 'font-size')).toBe('12px')

  // pages 11–12 take it: 3 px of yellow 3 px off the paper, `Use master B` in its middle; nothing else takes
  await expect(taking(page)).toHaveCount(1)
  await expect(cell(page, '11–12')).toHaveAttribute('data-take', '')
  const p = paperOf(page, '11–12')
  expect(await css(p, 'outline-style')).toBe('solid')
  expect(await css(p, 'outline-width')).toBe('3px')
  expect(await css(p, 'outline-offset')).toBe('3px')
  expect(await css(p, 'outline-color')).toBe(YELLOW)
  const word = p.locator('.pk-dropword')
  await expect(word).toHaveText('Use master B')
  const w = await box(word)
  const pb = await box(p)
  near(w.width, 99, 'word width')
  near(w.height, 24.5, 'word height')
  near(w.x + w.width / 2, pb.x + pb.width / 2, 'word centred x')
  near(w.y + w.height / 2, pb.y + pb.height / 2, 'word centred y')
  expect(await css(word, 'background-color')).toBe(YELLOW)
  expect(await css(word, 'font-weight')).toBe('600')
  expect(await css(word, 'font-size')).toBe('12.5px')
  // no paper lifts while it is carried; the tag still reads A until it is let go
  expect(await css(p, 'transform')).toBe('none')
  await expect(tagOf(page, '11–12')).toHaveAttribute(
    'aria-label',
    'Master of pages 11–12: A Default',
  )

  // painted: the yellow line above the paper and down its left side, the word's ground; none above a spread beside
  const grid = page.locator('.pk-fp-grid')
  const g = await box(grid)
  const other = await box(paperOf(page, '9–10'))
  const px = await pixelsAt(grid, [
    { x: pb.x - g.x + 30, y: pb.y - g.y - 4.5 },
    { x: pb.x - g.x - 4.5, y: pb.y - g.y + 20 },
    { x: w.x - g.x + 4, y: w.y - g.y + w.height / 2 },
    { x: other.x - g.x + 30, y: other.y - g.y - 4.5 },
  ])
  expect(yellow(px[0]), `top line ${String(px[0])}`).toBe(true)
  expect(yellow(px[1]), `left line ${String(px[1])}`).toBe(true)
  expect(yellow(px[2]), `word ground ${String(px[2])}`).toBe(true)
  expect(yellow(px[3]), `beside ${String(px[3])}`).toBe(false)

  // the status line at the table's top
  await expect(line(page)).toHaveText(IN_HAND)
  await expect(line(page).locator('b')).toHaveText('Master B')
  const l = await box(line(page))
  near(l.width, 326, 'line width')
  near(l.height, 28, 'line height')

  // the pointer takes it on; let go there, the tag reads B
  const at = await middleOf(page, '11–12')
  await page.mouse.move(at.x + 40, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)
  await expect(tagOf(page, '11–12')).toHaveAttribute(
    'aria-label',
    'Master of pages 11–12: B Chapter opener',
  )
  await expect(taking(page)).toHaveCount(0)
  await expect(line(page)).toHaveCount(0)
  await expect.poll(() => css(src, 'opacity')).toBe('1')
})

test('MR08: a master dragged from the row onto a spread; the drop changes its tag', async ({
  page,
}) => {
  await open(page, MR01)
  await carry(page, 'B', await middleOf(page, '3–4'))
  await expect(cell(page, '3–4')).toHaveAttribute('data-take', '')
  await expect(paperOf(page, '3–4').locator('.pk-dropword')).toHaveText(
    'Use master B',
  )
  await expect(line(page)).toHaveText(IN_HAND)
  await expect(tagOf(page, '3–4')).toHaveAttribute(
    'aria-label',
    'Master of pages 3–4: A Default',
  )
  // the tags stay; Shuffle and "…" are away
  await expect(cell(page, '3–4').locator('.pk-fp-tag')).toBeVisible()
  await expect(
    cell(page, '3–4').getByRole('button', { name: 'Shuffle pages 3–4' }),
  ).toBeHidden()
  await page.mouse.up()
  await expect(tagOf(page, '3–4')).toHaveAttribute(
    'aria-label',
    'Master of pages 3–4: B Chapter opener',
  )
  // the drop opened nothing: still the whole book, nothing carried
  await expect(page.locator('.pk-band')).toHaveCount(0)
  await expect(carried(page)).toHaveCount(0)
  // the row counts it
  await expect(
    page.locator('.pk-mcell[data-letter="B"] .pk-mcell-count'),
  ).toHaveText('used on 2 spreads')
})

test('MR08: Esc, the cover and a spread that has B change nothing', async ({
  page,
}) => {
  await open(page, MR01)
  const before = await page
    .locator('.pk-mtag')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))

  // Esc: back to the row, nothing changes
  await carry(page, 'B', await middleOf(page, '3–4'))
  await expect(taking(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(taking(page)).toHaveCount(0)
  await expect(line(page)).toHaveCount(0)
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)

  // over the cover: nothing lit; let go there, nothing changes
  const cover = page.locator('.pk-fp-cell[data-kind="cover"] .pk-fp-paper')
  const cb = await box(cover)
  await carry(page, 'B', { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 })
  await expect(taking(page)).toHaveCount(0)
  expect(await css(cover, 'outline-style')).toBe('none')
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)

  // over pages 1–2, which have B: nothing lit; let go there, nothing changes
  await carry(page, 'B', await middleOf(page, '1–2'))
  await expect(taking(page)).toHaveCount(0)
  expect(await css(paperOf(page, '1–2'), 'outline-style')).toBe('none')
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)

  // over the row itself: nothing takes
  const a = await box(masterPaper(page, 'A'))
  await carry(page, 'B', { x: a.x + a.width / 2, y: a.y + a.height / 2 })
  await expect(taking(page)).toHaveCount(0)
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)

  const after = await page
    .locator('.pk-mtag')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(after).toEqual(before)
  await expect(page.locator('.pk-band')).toHaveCount(0)
})

test('MR09: the row folded, 35 tall, the grid at 117, kept after a master is opened and closed', async ({
  page,
}) => {
  await open(page, MR09)
  const folded = async () => {
    near((await box(row(page))).height, 35, 'folded row height')
    near((await box(page.locator('.pk-fp-grid'))).y, 117, 'grid y')
    await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(head(page).locator('svg')).toHaveAttribute(
      'data-icon',
      'right',
    )
    await expect(row(page).locator('.pk-mrow-hint')).toHaveText('2 masters')
    await expect(
      row(page).getByRole('group', { name: 'Masters', includeHidden: true }),
    ).toBeHidden()
  }
  await folded()
  // the tags stay
  await expect(page.locator('.pk-mtag')).not.toHaveCount(0)

  // under the pointer the word is underlined, 3 px under it
  const word = head(page).locator('b')
  expect(await css(word, 'text-decoration-line')).toBe('none')
  await head(page).hover()
  expect(await css(word, 'text-decoration-line')).toBe('underline')
  expect(await css(word, 'text-underline-offset')).toBe('3px')
  expect(await css(word, 'color')).toBe(INK)

  // a master opened from a tag and closed: the row is still folded
  await tagOf(page, '7–8').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(page.locator('.pk-band')).toHaveCount(1)
  await page.locator('.pk-band').getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('.pk-band')).toHaveCount(0)
  await folded()

  // opened again it stays open across the same way out and back
  await head(page).click()
  await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
  await tagOf(page, '7–8').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await page.locator('.pk-band').getByRole('button', { name: 'Done' }).click()
  await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
  near((await box(row(page))).height, 210, 'open row height')
  near((await box(page.locator('.pk-fp-grid'))).y, 294, 'grid y open')
})
