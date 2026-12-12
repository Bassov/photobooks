import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The paper outside Design (redesign stage rd-demo, item P1 `rd-paper-gap`): Designer spec `rd-demo-1` 4.4 and its
// P1 check line. The whole book's cell and the spread in Arrange draw what accepted `02` and `03` draw: pages 7–8's
// Title, the master's running heads and page numbers, Arrange's quiet `+`. Numbers are the Designer's measure of
// `03` (`d/out/measure.json`, the spread 1384 px wide at 28, 133), sizes ≤ 0.5 px. On the sample book (Designer
// Spec rd-demo-book 4) the Title and the heads are R2: the scenarios `Book, Title and heads` and `Title and heads`
// add them; the head's width is the sample title's.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const SURFACE = 'rgb(250, 251, 248)'
const QUIET = 'rgba(18, 19, 17, 0.6) 0px 0px 0px 1px'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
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

/** `loc`'s box from `from`'s top-left corner against expected values (absent keys not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height' | 'right', number>>,
  from?: Locator,
) {
  const b = await box(loc)
  const o = from ? await box(from) : { x: 0, y: 0 }
  const got = {
    x: b.x - o.x,
    y: b.y - o.y,
    width: b.width,
    height: b.height,
    right: b.x + b.width - o.x,
  }
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(got[k as keyof typeof got] - v),
      `${loc.toString()} ${k} = ${String(got[k as keyof typeof got])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
const px = async (loc: Locator, prop: string) =>
  parseFloat(await css(loc, prop))

/** How many pixels of `loc`'s box, on a `step` px grid, are ink (every channel under 150): type is drawn there. */
async function inked(loc: Locator, step = 1, under = 150) {
  const b = await box(loc)
  const points = []
  for (let y = 0.5; y < b.height; y += step)
    for (let x = 0.5; x < b.width; x += step) points.push({ x, y })
  const rgba = await pixelsAt(loc, points)
  return rgba.filter(
    ([r = 255, g = 255, bl = 255]) => r < under && g < under && bl < under,
  ).length
}

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const cellPaper = (page: Page, pages: string) =>
  book(page)
    .getByRole('list')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
    .locator('.pk-spread')
const items = (paper: Locator, kind: 'head' | 'number') =>
  paper.locator(`.pk-master-item[data-kind="${kind}"]`)

test.describe('P1: the whole book draws the paper', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'spread-list-panel', 'Book, Title and heads')
  })

  test('cell 7–8 carries the Title, two heads and the number 7', async ({
    page,
  }) => {
    const paper = cellPaper(page, '7–8')
    expect((await box(paper)).width).toBeCloseTo(266, 0)
    const inner = paper.locator(
      '.pk-text-frame[data-style="title"] .pk-text-frame-box > div',
    )
    await expect(inner).toHaveText('Rain at night,Bangkok, June2026')
    expect(await px(inner, 'font-size')).toBeCloseTo(11.7, 1)
    expect(await css(inner, 'transform')).toBe('matrix(0.5, 0, 0, 0.5, 0, 0)')
    const heads = items(paper, 'head')
    await expect(heads).toHaveCount(2)
    for (const h of await heads.all())
      expect(await px(h, 'font-size')).toBeCloseTo(2.77, 1)
    // the left head's left edge at 100 mm, the right one's right edge at 542 mm (1 mm = 266 / 560 px)
    await expectBox(heads.first(), { x: (100 * 266) / 560 }, paper)
    await expectBox(heads.last(), { right: (542 * 266) / 560 }, paper)
    const numbers = items(paper, 'number')
    await expect(numbers).toHaveText(['7'])
    expect(await px(numbers.first(), 'font-size')).toBeCloseTo(2.93, 1)
    // the Title is painted: ink in its box, over the white page
    expect(await inked(paper.locator('.pk-text-frame'))).toBeGreaterThan(20)
  })

  test('cell 3–4 has both heads and both numbers; cell 1–2, on master B, none', async ({
    page,
  }) => {
    const paper = cellPaper(page, '3–4')
    await expect(items(paper, 'head')).toHaveCount(2)
    await expect(items(paper, 'number')).toHaveText(['3', '4'])
    await expect(paper.locator('.pk-text-frame')).toHaveCount(0)
    // a 2.77 px head is antialiased grey: painted, darker than the white page
    expect(await inked(items(paper, 'head').first(), 1, 230)).toBeGreaterThan(5)
    const first = cellPaper(page, '1–2')
    await expect(first.locator('.pk-master-item')).toHaveCount(0)
    // the sample's 1–2 carries its own title frame (Designer Spec rd-demo-book 1.3), not the Title of 7–8
    await expect(first.locator('.pk-text-frame')).toHaveCount(1)
    await expect(
      first.locator('.pk-text-frame .pk-text-frame-box > div'),
    ).toHaveText('Thailand,summer 2026')
  })
})

