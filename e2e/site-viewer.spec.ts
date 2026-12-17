import { expect, test } from './fixtures/coverage'
import {
  openReader,
  readerAt,
  readerDecoded,
  shelfWithPerf,
} from './fixtures/shelfPerf'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  clearPerfScenario,
  collectFrameStatsArtifact,
} from './perf/perfFixture'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf. The old viewer's tests went with the page they drove;
// the shelf reader's own are `polka-site-reader.spec.ts`. Its frame-budget gate stays here.

test.describe('frame-budget gates', () => {
  test('stepping through every view of the site reader stays within frame-budget gates', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    // the site's reader is the shelf's; the book in hand opens and → turns through every view
    await shelfWithPerf(page)
    const views = await openReader(page)
    expect(views).toBeGreaterThan(5)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)
    await page.evaluate(browserBeginLoafScenarioWindow)

    for (let view = 1; view < views; view += 1) {
      await page.keyboard.press('ArrowRight')
      await readerAt(page, view)
      await readerDecoded(page)
    }

    await page.evaluate(browserAssertNoLoaf, 0)
    await collectFrameStatsArtifact(page, testInfo)
  })
})
