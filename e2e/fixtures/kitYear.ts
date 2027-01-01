import type { Page } from '@playwright/test'

/**
 * The year of the kit's sample shelf and book (`uikit/src/shelf/demo/books.ts`, `designed.ts`: `year: 2026`). The
 * product prints the year a book is published or previewed in from `Date.now()` (`siteBookFacts`, via
 * `startExportSite` and `PreviewOpen`), so a spec that holds the product's shelf or Preview beside the kit's, or
 * beside a stored picture taken in that year, would turn red on every 1 January.
 */
export const KIT_YEAR = 2026

/**
 * Sets the page's `Date` to midsummer of {@link KIT_YEAR} (timers keep running as they are), before the first
 * `goto`: the product then prints the kit's year whatever the wall clock says.
 */
export async function atKitYear(page: Page): Promise<void> {
  await page.clock.setSystemTime(new Date(Date.UTC(KIT_YEAR, 6, 1, 12)))
}
