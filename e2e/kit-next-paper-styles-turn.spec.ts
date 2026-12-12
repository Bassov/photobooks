import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A spread made in Design, drawn where Design is not (redesign stage rd-demo, item P2 `rd-paper-styles-turn`):
// Designer spec `rd-demo-1` 3 (Slot's look and angle, the Paper CSS), 4.2 (a frame's style: the 1 px floor, the 40 %
// step under 560 px), 4.4 (Body and its tiny steps), 5 (page `designed-spread`: DS01, DS02, DS04, DS09) and 6 P2.
// `lw` is the line, `in` how far the photo's box is inside the frame's; ≤ 0.5 px unless named.

const NEXT = '/uikit/next/'
const SLUG = 'designed-spread'
const LINE = 'rgb(28, 27, 26)'
const LINE_40 = 'rgba(28, 27, 26, 0.4)'
/** The slots of pages 7–8 (Hero + grid, layout order): hero, s1, s2, tall, the empty frame. */
const HERO = 0
const S1 = 1
const S2 = 2
const TALL = 3
const EMPTY = 4

// unhinted type, as the Designer measures: hinted glyph advances round per font size, so Body's 6.7 px type at
// W 91 would not scale linearly with the 12.73 px of W 1384
test.use({
  viewport: { width: 1440, height: 900 },
  launchOptions: { args: ['--font-render-hinting=none'] },
})

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const onTable = (page: Page) => page.locator('.pk-ontable-paper .pk-spread')
const cellPaper = (page: Page, pages: string) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
    .locator('.pk-spread')
const slot = (paper: Locator, n: number) =>
  paper.locator(`.pk-slot[data-slot="${String(n)}"]`)
const body = (paper: Locator) =>
  paper.locator('.pk-text-frame[data-style="body"] .pk-text-frame-box > div')

/** A frame's style as laid out (untouched by its turn): the line, its colour, the photo's inset, the radii. */
function lookOf(loc: Locator) {
  return loc.evaluate((el) => {
    const s = getComputedStyle(el)
    const inner = el.querySelector('.pk-slot-in')
    const i = inner ? getComputedStyle(inner) : null
    const shadow = s.boxShadow
    const m = /^(rgba?\([^)]*\)) 0px 0px 0px ([\d.]+)px inset$/.exec(shadow)
    return {
      paperWidth: el.parentElement?.getBoundingClientRect().width ?? 0,
      lw: m ? parseFloat(m[2] ?? '0') : 0,
      color: m ? m[1] : shadow,
      inset: i ? parseFloat(i.left) : 0,
      radius: parseFloat(s.borderTopLeftRadius),
      innerRadius: i ? parseFloat(i.borderTopLeftRadius) : 0,
      rotate: s.rotate,
    }
  })
}

const near = (got: number, want: number, tol = 0.5) => {
  expect(
    Math.abs(got - want),
    `${String(got)} ≠ ${String(want)}`,
  ).toBeLessThanOrEqual(tol)
}

/** Each line's last word in a text frame's lines (where the browser broke them). */
function lineEnds(loc: Locator) {
  return loc.evaluate((el) => {
    const text = el.firstChild
    if (text?.nodeType !== Node.TEXT_NODE) return []
    const s = text.textContent ?? ''
    const ends: string[] = []
    let top = -Infinity
    let last = ''
    for (const m of s.matchAll(/\S+/g)) {
      const r = document.createRange()
      r.setStart(text, m.index)
      r.setEnd(text, m.index + m[0].length)
      const y = r.getClientRects()[0]?.top ?? top
      const tol = parseFloat(getComputedStyle(el).fontSize) * 0.1
      if (y > top + tol && last) ends.push(last)
      if (y > top + tol) top = y
      last = m[0]
    }
    ends.push(last)
    return ends
  })
}

/** Sets the spread's laid-out width (a boxed paper: its own container). */
const widthTo = (paper: Locator, w: number) =>
  paper.evaluate((el: HTMLElement, px) => {
    el.style.width = `${String(px)}px`
  }, w)

