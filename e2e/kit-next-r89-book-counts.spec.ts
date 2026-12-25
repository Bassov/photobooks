import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { drawnTile } from './fixtures/trayStrip'

// Round 89 (rd-demo-book p2, M270–M272): the tray's placed count follows the book and the cover as they stand
// (hand-off rd-demo-book 3 and 4.8; one source, `book/demo/trayOf.ts`). A photo is placed in a frame of a spread
// or on the cover: at rest `88 of 91 placed`; a photo taken off the pages or the cover is back in the tray.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const photos = (page: Page) =>
  page.locator('.pk-demo-part:not([data-leaving]) .pk-tray, main .pk-tray')
const count = (page: Page) => photos(page).locator('.pk-tray-l1')
const lowRes = (page: Page) =>
  photos(page).getByRole('button', { name: /low-res$/ })
const tile = (page: Page, id: string) =>
  photos(page).locator(`.pk-tile[data-photo="${id}"]`)
const spread = (page: Page, pages = 'Pages 7–8') =>
  page.getByRole('group', { name: pages })
const slots = (page: Page, kind: 'photo' | 'empty') =>
  spread(page).locator(`.pk-slot[data-kind="${kind}"]`)
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })

const opacity = (l: Locator) => l.evaluate((el) => getComputedStyle(el).opacity)

/** The tile's place in the tray: its `placed` mark and the paint that says it (0.38 placed, 1 in the tray). */
async function expectTile(page: Page, id: string, placed: boolean) {
  // the strip draws the tiles near its view (perf-thumb-warm-slice): scrolled to the tile
  await drawnTile(photos(page).locator('.pk-tray-strip'), id)
  const t = tile(page, id)
  if (placed) await expect(t).toHaveAttribute('data-placed', '')
  else await expect(t).not.toHaveAttribute('data-placed', /.*/)
  await expect.poll(() => opacity(t)).toBe(placed ? '0.38' : '1')
}

async function expectPlaced(page: Page, n: number) {
  // the head's line reads `Photos`, the count, then the low-res toggle when there is one
  await expect(count(page)).toContainText(`Photos${String(n)} of 91 placed`)
}

test.describe('M270 drag-place-replace / Empty frames', () => {
  test('pages 7–8 after Remove on page 8: 05 and one empty frame, 87 of 91, Fill on, the cell 1 empty', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Empty frames')
    await expect(page.locator('.pk-pager-label')).toHaveText('7–8 / 110')
    await expect(slots(page, 'photo')).toHaveCount(1)
    await expect(slots(page, 'empty')).toHaveCount(1)
    await expect(slots(page, 'photo').locator('img')).toHaveAttribute(
      'src',
      /\/05-\d+\.webp$/,
    )
    await expectPlaced(page, 87)
    await expectTile(page, '06', false)
    await expectTile(page, '05', true)
    await expect(
      page.getByRole('button', { name: 'Fill empty frames' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    // the whole book is a stand-in on this page: the cell's `1 empty` is pinned on the scenario's book in
    // `book/demo/trayOf.test.ts` (`emptyCount`)
  })
})

test.describe('M271 layouts-shuffle / Custom, 10 frames', () => {
  test('ten frames, two filled (05, 06), 88 of 91 placed, the three of the tray unplaced', async ({
    page,
  }) => {
    await open(page, 'layouts-shuffle', 'Custom arrangement')
    await expect(spread(page).locator('.pk-slot')).toHaveCount(10)
    await expect(slots(page, 'photo')).toHaveCount(2)
    await expect(slots(page, 'empty')).toHaveCount(8)
    const srcs = await slots(page, 'photo')
      .locator('img')
      .evaluateAll((is) => is.map((i) => i.getAttribute('src') ?? ''))
    expect(srcs.map((s) => /\/(\d\d)-\d+\.webp$/.exec(s)?.[1])).toEqual([
      '05',
      '06',
    ])
    await expect(
      page.getByRole('toolbar', { name: 'Spread' }).getByRole('radio').first(),
    ).toHaveAttribute('aria-label', 'Custom, 10 frames')
    await expectPlaced(page, 88)
    for (const id of ['88', '89', '90']) await expectTile(page, id, false)
  })
})

test.describe('M272 Remove on the cover stage: the cover photo back in the tray', () => {
  test('cover-editor / Photo selected: Remove, 87 of 91 and 91 unplaced; Undo, 88 and 91 placed', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Photo selected')
    await expectPlaced(page, 88)
    await expectTile(page, '91', true)
    await photoBar(page).getByRole('button', { name: 'Remove' }).click()
    await expect(front(page)).toHaveAttribute('data-photo', 'none')
    await expectPlaced(page, 87)
    await expectTile(page, '91', false)
    await toast(page, 'Photo removed from the cover')
      .getByRole('button', { name: 'Undo' })
      .click()
    await expectPlaced(page, 88)
    await expectTile(page, '91', true)
  })

  for (const scenario of ['Photo removed', 'No photo'])
    test(`cover-editor / ${scenario}: 87 of 91 as it opens, 91 unplaced`, async ({
      page,
    }) => {
      await open(page, 'cover-editor', scenario)
      await expect(front(page)).toHaveAttribute('data-photo', 'none')
      await expectPlaced(page, 87)
      await expectTile(page, '91', false)
      await expect(lowRes(page)).toHaveText('1 low-res')
    })

  test('#/demo Cover: Remove on the cover photo, 87 of 91, 91 unplaced', async ({
    page,
  }) => {
    await openDemo(page, 'Cover')
    await expectPlaced(page, 88)
    await expectTile(page, '91', true)
    await front(page).click()
    await photoBar(page).getByRole('button', { name: 'Remove' }).click()
    await expect(front(page)).toHaveAttribute('data-photo', 'none')
    await expectPlaced(page, 87)
    await expectTile(page, '91', false)
  })

  test('book-settings / Pages taken away: 87 of 91, 87 unplaced, no low-res; Undo, 88 and 1 low-res', async ({
    page,
  }) => {
    await open(page, 'book-settings', 'Pages taken away')
    const undo = toast(page, 'Their photo is back in the tray').getByRole(
      'button',
      { name: 'Undo' },
    )
    await expect(undo).toBeVisible()
    await expectPlaced(page, 87)
    await expect(lowRes(page)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expectTile(page, '87', false)
    await undo.click()
    await expectPlaced(page, 88)
    await expect(lowRes(page)).toHaveText('1 low-res')
    await expectTile(page, '87', true)
  })
})
