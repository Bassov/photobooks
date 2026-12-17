import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import {
  front,
  readerAt,
  readerDecoded,
  shelfAt,
  site,
} from './fixtures/shelfPerf'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf, and the old room these tests drove went with the old
// viewer. They now hold the same promises on the shelf's reader: a phone tap opens a book and its pages paint; on
// the desktop the way back to the home is one history step.

/** The open pages' pictures. */
const faces = (page: Page) =>
  front(page).locator('.ps-rd-half .ps-face-page img')

/** The reader area's own colour, as RGB. */
const groundOf = (page: Page) =>
  front(page)
    .locator('.ps-rd-area')
    .evaluate((el) =>
      (getComputedStyle(el).backgroundColor.match(/\d+/g) ?? [])
        .slice(0, 3)
        .map(Number),
    )

/** The first open picture paints at its middle, not the ground under it. */
async function facePaints(page: Page) {
  await readerDecoded(page)
  const img = faces(page).first()
  await expect(img).toBeVisible()
  const box = await img.boundingBox()
  if (box === null) throw new Error('no picture')
  const [mid] = await pixelsAt(img, [{ x: box.width / 2, y: box.height / 2 }])
  expect(mid?.slice(0, 3)).not.toEqual(await groundOf(page))
}

test.describe('390 × 844 portrait', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('a tap on Open opens the book in hand at its title; the next two views paint their pictures', async ({
    page,
  }) => {
    await shelfAt(page)
    // the phone's one book in hand: a tap on its Open
    await site(page).locator('.ps-open').filter({ visible: true }).tap()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect(front(page).locator('.ps-rd-num')).toHaveText('Title')
    for (const view of [1, 2]) {
      await page.keyboard.press('ArrowRight')
      await readerAt(page, view)
      await facePaints(page)
    }
  })
})

test.describe('1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a press on the book in hand opens it; Shelf is one history step back to the home', async ({
    page,
  }) => {
    await shelfAt(page)
    const home = page.url()
    await site(page).locator('.ps-hit.is-facing').click()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect.poll(() => page.url()).not.toBe(home)

    await front(page).getByRole('button', { name: 'Shelf' }).click()
    await expect(front(page)).toBeHidden()
    await expect.poll(() => page.url()).toBe(home)
    // the book was the one step: forward opens it again
    await page.goForward()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  })
})
