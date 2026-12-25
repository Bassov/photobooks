import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { drawnTile } from './fixtures/trayStrip'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// Check 5 of Designer spec rd-demo-book (item B10 demo-book-demo): the facts of the sample book `Thailand, summer
// 2026` (spec 4's table, hand-off rd-demo-book 4.8, 4.9) read on each screen of `#/demo` that says them, from one
// session: the page is loaded once and every place is reached through the strip's place select. The demo never
// starts in a state the scenarios make (no empty frame, no missing file).

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
// the part coming in (a jump cross-fades: the one leaving is inert for a moment)
const part = (page: Page) =>
  page.locator('.pk-demo-product > .pk-demo-part:not([data-leaving])')
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const line = (page: Page) => strip(page).getByRole('status')
const bar = (page: Page) => part(page).locator('header.pk-topbar')
const wholeBook = (page: Page) =>
  part(page).getByRole('region', { name: 'Whole book' })
const cells = (page: Page) =>
  wholeBook(page).getByRole('list').getByRole('listitem')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const rows = (page: Page) =>
  sheet(page)
    .locator('.pk-out')
    .nth(0)
    .getByRole('list', { name: 'Check' })
    .locator('li')
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Your books' }).getByRole('listitem')

const TITLE = 'Thailand, summer 2026'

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

/** The strip's select: the place `name`, in the same page (the session goes on). */
async function pick(page: Page, name: string) {
  await strip(page).getByRole('button', { name: /Place/ }).click()
  await page.getByRole('option', { name, exact: true }).click()
  await expect(demo(page)).toHaveAttribute('data-place', name)
  await expect(page.locator('.pk-select-pop')).toHaveCount(0)
  await expect(part(page)).toHaveCount(1)
}

