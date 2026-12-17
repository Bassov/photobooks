import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  front,
  openReader,
  readerAt,
  readerDecoded,
  shelfAt,
} from './fixtures/shelfPerf'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf, whose reader turns DOM leaves (no three.js); the old GL
// reader these tests drove went with the old viewer. T1's promise stays: a turn lands on its own page, never the
// view it left, forward and back.

test.use({ viewport: { width: 1440, height: 900 } })

/** The pictures the open pages ask for, in order. */
const pictures = (page: Page) =>
  front(page)
    .locator('.ps-rd-half .ps-face-page img')
    .evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).currentSrc),
    )

async function landAt(page: Page, view: number) {
  await readerAt(page, view)
  await readerDecoded(page)
  return pictures(page)
}

test('T1: the landing view shows its own pages, not the one it left (forward to view 3, back to view 1)', async ({
  page,
}) => {
  await shelfAt(page)
  expect(await openReader(page)).toBeGreaterThan(4)
  await page.keyboard.press('ArrowRight')
  const one = await landAt(page, 1)
  expect(one.length).toBeGreaterThan(0)
  await page.keyboard.press('ArrowRight')
  const two = await landAt(page, 2)
  await page.keyboard.press('ArrowRight')
  const three = await landAt(page, 3)
  expect(two).not.toEqual(one)
  expect(three).not.toEqual(two)

  await page.keyboard.press('ArrowLeft')
  expect(await landAt(page, 2)).toEqual(two)
  await page.keyboard.press('ArrowLeft')
  expect(await landAt(page, 1)).toEqual(one)
})
