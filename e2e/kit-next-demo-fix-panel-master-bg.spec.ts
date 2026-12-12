import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { pixelsAt } from './fixtures/paintProbe'

// `#/demo` › Design of the new kit, nothing selected (Owner review 2026-12-10, dead controls rows 7 and 8): the
// Spread panel's `Edit master` opens the spread's master on the table (`Done` comes back to the spread), and the
// Background swatches paint the spread's paper.

test.use({ viewport: { width: 1440, height: 900 } })

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const masterEdit = (page: Page) => page.locator('.pk-master-edit')
const swatch = (page: Page, name: string) =>
  panel(page)
    .getByRole('radio', { name: `Background ${name}` })
    .or(panel(page).getByRole('button', { name: `Background ${name}` }))

let errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
  await openDemo(page, 'Design')
  await expect(
    panel(page).getByRole('heading', { name: 'Spread' }),
  ).toBeVisible()
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

/** The paper's paint 6 px in from its left edge, half way down (a margin: no frame, no master item): r + g + b. */
async function paperSum(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('no paper box')
  // the right page's outer margin (page 7 of the Thailand book is one photo to its edges)
  const [rgba] = await pixelsAt(loc, [{ x: b.width - 6, y: b.height / 2 }])
  const [r = 0, g = 0, bl = 0] = rgba ?? []
  return r + g + bl
}

test('Edit master opens the spread’s master on the table; Done comes back to the spread', async ({
  page,
}) => {
  // the spread's paper: the master's own is `Pages Master A`
  const spread = paper(page).and(
    page.locator(':not([aria-label^="Pages Master"])'),
  )
  await expect(spread).toBeVisible()
  const edit = panel(page).getByRole('button', { name: 'Edit master' })
  await expect(edit).toBeEnabled()
  await edit.click()

  await expect(masterEdit(page)).toBeVisible()
  await expect(
    page.getByRole('group', { name: 'Pages Master A', exact: true }),
  ).toBeVisible()
  await expect(spread).toBeHidden()
  // the master's own inspector stands beside it
  await expect(
    panel(page).getByRole('heading', { name: 'Spread' }),
  ).toHaveCount(0)
  await expect(panel(page).first()).toBeVisible()

  await page.getByRole('button', { name: 'Done' }).click()
  await expect(masterEdit(page)).toHaveCount(0)
  await expect(spread).toBeVisible()
  await expect(
    panel(page).getByRole('heading', { name: 'Spread' }),
  ).toBeVisible()
})

test('Background Charcoal paints the paper dark, Cream paints it light', async ({
  page,
}) => {
  expect(await paperSum(paper(page))).toBeGreaterThan(600)

  await swatch(page, 'Charcoal').click()
  await expect.poll(() => paperSum(paper(page))).toBeLessThan(200)

  await swatch(page, 'Cream').click()
  await expect.poll(() => paperSum(paper(page))).toBeGreaterThan(600)
})
