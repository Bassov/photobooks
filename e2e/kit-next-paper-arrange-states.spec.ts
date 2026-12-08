import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A spread made in Design in Arrange's states (redesign stage rd-demo, item P3 `rd-paper-arrange-states`): Designer
// spec rd-demo-1 4.3 (a turned frame: the ring turns, the bar stays level by the level box, a drag follows the
// frame's axes; a carried photo's outline is the slot's), 5 (page `designed-spread`: DS03, DS05–DS10) and 6 P3.
// Numbers from `03g` at 1440 × 900, ≤ 0.5 px unless named.

const NEXT = '/uikit/next/'
const SLUG = 'designed-spread'
/** `--yellow` (#ffd400). */
const YELLOW = [255, 212, 0]
/** The slots of pages 7–8 (Hero + grid, layout order). */
const HERO = 0
const S1 = 1
const S2 = 2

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
const slot = (paper: Locator, i: number) =>
  paper.locator(`.pk-slot[data-slot="${String(i)}"]`)

/** An element's level box in the window: its laid-out box (unturned, sub-pixel) in its parent, and its turn. */
const levelOf = (l: Locator) =>
  l.evaluate((el: HTMLElement) => {
    const parent = el.parentElement
    if (parent === null) throw new Error('no parent')
    const p = parent.getBoundingClientRect()
    const s = getComputedStyle(el)
    return {
      x: p.x + parseFloat(s.left),
      y: p.y + parseFloat(s.top),
      width: parseFloat(s.width),
      height: parseFloat(s.height),
      rotate: s.rotate,
    }
  })

const box = async (l: Locator) => {
  const b = await l.boundingBox()
  if (b === null) throw new Error('not visible')
  return b
}

/** The crop's move inside its frame, in % of the frame (`translate(x%, y%)`). */
const cropOf = (l: Locator) =>
  l.evaluate((el) => {
    const m = /translate\((-?[\d.]+)%, (-?[\d.]+)%\)/.exec(
      (el as HTMLElement).style.transform,
    )
    return m ? { x: Number(m[1]), y: Number(m[2]) } : null
  })

const near = (rgba: number[] | undefined, rgb: number[], tol = 24) =>
  rgba !== undefined && rgb.every((v, i) => Math.abs((rgba[i] ?? 0) - v) <= tol)

test('DS03 Turned photo selected: the ring turns 4° on the frame, the bar level by the unturned box', async ({
  page,
}) => {
  await open(page, 'Turned photo selected')
  const ring = page.locator('.pk-pif')
  const bar = page.locator('.pk-pbar')
  await expect(ring).toHaveCount(1)
  await expect(bar).toBeVisible()
  const level = await levelOf(ring)
  expect(level.rotate).toBe('4deg')
  expect(await ring.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(
    /0px 0px 0px 2px$/,
  )
  // the ring is the slot's box, turned the same
  const s1 = slot(onTable(page), S1)
  expect(await s1.evaluate((el) => getComputedStyle(el).rotate)).toBe('4deg')
  const [r, s] = [await box(ring), await box(s1)]
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(r[k] - s[k])).toBeLessThan(0.5)
  // 03g: the turned ring's bounding box 204.4 × 221.59 at 268.09, 392.29
  expect(Math.abs(r.width - 204.4)).toBeLessThan(0.5)
  expect(Math.abs(r.height - 221.59)).toBeLessThan(0.5)
  expect(Math.abs(r.x - 268.09)).toBeLessThan(0.5)
  expect(Math.abs(r.y - 392.29)).toBeLessThan(0.5)
  // 03g: the bar 366 × 36 at 187.28, 561.52: its middle on the frame's, its lower edge 10 px above the unturned
  // frame's (607.5)
  const b = await box(bar)
  expect(Math.abs(b.width - 366)).toBeLessThan(2)
  expect(Math.abs(b.height - 36)).toBeLessThan(0.5)
  expect(
    Math.abs(b.x + b.width / 2 - (level.x + level.width / 2)),
  ).toBeLessThan(0.5)
  expect(Math.abs(b.y + b.height - (level.y + level.height - 10))).toBeLessThan(
    0.5,
  )
  // 03g's middle and lower edge (the kit's bar is 367.66 wide, its own `PhotoBar`'s width, 366 in the mock-up)
  expect(Math.abs(b.x + b.width / 2 - 370.29)).toBeLessThan(0.5)
  expect(Math.abs(b.y + b.height - 597.52)).toBeLessThan(0.5)
})

