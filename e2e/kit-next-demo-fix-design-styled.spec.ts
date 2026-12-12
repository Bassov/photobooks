import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt, type Point } from './fixtures/paintProbe'

// demo-design-styled (Owner review 2026-12-10, code-read §Other 15): a frame's style (White mat, Hairline) is painted
// on Design's own surface in `#/demo`, as Arrange paints it; a style changed in Design shows there at once.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const frame = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)
const designPaper = (page: Page) => page.locator('.pk-design-paper')
const onTable = (page: Page) => page.locator('.pk-ontable-paper .pk-spread')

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

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('not laid out')
  return b
}

const lum = ([r = 0, g = 0, b = 0]: readonly number[]) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b

/** Points of a frame's left strip `from`–`to` px in from its edge, down its middle half, relative to `paper`. */
async function strip(
  page: Page,
  paper: Locator,
  id: string,
  from: number,
  to: number,
) {
  const p = await boxOf(paper)
  const f = await boxOf(frame(page, id))
  const points: Point[] = []
  for (let y = f.y + f.height / 4; y < f.y + (3 * f.height) / 4; y += 6)
    for (let x = from; x <= to; x += 1)
      points.push({ x: f.x - p.x + x, y: y - p.y })
  return points
}

/** The share of points painted white (the mat's colour). */
async function whiteShare(paper: Locator, points: Point[]) {
  const px = await pixelsAt(paper, points)
  return px.filter((c) => lum(c) > 248).length / px.length
}

/** The darkest of points (the line's ink). */
async function darkest(paper: Locator, points: Point[]) {
  return Math.min(...(await pixelsAt(paper, points)).map(lum))
}

/** The frame's Style in the Inspector: the frame selected, the style picked, then let go so no line covers it. */
async function setStyle(page: Page, id: string, name: string) {
  await frame(page, id).click()
  await panel(page).getByRole('button', { name: /Style/ }).click()
  await page.getByRole('listbox').getByRole('option', { name }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
  const dp = await boxOf(designPaper(page))
  // the table above the paper, clear of the handles of a frame that bleeds off its top: nothing selected
  await page.mouse.click(dp.x + dp.width / 2, dp.y - 28)
  await expect(page.locator('.pk-design-over [data-selected]')).toHaveCount(0)
}

test.describe('demo-design-styled: a frame style on Design’s surface', () => {
  test('White mat, then Hairline on the hero: Design paints each at once, s1 stays plain; Arrange paints Hairline', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/demo?scenario=Spread&still=1`)
    await expect(demo(page)).toBeVisible()
    await expect(part(page)).toHaveCount(1)
    await mode(page, 'Design').click()
    await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
    const paper = designPaper(page)
    await expect(frame(page, 'hero')).toBeVisible()
    await expect(frame(page, 's1')).toBeVisible()
    // before: the hero's photo runs to its edge, no mat
    const band = await strip(page, paper, 'hero', 2, 4)
    expect(await whiteShare(paper, band)).toBeLessThan(0.5)

    // White mat (3 mm, about 5 px at 86 %): a white band inside the hero's edge on Design's surface
    await setStyle(page, 'hero', 'White mat')
    const styled = paper.locator('.pk-slot[data-styled="hero"]')
    await expect(styled).toHaveAttribute('data-style', 'white-mat')
    await expect.poll(() => whiteShare(paper, band)).toBeGreaterThan(0.95)
    // the unstyled frame beside it: no look, its photo to its edge
    await expect(paper.locator('.pk-slot[data-look]')).toHaveCount(1)
    expect(
      await whiteShare(paper, await strip(page, paper, 's1', 2, 4)),
    ).toBeLessThan(0.5)

    // Hairline in Design: at once the mat is gone and the line is ink on the hero's edge
    await setStyle(page, 'hero', 'Hairline')
    await expect(styled).toHaveAttribute('data-style', 'hairline')
    await expect(styled).toHaveAttribute('data-line', '')
    await expect.poll(() => whiteShare(paper, band)).toBeLessThan(0.5)
    const edge = await strip(page, paper, 'hero', 0, 0)
    await expect.poll(() => darkest(paper, edge)).toBeLessThan(90)
    const plainEdge = await strip(page, paper, 's1', 0, 0)
    const plain = await pixelsAt(paper, plainEdge)
    const heroEdge = await pixelsAt(paper, edge)
    // the line is ink all down the hero's edge; s1's edge is its photo's
    const inkShare = (px: number[][]) =>
      px.filter((c) => lum(c) < 90).length / px.length
    expect(inkShare(heroEdge)).toBeGreaterThan(0.9)
    expect(inkShare(plain)).toBeLessThan(inkShare(heroEdge))

    // Arrange still paints it
    await mode(page, 'Arrange').click()
    const table = onTable(page)
    await expect(table).toHaveAttribute('aria-label', 'Pages 7–8')
    const hero = table.locator('.pk-slot[data-slot="0"]')
    await expect(hero).toHaveAttribute('data-style', 'hairline')
    const hb = await boxOf(hero)
    const [line] = await pixelsAt(hero, [{ x: 0, y: hb.height / 2 }])
    expect(lum(line ?? [])).toBeLessThan(90)
  })
})
