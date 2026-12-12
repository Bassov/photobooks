import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// One inspector on every Design page of the new kit (redesign stage rd-design, round 66, Designer parity M210, M211,
// M212, M214): the panel the `inspector` page shows follows the selection on the other pages too (Spec 4.7). Nothing
// selected: the Spread panel (`06`, `06c`, `38`); several frames: Align, Distribute, Order and Lock (`08`, `08b`,
// `08c`); a locked frame: `Page 7, locked` (`05d`). At 1440 × 900.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const title = (page: Page) => panel(page).getByRole('heading', { level: 2 })
const sub = (page: Page) => panel(page).locator('.pk-insp-sub')
const section = (page: Page, name: string) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })

/** The darkest channel painted in the box (sampled every 2 px of one clipped screenshot): text paints ink. */
async function darkest(loc: Locator): Promise<number> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  const pts = []
  for (let y = 1; y < b.height - 1; y += 2)
    for (let x = 1; x < b.width - 1; x += 2) pts.push({ x, y })
  const px = await pixelsAt(loc, pts)
  return Math.min(
    ...px.map((p) => Math.min(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255)),
  )
}

async function expectSpreadPanel(page: Page) {
  await expect(title(page)).toHaveText('Spread')
  await expect(sub(page)).toHaveText(/^Pages \d+–\d+/)
}

const GRID_FIELDS = [
  'Columns',
  'Rows',
  'Gutter',
  'Row gap',
  'Top',
  'Bottom',
  'Inside',
  'Outside',
] as const

test.describe('kit next: one inspector on every Design page (rd-design r66)', () => {
  for (const scenario of [
    'Spread grid, Custom',
    'From master',
    'A spread with no master',
    'A number outside its range',
  ])
    test(`M210 layout-grids-settings / ${scenario}: the Spread panel, painted`, async ({
      page,
    }) => {
      await open(page, 'layout-grids-settings', scenario)
      await expectSpreadPanel(page)
      const master = section(page, 'Master')
      await expect(master.locator('.pk-select-btn')).toBeVisible()
      await expect(
        master.getByRole('button', { name: 'Edit master' }),
      ).toBeVisible()
      const grid = section(page, 'Grid')
      await expect(grid.getByRole('textbox')).toHaveCount(8)
      for (const name of GRID_FIELDS)
        await expect(grid.getByRole('textbox', { name })).toBeVisible()
      // painted, not only in the DOM: the header's word and the master select carry ink in a clipped screenshot
      expect(await darkest(title(page))).toBeLessThan(120)
      expect(await darkest(master.locator('.pk-select-btn'))).toBeLessThan(120)
    })

  test('M210 GS02 From master: the numbers are read; GS03 no master: None, Edit master and From master off', async ({
    page,
  }) => {
    await open(page, 'layout-grids-settings', 'From master')
    const grid = section(page, 'Grid')
    await expect(grid.getByRole('radio', { name: 'From master' })).toBeChecked()
    await expect(
      grid.getByRole('textbox', { name: 'Columns' }),
    ).toHaveAttribute('readonly', '')
    await open(page, 'layout-grids-settings', 'A spread with no master')
    const master = section(page, 'Master')
    await expect(master.locator('.pk-select-btn')).toContainText('None')
    await expect(
      master.getByRole('button', { name: 'Edit master' }),
    ).toBeDisabled()
    await expect(
      section(page, 'Grid').getByRole('radio', { name: 'From master' }),
    ).toBeDisabled()
  })

  // nothing selected on each Design page (Esc lets go of a selection the scenario starts with)
  // `inspector` shows the Thailand book's pages 7–8 at rest (R1): two photo frames, both filled, so no empty frame
  for (const [slug, scenario, words] of [
    [
      'frame-selection-handles',
      'Under the pointer',
      'Pages 7–8, 1 empty frame',
    ],
    ['frame-context-menu', 'Photo frame', 'Pages 7–8, 1 empty frame'],
    ['layout-grids-render-snap', 'Grid on', 'Pages 7–8, 1 empty frame'],
    ['text-frames', 'At rest', 'Pages 7–8, 1 empty frame'],
    ['photos-in-design', 'One line', 'Pages 7–8, 1 empty frame'],
    ['design-cover-narrow', '1024 wide', 'Pages 7–8, 1 empty frame'],
    ['inspector', 'Frame', 'Pages 7–8'],
  ] as const)
    test(`M211 ${slug} / ${scenario}, nothing selected: Spread`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expectSpreadPanel(page)
      await expect(sub(page)).toHaveText(words)
      expect(await darkest(title(page))).toBeLessThan(120)
    })

  test('M211 a click on the paper lets go of the frame: Spread', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Frame selected')
    await expect(title(page)).toHaveText('Photo')
    // 05 fills the left page to its corners: the paper (1056 × 396 at Fit) shows bare at the right page's lower
    // right corner
    await page
      .locator('.pk-design-paper')
      .click({ position: { x: 1052, y: 392 } })
    await expectSpreadPanel(page)
  })

  /** The Order section's words: `1 of 3 locked` beside the switch only when some of the frames are locked. */
  const NONE_LOCKED = /^(?![\s\S]*locked)/
  const ONE_LOCKED = /1 of 3 locked/
  for (const [slug, scenario, lockWords] of [
    ['frame-selection-handles', 'Marquee', NONE_LOCKED],
    ['frame-selection-handles', 'Three frames', NONE_LOCKED],
    ['frame-selection-handles', 'Three frames, one locked', ONE_LOCKED],
    ['frame-context-menu', 'Three frames', NONE_LOCKED],
  ] as const)
    test(`M212 ${slug} / ${scenario}: Align, Distribute, Order, Lock`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      await expect(title(page)).toHaveText(/^\d+ (frames|photos)/)
      for (const name of ['Align', 'Distribute', 'Order'])
        await expect(section(page, name)).toBeVisible()
      const order = section(page, 'Order')
      await expect(order).toContainText(/layers [\d–, ]+ of 6/)
      await expect(order.getByRole('switch', { name: 'Lock' })).toBeVisible()
      await expect(order).toHaveText(lockWords)
      expect(await darkest(section(page, 'Align'))).toBeLessThan(160)
    })

  test('M212 Three frames: layers 3–5 of 6', async ({ page }) => {
    await open(page, 'frame-selection-handles', 'Three frames')
    await expect(section(page, 'Order')).toContainText('layers 3–5 of 6')
  })

  test('M214 Locked: Page 7, locked', async ({ page }) => {
    await open(page, 'frame-selection-handles', 'Locked')
    await expect(sub(page)).toHaveText('Page 7, locked')
  })

  test('M214 Ctrl L locks the frame: Page 7, locked; again: Page 7', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Frame selected')
    await expect(sub(page)).toHaveText('Page 7')
    await page.keyboard.press('Control+l')
    await expect(sub(page)).toHaveText('Page 7, locked')
    await page.keyboard.press('Control+l')
    await expect(sub(page)).toHaveText('Page 7')
  })
})