test.describe('DS02 Spread: pages 7–8 in Arrange at W 1384', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'Spread')
  })

  test('4.2: Hairline 1 px full, the own style 1.24 / 16.06 turned 4°, Soft corners 9.89', async ({
    page,
  }) => {
    const paper = onTable(page)
    expect((await paper.boundingBox())?.width).toBeCloseTo(1384, 0)
    const hero = await lookOf(slot(paper, HERO))
    await expect(slot(paper, HERO)).toHaveAttribute('data-style', 'hairline')
    expect(hero.color).toBe(LINE)
    near(hero.lw, 1, 0.01)
    near(hero.inset, 1, 0.01)
    const own = await lookOf(slot(paper, S1))
    expect(own.color).toBe(LINE)
    near(own.lw, 1.24, 0.01)
    near(own.inset, 16.06)
    expect(own.rotate).toBe('4deg')
    const soft = await lookOf(slot(paper, S2))
    near(soft.radius, 9.89)
    near(soft.innerRadius, 9.89)
    expect(soft.lw).toBe(0)
    // the tall photo and the empty frame keep today's DOM: no look, no inner box
    for (const n of [TALL, EMPTY]) {
      await expect(slot(paper, n)).not.toHaveAttribute('data-look', '')
      await expect(slot(paper, n).locator('.pk-slot-in')).toHaveCount(0)
    }
    // layer order: hero, s2, tall, the empty frame, s1, then the Title and Body
    const order = await paper.evaluate((el) =>
      [...el.children]
        .filter((c) => c.matches('.pk-slot, .pk-text-frame'))
        .map((c) =>
          c.matches('.pk-slot')
            ? Number(c.getAttribute('data-slot'))
            : (c.getAttribute('data-style') ?? ''),
        ),
    )
    expect(order).toEqual([HERO, S2, TALL, EMPTY, S1, 'title', 'body'])
  })

  test('the turn is painted: s1 takes its turned corner, not its level one', async ({
    page,
  }) => {
    const paper = onTable(page)
    const hit = await slot(paper, S1).evaluate((el: HTMLElement) => {
      const pr = (el.parentElement ?? el).getBoundingClientRect()
      // the level box from the layout (offsets in the paper), its middle, the turn
      const x = pr.x + el.offsetLeft
      const y = pr.y + el.offsetTop
      const w = el.offsetWidth
      const h = el.offsetHeight
      const cx = x + w / 2
      const cy = y + h / 2
      const a = (4 * Math.PI) / 180
      const turn = (px: number, py: number) => ({
        x: cx + (px - cx) * Math.cos(a) - (py - cy) * Math.sin(a),
        y: cy + (px - cx) * Math.sin(a) + (py - cy) * Math.cos(a),
      })
      const inS1 = (px: number, py: number) =>
        el.contains(document.elementFromPoint(px, py))
      const turned = turn(x + 3, y + 3)
      return {
        turnedCorner: inS1(turned.x, turned.y),
        levelCorner: inS1(x + 1, y + 1),
      }
    })
    expect(hit).toEqual({ turnedCorner: true, levelCorner: false })
  })

  test('4.4 Body: 12.73 px at 44.47, 265.67, 190.3 × 208.83; not a target', async ({
    page,
  }) => {
    const paper = onTable(page)
    const inner = body(paper)
    await expect(inner).toHaveText(
      /^Rain at night: riders come out of gold mist/,
    )
    expect(
      parseFloat(await inner.evaluate((el) => getComputedStyle(el).fontSize)),
    ).toBeCloseTo(12.73, 1)
    const frame = paper.locator('.pk-text-frame[data-style="body"]')
    // from the paper's corner: 18, 107.5 mm (1 mm = 1384 / 560 px)
    const b = await frame.boundingBox()
    const p = await paper.boundingBox()
    near((b?.x ?? 0) - (p?.x ?? 0), 44.47)
    near((b?.y ?? 0) - (p?.y ?? 0), 265.67)
    near(b?.width ?? 0, 190.3)
    near(b?.height ?? 0, 208.83)
    expect(
      await frame.evaluate((el) => getComputedStyle(el).pointerEvents),
    ).toBe('none')
  })

  test('the 40 % step: a paper laid out 559 wide draws the 1 px line at 40 %, 560 in full', async ({
    page,
  }) => {
    const paper = onTable(page)
    await widthTo(paper, 559)
    const thin = await lookOf(slot(paper, HERO))
    expect(thin.paperWidth).toBe(559)
    expect(thin.color).toBe(LINE_40)
    near(thin.lw, 1, 0.01)
    await widthTo(paper, 560)
    const full = await lookOf(slot(paper, HERO))
    expect(full.paperWidth).toBe(560)
    expect(full.color).toBe(LINE)
    near(full.lw, 1, 0.01)
  })

  test('Shuffle keeps the Title and Body; the frames come back level and unstyled', async ({
    page,
  }) => {
    const paper = onTable(page)
    await page.getByRole('button', { name: 'Shuffle' }).click()
    await expect(paper.locator('.pk-slot[data-look]')).toHaveCount(0)
    const turned = await paper
      .locator('.pk-slot')
      .evaluateAll(
        (els) =>
          els.filter((e) => getComputedStyle(e).rotate !== 'none').length,
      )
    expect(turned).toBe(0)
    await expect(paper.locator('.pk-text-frame')).toHaveCount(2)
    await expect(
      paper.locator(
        '.pk-text-frame[data-style="title"], .pk-text-frame[data-style="body"]',
      ),
    ).toHaveCount(2)
  })
})

