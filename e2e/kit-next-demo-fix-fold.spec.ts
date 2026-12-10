import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer spec demo-behaviour 3.5 / 4 B2: the fold (`.pk-spread-gutter`) gets a white light edge in front of its ink,
// so its step reads on a dark photo as on a light one. Read in `#/demo` › Design at 1440 × 900 from the pixels of a
// clipped screenshot: a dark and a light fixture fill lie under the fold (the sample's layouts cross no fold), and
// bare paper 5 px right of the fold stays as main's ink-only gradient paints it.

const NEXT = '/uikit/next/'
/** main's ink-only fold, the Spec's "unchanged ink gradient" (the bare-paper reference). */
const INK =
  'linear-gradient(90deg, rgba(18,19,17,0) 0%, rgba(18,19,17,0.05) 38%, rgba(18,19,17,0.16) 49.6%, rgba(18,19,17,0.22) 50%, rgba(18,19,17,0.07) 53%, rgba(18,19,17,0) 70%)'
/** The fixtures' luminance: the Spec's darkest (pages 9–10, L 72) and lightest (pages 1–2, L 234) photo. */
const DARK = 72
const LIGHT = 234
const ROWS = 9

test.use({ viewport: { width: 1440, height: 900 } })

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

const gutter = (page: Page) =>
  page.locator('.pk-design-paper .pk-spread-gutter')

async function openDesign(page: Page) {
  await page.goto(
    `${NEXT}#/demo?scenario=${encodeURIComponent('Design')}&still=1`,
  )
  await expect(gutter(page)).toHaveCount(1)
  await page.mouse.move(0, 0)
}

/** The fold's x and its spread's height, in px of the spread (the gutter's parent). */
async function foldOf(spread: Locator, page: Page) {
  const s = await spread.boundingBox()
  const g = await gutter(page).boundingBox()
  if (s === null || g === null) throw new Error('not laid out')
  return { x: g.x - s.x + g.width / 2, height: s.height, gutterW: g.width }
}

/** A fixture fill under the fold, above the frames and below the gutter: `top` and `height` in % of the spread. */
const lay = (page: Page, l: number, top: number) =>
  gutter(page).evaluate(
    (el, { l, top }) => {
      const fill = document.createElement('div')
      fill.dataset.fixture = String(l)
      fill.style.cssText = `position:absolute;left:35%;width:30%;top:${String(top)}%;height:12%;z-index:2;background:rgb(${String(l)},${String(l)},${String(l)})`
      el.before(fill)
    },
    { l, top },
  )

const lum = ([r = 0, g = 0, b = 0]: number[]) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b

/** Mean luminance of the fold's column and the column 5 px right of it, over `ROWS` rows from `y`. */
async function steps(spread: Locator, x: number, y: number) {
  const rows = Array.from({ length: ROWS }, (_, i) => y + i)
  const px = await pixelsAt(spread, [
    ...rows.map((r) => ({ x: Math.round(x), y: r })),
    ...rows.map((r) => ({ x: Math.round(x) + 5, y: r })),
  ])
  const mean = (a: number[][]) => a.reduce((s, c) => s + lum(c), 0) / a.length
  return { fold: mean(px.slice(0, ROWS)), right: mean(px.slice(ROWS)) }
}

const setGutter = (page: Page, how: 'bare' | 'ink' | 'own') =>
  gutter(page).evaluate(
    (el, { how, INK }) => {
      const s = (el as HTMLElement).style
      s.visibility = how === 'bare' ? 'hidden' : ''
      s.backgroundImage = how === 'ink' ? INK : ''
    },
    { how, INK },
  )

test('B2 the fold steps ≥ 20 levels over a dark and a light photo; bare paper stays within 3 levels of main', async ({
  page,
}) => {
  await openDesign(page)
  const spread = gutter(page).locator('xpath=..')
  const fold = await foldOf(spread, page)
  // the light peaks 5 px right of the fold only at the Spec's gutter (84.5 px of a 1056 px spread)
  expect(Math.abs(fold.gutterW - 84.5)).toBeLessThan(1.5)
  await lay(page, DARK, 30)
  await lay(page, LIGHT, 55)
  const yDark = Math.round(fold.height * 0.36) - 4
  const yLight = Math.round(fold.height * 0.61) - 4

  // the fixtures are under the fold: with the gutter hidden both columns read the fill
  await setGutter(page, 'bare')
  for (const [y, l] of [
    [yDark, DARK],
    [yLight, LIGHT],
  ] as const) {
    const bare = await steps(spread, fold.x, y)
    expect(Math.abs(bare.fold - l)).toBeLessThan(2)
    expect(Math.abs(bare.right - l)).toBeLessThan(2)
  }
  // bare paper at the spread's top edge (above every frame): both columns are the same paper
  const paper = await steps(spread, fold.x, 2)
  expect(Math.abs(paper.fold - paper.right)).toBeLessThan(1)
  expect(paper.right).toBeGreaterThan(230)

  await setGutter(page, 'own')
  const dark = await steps(spread, fold.x, yDark)
  const light = await steps(spread, fold.x, yLight)
  expect(Math.abs(dark.fold - dark.right)).toBeGreaterThanOrEqual(20)
  expect(Math.abs(light.fold - light.right)).toBeGreaterThanOrEqual(20)
  // the fold itself is the same ink: only the right of it is lit
  expect(dark.fold).toBeLessThan(DARK)
  expect(dark.right).toBeGreaterThan(dark.fold)
  const ownPaper = await steps(spread, fold.x, 2)

  // main's ink-only gradient, the reference for paper (Spec: 242 → 243.6)
  await setGutter(page, 'ink')
  const inkDark = await steps(spread, fold.x, yDark)
  const inkPaper = await steps(spread, fold.x, 2)
  expect(Math.abs(inkDark.fold - inkDark.right)).toBeLessThan(20)
  expect(Math.abs(ownPaper.right - inkPaper.right)).toBeLessThanOrEqual(3)
  expect(Math.abs(ownPaper.fold - inkPaper.fold)).toBeLessThanOrEqual(1)
  await setGutter(page, 'own')
})