test.describe('P1: the spread in Arrange draws the paper', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'pasteboard-workspace', 'Title and heads')
  })

  test('the Title, the heads and the number at accepted 03’s boxes', async ({
    page,
  }) => {
    const paper = page.locator('.pk-ontable-paper .pk-spread')
    await expectBox(paper, { x: 28, y: 133, width: 1384 })
    const title = paper.locator('.pk-text-frame')
    await expectBox(
      title,
      { x: 743.89, y: 44.47, width: 291.61, height: 98.23 },
      paper,
    )
    expect(
      await px(title.locator('.pk-text-frame-box > div'), 'font-size'),
    ).toBeCloseTo(30.45, 1)
    expect(
      await css(title.locator('.pk-text-frame-box > div'), 'transform'),
    ).toBe('none')
    const heads = items(paper, 'head')
    await expectBox(
      heads.first(),
      // the head says the sample's title, `Thailand, summer 2026` (the Studio's `Oahu, February 2026` was 193.64)
      { x: 247.14, y: 12.48, width: 217.52, height: 21.3 },
      paper,
    )
    await expectBox(
      heads.last(),
      { right: (542 * 1384) / 560, y: 12.48, height: 21.3 },
      paper,
    )
    expect(await px(heads.first(), 'font-size')).toBeCloseTo(14.39, 1)
    const numbers = items(paper, 'number')
    await expect(numbers).toHaveText(['7'])
    await expectBox(
      numbers.first(),
      { x: 44.47, y: 484.8, width: 16.28, height: 22.13 },
      paper,
    )
    expect(await px(numbers.first(), 'font-size')).toBeCloseTo(15.22, 1)
    // painted: the Title's two lines and the head show ink on the white page
    expect(await inked(title, 2)).toBeGreaterThan(300)
    expect(await inked(heads.first(), 2)).toBeGreaterThan(20)
  })

  test('the quiet + inside the Title’s lower right corner, with its shadow', async ({
    page,
  }) => {
    const mark = page.locator('.pk-quiet-over')
    await expect(mark).toHaveCount(1)
    await expect(mark).toHaveText('+')
    await expect(mark).toHaveAttribute('aria-hidden', 'true')
    await expectBox(mark, { x: 1048.52, y: 260.72, width: 13, height: 13 })
    expect(await css(mark, 'box-shadow')).toBe(QUIET)
    expect(await css(mark, 'background-color')).toBe(SURFACE)
    expect(await css(mark, 'color')).toBe(INK)
    expect(await css(mark, 'pointer-events')).toBe('none')
    // painted: the + is ink on the surface
    expect(await inked(mark)).toBeGreaterThan(5)
  })

  test('a click on the Title lets the selection go; Tab never stops on text', async ({
    page,
  }) => {
    const paper = page.locator('.pk-ontable-paper .pk-spread')
    const title = paper.locator('.pk-text-frame')
    expect(await css(title, 'pointer-events')).toBe('none')
    await paper.locator('.pk-slot[data-slot="0"]').click()
    await expect(page.locator('.pk-pif')).toHaveCount(1)
    // what lies under the Title's middle is the paper, not the text
    const b = await box(title)
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.className ?? '',
      [b.x + b.width / 2, b.y + b.height / 2] as const,
    )
    expect(hit).toContain('pk-spread')
    await title.click({ force: true })
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const inText = await page.evaluate(
        () =>
          document.activeElement?.closest(
            '.pk-text-frame, .pk-master-item, .pk-quiet-over-box',
          ) !== null,
      )
      expect(inText, `Tab stop ${String(i + 1)}`).toBe(false)
    }
  })
})

test.describe('P1: Design keeps its text frames', () => {
  test('At rest and Selected: the Title set as before, no scaled step on the 1224 px surface', async ({
    page,
  }) => {
    for (const scenario of ['At rest', 'Selected']) {
      await open(page, 'text-frames', scenario)
      const inner = page
        .locator('.pk-design-paper .pk-text-frame .pk-text-frame-box > div')
        .first()
      await expect(inner).toBeVisible()
      expect(await css(inner, 'transform')).toBe('none')
      // the master's dashes are Design's: drawn on its paper
      const item = page.locator('.pk-design-paper .pk-master-item').first()
      expect(
        await item.evaluate(
          (el) => getComputedStyle(el, '::after').outlineStyle,
        ),
      ).toBe('dashed')
    }
  })
})
