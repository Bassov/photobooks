import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { type Point, pixelsAt } from './fixtures/paintProbe'

// `#/demo` › Design of the new kit, nothing selected (Owner review 2026-12-10, addendum 2 item 2): the Spread panel's
// `Master` lists every master of the book (A and B, as the Masters place has them), and `B` applies to the spread as
// the whole book's tag menu does: A's page numbers leave the paper (master A of the Thailand book has no running head,
// B no page number; Spec rd-demo-book §4), the whole book's tag reads B, Design opens the spread on B again; `A`
// brings the numbers back.

test.use({ viewport: { width: 1440, height: 900 } })

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const select = (page: Page) =>
  panel(page).getByRole('button', { name: /Master$/ })
const paper = (page: Page) => page.locator('.pk-design-paper')
const heads = (page: Page) =>
  paper(page).locator('.pk-master-item[data-kind="number"]')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const wholeBook = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('region', { name: 'Whole book' })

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

async function pick(page: Page, name: string) {
  await select(page).click()
  await page.getByRole('option', { name, exact: true }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

/** Every pixel of `item`'s box as points of the paper (kept after the item leaves). */
async function pointsOf(loc: Locator, item: Locator) {
  const [p, b] = [await loc.boundingBox(), await item.boundingBox()]
  if (p === null || b === null) throw new Error('no box')
  const pts: Point[] = []
  for (let y = 0; y < Math.ceil(b.height); y += 1)
    for (let x = 0; x < Math.ceil(b.width); x += 1)
      pts.push({ x: Math.floor(b.x) - p.x + x, y: Math.floor(b.y) - p.y + y })
  return pts
}

/** The dark (ink) pixels among `pts` of the paper. */
async function ink(loc: Locator, pts: Point[]) {
  const rgba = await pixelsAt(loc, pts)
  return rgba.filter(([r = 255, g = 255, b = 255]) => r + g + b < 450).length
}

test('Master lists A, B and None with their names; B takes A’s page numbers off, A brings them back', async ({
  page,
}) => {
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await expect(select(page)).toContainText('A Default')
  await select(page).click()
  await expect(page.getByRole('listbox').getByRole('option')).toHaveText([
    'A Default',
    'B Chapter opener',
    'None',
  ])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)

  // page 8's number (the 8; the 7 lies under the photo on page 7), its box painted with ink while on A
  await expect(heads(page)).not.toHaveCount(0)
  const pts = await pointsOf(paper(page), heads(page).last())
  const onA = await ink(paper(page), pts)
  expect(onA).toBeGreaterThan(10)

  await pick(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await expect(heads(page)).toHaveCount(0)
  await expect.poll(() => ink(paper(page), pts)).toBeLessThan(onA / 4)

  // the whole book: the spread's tag reads B
  await bar(page)
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  const tag = wholeBook(page).getByRole('button', {
    name: /^Master of pages 7–8: /,
  })
  await expect(tag).toHaveAccessibleName(
    'Master of pages 7–8: B Chapter opener',
  )
  await expect(tag).toHaveText('B')

  // back in Design the spread is on B; A again brings the heads back
  await wholeBook(page)
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: 'Pages 7–8', exact: true }),
    })
    .locator('.pk-spread')
    .click()
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await expect(select(page)).toContainText('B Chapter opener')
  await expect(heads(page)).toHaveCount(0)

  await pick(page, 'A Default')
  await expect(heads(page)).not.toHaveCount(0)
  await expect.poll(() => ink(paper(page), pts)).toBeGreaterThan(onA / 2)
})
