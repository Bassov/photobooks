import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { closeReader, readerAt } from './fixtures/previewReader'

// Designer spec rd-demo 4.1 / 4.5 / 6 / 7 X8, rd-demo-1 4.6 / 4.7 / 7 X8: Design and Masters on `#/demo` of the new
// kit, walked by the product's own controls. Design opens any spread of the session's book (`designSpreadOf`) and,
// left by Arrange or Back, writes it back (`spread.made`): the frame moved, its style, a turn and a Body frame are
// on the Arrange spread (painted), the whole book's cell and Preview. Masters and a master open on the session's
// masters; master A's page numbers switched off and `Done` reach every spread that takes A.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const back = (page: Page, word: 'Whole book' | 'Books') =>
  bar(page).getByRole('button', { name: word, exact: true })
const preview = (page: Page) => page.getByRole('dialog', { name: 'Preview' })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })
const frame = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)
const designPaper = (page: Page) => page.locator('.pk-design-paper')
const onTable = (page: Page) => page.locator('.pk-ontable-paper .pk-spread')
const cell = (page: Page, pages: string) =>
  page
    .locator('.pk-demo-part')
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
    .locator('.pk-spread')
const slot = (paper: Locator, n: number) =>
  paper.locator(`.pk-slot[data-slot="${String(n)}"]`)
const bodyText = (paper: Locator) =>
  paper.locator('.pk-text-frame[data-style="body"]')
const numbers = (paper: Locator) =>
  paper.locator('.pk-master-item[data-kind="number"]')
const rowCell = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const numbersSwitch = (page: Page) =>
  panel(page).getByRole('switch', { name: 'Show on this master' })
const done = (page: Page) =>
  page.locator('.pk-band').getByRole('button', { name: 'Done' })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

/** `#/demo` at a place of the select, `still=1`. */
async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

/** The strip's place, its page in the kit, one part in the window. */
async function expectAt(page: Page, place: string, kitPage: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
  await expect(
    strip(page).getByRole('link', { name: 'Its page in the kit' }),
  ).toHaveAttribute('href', kitPage)
}

/** The boxes of a paper's photo slots, in order. */
const slotBoxes = (paper: Locator) =>
  paper.locator('.pk-slot').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('not laid out')
  return b
}

/** A frame's millimetres as its field reads them (`120 mm`). */
const mm = async (page: Page, name: string) =>
  parseFloat((await field(page, name).inputValue()).replace(',', '.'))

async function setField(page: Page, name: string, value: string) {
  await field(page, name).fill(value)
  await field(page, name).press('Enter')
}

/** What is painted at the middle of a strip of `box` (relative to `paper`): the photo's slot itself, nothing over it. */
async function slotOnTop(paper: Locator, n: number, x: number, y: number) {
  return paper.evaluate(
    (el, [k, px, py]) => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + px, r.y + py)
      return top?.closest('.pk-slot')?.getAttribute('data-slot') === String(k)
    },
    [n, x, y] as const,
  )
}

