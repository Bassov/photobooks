import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

/* Round 70 of rd-cover (Designer parity p2 2026-12-08): M230 the Book settings Pages note draws its range with the
   wide digit dash (mock-ups `12`, `12b`, `36`); M231 the whole book's Cover cell with the cover photo's file missing
   (rd-cover-3, board `42` 1.2) has its own scenario: `Cover`, the 11 × 11 triangle, `missing`. */

const NEXT = '/uikit/next/'
const MISSING = 'Whole book: cover photo missing'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, view: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${view}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const box = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

const near = (got: number, want: number, tol: number, what: string) => {
  expect
    .soft(
      Math.abs(got - want),
      `${what} = ${String(got)}, want ${String(want)} ±${String(tol)}`,
    )
    .toBeLessThanOrEqual(tol)
}

const note = (page: Page) =>
  page.locator('.pk-popover .pk-bs-note, .pk-bs-note').first()

test('M230: the Pages note draws `20–120` and `24–240` with the digit dash (85.28 and 88.28 wide)', async ({
  page,
}) => {
  for (const [scenario, text, want] of [
    ['Book settings', '20–120, in twos', 85.28],
    ['A shop the book does not fit', '24–240, in twos', 88.28],
  ] as const) {
    await open(page, 'book-settings', scenario)
    const n = note(page)
    await expect(n).toHaveText(text)
    await expect(n.locator('.pk-nd')).toHaveText('–')
    near((await box(n)).width, want, 0.5, `${text} width`)
  }
})

test('M231: `Whole book: cover photo missing` is listed; its Cover cell reads `Cover ▲ missing`', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/cover-editor`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  // the scenarios don't fit a segmented row: the Scenario list holds them
  await page.locator('.pk-pg-select').first().getByRole('button').click()
  await expect(
    page.getByRole('option', { name: MISSING, exact: true }),
  ).toHaveCount(1)

  await open(page, 'cover-editor', MISSING)
  const cell = page
    .getByRole('region', { name: 'Whole book' })
    .locator('.pk-fp-cell[data-kind="cover"]')
  await expect(cell).toHaveAttribute('aria-label', 'Cover, photo missing')
  await expect(
    cell.locator('.pk-cover[data-face="front"] .pk-cover-miss > svg'),
  ).toBeVisible()

  const label = cell.locator('.pk-fp-label')
  const cover = label.getByText('Cover', { exact: true })
  const tri = label.locator('.pk-fp-warn svg')
  const words = label.locator('.pk-fp-warn-words')
  await expect(words).toHaveText('missing')
  const c = await box(cover)
  const t = await box(tri)
  const w = await box(words)
  near(c.width, 31, 1, 'Cover width')
  near(t.width, 11, 1, 'triangle width')
  near(t.height, 11, 1, 'triangle height')
  near(t.x - c.x, 43, 1, 'triangle at')
  near(w.width, 40, 1, 'missing width')
  near(w.x - c.x, 58, 1, 'missing at')
})
