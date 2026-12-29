import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  chooseFolder,
  entries,
  settledWith,
  smoothJpeg,
  stageBook,
  STRIP,
  trayTiles,
} from './fixtures/polkaPhotoPipeline'
import { pixelsAt } from './fixtures/paintProbe'

// thumb-urls-on-demand: a thumb's object URL is made when a drawn tile reads it and freed once no tile holds it.
// Scrolled there and back through 1,000 photos, every tile the strip stops on gets its picture (none stays empty),
// and the live URLs stay near the drawn tiles, not the folder.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 1000

/** The ids of the tiles in the strip's view now. */
const inView = (page: Page) =>
  page.locator(STRIP).evaluate((port) => {
    const view = port.getBoundingClientRect()
    return [...port.querySelectorAll('[data-photo]')]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        return b.right > view.left && b.left < view.right
      })
      .map((el) => el.getAttribute('data-photo') ?? '')
  })

/** The strip scrolled to `to` (a share of its scroll range, 0..1) in big steps, one a frame. */
const scrollTo = (page: Page, to: number) =>
  page.locator(STRIP).evaluate(
    (strip, share) =>
      new Promise<void>((done) => {
        const target = Math.round(
          (strip.scrollWidth - strip.clientWidth) * share,
        )
        const step = () => {
          const left = strip.scrollLeft
          const next =
            left < target
              ? Math.min(target, left + 4000)
              : Math.max(target, left - 4000)
          strip.scrollLeft = next
          if (Math.abs(strip.scrollLeft - target) <= 1) done()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    to,
  )

/**
 * Tiles in the view whose picture is not painted. Right after a jump the virtualizer may not have drawn the rows
 * for the new scroll position yet (it redraws on the scroll event, a frame or more later): the view is then
 * (nearly) empty of tiles, and that reads as "not settled", never as "no empty tile".
 */
async function emptyInView(page: Page): Promise<string[] | 'rows not drawn'> {
  const shown = new Set(await inView(page))
  if (shown.size <= 3) return 'rows not drawn'
  return (await trayTiles(page))
    .filter((t) => shown.has(t.id) && !t.painted)
    .map((t) => t.id)
}

const liveUrls = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksThumbs
    if (!api) throw new Error('window.__photobooksThumbs is not available')
    return api.getThumbCacheStatsForTests().urls
  })

test('scrolled there and back through 1,000 photos, no tile stays empty and the live URLs stay near the drawn tiles', async ({
  page,
}) => {
  test.setTimeout(420_000)
  await stageBook(
    page,
    [smoothJpeg(2400, 1600)],
    entries(COUNT, 'photo', 'jpg'),
  )
  await chooseFolder(page)
  await settledWith(page, COUNT, 240_000)
  // there: stops on the way to the end; back: stops on the way to the start
  for (const stop of [0.25, 0.5, 0.75, 1, 0.6, 0.3, 0]) {
    await scrollTo(page, stop)
    await expect.poll(() => emptyInView(page), { timeout: 60_000 }).toEqual([])
  }
  // paint, not only the DOM: the first tile shows the picture's left-to-right gradient, not a flat tone
  const first = page.locator(`${STRIP} [data-photo]`).first()
  const { width, height } = (await first.boundingBox()) ?? {
    width: 0,
    height: 0,
  }
  expect(width).toBeGreaterThan(0)
  const [left, right] = await pixelsAt(first, [
    { x: width * 0.2, y: height / 2 },
    { x: width * 0.8, y: height / 2 },
  ])
  expect(Math.abs((right?.[0] ?? 0) - (left?.[0] ?? 0))).toBeGreaterThan(40)
  // the tiles left behind free their URLs (a sweep a second): far fewer than the folder's photos stay
  const drawn = await page.locator(`${STRIP} [data-photo]`).count()
  await expect
    .poll(() => liveUrls(page), { timeout: 10_000 })
    .toBeLessThanOrEqual(drawn + 20)
  expect(drawn).toBeLessThan(COUNT / 4)
})
