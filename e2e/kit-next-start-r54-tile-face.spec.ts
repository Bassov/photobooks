import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { expect, test } from './fixtures/coverage'

// The book tile's face in the new kit (redesign stage rd-start, round 54, M184 / M185): hand-off `rd-start` 4.1
// (`01-start`, `27` row 1). The tile's title, its line and its menu rows are in Schibsted Grotesk, the UI face,
// not Newsreader: the tile's root is `.pk-booktile`, not the type role `.pk-book`. Numbers are the Designer's
// measure of the Studio at 1440 × 900, ≤ 0.5 px. D8: one size.

const NEXT = '/uikit/next/'
const B01 = 'full/recents-home?scenario=Books&still=1'
const MENU = 'full/recents-home?scenario=Tile%20menu&still=1'
const SAMPLE = 'Thailand, summer 2026'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** The box of an element's text (a Range over its contents), in page pixels. */
const textBox = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    const b = r.getBoundingClientRect()
    return { x: b.x, y: b.y, width: b.width, height: b.height }
  })

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const fontOf = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el)
    return { family: s.fontFamily, weight: s.fontWeight, size: s.fontSize }
  })

test('M184: the tile title and its line are in Schibsted Grotesk at the Studio’s size and place', async ({
  page,
}) => {
  await open(page, B01)
  const tile = page.locator('.pk-booktile').filter({ hasText: SAMPLE })
  await expect(tile).toHaveCount(1)
  await animationsSettled(tile)
  // the tile no longer wears the book face's type role
  await expect(page.locator('.pk-bookgrid .pk-book')).toHaveCount(0)
  const title = tile.locator('.pk-book-title')
  const line = tile.locator('.pk-book-line')
  await expect(title).toHaveText(SAMPLE)

  const tf = await fontOf(title)
  expect(tf.family).toMatch(/^"?Schibsted Grotesk/)
  expect(tf).toMatchObject({ weight: '600', size: '14px' })
  const lf = await fontOf(line)
  expect(lf.family).toMatch(/^"?Schibsted Grotesk/)
  expect(lf).toMatchObject({ weight: '400', size: '11.5px' })

  // the Designer measures the words, not their block (the title's block fills the column)
  const t = await box(tile)
  const tb = await textBox(title)
  const lb = await textBox(line)
  // `Thailand, summer 2026` (Designer Spec rd-demo-book 4)
  near(tb.width, 154.06, 'title width')
  near(tb.height, 18, 'title height')
  near(tb.y - t.y, 171.75, 'title y in the tile')
  near(lb.width, 140, 'line width')
  near(lb.y - t.y, 194.34, 'line y in the tile')
})

test('M184: the tile menu rows are 13 px / 500 Schibsted Grotesk', async ({
  page,
}) => {
  await open(page, MENU)
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await animationsSettled(menu)
  const rows = menu.getByRole('menuitem')
  await expect(rows).toHaveText(['Open', 'Rename', 'Duplicate', 'Remove…'])
  for (const row of await rows.all()) {
    const f = await fontOf(row)
    expect(f.family).toMatch(/^"?Schibsted Grotesk/)
    expect(f).toMatchObject({ weight: '500', size: '13px' })
  }
})

test('M185: the recents-home feature page has no “Still to come” line', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/recents-home`)
  const main = page.locator('main')
  await expect(main.first()).toBeVisible()
  // the Edges are there, the stale line is not
  await expect(
    page.getByText(
      'A title longer than its column is one line with an ellipsis',
      {
        exact: false,
      },
    ),
  ).toBeVisible()
  await expect(page.getByText('Still to come on this page')).toHaveCount(0)
})
