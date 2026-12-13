import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The making's pace in the new kit (Round 93 M281, hand-off C6): in `#/demo` a photo of the 91 is read every 33 ms
// (clamp(25, 3000 / photos, 200)), so the whole making, from `Choose a photo folder…` to the bar awake, takes about
// 8 s (it took 24.3 s); `Skip` still ends it at once.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const bar = (page: Page) => page.locator('header.pk-topbar')
const skip = (page: Page) => bar(page).getByRole('button', { name: 'Skip' })

/** `#/demo` from its start: the library chosen, then the photo folder; the making begins. */
async function startMaking(page: Page) {
  await page.goto(`${NEXT}#/demo`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toBeVisible()
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  const choose = page.getByRole('button', { name: 'Choose a photo folder…' })
  await expect(choose).toBeFocused()
  const at = await page.evaluate(() => {
    // each phase of the making as it starts (for the message when the making is slow)
    const w = window as unknown as { phases: string[] }
    w.phases = []
    let last = ''
    new MutationObserver(() => {
      const p =
        document.querySelector('.pk-making')?.getAttribute('data-phase') ??
        'none'
      if (p !== last)
        w.phases.push(`${p}@${String(Math.round(performance.now()))}`)
      last = p
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-phase'],
    })
    return performance.now()
  })
  await choose.click()
  await expect(skip(page)).toBeVisible()
  await expect(page.locator('.pk-making')).toBeVisible()
  return at
}

/** The bar awake: no `Skip`, `Preview` and `Finish` on, the making gone. */
async function expectAwake(page: Page, timeout: number) {
  await expect(skip(page)).toHaveCount(0, { timeout })
  await expect(page.locator('.pk-making')).toHaveCount(0)
  await expect(bar(page).getByRole('button', { name: 'Preview' })).toBeEnabled()
  await expect(bar(page).getByRole('button', { name: 'Finish' })).toBeEnabled()
}

test.describe('kit-next making pace (M281)', () => {
  test('the demo makes the book from its folder in ≤ 10 s, the bar awake', async ({
    page,
  }) => {
    const at = await startMaking(page)
    await expectAwake(page, 20_000)
    const phases = await page.evaluate(
      () => (window as unknown as { phases: string[] }).phases,
    )
    // timed in the page: the commit that ends the making wakes the bar (`Skip` leaves with the sheet)
    const end = phases.at(-1) ?? ''
    expect(end, phases.join(' ')).toMatch(/^none@\d+$/)
    const took = Number(end.slice('none@'.length)) - at
    // no still from the first photo: 91 × 33 ms read + the last landing 420 ms + the sort 900 ms + into the book
    // 3570 ms ≈ 8 s
    expect(
      took,
      `from ${String(Math.round(at))}: ${phases.join(' ')}`,
    ).toBeLessThanOrEqual(10_000)
    expect(took).toBeGreaterThan(3_000)
  })

  test('Skip still ends the making at once', async ({ page }) => {
    await startMaking(page)
    await skip(page).click()
    await expectAwake(page, 1_000)
  })
})