test('DS08 Turned past 45°: the bar by the swapped box; a drag moves the photo along the frame', async ({
  page,
}) => {
  await open(page, 'Turned past 45°')
  const ring = page.locator('.pk-pif')
  const bar = page.locator('.pk-pbar')
  await expect(bar).toBeVisible()
  const level = await levelOf(ring)
  expect(level.rotate).toBe('60deg')
  // the swapped box: the frame's height across, its width down, about the same middle
  const [cx, cy] = [level.x + level.width / 2, level.y + level.height / 2]
  const b = await box(bar)
  expect(Math.abs(b.x + b.width / 2 - cx)).toBeLessThan(0.5)
  expect(Math.abs(b.y + b.height - (cy + level.width / 2 - 10))).toBeLessThan(
    0.5,
  )
  // not by the ring's bounding box, nor by the unturned one
  const r = await box(ring)
  expect(Math.abs(b.y + b.height - (r.y + r.height - 10))).toBeGreaterThan(5)
  expect(
    Math.abs(b.y + b.height - (level.y + level.height - 10)),
  ).toBeGreaterThan(5)

  // a 40 px drag to the right: (dx·cos a, −dx·sin a) along the frame's own axes, in % of its own size
  const crop = slot(onTable(page), S1).locator('.pk-slot-crop')
  const from = await cropOf(crop)
  expect(from).toEqual({ x: 0, y: 0 })
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 20, cy, { steps: 2 })
  await page.mouse.move(cx + 40, cy, { steps: 2 })
  await page.mouse.up()
  const a = (60 * Math.PI) / 180
  const to = await cropOf(crop)
  expect(to).not.toBeNull()
  expect(
    Math.abs((to?.x ?? 0) - ((40 * Math.cos(a)) / level.width) * 100),
  ).toBeLessThan(0.05)
  expect(
    Math.abs((to?.y ?? 0) - ((-40 * Math.sin(a)) / level.height) * 100),
  ).toBeLessThan(0.05)
})

test('DS05 Styled frame takes a photo: the outline takes the slot radius; 1.04 on the inner child only', async ({
  page,
}) => {
  await open(page, 'Styled frame takes a photo')
  const s2 = slot(onTable(page), S2)
  await expect(s2).toHaveAttribute('data-target', '')
  const style = await s2.evaluate((el) => {
    const s = getComputedStyle(el)
    return {
      radius: parseFloat(s.borderTopLeftRadius),
      outline: `${s.outlineStyle} ${s.outlineWidth}`,
    }
  })
  expect(style.outline).toBe('solid 3px')
  // Soft corners at W 1384: 9.89 px
  expect(Math.abs(style.radius - 9.89)).toBeLessThan(0.05)
  const inner = s2.locator('.pk-slot-in')
  await expect(inner).toHaveCount(1)
  expect(await inner.evaluate((el) => getComputedStyle(el).scale)).toBe('none')
  await expect
    .poll(() =>
      inner
        .locator('> *')
        .first()
        .evaluate((el) => getComputedStyle(el).scale),
    )
    .toBe('1.04')
  // paint: the outline is yellow over the middle of the upper edge and follows the radius at the corner
  const b = await box(s2)
  const paper = page.locator('.pk-ontable')
  const p = await box(paper)
  const [edge, corner] = await pixelsAt(paper, [
    { x: b.x - p.x + b.width / 2, y: b.y - p.y - 3.5 },
    { x: b.x - p.x - 3.5, y: b.y - p.y - 3.5 },
  ])
  expect(near(edge, YELLOW)).toBe(true)
  expect(near(corner, YELLOW)).toBe(false)
})

test('DS06 Turned frame takes a photo: the outline turns with the slot', async ({
  page,
}) => {
  await open(page, 'Turned frame takes a photo')
  const s1 = slot(onTable(page), S1)
  await expect(s1).toHaveAttribute('data-target', '')
  expect(await s1.evaluate((el) => getComputedStyle(el).rotate)).toBe('4deg')
  // paint: 3.5 px out of the turned upper edge, 10 px in from its right end, is yellow; the same point of the level
  // frame is not
  const l = await levelOf(s1)
  const g = {
    cx: l.x + l.width / 2,
    cy: l.y + l.height / 2,
    w: l.width,
    h: l.height,
  }
  const turned = (x: number, y: number, deg: number) => {
    const a = (deg * Math.PI) / 180
    return {
      x: g.cx + x * Math.cos(a) - y * Math.sin(a),
      y: g.cy + x * Math.sin(a) + y * Math.cos(a),
    }
  }
  const table = page.locator('.pk-ontable')
  const t = await box(table)
  const at = (q: { x: number; y: number }) => ({ x: q.x - t.x, y: q.y - t.y })
  const [onTurned, onLevel] = await pixelsAt(table, [
    at(turned(g.w / 2 - 10, -g.h / 2 - 3.5, 4)),
    at(turned(g.w / 2 - 10, -g.h / 2 - 3.5, 0)),
  ])
  expect(near(onTurned, YELLOW)).toBe(true)
  expect(near(onLevel, YELLOW)).toBe(false)
})

