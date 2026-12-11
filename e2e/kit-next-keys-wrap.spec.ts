import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's feature pages, Notes card, Keys column (roadmap item kit-keys-wrap): a long key line wraps
// inside its column instead of running over the Edges column; the key cap stays one line, whole, at the
// first line of text. No interface size (D8): only "inside its column" and "one line" are pinned.

const NEXT = '/uikit/next/'
const SIZES = [
  { name: '1440×900', width: 1440, height: 900 },
  { name: '1280×800', width: 1280, height: 800 },
]

interface KeyRow {
  text: string
  /** right edge of the text as painted (its line boxes), and of the row */
  textRight: number
  rowRight: number
  /** the Keys column (the notes grid cell) */
  colRight: number
  rowHeight: number
  lineHeight: number
  capHeight: number
  capTop: number
  firstLineTop: number
  kbdHeights: number[]
}

/** Every keys row of the open Notes card, measured from its painted text. */
function keyRows(page: Page) {
  return page.locator('.pk-pg-keys > div').evaluateAll((els): KeyRow[] =>
    els.map((row) => {
      // (the row itself stands in for a missing part: its box then fails the checks below)
      const text = row.lastElementChild ?? row
      const cap = row.querySelector('.pk-keys') ?? row
      const col = row.closest('.pk-pg-nr') ?? row
      const range = document.createRange()
      range.selectNodeContents(text)
      const lines = [...range.getClientRects()]
      return {
        text: text.textContent,
        textRight: Math.max(...lines.map((r) => r.right)),
        rowRight: row.getBoundingClientRect().right,
        colRight: col.getBoundingClientRect().right,
        rowHeight: row.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(text).lineHeight),
        capHeight: cap.getBoundingClientRect().height,
        capTop: cap.getBoundingClientRect().top,
        firstLineTop: Math.min(...lines.map((r) => r.top)),
        kbdHeights: [...cap.querySelectorAll('.pk-kbd')].map(
          (k) => k.getBoundingClientRect().height,
        ),
      }
    }),
  )
}

function expectInside(rows: KeyRow[], where: string) {
  for (const r of rows) {
    const label = `${where}: ${r.text}`
    expect(r.textRight, label).toBeLessThanOrEqual(r.colRight + 0.5)
    expect(r.rowRight, label).toBeLessThanOrEqual(r.colRight + 0.5)
    // the cap is one line of keys, none squeezed
    expect(r.capHeight, label).toBeLessThanOrEqual(r.lineHeight + 0.5)
    for (const h of r.kbdHeights)
      expect(h, label).toBeLessThanOrEqual(r.lineHeight + 0.5)
  }
}

for (const size of SIZES) {
  test(`open-save-project at ${size.name}: the long key line wraps in its column`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto(`${NEXT}#/feature/open-save-project`)
    await expect(page.locator('main[data-page]')).toHaveAttribute(
      'data-page',
      'feature',
    )
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('.pk-pg-keys > div').first()).toBeVisible()

    const rows = await keyRows(page)
    expectInside(rows, size.name)
    const longs = rows.filter((r) => r.text.startsWith('From the bar'))
    expect(longs, 'the long key line').toHaveLength(1)
    for (const long of longs) {
      expect(long.rowHeight).toBeGreaterThan(long.lineHeight * 1.5)
      // the cap sits at the first line of text, not the middle of the row
      expect(Math.abs(long.capTop - long.firstLineTop)).toBeLessThanOrEqual(1)
    }

    // paint: at every line of the Edges column (its start and middle) no keys text lies there
    const edgeLines = page.locator('.pk-pg-edges li')
    await expect(edgeLines.first()).toBeVisible()
    const hits = await edgeLines.evaluateAll((lis) =>
      lis.flatMap((li) => {
        const range = document.createRange()
        range.selectNodeContents(li)
        return [...range.getClientRects()].flatMap((r) =>
          [r.left + 4, r.left + r.width / 2].map((x) =>
            document
              .elementsFromPoint(x, r.top + r.height / 2)
              .some((el) => el.closest('.pk-pg-keys') !== null),
          ),
        )
      }),
    )
    expect(hits.length).toBeGreaterThan(0)
    expect(
      hits.filter(Boolean),
      'keys text over the Edges column',
    ).toHaveLength(0)
  })
}

test('every feature page in the index: no keys row overflows its column', async ({
  page,
}) => {
  for (const size of SIZES) {
    await page.setViewportSize(size)
    await page.goto(`${NEXT}#/`)
    await expect(page.locator('main')).toHaveAttribute('data-page', 'index')
    await page.evaluate(() => document.fonts.ready)
    const slugs = await page
      .locator('main .pk-idx-row .pk-idx-row-slug')
      .evaluateAll((els) => els.map((el) => el.textContent))
    expect(slugs.length).toBeGreaterThan(0)
    let withKeys = 0
    for (const slug of slugs) {
      await page.evaluate((s) => {
        location.hash = `#/feature/${s}`
      }, slug)
      await expect(page.locator('.pk-pg-slug').first()).toHaveText(slug)
      const rows = await keyRows(page)
      withKeys += Math.min(rows.length, 1)
      expectInside(rows, `${size.name} ${slug}`)
    }
    expect(withKeys, 'pages with a Keys column').toBeGreaterThan(0)
  }
})
