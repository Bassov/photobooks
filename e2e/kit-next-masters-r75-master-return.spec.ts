import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 75 (stage rd-masters; M238, M239, M240; hand-off 4.4, Spec 4.4,
// lines 133, 171). M238: on `master-items` a master opened from the Spread panel's `Edit master` is the book's own:
// renamed `Base` with its page numbers off, the spread's Master select reads `A Base`, and after `Whole book` the
// row and the tag menu do too, the row's paper with no `#` chips. M239: back from a master opened from a tag (`Done`,
// Esc, by keyboard) the whole book stands where it was, the tag focused and in view: `missing-files` / `Three
// digits` (pages 101–102, far down) and the sample book in a 1440 × 600 window (pages 107–108). M240: the master's
// table is named `Master A`.

const NEXT = '/uikit/next/'

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const row = (page: Page) => page.locator('.pk-mrow')
const tagOf = (page: Page, pages: string) =>
  page.getByRole('button', { name: new RegExp(`^Master of pages ${pages}: `) })
const grid = (page: Page) => page.locator('.pk-flatplan')
const table = (page: Page) =>
  page.locator('.pk-master-edit [role="application"]')
const scrollTop = (page: Page) =>
  grid(page).evaluate((el) => Math.round(el.scrollTop))

/** Master `letter` open: the band says so and the table is named for it (M240). */
async function editing(page: Page, letter: string) {
  await expect(band(page).locator('b')).toHaveText(`Editing master ${letter}`)
  await expect(table(page)).toHaveAccessibleName(`Master ${letter}`)
}

test.describe('M238: a master opened from a spread is the book’s own', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('renamed Base, numbers off: the spread, the row and the tag menu read A Base', async ({
    page,
  }) => {
    await open(page, 'master-items', 'The list, a row under the pointer')
    await panel(page).getByRole('button', { name: 'Edit master' }).click()
    await editing(page, 'A')
    await expect(band(page)).toContainText('Changes appear on 53 spreads')
    const name = panel(page).getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('Base')
    await name.press('Tab')
    const numbers = panel(page).getByRole('switch', {
      name: 'Show on this master',
    })
    await panel(page).getByText('Show on this master', { exact: true }).click()
    await expect(numbers).not.toBeChecked()
    await done(page).click()

    // the spread: its Master field and select
    await expect(band(page)).toHaveCount(0)
    const select = panel(page).locator('.pk-insp-master')
    await expect(select).toContainText(/A\s+Base/)
    await select.getByRole('button').first().click()
    await expect(page.getByRole('option', { name: /^A\s+Base$/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)

    // the whole book: the row's A reads Base, no page-number chips, the tag menu A Base
    await panel(page).getByRole('button', { name: 'Edit master' }).click()
    await editing(page, 'A')
    await expect(panel(page)).toContainText('Base, used on 53 spreads')
    await page.getByRole('button', { name: 'Whole book' }).click()
    const a = row(page).locator('.pk-mcell[data-letter="A"]')
    await expect(a).toContainText('Base')
    await expect(a.locator('.pk-mp-chip')).toHaveCount(0)
    await expect(tagOf(page, '9–10')).toHaveAccessibleName(/: A Base$/)
    await tagOf(page, '9–10').click()
    await expect(page.getByRole('menu')).toContainText(/A\s+Base/)
  })

  test('before the change: the row’s A has its 2 chips', async ({ page }) => {
    await open(page, 'master-items', 'Master opened from a spread')
    await editing(page, 'A')
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(
      row(page).locator('.pk-mcell[data-letter="A"] .pk-mp-chip'),
    ).toHaveCount(2)
  })
})

type Back = 'Done' | 'Esc' | 'keyboard'
const BACKS: readonly Back[] = ['Done', 'Esc', 'keyboard']

/** A tag's master opened and left one way; the grid's scroll and the tag's focus and paint after. */
async function roundTrip(page: Page, pages: string, how: Back) {
  const before = await scrollTop(page)
  const tag = tagOf(page, pages)
  if (how === 'keyboard') {
    await tag.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('End')
    await expect(
      page.getByRole('menuitem', { name: 'Edit master A' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
  } else {
    await tag.click()
    await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  }
  await editing(page, 'A')
  if (how === 'Done') await done(page).click()
  else await page.keyboard.press('Escape')
  await expect(band(page)).toHaveCount(0)
  await expect(tag).toBeFocused()
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(1)
  // the tag stands in the window, not covered: the point at its centre is the tag
  const hit = await tag.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const inView =
      y >= 0 && y <= window.innerHeight && x >= 0 && x <= window.innerWidth
    return (
      inView && document.elementsFromPoint(x, y)[0]?.closest('.pk-mtag') === el
    )
  })
  expect(hit).toBe(true)
}

test.describe('M239: back from a tag’s master, the whole book stands where it was', () => {
  for (const how of BACKS) {
    test(`missing-files / Three digits, pages 101–102: ${how}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await open(page, 'missing-files', 'Three digits, narrow cell')
      await expect.poll(() => scrollTop(page)).toBeGreaterThan(500)
      await roundTrip(page, '101–102', how)
    })

    test(`sample book at 1440 × 600, pages 107–108: ${how}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 600 })
      await open(page, 'master-tag', 'Tags in the whole book')
      await grid(page).evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      await expect.poll(() => scrollTop(page)).toBeGreaterThan(40)
      await roundTrip(page, '107–108', how)
    })
  }

  test('Whole book from a master opened from a spread: the whole book, nothing focused there', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'master-items', 'Master opened from a spread')
    await editing(page, 'A')
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(grid(page)).toBeVisible()
    await expect(page.locator('.pk-mtag:focus')).toHaveCount(0)
  })
})

test.describe('M240: the master’s table is named for the master', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  // every scenario that opens with a master open, and its letter
  const OPEN_AT_START = [
    ['parent-spreads', 'Master A', 'A'],
    ['parent-spreads', 'Master B', 'B'],
    ['parent-spreads', 'Page numbers switched off', 'A'],
    ['parent-spreads', 'Frame tool under the pointer', 'B'],
    ['parent-spreads', 'New master', 'C'],
    ['parent-spreads', 'Item selected', 'A'],
    ['parent-spreads', 'Chapter title typed in', 'B'],
    ['parent-spreads', 'A text drawn on a master', 'A'],
    ['parent-spreads', 'Item selected at Fit', 'A'],
    ['parent-spreads', 'Item selected at 260 %', 'A'],
    ['master-items', 'Master opened from a spread', 'A'],
  ] as const
  for (const [slug, scenario, letter] of OPEN_AT_START) {
    test(`${slug} / ${scenario}: the table is named Master ${letter}`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      await expect(band(page).locator('b')).toHaveText(
        `Editing master ${letter}`,
      )
      await expect(
        page.getByRole('application', {
          name: `Master ${letter}`,
          exact: true,
        }),
      ).toHaveCount(1)
      await expect(
        page.getByRole('application', { name: /^Spread, pages Master/ }),
      ).toHaveCount(0)
    })
  }

  test('opened from a tag and paged to B: Master A, then Master B', async ({
    page,
  }) => {
    await open(page, 'master-tag', 'Tags in the whole book')
    await tagOf(page, '9–10').click()
    await page.getByRole('menuitem', { name: 'Edit master A' }).click()
    await editing(page, 'A')
    await page
      .locator('.pk-pager')
      .getByRole('button', { name: 'Next spread' })
      .click()
    await editing(page, 'B')
  })
})
