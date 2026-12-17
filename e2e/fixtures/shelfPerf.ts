import type { Locator, Page } from '@playwright/test'
import { expect } from './coverage'
import { restingAll } from './restingBoxes'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf. The site's frame-budget gates open the sample site with
// `?perf=1` (`src/perf/sitePerf.ts` loads the hooks), wait for the shelf at rest and the reader's pictures decoded.

const ARRIVED = { frames: 12, quietMs: 600, capMs: 8000 }

export const site = (page: Page): Locator => page.locator('.pk-site').first()
export const front = (page: Page): Locator =>
  site(page).locator('.ps-reader-front')

/** `site.html?perf=1` (the sample site): the hooks loaded, the shelf ready and its books at rest. */
export async function shelfWithPerf(page: Page): Promise<void> {
  await shelfAt(page, '/site.html?perf=1')
  await page.waitForFunction(() => window.__photobooksPerf !== undefined)
}

/** The shelf at `url` ready, its books at rest, the keys on it. */
export async function shelfAt(page: Page, url = '/site.html'): Promise<void> {
  await page.goto(url)
  const app = site(page).locator('.ps-app')
  await expect(app).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  await restingAll([site(page).locator('.ps-b3d')], ARRIVED)
  await app.focus()
}

/** Every picture of the reader loaded and decoded. */
export async function readerDecoded(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const imgs = [
          ...document.querySelectorAll<HTMLImageElement>(
            '.ps-reader-front img',
          ),
        ]
        if (!imgs.every((img) => img.complete)) return false
        await Promise.all(imgs.map((img) => img.decode().catch(() => null)))
        return true
      }),
    )
    .toBe(true)
}

/** The reader rests at view `v`: its tab is on, no leaf in the air. */
export async function readerAt(page: Page, v: number): Promise<void> {
  await expect(front(page).locator('.ps-rd-tab.on')).toHaveAttribute(
    'data-v',
    String(v),
  )
  await expect(front(page).locator('.ps-rd-leaf')).toBeHidden()
}

/** The middle of the reader's area (where the book is pressed and the wheel turned), in window px. */
export async function readerMiddle(
  page: Page,
): Promise<{ x: number; y: number }> {
  const box = await front(page).locator('.ps-rd-area').boundingBox()
  if (box === null) throw new Error('no reader area')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Enter on the book in hand: the reader open at its title, decoded; returns its number of views. */
export async function openReader(page: Page): Promise<number> {
  await page.keyboard.press('Enter')
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(front(page).locator('.ps-rd-num')).toHaveText('Title')
  await readerAt(page, 0)
  await readerDecoded(page)
  return front(page).locator('.ps-rd-tab').count()
}