test.describe('DS02 Spread, Body at three widths', () => {
  test('Body breaks its lines alike at W 1384, 266 and 91 (the tiny steps)', async ({
    page,
  }) => {
    await open(page, 'Spread')
    const paper = onTable(page)
    const at1384 = await lineEnds(body(paper))
    expect(at1384.length).toBeGreaterThan(5)
    await widthTo(paper, 266)
    expect(
      await body(paper).evaluate((el) => getComputedStyle(el).transform),
    ).toBe('matrix(0.25, 0, 0, 0.25, 0, 0)')
    expect(await lineEnds(body(paper))).toEqual(at1384)
    await widthTo(paper, 91)
    expect(
      await body(paper).evaluate((el) => getComputedStyle(el).transform),
    ).toBe('matrix(0.125, 0, 0, 0.125, 0, 0)')
    expect(await lineEnds(body(paper))).toEqual(at1384)
  })
})

test('DS01 Whole book: cell 7–8 at W 266 draws the styles at 40 %, the turn and Body set 4× and a quarter', async ({
  page,
}) => {
  await open(page, 'Whole book')
  const paper = cellPaper(page, '7–8')
  expect((await paper.boundingBox())?.width).toBeCloseTo(266, 0)
  const hero = await lookOf(slot(paper, HERO))
  expect(hero.color).toBe(LINE_40)
  near(hero.lw, 1, 0.01)
  const own = await lookOf(slot(paper, S1))
  expect(own.color).toBe(LINE_40)
  near(own.lw, 1, 0.01)
  near(own.inset, 3.85)
  expect(own.rotate).toBe('4deg')
  near((await lookOf(slot(paper, S2))).radius, 1.9)
  // the empty frame stays in the editor's whole book; no overflow mark in a cell
  await expect(slot(paper, EMPTY)).toHaveAttribute('data-kind', 'empty')
  await expect(page.locator('.pk-quiet-over')).toHaveCount(0)
  const inner = body(paper)
  expect(await inner.evaluate((el) => getComputedStyle(el).transform)).toBe(
    'matrix(0.25, 0, 0, 0.25, 0, 0)',
  )
  expect(
    parseFloat(await inner.evaluate((el) => getComputedStyle(el).fontSize)),
  ).toBeCloseTo((3.68 * 266) / 100, 1)
  await expect(paper.locator('.pk-text-frame')).toHaveCount(2)
})

test('DS04 The four styles at W 1384: White mat 7.41, Hairline 1, Soft corners 9.89, the own style 1.24 / 16.06; painted', async ({
  page,
}) => {
  await open(page, 'The four styles')
  const paper = onTable(page)
  const mat = await lookOf(slot(paper, HERO))
  await expect(slot(paper, HERO)).toHaveAttribute('data-style', 'white-mat')
  near(mat.inset, 7.41)
  expect(mat.lw).toBe(0)
  const hair = await lookOf(slot(paper, S1))
  near(hair.lw, 1, 0.01)
  near(hair.inset, 1, 0.01)
  near((await lookOf(slot(paper, S2))).radius, 9.89)
  const own = await lookOf(slot(paper, TALL))
  near(own.lw, 1.24, 0.01)
  near(own.inset, 16.06)
  expect(own.rotate).toBe('none')
  // paint: the White mat is white around the photo on the white paper; the own style's line is ink at its edge
  const heroBox = await slot(paper, HERO).boundingBox()
  const [white] = await pixelsAt(slot(paper, HERO), [
    { x: 3.7, y: (heroBox?.height ?? 0) / 2 },
  ])
  expect((white ?? []).slice(0, 3)).toEqual([255, 255, 255])
  const tallBox = await slot(paper, TALL).boundingBox()
  const y = (tallBox?.height ?? 0) / 2
  const [e0, e1, m] = await pixelsAt(slot(paper, TALL), [
    { x: 0, y },
    { x: 1, y },
    { x: 8, y },
  ])
  const edge = [e0, e1].map((p) => Math.max(...(p ?? [255]).slice(0, 3)))
  expect(Math.min(...edge)).toBeLessThan(100)
  expect((m ?? []).slice(0, 3)).toEqual([255, 255, 255])
})

test("DS09 Design's own things: no empty text frame, no guide, no handle; the empty photo frame keeps its words", async ({
  page,
}) => {
  await open(page, "Design's own things")
  const paper = onTable(page)
  await expect(paper.locator('.pk-text-frame')).toHaveCount(2)
  await expect(page.locator('.pk-text-frame[data-empty]')).toHaveCount(0)
  await expect(
    page.locator('.pk-design-over, .pk-grid-col, [data-testid="sel-handle"]'),
  ).toHaveCount(0)
  const empty = paper.locator('.pk-slot[data-kind="empty"]')
  await expect(empty).toHaveCount(1)
  expect(
    await empty.evaluate((el) => getComputedStyle(el, '::after').content),
  ).toBe('"Drop a photo"')
})
