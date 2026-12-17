import { expect, test } from './fixtures/coverage'
import {
  front,
  openReader,
  readerAt,
  readerDecoded,
  readerMiddle,
  shelfWithPerf,
} from './fixtures/shelfPerf'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  clearPerfScenario,
  collectFrameStatsArtifact,
} from './perf/perfFixture'

// rd-prod-w8 P49b polka-site-swap: `site.html` is the shelf. The old lightbox's tests went with the page they drove;
// the shelf reader's zoom is `polka-site-reader.spec.ts` R4. Its frame-budget gate stays here.

test.describe('frame-budget gates', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('lightbox zoom and 10 steps stay within frame-budget gates, transform only', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    // the site's lightbox is the shelf reader's zoom; the book in hand opens at its first spread
    await shelfWithPerf(page)
    const views = await openReader(page)
    expect(views).toBeGreaterThan(10)
    await page.keyboard.press('ArrowRight')
    await readerAt(page, 1)
    await readerDecoded(page)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)
    await page.evaluate(() => {
      const w = window as unknown as {
        __lbShifts: number
        __lbStyled: Set<string>
      }
      w.__lbShifts = 0
      w.__lbStyled = new Set()
      new PerformanceObserver((list) => {
        w.__lbShifts += list.getEntries().length
      }).observe({ type: 'layout-shift' })
      const root = document.querySelector('.ps-reader-front .ps-rd-area')
      if (root === null) throw new Error('no reader')
      new MutationObserver((records) => {
        for (const record of records) {
          const el = record.target as HTMLElement
          // a page face redrawn at the zoomed size (its fit, a picture's ground) is one swap, not the motion
          w.__lbStyled.add(
            el.closest('.ps-face-page') === null
              ? (el.className.split(' ')[0] ?? el.tagName)
              : 'page face',
          )
        }
      }).observe(root, {
        attributes: true,
        attributeFilter: ['style'],
        subtree: true,
      })
    })
    await page.evaluate(browserBeginLoafScenarioWindow)

    const mid = await readerMiddle(page)
    await page.mouse.move(mid.x, mid.y)
    await page.keyboard.down('Control')
    for (let i = 0; i < 6; i += 1) await page.mouse.wheel(0, -30)
    await page.keyboard.up('Control')
    await expect(front(page)).toHaveClass(/\bis-zoomed\b/)
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    await page.mouse.move(mid.x - 120, mid.y - 70, { steps: 8 })
    await page.mouse.up()
    // Outside the page faces only the zoom layer's style changes, and in it only its transform.
    const styled = await page.evaluate(() => [
      ...(window as unknown as { __lbStyled: Set<string> }).__lbStyled,
    ])
    expect(styled.filter((s) => s !== 'page face')).toStrictEqual(['ps-zoomed'])
    const layerStyle = await front(page)
      .locator('.ps-zoomed')
      .evaluate((el: HTMLElement) => [...el.style])
    expect(layerStyle.filter((p) => !p.startsWith('transform'))).toStrictEqual(
      [],
    )
    // Zoom and pan shift nothing.
    expect(
      await page.evaluate(
        () => (window as unknown as { __lbShifts: number }).__lbShifts,
      ),
    ).toBe(0)
    await page.keyboard.press('0')
    await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)

    for (let view = 2; view < 12; view += 1) {
      await page.keyboard.press('ArrowRight')
      await readerAt(page, view)
      await readerDecoded(page)
    }

    await page.evaluate(browserAssertNoLoaf, 0)
    await collectFrameStatsArtifact(page, testInfo)
  })
})
