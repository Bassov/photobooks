import { expect, test } from './fixtures/coverage'
import { site as shelfSite, shelfWithPerf } from './fixtures/shelfPerf'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  clearPerfScenario,
  collectFrameStatsArtifact,
} from './perf/perfFixture'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf. The old site home's (bookcase) and room's tests went
// with the page they drove; the shelf's own are `polka-site-shelf.spec.ts`. Its frame-budget gate stays here.

test.describe('frame-budget gates', () => {
  test('hovering along the shelf of the site home stays within frame-budget gates', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    // the site home is the shelf; the hover runs along its books
    await shelfWithPerf(page)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)
    await page.evaluate(browserBeginLoafScenarioWindow)

    for (const book of await shelfSite(page).locator('.ps-b3d').all()) {
      const b = await book.boundingBox()
      expect(b).not.toBeNull()
      await page.mouse.move(
        (b?.x ?? 0) + (b?.width ?? 0) / 2,
        (b?.y ?? 0) + (b?.height ?? 0) / 2,
        { steps: 12 },
      )
    }
    await page.mouse.move(8, 8, { steps: 12 })

    await page.evaluate(browserAssertNoLoaf, 0)
    const deltas = await page.evaluate(() =>
      [...(window.__photobooksPerf?.getFramePacingStats().deltasMs ?? [])].sort(
        (a, b) => a - b,
      ),
    )
    expect(deltas.length).toBeGreaterThan(10)
    // ≥ 58 fps median
    expect(deltas[Math.floor(deltas.length / 2)]).toBeLessThanOrEqual(1000 / 58)
    await collectFrameStatsArtifact(page, testInfo)
  })
})
