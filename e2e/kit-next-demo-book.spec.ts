import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { closeReader, readerAt } from './fixtures/previewReader'

// The book's joins in the demo of the new kit (redesign stage rd-demo, item X6): Designer spec rd-demo 4.5 (the
// making ended by `made`, `at` following the whole book and a spread, `keepBook` of the title, spreads and pages,
// `toBooks` from the whole book's Back) and rd-demo-1 7 X6 (the whole book, Arrange and Preview draw the session's
// `paperOf(open, i)`), each walked by the product's own controls; the "stays one" lines the book owns; one walk
// with the cross-fade. Every walked place with no console error.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const barTitle = (page: Page) => bar(page).locator('.pk-title')
const backTo = (page: Page, word: 'Books' | 'Whole book') =>
  bar(page).getByRole('button', { name: word, exact: true })
const wholeBook = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('region', { name: 'Whole book' })
const cell = (page: Page, name: string) =>
  wholeBook(page).getByRole('list').getByRole('listitem', { name, exact: true })
const onTable = (page: Page) =>
  page.locator('.pk-demo-part .pk-ontable-paper .pk-spread')
const preview = (page: Page) => page.getByRole('dialog', { name: 'Preview' })
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Your books' }).getByRole('listitem')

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

/** `#/demo` at `place` (the first run when none), with `still=1` unless `still` is false. */
async function open(page: Page, place?: string, still = true) {
  const q = [
    place ? `scenario=${encodeURIComponent(place)}` : '',
    still ? 'still=1' : '',
  ]
    .filter(Boolean)
    .join('&')
  await page.goto(`${NEXT}#/demo${q ? `?${q}` : ''}`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

/** Every animation in `loc` settled (a layout's frames move for 240 ms). */
const settled = (loc: Locator) =>
  loc.evaluate((el) =>
    Promise.allSettled(
      el.getAnimations({ subtree: true }).map((a) => a.finished),
    ),
  )

/** The reader's photo frames as fractions of its drawn spread (as `slotsOf`). */
const siteSlotsOf = (spread: Locator) =>
  spread.evaluate((el) => {
    const s = el.getBoundingClientRect()
    return [...el.querySelectorAll('.ps-pb-slot')].map((f) => {
      const r = f.getBoundingClientRect()
      const round = (v: number) => Math.round(v * 100) / 100
      return [
        round((r.x - s.x) / s.width),
        round((r.y - s.y) / s.height),
        round(r.width / s.width),
        round(r.height / s.height),
      ]
    })
  })

/** Each photo frame of a spread as fractions of the spread's box, in order. */
const slotsOf = (spread: Locator) =>
  spread.evaluate((el) => {
    const s = el.getBoundingClientRect()
    return [...el.querySelectorAll('.pk-slot[data-kind="photo"]')].map((f) => {
      const r = f.getBoundingClientRect()
      const round = (v: number) => Math.round(v * 100) / 100
      return [
        round((r.x - s.x) / s.width),
        round((r.y - s.y) / s.height),
        round(r.width / s.width),
        round(r.height / s.height),
      ]
    })
  })

async function rename(page: Page, title: string) {
  await barTitle(page).click()
  const field = bar(page).getByRole('textbox', { name: 'Book title' })
  await field.fill(title)
  await field.press('Enter')
  await expect(barTitle(page)).toHaveText(title)
}

test.describe('rd-demo X6: the book`s joins of the walk', () => {
  test('makeBook then made: the sample trip`s making ends with Skip on the whole book', async ({
    page,
  }) => {
    await open(page, undefined, false)
    await page.getByRole('link', { name: 'Try the sample trip' }).click()
    await expect(part(page)).toHaveCount(1)
    // the making: the bar's Skip, the select still on the first run (the session has no book yet)
    const skip = bar(page).getByRole('button', { name: 'Skip', exact: true })
    await expect(skip).toBeVisible()
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
    await skip.click()
    await expectAt(page, 'Whole book')
    await expect(wholeBook(page)).toBeVisible()
    await expect(cell(page, 'Pages 7–8')).toBeVisible()
    await expect(barTitle(page)).toHaveText('Thailand, summer 2026')
  })

  test('made with still=1: the making lands at once on the whole book', async ({
    page,
  }) => {
    await open(page, 'Books')
    await page.getByRole('button', { name: 'New book…' }).click()
    await expectAt(page, 'Whole book')
    await expect(wholeBook(page)).toBeVisible()
    await expect(barTitle(page)).toHaveText('Thailand, summer 2026 (2)')
  })

  test('at: a spread opened is Spread, Back is the whole book again', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await expectAt(page, 'Whole book')
    await cell(page, 'Pages 13–14').locator('.pk-fp-paper').click()
    await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 13–14')
    await expectAt(page, 'Spread')
    await backTo(page, 'Whole book').click()
    await expect(wholeBook(page)).toBeVisible()
    await expectAt(page, 'Whole book')
    // the place's own spread: its Back is the session's whole book, not the frame's stand-in
    await open(page, 'Spread')
    await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 7–8')
    await backTo(page, 'Whole book').click()
    await expect(cell(page, 'Pages 7–8')).toBeVisible()
    await expectAt(page, 'Whole book')
  })

  test('toBooks: the whole book`s Back is Books, the book`s tile first, edited just now', async ({
    page,
  }) => {
    await open(page, 'Books')
    await page.getByRole('button', { name: 'Open Ruby', exact: true }).click()
    await expectAt(page, 'Whole book')
    await backTo(page, 'Books').click()
    await expectAt(page, 'Books')
    await expect(tiles(page)).toHaveCount(9)
    await expect(tiles(page).first().locator('.pk-book-title')).toHaveText(
      'Ruby',
    )
    await expect(tiles(page).first()).toContainText('edited just now')
  })

  test('keepBook + stays one: a title changed in the book is its tile`s and the book`s when opened again', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await rename(page, 'Thailand in summer')
    // an Arrange change after the rename keeps it (the bar starts again on each step)
    await cell(page, 'Pages 7–8').locator('.pk-fp-paper').click()
    await page
      .locator('.pk-demo-part')
      .getByRole('button', { name: 'Shuffle', exact: true })
      .click()
    await expect(barTitle(page)).toHaveText('Thailand in summer')
    await backTo(page, 'Whole book').click()
    await backTo(page, 'Books').click()
    await expectAt(page, 'Books')
    const first = tiles(page).first()
    await expect(first.locator('.pk-book-title')).toHaveText(
      'Thailand in summer',
    )
    await first
      .getByRole('button', { name: 'Open Thailand in summer', exact: true })
      .click()
    await expectAt(page, 'Whole book')
    await expect(barTitle(page)).toHaveText('Thailand in summer')
  })

  test('keepBook + stays one: a spread added makes the tile`s pages', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    const c = cell(page, 'Pages 25–26')
    await c.locator('.pk-fp-paper').hover()
    await c
      .getByRole('button', { name: /: Add spread after, Duplicate, Delete$/ })
      .click()
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: 'Add spread after' })
      .click()
    await expect(cell(page, 'Pages 27–28, 2 empty')).toBeVisible()
    await expect(bar(page)).toContainText('112 pages')
    await backTo(page, 'Books').click()
    await expect(tiles(page).first()).toContainText('112 pages')
  })

  test('keepBook + stays one: a layout shuffled in Arrange is the whole book`s cell and Preview`s paper', async ({
    page,
  }) => {
    await open(page, 'Spread')
    const was = await onTable(page).getAttribute('data-layout')
    await page
      .locator('.pk-demo-part')
      .getByRole('button', { name: 'Shuffle', exact: true })
      .click()
    await expect(onTable(page)).not.toHaveAttribute('data-layout', was ?? '')
    await settled(onTable(page))
    const layout = await onTable(page).getAttribute('data-layout')
    const arranged = await slotsOf(onTable(page))
    expect(arranged.length).toBeGreaterThan(0)

    // Preview (M228): the session's book in rd-shelf's Preview book; Open the book reads it, and its pages 7–8
    // are the session's paper: the layout's frames where Arrange has them
    await bar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    await expect(preview(page).locator('.pk-spread')).toHaveCount(0)
    const shown = await readerAt(page, 4)
    expect(await siteSlotsOf(shown)).toEqual(arranged)
    // painted: the middle of each frame is that frame's photo in the reader, nothing over it (each open page is a
    // clipped copy of the spread, so the frame is hit in the copy of the page it stands on; the reader's turn zones
    // over the pages are not paper and are passed over, as kit-next-demo-site's `onTop`)
    const hits = await shown.evaluate((el) => {
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const all = (sp: Element) => [...sp.querySelectorAll('.ps-pb-slot')]
      const got = all(el).map((f, i) => {
        const r = f.getBoundingClientRect()
        const top = document
          .elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          .find((e) => e.closest('.ps-pb-spread'))
          ?.closest('.ps-pb-slot')
        const sp = top?.closest('.ps-pb-spread')
        return (
          !!top &&
          !!sp &&
          sp.getAttribute('data-spread') === el.getAttribute('data-spread') &&
          all(sp).indexOf(top) === i
        )
      })
      css.remove()
      return got
    })
    expect(hits).toEqual(arranged.map(() => true))
    await closeReader(page)
    await preview(page).getByRole('button', { name: 'Back to editing' }).click()
    await expect(preview(page)).toHaveCount(0)

    // the whole book's cell
    await backTo(page, 'Whole book').click()
    // its name says how many frames are empty, which the layout changed
    const inCell = wholeBook(page)
      .getByRole('list')
      .getByRole('listitem', { name: /^Pages 7–8(,|$)/ })
      .locator('.pk-spread')
    await expect(inCell).toHaveAttribute('data-layout', layout ?? '')
    await settled(wholeBook(page))
    expect(await slotsOf(inCell)).toEqual(arranged)
  })

  test('the cross-fade: Books, the book renamed, Back: the tile keeps the new title', async ({
    page,
  }) => {
    await open(page, 'Books', false)
    await expect(tiles(page)).toHaveCount(9)
    await page
      .getByRole('button', { name: 'Open Tyrol, March', exact: true })
      .click()
    await expectAt(page, 'Whole book')
    await rename(page, 'Tyrol in March')
    await backTo(page, 'Books').click()
    await expectAt(page, 'Books')
    const first = tiles(page).first()
    await expect(first.locator('.pk-book-title')).toHaveText('Tyrol in March')
    // the leaving book is gone (one part: the 240 ms fade is over) and wrote nothing back
    await expect(part(page)).toHaveCount(1)
    await expect(first.locator('.pk-book-title')).toHaveText('Tyrol in March')
    await expect(tiles(page)).toHaveCount(9)
    await expect(
      page.getByRole('button', { name: 'Open Tyrol, March', exact: true }),
    ).toHaveCount(0)
  })
})
