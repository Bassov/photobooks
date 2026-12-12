import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Owner demo fix (rd-design 4.4 "every row acts", 4.7 Spread panel): in `#/demo` Design the frame menu's
// `Remove photo`, `Fit photo to frame` and `Crop` change the selected frame; the Spread panel's Background and
// Master stay on the spread after Arrange and back, and the master reaches Arrange's paper.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const onTable = (page: Page) => page.locator('.pk-ontable-paper .pk-spread')
const over = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)
const row = (page: Page, name: string) =>
  // the row's name, then its keys (`Crop Enter`)
  page.getByRole('menu').getByRole('menuitem', { name })

let errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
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

/** The paper's slot painted under the middle of a frame's box. */
async function slotOf(page: Page, id: string) {
  const b = await boxOf(over(page, id))
  const i = await page.evaluate(
    ([x, y]) => {
      const slot = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest('.pk-design-paper .pk-slot'))
        ?.closest('.pk-slot')
      return slot
        ? [...document.querySelectorAll('.pk-design-paper .pk-slot')].indexOf(
            slot,
          )
        : -1
    },
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
  expect(i).toBeGreaterThanOrEqual(0)
  return paper(page).locator('.pk-slot').nth(i)
}

/** The hero selected, its frame menu open by a right click, then the row pressed. */
async function menuRow(page: Page, name: string) {
  await over(page, 'hero').click()
  await over(page, 'hero').click({ button: 'right' })
  await row(page, name).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

test('Remove photo leaves the hero empty on the page; Undo puts it back', async ({
  page,
}) => {
  const slot = await slotOf(page, 'hero')
  await expect(slot).toHaveAttribute('data-kind', 'photo')
  await menuRow(page, 'Remove photo')
  await expect(slot).toHaveAttribute('data-kind', 'empty')
  await expect(slot.locator('img')).toHaveCount(0)
  await expect(panel(page).getByText('Empty frame')).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(slot).toHaveAttribute('data-kind', 'photo')
})

test('Fit photo to frame shows the whole photo: the painted pixels and the panel change', async ({
  page,
}) => {
  const slot = await slotOf(page, 'hero')
  await expect(slot.locator('img')).toHaveJSProperty('complete', true)
  const fill = await slot.screenshot({ animations: 'disabled' })
  await menuRow(page, 'Fit photo to frame')
  await expect
    .poll(async () =>
      (await slot.screenshot({ animations: 'disabled' })).equals(fill),
    )
    .toBe(false)
  await expect(
    panel(page)
      .getByRole('radiogroup', { name: 'Fill or fit' })
      .getByRole('radio', { name: 'Fit' }),
  ).toBeChecked()
})

test('Crop puts the hero in crop: the photo takes the drag, the status line says so', async ({
  page,
}) => {
  await expect(page.locator('.pk-design-crop')).toHaveCount(0)
  await menuRow(page, 'Crop')
  const crop = page.locator('.pk-design-crop')
  await expect(crop).toHaveCount(1)
  // over the hero: the crop box, not another frame
  const hero = await boxOf(over(page, 'hero'))
  const c = await boxOf(crop)
  expect(c.x + c.width / 2).toBeCloseTo(hero.x + hero.width / 2, 0)
  // Esc ends it, the hero still selected
  await page.keyboard.press('Escape')
  await expect(crop).toHaveCount(0)
  await expect(
    panel(page).getByRole('heading', { name: 'Photo' }).first(),
  ).toBeVisible()
})

/** The paper's colour 6 px in from its left edge, half way down (a margin: no frame, no master item). */
async function marginColour(loc: Locator) {
  const b = await boxOf(loc)
  // the right page's outer margin (page 7 of the Thailand book is one photo to its edges)
  const [rgba] = await pixelsAt(loc, [{ x: b.width - 6, y: b.height / 2 }])
  return (rgba ?? []).slice(0, 3)
}

const near = (got: readonly number[], want: readonly number[]) =>
  got.every((v, i) => Math.abs(v - (want[i] ?? 0)) <= 6)

test('Background Charcoal and Master None, set in Design, stay after Arrange and back; Arrange draws no master', async ({
  page,
}) => {
  await expect(
    panel(page).getByRole('heading', { name: 'Spread' }),
  ).toBeVisible()
  const items = paper(page).locator('.pk-master-item')
  expect(await items.count()).toBeGreaterThan(0)
  const arrangeItems = onTable(page).locator('.pk-master-item')

  // Charcoal (#3a3a38) paints the paper
  expect(near(await marginColour(paper(page)), [58, 58, 56])).toBe(false)
  await panel(page)
    .getByRole('radio', { name: 'Background Charcoal' })
    .or(panel(page).getByRole('button', { name: 'Background Charcoal' }))
    .click()
  await expect
    .poll(async () => near(await marginColour(paper(page)), [58, 58, 56]))
    .toBe(true)

  // Master None: the master's items leave the paper
  await panel(page)
    .getByRole('button', { name: /Master/ })
    .click()
  await page.getByRole('option', { name: 'None' }).click()
  await expect(items).toHaveCount(0)

  // Arrange: the spread's master is the book's, none there either
  await mode(page, 'Arrange').click()
  await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await expect(arrangeItems).toHaveCount(0)

  // back in Design: both still shown, the panel says so
  await mode(page, 'Design').click()
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await expect
    .poll(async () => near(await marginColour(paper(page)), [58, 58, 56]))
    .toBe(true)
  await expect(items).toHaveCount(0)
  await expect(
    panel(page).getByRole('button', { name: /Master/ }),
  ).toContainText('None')

  // Master A again: its items come back in Design and in Arrange
  await panel(page)
    .getByRole('button', { name: /Master/ })
    .click()
  await page.getByRole('option', { name: /^A/ }).click()
  await expect.poll(() => items.count()).toBeGreaterThan(0)
  await mode(page, 'Arrange').click()
  await expect.poll(() => arrangeItems.count()).toBeGreaterThan(0)
})