test('check 5: the sample book`s facts on every screen of #/demo, one session', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await page.goto(`${NEXT}#/demo`)
  await expect(demo(page)).toHaveAttribute('data-place', 'First run')
  // a mark a page load would clear: every place below is reached in this one session
  await page.evaluate(() => {
    document.documentElement.dataset.oneSession = 'yes'
  })

  // First run › Try the sample trip: the note `sample`, then the making over this book
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect(line(page)).toHaveText(
    'The sample book was laid out by hand, not by Polka: 91 photographs of one summer.',
  )
  // the making reads the 91 photos first (one tile after another), then lays the book out
  await expect(part(page)).toContainText('Laying out 110 pages', {
    timeout: 90_000,
  })
  await expect(part(page)).toContainText('Sorted by date taken')
  await bar(page).getByRole('button', { name: 'Skip', exact: true }).click()

  // Whole book: the top bar and the tray, no cell with a note (no empty frame, no missing file)
  await pick(page, 'Whole book')
  await expect(bar(page)).toContainText(TITLE)
  await expect(bar(page)).toContainText('28 × 21 cm')
  await expect(bar(page)).toContainText('110 pages')
  await expect(page.locator('.pk-tray-l1')).toContainText('88 of 91 placed')
  const photos = part(page).getByRole('region', { name: 'Photos' })
  await expect(photos).toContainText('1 low-res')
  // the 3 unplaced are 91 less the 88 placed (the tray's Unplaced tab carries no count)
  await expect(photos).toContainText('Unplaced')
  // the cover's mark on 91: placed only on the cover (88 placed = 87 on pages and 91), its tile is among the placed
  // with the placed mark (the ink disc and tick)
  const cover91 = photos
    .getByRole('rowgroup', { name: 'Placed' })
    .locator('[data-photo="91"]')
  // the strip draws the tiles near its view (perf-thumb-warm-slice): scrolled to 91
  await drawnTile(photos.locator('.pk-tray-strip'), '91')
  await expect(cover91).toHaveAttribute('data-placed', '')
  await expect(cover91.locator('.pk-tile-mark')).toBeVisible()
  // nothing to fill at rest: the tray's Fill empty frames is off
  await expect(
    part(page)
      .locator('footer.pk-frame-tray')
      .getByRole('button', { name: 'Fill empty frames' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await expect(
    cells(page)
      .filter({ has: page.locator('.pk-fp-paper') })
      .first(),
  ).toBeVisible()
  await expect(
    wholeBook(page).getByRole('listitem', { name: /, \d+ (empty|missing)/ }),
  ).toHaveCount(0)
  await expect(
    wholeBook(page).getByRole('listitem', { name: 'Pages 7–8', exact: true }),
  ).toHaveCount(1)

  // Spread: pages 7–8 of 110, its own layout
  await pick(page, 'Spread')
  await expect(part(page).locator('.pk-pager-label').first()).toHaveText(
    '7–8 / 110',
  )
  // the bar of the spread (its pressed tile `Custom, 2 frames` is rd-book's, B4 demo-book-book)
  await expect(
    part(page).getByRole('button', { name: 'Shuffle', exact: true }),
  ).toBeVisible()

  // Design: pages 7–8 on master A
  await pick(page, 'Design')
  await expect(part(page)).toContainText('Pages 7–8')
  await expect(part(page)).toContainText('A Default')
  // the number 8 on page 8 (the 7 lies under the photo that fills page 7)
  await expect(
    part(page)
      .locator('.pk-design-paper .pk-master-item[data-kind="number"]')
      .last(),
  ).toHaveText(/^\s*8\D*$/) // the number, then the item's master tag

  // Masters: A on the 53 picture spreads, B on the title spread
  await pick(page, 'Masters')
  await expect(part(page)).toContainText('used on 53 spreads')
  await expect(part(page)).toContainText('used on 1 spread')
  // the tags: B on the title spread, none on the last spread
  const tag = (pages: string) =>
    part(page).getByRole('button', {
      name: new RegExp(`^Master of pages ${pages}: `),
    })
  await expect(tag('1–2')).toHaveAccessibleName(
    'Master of pages 1–2: B Chapter opener',
  )
  await expect(tag('1–2')).toHaveText('B')
  await expect(tag('109–110')).toHaveAccessibleName(
    'Master of pages 109–110: none',
  )

  // Cover: the spine of 110 pages
  await pick(page, 'Cover')
  await expect(part(page)).toContainText('Spine 30 mm for 110 pages')

  // Finish: the facts and the list at rest; Show opens pages 107–108
  await pick(page, 'Finish')
  await expect(sheet(page)).toBeVisible()
  const facts = sheet(page).locator('.pk-finish-book-facts')
  await expect(facts).toContainText('28 × 21 cm')
  await expect(facts).toContainText('110 pages')
  await expect(rows(page).filter({ hasText: 'pages, within' })).toHaveText([
    /110 pages, within Generic's 20–120/,
  ])
  // the site card names the book and its host (the walk's book is already published, so it reads `is at`; the
  // file `thailand-summer-2026` shows only once the PDF is saved)
  await expect(sheet(page)).toContainText(
    '“Thailand, summer 2026” is at photos.example.com',
  )
  const ppi = rows(page).filter({ hasText: '1 photo under 150 ppi' })
  await expect(ppi).toHaveCount(1)
  await expect(
    rows(page).filter({ hasText: /empty frame|overflows/ }),
  ).toHaveCount(0)
  await ppi.getByRole('link', { name: /^Show/ }).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  await expect(part(page).locator('.pk-pager-label').first()).toHaveText(
    '107–108 / 110',
  )

  // Books: the sample book's tile
  await pick(page, 'Books')
  const mine = tiles(page).filter({ hasText: TITLE })
  await expect(mine).toHaveCount(1)
  await expect(mine).toContainText('110 pages')

  // Published site: this book in the hand
  await pick(page, 'Published site')
  await expect(part(page)).toContainText(TITLE)

  // all of it in one page load
  await expect(page.locator('html')).toHaveAttribute('data-one-session', 'yes')
  expect(page.url()).toContain('#/demo')
})
