import { expect, type Locator } from '@playwright/test'

/**
 * The tray's strip draws only the tiles near its view (perf-thumb-warm-slice): it counts every photo in its
 * `aria-rowcount`, not in its drawn rows.
 */
export async function expectStripCount(
  strip: Locator,
  count: number,
  timeout = 5000,
): Promise<void> {
  await expect(strip).toHaveAttribute('aria-rowcount', String(count), {
    timeout,
  })
}

/**
 * The tile of `photo`, drawn: the strip is scrolled one view at a time from its start until the tile is drawn,
 * then the tile is scrolled into view.
 */
export async function drawnTile(
  strip: Locator,
  photo: string,
): Promise<Locator> {
  const tile = strip.locator(`[data-photo="${photo}"]`)
  const views = await strip.evaluate((el) =>
    Math.ceil(el.scrollWidth / Math.max(1, el.clientWidth)),
  )
  for (let i = 0; i <= views && (await tile.count()) === 0; i += 1) {
    await strip.evaluate(
      (el, at) =>
        new Promise<void>((resolve) => {
          el.scrollLeft = at * el.clientWidth
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve()
            })
          })
        }),
      i,
    )
  }
  await tile.scrollIntoViewIfNeeded()
  return tile
}