test('DS07 Over the edge, across the fold: nothing outside the paper; the fold shades the frame', async ({
  page,
}) => {
  await open(page, 'Over the edge, across the fold')
  const paper = onTable(page)
  const p = await box(paper)
  const [s1, s2] = [slot(paper, S1), slot(paper, S2)]
  expect(await s1.evaluate((el) => getComputedStyle(el).rotate)).toBe('-8deg')
  expect(await s2.evaluate((el) => getComputedStyle(el).rotate)).toBe('5deg')
  // s1 reaches over the paper's left edge, and nothing of it is drawn or hit there
  const b1 = await box(s1)
  expect(b1.x).toBeLessThan(p.x - 10)
  const y = b1.y + b1.height / 2
  const hit = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('.pk-spread') != null,
    { x: p.x - 4, y },
  )
  expect(hit).toBe(false)
  const table = page.locator('.pk-ontable')
  const t = await box(table)
  // the table 3 px left of the paper beside s1 is as it is 3 px left of the paper where no frame reaches (the
  // paper's own shadow alike at both)
  const [outside, clear] = await pixelsAt(table, [
    { x: p.x - t.x - 3, y: y - t.y },
    { x: p.x - t.x - 3, y: p.y - t.y + p.height * 0.25 },
  ])
  expect(near(outside, (clear ?? []).slice(0, 3), 8)).toBe(true)

  // the fold over s2: a press there goes to the paper (s2's frame), and its pixels are darker than without the shade
  const fold = {
    x: p.x + p.width / 2,
    y: (await box(s2)).y + (await box(s2)).height / 2,
  }
  const at = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return {
      inPaper: el?.closest('.pk-ontable-paper .pk-spread') !== null,
      slot: el?.closest('.pk-slot')?.getAttribute('data-slot') ?? null,
    }
  }, fold)
  expect(at).toEqual({ inPaper: true, slot: String(S2) })
  const pt = [{ x: fold.x - t.x, y: fold.y - t.y }]
  const [shaded] = await pixelsAt(table, pt)
  await paper.locator('.pk-spread-gutter').evaluate((el) => {
    ;(el as HTMLElement).style.visibility = 'hidden'
  })
  const [bare] = await pixelsAt(table, pt)
  const sum = (c: number[] | undefined) =>
    (c ?? []).slice(0, 3).reduce((a, v) => a + v, 0)
  expect(sum(shaded)).toBeLessThan(sum(bare) - 20)
})

test("DS09 Design's own things: no empty text frame, no guide, no handle; one empty photo frame with its words", async ({
  page,
}) => {
  await open(page, "Design's own things")
  await expect(page.locator('.pk-text-frame[data-empty]')).toHaveCount(0)
  await expect(
    page.locator('.pk-design-over, .pk-grid-col, [data-testid="sel-handle"]'),
  ).toHaveCount(0)
  const empty = onTable(page).locator('.pk-slot[data-kind="empty"]')
  await expect(empty).toHaveCount(1)
  expect(
    await empty.evaluate((el) => getComputedStyle(el, '::after').content),
  ).toBe('"Drop a photo"')
})

test('DS10 Turned under two photos: the hero keeps its layer, s1 lies over its corner', async ({
  page,
}) => {
  await open(page, 'Turned under two photos')
  const paper = onTable(page)
  expect(
    await slot(paper, HERO).evaluate((el) => getComputedStyle(el).rotate),
  ).toBe('6deg')
  // every point of s1 and s2 where the turned hero lies too: the press goes to the photo above it. On Hero + grid a
  // hero turned 6° dips its lower right corner into s2 (5 mm apart, the corner 8 mm lower); nothing of it reaches s1
  const over = async (n: number) => {
    const b = await box(slot(paper, n))
    return page.evaluate(
      ({ b, hero, n }) => {
        const inSlot = (el: Element, k: number) =>
          el.closest(`.pk-slot[data-slot="${String(k)}"]`) !== null
        const tops = new Set<string | null>()
        let points = 0
        for (let y = Math.ceil(b.y); y < b.y + b.height; y += 1)
          for (let x = Math.ceil(b.x); x < b.x + b.width; x += 2) {
            const stack = document.elementsFromPoint(x, y)
            if (!stack.some((el) => inSlot(el, hero))) continue
            if (!stack.some((el) => inSlot(el, n))) continue
            points += 1
            const top = document.elementFromPoint(x, y)?.closest('.pk-slot')
            tops.add(top?.getAttribute('data-slot') ?? null)
          }
        return { points, tops: [...tops] }
      },
      { b, hero: HERO, n },
    )
  }
  const s2 = await over(S2)
  expect(s2.points).toBeGreaterThan(20)
  expect(s2.tops).toEqual([String(S2)])
  const s1 = await over(S1)
  expect(s1.tops).toEqual(s1.points > 0 ? [String(S1)] : [])
})
