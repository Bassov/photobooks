import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's feature pages, Notes card, Edges column (roadmap item design-r93-edges-notes, hand-off C5):
// each item is as tall as its lines (18 px a line), the list starts at the top of its row and keeps 5 px
// between items, even when the Keys column makes the row taller. No interface size (D8).

const NEXT = '/uikit/'
const LINE = 18

interface EdgeItem {
  text: string
  height: number
  lines: number
  top: number
  bottom: number
}

/** Every Edges item of the open Notes card: its box and its painted line count. */
function edgeItems(page: Page) {
  return page.locator('.pk-pg-edges li').evaluateAll((lis): EdgeItem[] =>
    lis.map((li) => {
      const range = document.createRange()
      range.selectNodeContents(li)
      const tops: number[] = []
      for (const r of range.getClientRects()) {
        if (r.width > 0 && !tops.some((t) => Math.abs(t - r.top) < 4))
          tops.push(r.top)
      }
      const box = li.getBoundingClientRect()
      return {
        text: li.textContent,
        height: box.height,
        lines: tops.length,
        top: box.top,
        bottom: box.bottom,
      }
    }),
  )
}

/** The first Edges item's top against its row label's top (0 when the list starts at the top; [] without Edges). */
function listTopOffsets(page: Page) {
  return page.locator('.pk-pg-edges').evaluateAll((uls) =>
    uls.map((ul) => {
      const first = ul.firstElementChild ?? ul
      const label = ul.parentElement?.querySelector('.pk-pg-nr-l') ?? ul
      return Math.abs(
        first.getBoundingClientRect().top - label.getBoundingClientRect().top,
      )
    }),
  )
}

function expectItems(items: EdgeItem[], where: string) {
  for (const it of items) {
    const label = `${where}: ${it.text}`
    expect(it.lines, label).toBeGreaterThan(0)
    expect(Math.abs(it.height - it.lines * LINE), label).toBeLessThanOrEqual(1)
  }
  items.slice(1).forEach((it, i) => {
    const gap = it.top - (items[i]?.bottom ?? Number.NaN)
    expect(
      Math.abs(gap - 5),
      `${where}: gap before ${it.text}`,
    ).toBeLessThanOrEqual(0.5)
  })
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
})

test('spread-list-panel: each Edges item is as tall as its lines, 5 px apart, from the top', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/spread-list-panel`)
  await expect(page.locator('main[data-page]')).toHaveAttribute(
    'data-page',
    'feature',
  )
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-pg-edges li').first()).toBeVisible()

  const items = await edgeItems(page)
  expect(items).toHaveLength(3)
  for (const it of items) expect(it.lines).toBeLessThanOrEqual(2)
  expectItems(items, 'spread-list-panel')
  expect(await listTopOffsets(page)).toEqual([expect.any(Number)])
  expect((await listTopOffsets(page))[0]).toBeLessThanOrEqual(1)
  // the Keys column is taller than the Edges list here: the case that stretched the items
  const keysBottom = await page
    .locator('.pk-pg-keys')
    .evaluate((el) => el.getBoundingClientRect().bottom)
  expect(
    keysBottom,
    'Keys column ends below the last Edges item',
  ).toBeGreaterThan((items.at(-1)?.bottom ?? Infinity) + LINE)
})

test('every feature page with Edges: items as tall as their lines, 5 px apart', async ({
  page,
}) => {
  // one test walks every feature page in the index
  test.setTimeout(120_000)
  await page.goto(`${NEXT}#/`)
  await expect(page.locator('main')).toHaveAttribute('data-page', 'index')
  await page.evaluate(() => document.fonts.ready)
  const slugs = await page
    .locator('main .pk-idx-row .pk-idx-row-slug')
    .evaluateAll((els) => els.map((el) => el.textContent))
  expect(slugs.length).toBeGreaterThan(0)
  let withEdges = 0
  for (const slug of slugs) {
    await page.evaluate((s) => {
      location.hash = `#/feature/${s}`
    }, slug)
    await expect(page.locator('.pk-pg-slug').first()).toHaveText(slug)
    const items = await edgeItems(page)
    withEdges += Math.min(items.length, 1)
    expectItems(items, slug)
    for (const off of await listTopOffsets(page))
      expect(off, `${slug}: list top`).toBeLessThanOrEqual(1)
  }
  expect(withEdges, 'pages with an Edges column').toBeGreaterThanOrEqual(38)
})
