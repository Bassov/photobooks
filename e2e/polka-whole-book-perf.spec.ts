import type { Page } from '@playwright/test'
import { openProduct } from './fixtures/polkaBookSettings'
import { expect, test } from './fixtures/coverage'
import { measureFrames } from './perf/frames'

// Designer Spec rd-prod-w2 §7 P11c, Must B6: a 120-page book (61 spreads) in the new editor's whole book, Arrange.
// While the list is scrolled top to bottom in 3 s, no frame is longer than 16.7 ms for more than 5 % of frames and
// none is over 50 ms; papers are drawn only for the rows in view and at most 3 rows outside it (`planWindow`: one
// above, one below), read every few frames on the way.
//
// Two lanes. The papers drawn near the view are functional (any build). The frame budget is the perf lane's
// (`frame-budget gates` in the title: no coverage build, 3 runs): there a frame is the main thread's work for it
// — the rAF callbacks, style, layout, paint and commit, from the frame's rAF to the first task after it — and no
// long animation frame may pass 50 ms. The drawn interval (rAF to rAF) is noted, not judged: on CI's GPU-less
// runners it is the software raster of the kit's paper shadows (`--shadow-object`, 50 px blur), which the kit's own
// `Book of 78 pages` scenario misses the same way (P11c PR: traced, raster ~8.5 s per 3 s run on both, main thread
// 0.3–0.5 s).

test.use({ viewport: { width: 1440, height: 900 } })

const plan = (page: Page) => page.locator('section.pk-flatplan')
const spreads = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

/** Per sample: the rows that draw papers outside the scrollport, and in it. */
interface Rows {
  outside: number[]
  inside: number[]
}
type Sampled = Element & { rowsSeen?: Rows }

async function open(page: Page) {
  await openProduct(page, { widthMm: 280, heightMm: 210, pages: 120 })
  await expect(plan(page)).toBeVisible()
  await expect(spreads(page)).toHaveCount(61)
  await expect(spreads(page).locator('.po-paper').first()).toBeVisible()
  // warm-up: the first scroll's own costs are not the run's
  await plan(page).evaluate(
    (el) =>
      new Promise((done) => {
        el.scrollTop = 200
        requestAnimationFrame(() => {
          el.scrollTop = 0
          requestAnimationFrame(done)
        })
      }),
  )
}

/** Top to bottom in 3 s, each frame timed; the rows drawing papers read every 10 frames. */
async function scrollRun(page: Page) {
  const run = await measureFrames(
    page,
    (el: Sampled) => {
      const seen: Rows = { outside: [], inside: [] }
      el.rowsSeen = seen
      const end = el.scrollHeight - el.clientHeight
      let n = 0
      return (since) => {
        n += 1
        if (n % 10 === 0) {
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
          seen.outside.push(outside.size)
          seen.inside.push(inside.size)
        }
        el.scrollTop = end * Math.min(1, since / 3000)
      }
    },
    { count: 'raw', label: 'B6 scroll run', root: plan(page), settleMs: 100 },
  )
  const rows = await plan(page).evaluate(
    (el: Sampled) => el.rowsSeen ?? { outside: [], inside: [] },
  )
  return { ...run, ...rows }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? 0
}

test.describe('polka whole book: 120 pages (B6)', () => {
  test('scrolled top to bottom in 3 s, papers drawn only near the view', async ({
    page,
  }) => {
    await open(page)
    const run = await scrollRun(page)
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

test.describe('polka whole book: a return to a far spread (whole-book-keeps-its-place)', () => {
  test('back from pages 110–111: the first frame stands at that cell, papers drawn in view and near it only', async ({
    page,
  }) => {
    await open(page)
    await spreads(page).nth(55).locator('.pk-fp-paper').click()
    await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
    // each frame of the whole book's return: its scroll, the rows drawing papers out of view and in it
    await page.evaluate(() => {
      const seen: { top: number; outside: number; inside: number }[] = []
      ;(window as unknown as { seenBack: typeof seen }).seenBack = seen
      const tick = () => {
        const el = document.querySelector('section.pk-flatplan')
        if (el) {
          const view = el.getBoundingClientRect()
          const outside = new Set<number>()
          const inside = new Set<number>()
          for (const p of el.querySelectorAll('.pk-fp-cell .po-paper')) {
            const r = p.closest('.pk-fp-cell')?.getBoundingClientRect()
            if (!r) continue
            const away = r.bottom <= view.top || r.top >= view.bottom
            ;(away ? outside : inside).add(Math.round(r.top))
          }
          seen.push({
            top: el.scrollTop,
            outside: outside.size,
            inside: inside.size,
          })
        }
        if (seen.length < 10) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await page.keyboard.press('Escape')
    await expect(spreads(page).nth(55)).toBeFocused()
    const seen = await page.waitForFunction(() => {
      const s = (window as unknown as { seenBack?: unknown[] }).seenBack
      return s && s.length >= 10 ? s : null
    })
    const frames = (await seen.jsonValue()) as {
      top: number
      outside: number
      inside: number
    }[]
    expect(frames[0]?.top).toBeGreaterThan(0)
    expect(new Set(frames.map((f) => f.top)).size).toBe(1)
    expect(Math.min(...frames.map((f) => f.inside))).toBeGreaterThan(0)
    expect(Math.max(...frames.map((f) => f.outside))).toBeLessThanOrEqual(3)
  })
})

test.describe('polka whole book B6 frame-budget gates', () => {
  test('scrolled top to bottom in 3 s: ≤ 5 % of frames over 16.7 ms of main-thread work, none over 50 ms', async ({
    page,
  }) => {
    await open(page)
    const run = await scrollRun(page)
    const long = run.work.filter((w) => w > 16.7).length
    const note =
      `${String(run.work.length)} frames; main-thread work: median ${median(run.work).toFixed(1)} ms, ` +
      `max ${Math.max(...run.work).toFixed(1)} ms, ${String(long)} over 16.7 ms — ${run.note}`
    expect(run.work.length, `the run drew frames — ${note}`).toBeGreaterThan(20)
    expect(long / run.work.length, `long frames — ${note}`).toBeLessThanOrEqual(
      0.05,
    )
    expect(
      run.loafs.filter((l) => l.duration > 50),
      `frames over 50 ms — ${note}`,
    ).toEqual([])
  })
})
