import type { Page } from '@playwright/test'
import { pageLabel } from '../src/core/pages'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// site-page-numbers: the published site numbers a book's pages as the editor and print do (`src/core/pages.ts`):
// page 1 alone, then 2–3, 4–5 … and the last page alone; the total is the book's page count. `alps` is the sample
// site's book of 20 pages (11 spreads).

const ALPS = '/site.html?book=alps'
const SPREADS = 11

const front = (page: Page) =>
  page.locator('.pk-site').first().locator('.ps-reader-front')
const num = (page: Page) => front(page).locator('.ps-rd-num')

/** The counter's digits are painted: its clipped screenshot is not one colour along its middle row. */
async function counterPainted(page: Page) {
  const box = await num(page).boundingBox()
  if (box === null) return false
  const row = Array.from({ length: Math.floor(box.width) }, (_, x) => ({
    x,
    y: box.height / 2,
  }))
  const px = await pixelsAt(num(page), row)
  return new Set(px.map((p) => p.slice(0, 3).join(','))).size > 2
}

test('a #p6 link opens the spread with page 6; counter and strip read as print', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${ALPS}&gl=0#p6`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('6–7 / 20')
  expect(await counterPainted(page)).toBe(true)
  const want = Array.from({ length: SPREADS }, (_, i) => pageLabel(i, SPREADS))
  const tabs = front(page).locator('.ps-rd-tab')
  await expect(tabs).toHaveCount(SPREADS + 2)
  const labels = await tabs.evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label')),
  )
  expect(labels).toEqual(['Title', ...want, 'End'])
  await page.goto('about:blank')
  await page.goto(`${ALPS}&gl=0#p20`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('20 / 20')
  await page.goto('about:blank')
  await page.goto(`${ALPS}&gl=0#p1`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('1 / 20')
})

test('at 390 px the counter gives the number of the page shown', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${ALPS}&gl=0#p1`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('1 / 20')
  expect(await counterPainted(page)).toBe(true)
  await page.goto('about:blank')
  await page.goto(`${ALPS}&gl=0#p6`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('6 / 20')
  await page.goto('about:blank')
  await page.goto(`${ALPS}&gl=0#p20`)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('20 / 20')
})
