import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Start's joins in the demo of the new kit (redesign stage rd-demo, item X5): Designer spec rd-demo 4.5 (the
// library chosen and forgotten, a book made from a folder, a drop, the sample trip, a tile opened, the books kept,
// Settings from Start's "…") and 6 "X4–X11", each walked by the product's own controls; the notes `library`,
// `photos`, `drop` on the strip's line; one "stays one" line Start owns (a rename in Books: the tile and the
// session agree). Every walked place with no console error. `‹ Books` (`toBooks`) is the book's control (X6).

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const line = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]').getByRole('status')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bookTitle = (page: Page) =>
  page.locator('.pk-demo-part[data-screen="book"] .pk-title')
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Your books' }).getByRole('listitem')
const tileOf = (page: Page, title: string) =>
  tiles(page).filter({
    has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
  })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

/** `#/demo` with `still=1` (no cross-fade, a note stays), at `place` when given. */
async function open(page: Page, place?: string) {
  const at = place ? `scenario=${encodeURIComponent(place)}&` : ''
  await page.goto(`${NEXT}#/demo?${at}still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string, screen: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(demo(page)).toHaveAttribute('data-screen', screen)
  await expect(part(page)).toHaveCount(1)
  await expect(part(page)).toHaveAttribute('data-screen', screen)
}

async function expectNote(page: Page, key: string, text: string) {
  await expect(line(page)).toHaveAttribute('data-key', key)
  await expect(line(page)).toHaveAttribute('data-kind', 'note')
  await expect(line(page)).toHaveText(text)
}

/** A folder (`new File([], "Trip")`, as kit-next-start-drop) dropped on Start in the window; true when taken. */
const dropFolder = (page: Page) =>
  page.evaluate(() => {
    const dt = new DataTransfer()
    dt.items.add(new File([], 'Trip'))
    const el = document.querySelector('.pk-demo-part .pk-start-body')
    if (!el) throw new Error('no Start body')
    return !el.dispatchEvent(
      new DragEvent('drop', {
        dataTransfer: dt,
        bubbles: true,
        cancelable: true,
      }),
    )
  })

const chooseLibrary = (page: Page) =>
  page.getByRole('button', { name: 'Choose the library folder…' }).click()

test.describe('kit-next demo: Start', () => {
  test('libraryChosen: the library folder chosen, the note library, still the first run', async ({
    page,
  }) => {
    await open(page)
    await expectAt(page, 'First run', 'start')
    await chooseLibrary(page)
    await expect(page.getByText('Books are kept in Polka')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Choose a photo folder…' }),
    ).toBeFocused()
    await expectNote(
      page,
      'library',
      'Chrome asks for a folder here. The demo took Pictures/Polka and writes nothing to it.',
    )
    await expectAt(page, 'First run', 'start')
  })

  test('libraryForgotten: Change leads back to no library', async ({
    page,
  }) => {
    await open(page)
    await chooseLibrary(page)
    await page.getByRole('link', { name: 'Change' }).click()
    await expect(
      page.getByRole('button', { name: 'Choose the library folder…' }),
    ).toBeFocused()
    await expect(page.getByText('Books are kept in')).toHaveCount(0)
    await expectAt(page, 'First run', 'start')
    // no library again: a dropped folder is refused with Start's sentence, no book is made
    await dropFolder(page)
    await expect(
      page.getByText(
        'Choose the library folder first: the book needs somewhere to be kept.',
      ),
    ).toBeVisible()
    await expectAt(page, 'First run', 'start')
  })

  test('makeBook from a folder: the sample book opens, the note photos', async ({
    page,
  }) => {
    await open(page)
    await chooseLibrary(page)
    await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
    await expect(demo(page)).toHaveAttribute('data-screen', 'book')
    await expect(part(page)).toHaveAttribute('data-screen', 'book')
    await expect(bookTitle(page)).toHaveText('Thailand, summer 2026')
    await expectNote(
      page,
      'photos',
      'Chrome asks for a folder here. The demo took Thailand 2026: 91 photographs, laid out by hand, not by Polka.',
    )
  })

  test('makeBook from a drop: a folder dropped on the window makes the book, the note drop', async ({
    page,
  }) => {
    await open(page)
    await chooseLibrary(page)
    expect(await dropFolder(page)).toBe(true)
    await expect(demo(page)).toHaveAttribute('data-screen', 'book')
    await expect(bookTitle(page)).toHaveText('Thailand, summer 2026')
    await expectNote(
      page,
      'drop',
      'The demo does not read your folder. It opened its sample book, laid out by hand from 91 photographs.',
    )
  })

  test('makeBook from the sample trip: the same book, the note sample', async ({
    page,
  }) => {
    await open(page)
    await page.getByRole('link', { name: 'Try the sample trip' }).click()
    await expect(demo(page)).toHaveAttribute('data-screen', 'book')
    await expect(bookTitle(page)).toHaveText('Thailand, summer 2026')
    await expectNote(
      page,
      'sample',
      'The sample book was laid out by hand, not by Polka: 91 photographs of one summer.',
    )
    await expect(page).toHaveURL(/#\/demo\?still=1$/)
  })

  test('makeBook from Books: New book… makes the second book of the folder, (2)', async ({
    page,
  }) => {
    await open(page, 'Books')
    await expectAt(page, 'Books', 'start')
    await page.getByRole('button', { name: 'New book…' }).click()
    await expectAt(page, 'Whole book', 'book')
    await expect(bookTitle(page)).toHaveText('Thailand, summer 2026 (2)')
    await expectNote(
      page,
      'photos',
      'Chrome asks for a folder here. The demo took Thailand 2026: 91 photographs, laid out by hand, not by Polka.',
    )
  })

  test('openBook: a tile opens its book on the whole book, under its title', async ({
    page,
  }) => {
    await open(page, 'Books')
    await expect(tiles(page)).toHaveCount(9)
    await page
      .getByRole('button', { name: 'Open Japan, in the rain', exact: true })
      .click()
    await expectAt(page, 'Whole book', 'book')
    await expect(bookTitle(page)).toHaveText('Japan, in the rain')
    await expect(page).toHaveURL(/#\/demo\?still=1$/)
  })

  test('keepBooks + stays one: a rename in Books is the title the book opens under', async ({
    page,
  }) => {
    await open(page, 'Books')
    const tyrol = tileOf(page, 'Tyrol, March')
    await tyrol.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    const field = page.getByRole('textbox', { name: 'Book title' })
    await field.fill('Tyrol in March')
    await field.press('Enter')
    const renamed = tileOf(page, 'Tyrol in March')
    await expect(renamed.locator('.pk-book-title')).toHaveText('Tyrol in March')
    await renamed
      .getByRole('button', { name: 'Open Tyrol in March', exact: true })
      .click()
    await expectAt(page, 'Whole book', 'book')
    await expect(bookTitle(page)).toHaveText('Tyrol in March')
  })

  test('keepBooks: a duplicate is a book of the session, it opens under its copy title', async ({
    page,
  }) => {
    await open(page, 'Books')
    await tileOf(page, 'Ruby').getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Duplicate' }).click()
    await expect(tiles(page)).toHaveCount(10)
    await page
      .getByRole('button', { name: 'Open Ruby (copy)', exact: true })
      .click()
    await expectAt(page, 'Whole book', 'book')
    await expect(bookTitle(page)).toHaveText('Ruby (copy)')
  })

  test('keepBooks: the last book removed, the session has none and the select reads First run', async ({
    page,
  }) => {
    await open(page, 'Books')
    for (let left = 9; left > 0; left--) {
      await tiles(page).first().getByRole('button', { name: 'More' }).click()
      await page.getByRole('menuitem', { name: 'Remove…' }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Remove book', exact: true })
        .click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await expect(tiles(page)).toHaveCount(left - 1)
    }
    await expect(page.getByText('Books are kept in Polka')).toBeVisible()
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
    await expect(demo(page)).toHaveAttribute('data-screen', 'start')
  })

  test('Start over from Books with the cross-fade: the leaving Books screen keeps no book', async ({
    page,
  }) => {
    // no `still=1`: Books fades out while the new walk arrives and must not write its nine books back
    await page.goto(`${NEXT}#/demo?scenario=Books`)
    await expect(tiles(page)).toHaveCount(9)
    await page
      .locator('header.pk-demo-strip[aria-label="Demo"]')
      .getByRole('button', { name: 'Start over', exact: true })
      .click()
    await expect(part(page)).toHaveCount(1)
    await expectAt(page, 'First run', 'start')
    // the making reads First run only while the session has no book (places.ts): nine kept books would read Whole book
    await page.getByRole('link', { name: 'Try the sample trip' }).click()
    await expect(part(page)).toHaveCount(1)
    await expect(part(page)).toHaveAttribute('data-screen', 'book')
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
  })

  test('toSettings: Start’s “…” › Settings opens Settings › Library', async ({
    page,
  }) => {
    await open(page, 'Books')
    await page
      .locator('.pk-demo-part .pk-startbar')
      .getByRole('button', { name: 'More', exact: true })
      .click()
    await page.getByRole('menuitem', { name: 'Settings' }).click()
    await expectAt(page, 'Settings', 'settings')
  })
})