test.describe('rd-demo X8: Design and Masters in the walk', () => {
  test('Design of pages 7–8: the hero moved in Hairline, s1 turned 4°, a Body frame; Arrange (painted), the whole book and Preview show them', async ({
    page,
  }) => {
    await open(page, 'Spread')
    await expectAt(page, 'Spread', '#/screen/book')
    const paperW = (await boxOf(onTable(page))).width
    const heroWas = await boxOf(slot(onTable(page), 0))

    await mode(page, 'Design').click()
    await expectAt(page, 'Design', '#/screen/design')
    await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
    // the session's pages 7–8: its two photo frames (the Thailand book has no text on this spread)
    await expect(frame(page, 'hero')).toBeVisible()
    await expect(frame(page, 's1')).toBeVisible()

    // the hero 40 mm to the right, in Hairline
    await frame(page, 'hero').click()
    const x = await mm(page, 'X')
    await setField(page, 'X', String(x + 40))
    await expect.poll(() => mm(page, 'X')).toBe(x + 40)
    await panel(page).getByRole('button', { name: /Style/ }).click()
    await page
      .getByRole('listbox')
      .getByRole('option', { name: 'Hairline' })
      .click()
    // s1 turned 4°
    await frame(page, 's1').click()
    await setField(page, 'Angle', '4')
    await expect(field(page, 'Angle')).toHaveValue('4°')
    // a Body frame on page 7's free lower left, typed in
    const dp = await boxOf(designPaper(page))
    await page
      .getByRole('radiogroup', { name: 'Tools' })
      .getByRole('radio', { name: 'Text' })
      .click()
    await page.mouse.click(dp.x + dp.width * 0.05, dp.y + dp.height * 0.75)
    await expect(page.locator('.pk-text-caret')).toHaveCount(1)
    await page.keyboard.type('Waimea at eight')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(bodyText(designPaper(page))).toHaveText('Waimea at eight')

    // Arrange: the spread as Design left it
    await mode(page, 'Arrange').click()
    await expectAt(page, 'Spread', '#/screen/book')
    const paper = onTable(page)
    await expect(paper).toHaveAttribute('aria-label', 'Pages 7–8')
    const hero = slot(paper, 0)
    await expect(hero).toHaveAttribute('data-style', 'hairline')
    const heroNow = await boxOf(hero)
    expect(heroNow.x - heroWas.x).toBeCloseTo((40 / 560) * paperW, 0)
    expect(heroNow.width).toBeCloseTo(heroWas.width, 0)
    await expect
      .poll(() => slot(paper, 1).evaluate((el) => getComputedStyle(el).rotate))
      .toBe('4deg')
    await expect(bodyText(paper)).toHaveText('Waimea at eight')
    // painted: where the hero now stands and did not before, the hero is on top; where it stood, it is not
    const pb = await boxOf(paper)
    const fresh = heroNow.x + heroNow.width - 4 - pb.x
    const midY = heroNow.y + heroNow.height / 2 - pb.y
    expect(await slotOnTop(paper, 0, fresh, midY)).toBe(true)
    expect(await slotOnTop(paper, 0, heroWas.x + 4 - pb.x, midY)).toBe(false)
    // Hairline's line is ink on the hero's edge
    const [edge] = await pixelsAt(hero, [{ x: 0, y: heroNow.height / 2 }])
    const lum = ([r = 0, g = 0, b = 0]: readonly number[]) =>
      0.2126 * r + 0.7152 * g + 0.0722 * b
    expect(lum(edge ?? [])).toBeLessThan(90)
    // the Body text's ink is painted
    const tb = await boxOf(bodyText(paper))
    const points = []
    for (let yy = 1; yy < Math.min(tb.height, 30); yy += 2)
      for (let xx = 1; xx < tb.width - 1; xx += 3) points.push({ x: xx, y: yy })
    const inks = (await pixelsAt(bodyText(paper), points)).map(lum)
    expect(Math.max(...inks) - Math.min(...inks)).toBeGreaterThan(60)

    // Preview (M228): rd-shelf's Preview book of the session's book; Open the book reads it, and its pages 7–8 are
    // the same paper as it prints: the Hairline's line, the turn and the Body text
    await bar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    await expect(preview(page).locator('.pk-spread')).toHaveCount(0)
    const shown = await readerAt(page, 4)
    await expect(shown.locator('.ps-pb-slot[data-line]')).toHaveCount(1)
    await expect
      .poll(() =>
        shown
          .locator('.ps-pb-slot')
          .evaluateAll((els) => els.map((el) => getComputedStyle(el).rotate)),
      )
      .toContain('4deg')
    await expect(shown.locator('.ps-pb-text[data-style="body"]')).toHaveText(
      'Waimea at eight',
    )
    await closeReader(page)
    await preview(page).getByRole('button', { name: 'Back to editing' }).click()
    await expect(preview(page)).toHaveCount(0)

    // the whole book's cell
    await back(page, 'Whole book').click()
    await expectAt(page, 'Whole book', '#/screen/book')
    const inCell = cell(page, '7–8')
    await expect(slot(inCell, 0)).toHaveAttribute('data-style', 'hairline')
    await expect(bodyText(inCell)).toHaveText('Waimea at eight')
  })

  test('Design opens any spread from Arrange: pages 1–2 from its layout and photographs; untouched, Arrange keeps it', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await cell(page, '1–2').click()
    await expectAt(page, 'Spread', '#/screen/book')
    const paper = onTable(page)
    await expect(paper).toHaveAttribute('aria-label', 'Pages 1–2')
    const layout = await paper.getAttribute('data-layout')
    const n = await paper.locator('.pk-slot').count()
    const boxes = await slotBoxes(paper)
    await mode(page, 'Design').click()
    await expectAt(page, 'Design', '#/screen/design')
    await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 1–2')
    await expect(
      page.locator('.pk-design-over [data-frame^="frame-"]'),
    ).toHaveCount(n)
    // the empty case: nothing done, nothing written
    await mode(page, 'Arrange').click()
    await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 1–2')
    await expect(onTable(page)).toHaveAttribute('data-layout', layout ?? '')
    expect(await slotBoxes(onTable(page))).toEqual(boxes)
  })

  test('Masters: Design`s Back; master A opened, its page numbers off, Done back to Masters; the spreads of A lose their numbers', async ({
    page,
  }) => {
    await open(page, 'Design')
    await expectAt(page, 'Design', '#/screen/design')
    await back(page, 'Whole book').click()
    await expectAt(page, 'Masters', '#/screen/masters')
    await expect(rowCell(page, 'A')).toBeVisible()
    await expect(numbers(cell(page, '3–4'))).toHaveCount(2)

    await rowCell(page, 'A').click()
    await expectAt(page, 'Masters', '#/screen/masters')
    await expect(numbersSwitch(page)).toBeChecked()
    // the switch's row (its input is the label's, drawn by the row)
    await panel(page).getByText('Show on this master', { exact: true }).click()
    await expect(numbersSwitch(page)).not.toBeChecked()
    await done(page).click()
    await expectAt(page, 'Masters', '#/screen/masters')
    await expect(rowCell(page, 'A')).toBeVisible()
    await expect(numbers(cell(page, '3–4'))).toHaveCount(0)

    // a spread of the whole book opens in Design on the session's book, Arrange shows A's spread without numbers
    await cell(page, '3–4').click()
    await expectAt(page, 'Design', '#/screen/design')
    await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 3–4')
    await mode(page, 'Arrange').click()
    await expectAt(page, 'Spread', '#/screen/book')
    await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 3–4')
    await expect(numbers(onTable(page))).toHaveCount(0)
    // master A of the Thailand book has no running head (Spec rd-demo-book §4): nothing else of A is drawn there
    await expect(
      onTable(page).locator('.pk-master-item[data-kind="head"]'),
    ).toHaveCount(0)
    // and master A again: its switch is off as it was left
    await back(page, 'Whole book').click()
    await expect(numbers(cell(page, '3–4'))).toHaveCount(0)
  })
})
