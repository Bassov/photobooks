import type { Page } from '@playwright/test'
import { openProduct } from './fixtures/polkaBookSettings'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §7 P11c, Must B6: a 120-page book (61 spreads) in the new editor's whole book, Arrange.
// While the list is scrolled top to bottom in 3 s, no frame is longer than 16.7 ms for more than 5 % of frames and
// none is over 50 ms; papers are drawn only for the rows in view and at most 3 rows outside it (`planWindow`: one
// above, one below), read every few frames on the way.

test.use({ viewport: { width: 1440, height: 900 } })

const plan = (page: Page) => page.locator('section.pk-flatplan')
const spreads = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

interface Run {
  frames: number[]
  /** Per sample: the rows that draw papers outside the scrollport, and in it. */
  outside: number[]
  inside: number[]
}

test.describe('polka whole book: 120 pages (B6)', () => {
  test('scrolled top to bottom in 3 s within the frame budget, papers drawn only near the view', async ({
    page,
  }) => {
    await openProduct(page, { widthMm: 280, heightMm: 210, pages: 120 })
    await expect(plan(page)).toBeVisible()
    await expect(spreads(page)).toHaveCount(61)
    await expect(spreads(page).locator('.po-paper').first()).toBeVisible()
    // warm-up, then top to bottom in 3 s, each frame timed
    await plan(page).evaluate((el) => {
      el.scrollTop = 200
      el.scrollTop = 0
    })
    const run = await plan(page).evaluate(
      (el) =>
        new Promise<Run>((resolve) => {
          const out: Run = { frames: [], outside: [], inside: [] }
          /** The rows (by their top) that draw papers, outside and inside the scrollport. */
          const rows = () => {
            const view = el.getBoundingClientRect()
            const outside = new Set<number>()
            const inside = new Set<number>()
            for (const p of el.querySelectorAll('.pk-fp-cell .po-paper')) {
              const r = p.closest('.pk-fp-cell')?.getBoundingClientRect()
              if (!r) continue
              const away = r.bottom <= view.top || r.top >= view.bottom
              if (away) outside.add(Math.round(r.top))
              else inside.add(Math.round(r.top))
            }
            out.outside.push(outside.size)
            out.inside.push(inside.size)
          }
          const end = el.scrollHeight - el.clientHeight
          const t0 = performance.now()
          let last = t0
          let n = 0
          const step = (now: number) => {
            out.frames.push(now - last)
            last = now
            n += 1
            if (n % 10 === 0) rows()
            const k = Math.min(1, (now - t0) / 3000)
            el.scrollTop = end * k
            if (k < 1) requestAnimationFrame(step)
            else {
              out.frames = out.frames.slice(1)
              resolve(out)
            }
          }
          requestAnimationFrame(step)
        }),
    )
    const long = run.frames.filter((f) => f > 16.7 + 1).length
    expect(
      long / run.frames.length,
      `long frames ${String(long)} of ${String(run.frames.length)}`,
    ).toBeLessThanOrEqual(0.05)
    expect(Math.max(...run.frames)).toBeLessThanOrEqual(50)
    expect(run.outside.length).toBeGreaterThan(5)
    expect(Math.max(...run.outside)).toBeLessThanOrEqual(3)
    expect(Math.min(...run.inside)).toBeGreaterThan(0)
    // at the bottom the last rows draw: the book is not left blank
    await expect
      .poll(() => spreads(page).last().locator('.po-paper').count())
      .toBe(1)
    const drawn = await spreads(page).locator('.po-paper').count()
    expect(drawn).toBeLessThan(61)
  })
})
