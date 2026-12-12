import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer spec rd-demo 4.5 / 5 / 6 / 7 X11, rd-demo-1 4.6: the site's joins of the walk on `#/demo` of the new
// kit, walked by the product's own controls. Finish's `Open site` (`toSite`) is the published site with the book in
// the hand, the strip's `Back to Polka` the book with the sheet open; the site's `Make your own`
// (`toStartFromSite`) is Start with the note `make`; each tile opens its own book; "stays one": the title renamed
// and the cover colour picked are the site's book, and its pages 7–8 are the session's paper as it prints.

const NEXT = '/uikit/next/'
/** rd-cover's second colour (hand-off rd-cover-2 4.1). */
const BLUE = '#1f5a73'
/** Publish's run: 100 ms a percent (finish/demo/run.ts `PUBLISH_MS`), and a beat over. */
const PUBLISH_RUN = 10_500

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const line = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]').getByRole('status')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const barTitle = (page: Page) => bar(page).locator('.pk-title')
const finishButton = (page: Page) =>
  bar(page).getByRole('button', { name: /^Finish/ })
const backTo = (page: Page, word: 'Books' | 'Whole book') =>
  bar(page).getByRole('button', { name: word, exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const wholeBook = (page: Page) =>
  page.locator('.pk-demo-part').getByRole('region', { name: 'Whole book' })
const spreadCells = (page: Page) =>
  wholeBook(page)
    .getByRole('list')
    .getByRole('listitem', { name: /^Pages / })
const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Your books' }).getByRole('listitem')
const swatch = (page: Page, colour: string) =>
  page
    .getByRole('toolbar', { name: 'Cover', exact: true })
    .getByRole('group', { name: 'Colour', exact: true })
    .getByRole('button', { name: colour, exact: true })
const site = (page: Page) => page.locator('.pk-demo-part .pk-site')
const inHand = (page: Page) => site(page).locator('.ps-label-title')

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

/** `#/demo` at a place of the select, `still=1`, on a clock the test can move (Publish's run). */
async function open(page: Page, place: string) {
  await page.clock.install()
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

/** The shelf is whole (its books standing, the label under the one in hand). */
async function siteReady(page: Page) {
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
}

/** The bar's Finish, `Publish` run to its end, `Open site`: the published site. */
async function publishAndOpenSite(page: Page) {
  if (!(await sheet(page).isVisible())) await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await sheet(page)
    .getByRole('button', { name: 'Publish', exact: true })
    .click()
  await page.clock.runFor(PUBLISH_RUN)
  await sheet(page)
    .getByRole('button', { name: 'Open site', exact: true })
    .click()
  await expectAt(page, 'Published site')
  await expect(demo(page)).toHaveAttribute('data-screen', 'site')
  await siteReady(page)
}

async function openTile(page: Page, title: string) {
  await tiles(page)
    .getByRole('button', { name: `Open ${title}`, exact: true })
    .click()
  await expectAt(page, 'Whole book')
  await expect(barTitle(page)).toHaveText(title)
}

async function rename(page: Page, title: string) {
  await barTitle(page).click()
  const field = bar(page).getByRole('textbox', { name: 'Book title' })
  await field.fill(title)
  await field.press('Enter')
  await expect(barTitle(page)).toHaveText(title)
}

interface Drawn {
  slots: number
  empty: number
  heads: number
  numbers: string[]
  texts: string[]
  folios: number
}

/** What a drawn spread of the site holds (the reader's own page, not the strip's or All pages' pictures). */
const drawn = (spread: Locator): Promise<Drawn> =>
  spread.evaluate((sp) => ({
    slots: sp.querySelectorAll('.ps-pb-slot').length,
    // a lost photo: the empty look with no colour, a failed picture in its colour (Designer Spec rd-demo-book-1 5)
    empty: sp.querySelectorAll('.is-empty, img[data-pic="failed"]').length,
    heads: sp.querySelectorAll('.ps-pb-item[data-kind="head"]').length,
    numbers: [...sp.querySelectorAll('.ps-pb-item[data-kind="number"]')].map(
      (e) => e.textContent,
    ),
    texts: [...sp.querySelectorAll<HTMLElement>('.ps-pb-text')].map(
      (e) => e.dataset.style ?? '',
    ),
    folios: sp.querySelectorAll('.ps-pb-folio').length,
  }))

/** Whether nothing of the drawn pages covers the text frame where it stands (each page is a clipped copy of the
 *  spread: on the page the frame is not on, the other page lies over it). The reader's chrome over the pages (its
 *  turn zones) is not paper and is passed over. */
const onTop = (text: Locator) =>
  text.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hit = document
      .elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      .find((e) => e.closest('.ps-pb-spread'))
    css.remove()
    return hit !== undefined && el.contains(hit)
  })

/** The photo frames of `slots` that stand on top (each page is a clipped copy of the spread), with the darkest
 *  luminance painted in the top-left quarter of each. */
async function photosOnTop(slots: Locator): Promise<number[]> {
  const out: number[] = []
  for (const slot of await slots.all()) {
    if (!(await onTop(slot))) continue
    const b = await slot.boundingBox()
    if (!b) throw new Error('slot not laid out')
    const points = []
    for (let y = 1; y < b.height / 2; y += 2)
      for (let x = 1; x < b.width / 2; x += 2) points.push({ x, y })
    const lum = (await pixelsAt(slot, points)).map(
      ([r = 0, g = 0, bl = 0]) => 0.2126 * r + 0.7152 * g + 0.0722 * bl,
    )
    out.push(Math.min(...lum))
  }
  return out
}

test.describe('rd-demo X11: the site`s joins of the walk', () => {
  test('toSite: Finish › Publish › Open site is the site, the book in the hand; Back to Polka: the book, the sheet open; and back', async ({
    page,
  }) => {
    await open(page, 'Finish')
    await publishAndOpenSite(page)
    await expect(line(page)).toHaveAttribute('data-key', 'site')
    await expect(line(page)).toHaveAttribute('data-kind', 'stand')
    await expect(inHand(page)).toHaveText('Thailand, summer 2026')
    // the session's nine books, the open one first
    await expect(site(page).locator('.ps-count')).toContainText('9 books')
    await expect(site(page).locator('.ps-b3d').first()).toHaveAttribute(
      'data-slug',
      'thailand-summer-2026',
    )

    await line(page).getByRole('link', { name: 'Back to Polka' }).click()
    await expectAt(page, 'Finish')
    await expect(sheet(page)).toBeVisible()
    await expect(
      sheet(page).getByRole('button', { name: 'Open site', exact: true }),
    ).toBeVisible()
    await sheet(page)
      .getByRole('button', { name: 'Open site', exact: true })
      .click()
    await expectAt(page, 'Published site')
    await siteReady(page)
    await expect(inHand(page)).toHaveText('Thailand, summer 2026')
  })

  test('toStartFromSite: Make your own is Start as the session has it, note make; each tile opens its own book', async ({
    page,
  }) => {
    await open(page, 'Published site')
    await siteReady(page)
    await site(page).getByRole('link', { name: 'Make your own' }).click()
    await expectAt(page, 'Books')
    await expect(line(page)).toHaveAttribute('data-key', 'make')
    await expect(line(page)).toHaveAttribute('data-kind', 'note')
    await expect(line(page)).toContainText(
      'This link leads a visitor to Polka. The demo opened its own Start.',
    )
    // the link's own address is not followed: the demo stays on `#/demo`
    expect(new URL(page.url()).hash).toBe('#/demo?still=1')
    await expect(tiles(page)).toHaveCount(9)

    // Ruby: 14 pages, its own photographs, not the sample's spreads under its title
    await openTile(page, 'Ruby')
    await expect(spreadCells(page)).toHaveCount(7)
    await expect(
      spreadCells(page).first().locator('img').first(),
    ).toHaveAttribute('src', /shelf\/ruby-the-spaniel\//)
    await backTo(page, 'Books').click()
    await expectAt(page, 'Books')

    // Dublin: 16 pages of its own
    await openTile(page, 'Dublin, on foot')
    await expect(spreadCells(page)).toHaveCount(8)
    await expect(
      spreadCells(page).first().locator('img').first(),
    ).toHaveAttribute('src', /shelf\/dublin-black-and-white\//)

    // published, it is the site's book in the hand
    await publishAndOpenSite(page)
    await expect(inHand(page)).toHaveText('Dublin, on foot')
    await expect(site(page).locator('.ps-b3d').first()).toHaveAttribute(
      'data-slug',
      'dublin-black-and-white',
    )
  })

  test('stays one: the title renamed and the cover colour are the site`s book; pages 7–8 are the session`s paper', async ({
    page,
  }) => {
    await open(page, 'Cover')
    await swatch(page, BLUE).click()
    await expect(swatch(page, BLUE)).toHaveAttribute('aria-pressed', 'true')
    await backTo(page, 'Whole book').click()
    await expectAt(page, 'Whole book')
    await rename(page, 'Thailand in summer')
    await publishAndOpenSite(page)

    await expect(inHand(page)).toHaveText('Thailand in summer')
    const hand = site(page).locator('.ps-b3d[data-slug="thailand-summer-2026"]')
    await expect
      .poll(() =>
        hand.evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue('--b3d-cloth'),
        ),
      )
      .toBe(BLUE)

    // the reader at pages 7–8 (view 4; view 0 is the title)
    await site(page).locator('.ps-open').click()
    await expect(site(page).locator('.ps-reader-front')).toHaveClass(
      /\bis-on\b/,
    )
    await expect(site(page).locator('.ps-rd-title')).toHaveText(
      'Thailand in summer',
    )
    const tab = site(page).locator('.ps-rd-tab[data-v="4"]')
    const id =
      (await tab.locator('.ps-pb-spread').getAttribute('data-spread')) ?? ''
    expect(id).not.toBe('')
    await tab.click()
    // landed at view 4: a tab four views away is a hop (reader.ts `jump`), which marks the tab at once but turns
    // the leaf only once view 4's pictures are in, so the tab and a leaf that is still down say nothing yet. The
    // reader has landed when both open pages draw view 4's spread and no leaf is in the air: before the hop they
    // draw view 0, during it the left page is still view 0's (`draw`).
    await expect
      .poll(() =>
        site(page).evaluate((root, want) => {
          const on = root.querySelector<HTMLElement>('.ps-rd-tab.on')?.dataset.v
          const leaf = root.querySelector<HTMLElement>('.ps-rd-leaf')
          const open = [
            ...root.querySelectorAll<HTMLElement>('.ps-rd-half .ps-pb-spread'),
          ].map((sp) => sp.dataset.spread)
          return (
            on === '4' &&
            leaf?.hidden === true &&
            open.length === 2 &&
            open.every((s) => s === want)
          )
        }, id),
      )
      .toBe(true)
    const pages = site(page).locator(
      `.ps-pb-spread[data-spread="${id}"]:not(.ps-rd-strip *):not(.ps-rd-grid *)`,
    )
    await expect.poll(() => pages.count()).toBeGreaterThanOrEqual(1)
    for (const sp of await pages.all()) {
      // the session's paper of 7–8 as it prints: the Thailand book's two photographs (no empty frame), its
      // master's numbers 7 and 8, no running head and no text frame (rd-demo-book: the sample's spread)
      expect(await drawn(sp)).toEqual({
        slots: 2,
        empty: 0,
        heads: 0,
        numbers: ['7', '8'],
        texts: [],
        folios: 0,
      })
    }
    // painted: each of the two photographs stands on top on one copy, and its picture is drawn (the host's
    // stand-in has its #111 block in the top-left eighth: a dark pixel no paper has)
    const darkest = await photosOnTop(pages.locator('.ps-pb-slot'))
    expect(darkest).toHaveLength(2)
    for (const lum of darkest) expect(lum).toBeLessThan(60)
  })
})
