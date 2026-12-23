import { expect, type Page } from '@playwright/test'

/**
 * The book made from the folder `folder` is filled: the making's closing toast (`N photos from <folder>`) stands.
 * `importRunning` alone is false both before the making's read starts (the folder's binding is written first) and
 * after it ends, before the photos are placed; the toast comes only once the making is done. Call it after the
 * editor stands and `importRunning` is false, before reading the book.
 */
export async function expectBookMade(
  page: Page,
  photos: number,
  folder = 'Trip',
) {
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    `${String(photos)} photos from ${folder}`,
    { timeout: 30_000 },
  )
}
