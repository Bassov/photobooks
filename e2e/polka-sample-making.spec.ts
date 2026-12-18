import type { Locator, Page } from '@playwright/test'
import { PHOTOS } from '../uikit/src/sample/thailand.data'
import { expect, test } from './fixtures/coverage'
import { SAMPLE_ORIGIN, standInFor } from './fixtures/samplePhotos'

// M299, M305 (item design-r101-sample-making, Designer parity rd-prod-w2 p1): the sample trip takes a chosen
// folder's path (Spec rd-prod-w2 §11): within a second of the click the making stands on the table, a key is
// `Skip` as for a folder (`polka-book-making` K3), and once it is made (or skipped) the book is filled: at least 80
// of the 91 photos placed, more than 4 pages. A sample tile's tooltip is its file name (`03.webp`) and its label
// the kit's description of the photo. The host is routed to the stand-ins (`samplePhotos.ts`).

test.use({ viewport: { width: 1440, height: 900 } })

interface Api {
  getBookStoreSnapshot: () => {
    book: { spreads: { frames: { assetId?: string }[] }[] }
  }
}

async function hostStandIns(page: Page) {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    const png = standInFor(route.request().url())
    await route.fulfill({
      status: png === null ? 404 : 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: png ?? '',
    })
  })
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const making = (page: Page) => page.locator('.pk-table > .pk-making')
const placedLine = (page: Page) => tray(page).getByText(/\d+ of 91 placed/)

/** The book's spreads and the distinct photos in their frames. */
const bookNow = (page: Page) =>
  page.evaluate(() => {
    const a = (window as unknown as { __photobooksProject?: Api })
      .__photobooksProject
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    const placed = new Set<string>()
    for (const spread of book.spreads)
      for (const frame of spread.frames)
        if (frame.assetId !== undefined) placed.add(frame.assetId)
    return { spreads: book.spreads.length, placed: placed.size }
  })

/** What paints at the middle of `locator` is it (or inside it). */
const paintsOnTop = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return r.width > 0 && r.height > 0 && top !== null && el.contains(top)
  })

/** `?ui=polka`, `Try the sample trip`: the making paints on the table within a second of the click. */
async function trySample(page: Page) {
  await hostStandIns(page)
  await page.goto('/?ui=polka')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect(making(page)).toBeVisible({ timeout: 1_000 })
  expect(await paintsOnTop(making(page))).toBe(true)
}

/** The book is filled: the tray's count (≥ 80 of 91) is the book's, and it has more than the empty book's 4 pages. */
async function expectFilled(page: Page) {
  await expect
    .poll(async () => (await bookNow(page)).placed, { timeout: 60_000 })
    .toBeGreaterThanOrEqual(80)
  const book = await bookNow(page)
  await expect(placedLine(page)).toHaveText(
    `${String(book.placed)} of 91 placed`,
  )
  // three spreads are the empty book's four pages
  expect(book.spreads).toBeGreaterThan(3)
}

test('M299: the sample is made as a folder is: the making plays, then the book is filled', async ({
  page,
}) => {
  await trySample(page)
  await expect(placedLine(page)).toHaveText('0 of 91 placed')

  await expect(making(page)).toHaveCount(0, { timeout: 60_000 })
  await expectFilled(page)
})

test('M299: a key skips the show; the book is still filled', async ({
  page,
}) => {
  await trySample(page)
  await page.keyboard.press('Escape')
  await expect(making(page)).toHaveCount(0)
  await expectFilled(page)
})

test('M305: a sample tile says its file name as the tooltip and its description as the label', async ({
  page,
}) => {
  await trySample(page)
  await page.keyboard.press('Escape')
  await expectFilled(page)
  const photo = PHOTOS.find((p) => p.id === '03')
  expect(photo).toBeDefined()
  const tile = tray(page).locator('.pk-tray-strip [data-photo="sample-03"]')
  await tile.scrollIntoViewIfNeeded()
  await expect(tile).toHaveAttribute('aria-label', photo?.alt ?? '')
  await tile.hover()
  const tip = page.getByRole('tooltip')
  // the tooltip takes no pointer, so no hit test: it stands, with the file name
  await expect(tip).toBeVisible()
  await expect(tip).toHaveText('03.webp')
})
