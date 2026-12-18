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

/** The host answers with the stand-ins; `slow` ms before each answer keeps the reading on for a few seconds (91
 *  reads, four at a time). */
async function hostStandIns(page: Page, slow = 0) {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    if (slow > 0)
      await new Promise((resolve) => {
        setTimeout(resolve, slow)
      })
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
async function trySample(page: Page, slow = 0) {
  await hostStandIns(page, slow)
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
  // while it is made the tray reads the photos (M313), not the finished head
  await expect(tray(page).locator('.pk-prog')).toContainText('Reading photos')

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

// M312, M313 (item design-r106-making, Designer parity rd-prod-w2 p2): the host is slowed so the reading lasts a few
// seconds. While the sample is made the bar shows `Skip` (kit 59 × 34 at 1071, 11) and is in its making state:
// Arrange, Design and Preview off, no page count; the tray reads `Reading photos … n of 91` in its `pk-prog` row
// (kit 272 × 26 at 16, 851.44); the photos land on the sheet one by one. `Skip`, a key or a press 1.5 s in gives the
// finished book within a second: the photos placed, the page count, the closing toast.
const SLOW = 200
const skipButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Skip' })
const sheetTiles = (page: Page) => making(page).locator('.pk-mk-tile')
const TOAST = '91 photos from Thailand, summer 2026'

const boxOf = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })

const expectBox = (
  box: { x: number; y: number; w: number; h: number },
  want: { x: number; y: number; w: number; h: number },
) => {
  expect(Math.abs(box.x - want.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.y - want.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.w - want.w)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.h - want.h)).toBeLessThanOrEqual(1)
}

/** The finished book within a second: the making gone, the photos placed, pages counted, the closing toast. */
async function expectMadeAtOnce(page: Page) {
  await expect(making(page)).toHaveCount(0, { timeout: 1_000 })
  await expect
    .poll(async () => (await bookNow(page)).placed, { timeout: 1_000 })
    .toBeGreaterThanOrEqual(80)
  const book = await bookNow(page)
  expect(book.spreads).toBeGreaterThan(3)
  await expect(placedLine(page)).toHaveText(
    `${String(book.placed)} of 91 placed`,
    { timeout: 1_000 },
  )
  await expect(
    page.locator('.pk-topbar').getByText(/^\d+ pages$/),
  ).not.toHaveText('4 pages', { timeout: 1_000 })
  await expect(
    page.locator('.pk-toast:not([data-exiting])').getByText(TOAST),
  ).toBeVisible({ timeout: 1_000 })
  await expect(skipButton(page)).toHaveCount(0)
}

test('M312: while the sample is made the bar shows Skip; Skip gives the finished book at once', async ({
  page,
}) => {
  await trySample(page, SLOW)
  await expect(skipButton(page)).toBeVisible()
  expectBox(await boxOf(skipButton(page)), { x: 1071, y: 11, w: 59, h: 34 })
  expect(await paintsOnTop(skipButton(page))).toBe(true)
  await skipButton(page).click()
  await expectMadeAtOnce(page)
})

/** Well into the reading (about 1.5 s at `SLOW`): a part of the photos on the sheet, the book not filled yet. */
async function midReading(page: Page) {
  await expect
    .poll(() => sheetTiles(page).count(), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(30)
  expect((await bookNow(page)).placed).toBe(0)
  await expect(skipButton(page)).toBeVisible()
}

const SKIPS: readonly (readonly [string, (page: Page) => Promise<void>])[] = [
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['a press on the table', (page) => page.mouse.click(720, 450)],
]

for (const [how, act] of SKIPS) {
  test(`M312: ${how} in the reading gives the finished book at once`, async ({
    page,
  }) => {
    await trySample(page, SLOW)
    await midReading(page)
    await act(page)
    await expectMadeAtOnce(page)
  })
}

test('M313: while the sample is read the bar and the tray are in the making state; the photos land one by one', async ({
  page,
}) => {
  await trySample(page, SLOW)
  const bar = page.locator('.pk-topbar')
  for (const name of ['Arrange', 'Design']) {
    const side = bar.locator('.pk-seg-item', { hasText: name })
    await expect(side).toHaveAttribute('data-disabled', 'true')
    await expect(side).toHaveCSS('color', 'rgb(142, 146, 139)')
    await expect(side).toHaveCSS('opacity', '0.6')
  }
  await expect(bar.locator('.pk-topbar-preview')).toBeDisabled()
  // no page count until the pages are planned: the size alone
  await expect(bar.getByText(/pages$/)).toHaveCount(0)

  const head = tray(page).locator('.pk-prog')
  await expect(head).toBeVisible()
  await expect(head).toContainText('Reading photos')
  await expect(head).toContainText(/\d+\.webp/)
  await expect(head).toContainText(/\d+ of 91/)
  expectBox(await boxOf(head), { x: 16, y: 851.44, w: 272, h: 26 })
  await expect(placedLine(page)).toHaveCount(0)

  // the photos arrive one by one: fewer than all at first, more a moment later
  const first = await sheetTiles(page).count()
  expect(first).toBeLessThan(91)
  await expect
    .poll(() => sheetTiles(page).count(), { timeout: 5_000 })
    .toBeGreaterThan(first)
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

// M324 (item design-r111-reading-name, Designer parity rd-prod-w2 p3): through a whole making no text of the
// tray's `Reading photos <name> NN of 91` row says a photo's id (`sample-01`) for the name while it is still queued,
// and every text before `91 of 91` names a file (`NN.webp`), as the kit's do. A MutationObserver set before the page loads
// keeps each distinct text of the row.
test('M324: the Reading line names a .webp file in every text of the making, never the photo id', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = []
    ;(window as unknown as { __readingTexts: string[] }).__readingTexts = seen
    const take = () => {
      const text =
        document.querySelector('.pk-frame-tray .pk-prog')?.textContent ?? ''
      if (text.includes('Reading photos') && text !== seen.at(-1))
        seen.push(text)
    }
    new MutationObserver(take).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await trySample(page, SLOW)
  await expect(making(page)).toHaveCount(0, { timeout: 60_000 })
  const texts = await page.evaluate(
    () => (window as unknown as { __readingTexts: string[] }).__readingTexts,
  )
  expect(texts.filter((t) => /sample-\d+/.test(t))).toEqual([])
  // once all 91 are read there is no next file: the kit's row says `91 of 91` with no name, as this one does
  const reading = texts.filter((t) => !t.endsWith('91 of 91'))
  expect(reading.length).toBeGreaterThan(10)
  expect(reading.filter((t) => !/\d+\.webp/.test(t))).toEqual([])
})
