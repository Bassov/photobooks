import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { pixelsAt } from './fixtures/paintProbe'
import { resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// The new kit's spread carried by its label row in the whole book (redesign stage rd-book, item B7): Designer spec
// `rd-book` 3 (FlatplanCell lifted: `--shadow-lifted`, scale 1.03, −0.6°; source: paper 32 %, no shadow; InsertLine),
// 4.3 (the gap line: between two spreads, before the first and after the last, never beside the cover or the
// endpapers' outer sides; 4 px before a press carries; Esc or a drop on nothing goes back in 240 ms), 6 (B7) and the
// hand-off 4.7 *Carried* (the line of 4.3 with no word). Designer decision here (D10.11): no line beside the spread's
// own place, the drop is one step with an `Undo` toast. Scenario WB06 on `#/full/spread-list-panel` and the real
// pointer on WB01; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const SLUG = 'spread-list-panel'
const YELLOW = 'rgb(255, 212, 0)'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'

test.use({ viewport: { width: 1440, height: 900 } })

// the whole book at 1440 × 900 (spec 4.11): columns at 19 + 284 k, rows at 80 + 143.75 k (the sample book's twelve
// rows scroll: 24 above); paper 266 × 99.75, label row 24 under it
const COL = (k: number) => 19 + 284 * k
const ROW = (k: number) => 80 + 143.75 * k
const PAPER_H = 99.75
/** The middle of a row's label row, and the middle of the 18 px gap after column `k`. */
const LABEL_Y = (row: number) => ROW(row) + PAPER_H + 12
const GAP_X = (k: number) => COL(k) + 266 + 9

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(spreads(page).first()).toBeVisible()
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const cell = (page: Page, pages: string) =>
  grid(page)
    .locator('.pk-fp-cell')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
const hand = (page: Page) => page.locator('.pk-spreadhand')
const line = (page: Page) => page.locator('.pk-insline')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })

/** The spreads' looks in reading order (layout and photos, not page numbers), to follow a spread to its new place. */
const looks = (page: Page) =>
  spreads(page).evaluateAll((els) =>
    els.map((el) =>
      [
        el.querySelector('.pk-spread')?.getAttribute('data-layout') ?? '',
        ...[...el.querySelectorAll('img')].map((i) => i.getAttribute('src')),
      ].join(' '),
    ),
  )

const moved = (list: string[], from: number, to: number) => {
  const out = [...list]
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x ?? '')
  return out
}

/** The hand's paper as it stands untransformed (its `left` / `top` in the wrap), and its transform. */
const handBox = (page: Page) =>
  hand(page).evaluate((el) => {
    const w =
      el.closest('.pk-fp-wrap')?.getBoundingClientRect() ?? new DOMRect()
    const s = getComputedStyle(el)
    return {
      x: w.left + parseFloat(s.left),
      y: w.top + parseFloat(s.top),
      width: parseFloat(s.width),
      height: parseFloat(s.height),
      transform: s.transform,
    }
  })

/** The opacity a layer is painted at, from its pixels at full strength (`p`) and faint (`q`) over the same ground:
 *  the least-squares slope of q on p over every colour channel (q = k · p + (1 − k) · ground). */
function opacityOf(p: number[][], q: number[][]) {
  const xs = p.flatMap((v) => v.slice(0, 3))
  const ys = q.flatMap((v) => v.slice(0, 3))
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const [mx, my] = [mean(xs), mean(ys)]
  const cov = xs.reduce((s, x, i) => s + (x - mx) * ((ys[i] ?? 0) - my), 0)
  const vx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  return cov / vx
}

/** A box in window px, at rest. */
const boxOf = (loc: Locator) => resting(loc)

/** What paints topmost at a window point (pointer-events forced on, so a no-pointer layer counts). */
const topClassAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const st = document.head.appendChild(document.createElement('style'))
      st.textContent = '* { pointer-events: auto !important }'
      const hit = document.elementFromPoint(px, py)
      st.remove()
      return hit?.closest('.pk-spreadhand')
        ? 'hand'
        : (hit?.closest('.pk-fp-cell')?.getAttribute('aria-label') ?? '')
    },
    [x, y] as const,
  )

/** The sample book's last row (109–110, the back endpaper, the back cover: row 12) lies past the window: the real
 *  wheel scrolls the whole book to its end, and the row's paper top is read back (the hand stays in the hand). */
async function toLastRow(page: Page) {
  await page.mouse.wheel(0, 4000)
  const last = cell(page, '109–110')
  await expect(last).toBeInViewport({ ratio: 1 })
  await animationsSettled(page.locator('.pk-fp-grid'))
  return (await resting(last)).y
}

/** The pointer goes to a window point in two steps (so a held hand follows it). */
async function to(page: Page, x: number, y: number) {
  await page.mouse.move(x - 2, y - 2)
  await page.mouse.move(x, y)
}

test.describe('spread-list-panel: a spread carried (WB06)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the lifted paper: 266 × 99.75 at the label grip, 1.03 turned −0.6° on the lifted shadow, painted over the cells', async ({
    page,
  }) => {
    await open(page, 'Spread carried')
    await expect(hand(page)).toHaveCount(1)
    await animationsSettled(hand(page))
    const b = await handBox(page)
    // held over the gap after 7–8 (row 2, column 0), the pointer on the label row's middle, 20 px into the label
    near(b.x, GAP_X(0) - 20, 'hand x')
    near(b.y, ROW(1), 'hand y')
    near(b.width, 266, 'hand width')
    near(b.height, PAPER_H, 'hand height')
    const m = /matrix\(([^)]+)\)/.exec(b.transform)?.[1]?.split(',').map(Number)
    const t = (-0.6 * Math.PI) / 180
    const want = [
      1.03 * Math.cos(t),
      1.03 * Math.sin(t),
      -1.03 * Math.sin(t),
      1.03 * Math.cos(t),
      0,
      0,
    ]
    expect(m).toHaveLength(6)
    m?.forEach((v, i) => {
      expect(Math.abs(v - (want[i] ?? 0)), `matrix ${String(i)}`).toBeLessThan(
        1e-4,
      )
    })
    expect(await css(hand(page), 'box-shadow')).toBe(LIFTED)
    expect(await css(hand(page), 'border-radius')).toBe('2px')
    await expect(hand(page)).toHaveAttribute('aria-hidden', 'true')
    // it paints over the cells: the hand at its centre (over 9–10, aside) and over 7–8's paper
    expect(await topClassAt(page, b.x + 133, b.y + 50)).toBe('hand')
    expect(await topClassAt(page, b.x + 10, b.y + 50)).toBe('hand')
    // its shadow darkens the label row under it (against the book at rest)
    const probe = { x: b.x + 226, y: b.y + PAPER_H + 6 }
    const table = page.locator('.pk-flatplan')
    const tb = await boxOf(table)
    const at = [{ x: probe.x - tb.x, y: probe.y - tb.y }]
    const [held] = await pixelsAt(table, at)
    await page.keyboard.press('Escape')
    await expect(hand(page)).toHaveCount(0)
    const [rest] = await pixelsAt(table, at)
    const sum = (p: number[] | undefined) =>
      (p ?? []).slice(0, 3).reduce((a, v) => a + v, 0)
    expect(
      sum(rest) - sum(held),
      `shadow ${String(held)} vs ${String(rest)}`,
    ).toBeGreaterThan(12)
  })

  test('its own place stays at 32 % with no shadow, by paint; the label row stays (notes, count box)', async ({
    page,
  }) => {
    await open(page, 'Book')
    const own = cell(page, '19–20')
    const paper = own.locator('.pk-fp-paper')
    const table = page.locator('.pk-flatplan')
    const tb = await boxOf(table)
    // two lines across 19–20's paper (row 3, column 1): its photos and white, at rest and in the hand
    const pts = [30, 70].flatMap((y) =>
      Array.from({ length: 64 }, (_, i) => ({
        x: COL(1) + 5 + i * 4 - tb.x,
        y: ROW(2) + y - tb.y,
      })),
    )
    const before = await pixelsAt(table, pts)
    await open(page, 'Spread carried')
    await expect(hand(page)).toHaveCount(1)
    await expect(own).toHaveAttribute('data-source')
    await animationsSettled(paper)
    expect(await css(paper, 'opacity')).toBe('0.32')
    expect(await css(paper, 'box-shadow')).toBe('none')
    const after = await pixelsAt(table, pts)
    // painted at 32 % over the table: the faint paint follows the paint at rest by 0.32 (the table's ground cancels)
    const k = opacityOf(before, after)
    expect(
      Math.abs(k - 0.32),
      `paint opacity ${String(k)}`,
    ).toBeLessThanOrEqual(0.02)
    // the label row is rd-cover-3's: the numbers, the count's box, no right end while carried
    await expect(own.locator('.pk-fp-notes')).toHaveText('19–20')
    await expect(own.locator('.pk-fp-quiet')).toHaveCount(1)
    await expect(page.locator('.pk-fp-end:visible')).toHaveCount(0)
  })

  test('the line with no word: 3 × 99.75 in the gap after 7–8, yellow over the hand; 7–8 and 9–10 step 5 px aside', async ({
    page,
  }) => {
    await open(page, 'Spread carried')
    const l = line(page)
    await expect(l).toHaveCount(1)
    await expect(l.locator('.pk-dropword')).toHaveCount(0)
    await expect(l).toHaveText('')
    await animationsSettled(page.locator('.pk-fp-grid'))
    const lb = await resting(l)
    near(lb.x, COL(0) + 266 + 7.5, 'line x')
    near(lb.y, ROW(1), 'line top')
    near(lb.width, 3, 'line width')
    near(lb.height, PAPER_H, 'line height')
    expect(await css(l, 'background-color')).toBe(YELLOW)
    expect(await css(l, 'border-radius')).toBe('1.5px')
    expect(await css(l, 'box-shadow')).toBe(
      'rgba(18, 19, 17, 0.12) 0px 0px 0px 1px',
    )
    // painted over the paper in the hand
    const [mid] = await pixelsAt(l, [{ x: 1.5, y: 50 }])
    expect(mid?.slice(0, 3)).toEqual([255, 212, 0])
    near(
      (await resting(cell(page, '7–8').locator('.pk-fp-half'))).x,
      COL(0) - 5,
      '7–8 aside',
    )
    near(
      (await resting(cell(page, '9–10').locator('.pk-fp-half'))).x,
      COL(1) + 5,
      '9–10 aside',
    )
    near(
      (await resting(cell(page, '11–12').locator('.pk-fp-half'))).x,
      COL(2),
      '11–12 stays',
    )
  })

  test('no line at the forbidden places; a line before the first spread and after the last', async ({
    page,
  }) => {
    await open(page, 'Spread carried')
    await expect(line(page)).toHaveCount(1)
    // between the cover and the front endpaper
    await to(page, GAP_X(0), LABEL_Y(0))
    await expect(line(page)).toHaveCount(0)
    // beside its own place (17–18 | 19–20 | 21–22)
    await to(page, GAP_X(0), LABEL_Y(2))
    await expect(line(page)).toHaveCount(0)
    await to(page, GAP_X(1), LABEL_Y(2))
    await expect(line(page)).toHaveCount(0)
    // over a paper
    await to(page, COL(2) + 133, ROW(1) + 50)
    await expect(line(page)).toHaveCount(0)
    // before the first spread (after the front endpaper)
    await to(page, GAP_X(1), LABEL_Y(0))
    await expect(line(page)).toHaveCount(1)
    near((await resting(line(page))).x, COL(1) + 266 + 7.5, 'first line x')
    // the last row, scrolled into view: 109–110 (column 1), the back endpaper, the back cover
    const top = await toLastRow(page)
    const label = top + PAPER_H + 12
    // between the back endpaper and the back cover
    await to(page, GAP_X(2), label)
    await expect(line(page)).toHaveCount(0)
    // after the last spread (109–110)
    await to(page, GAP_X(1), label)
    await expect(line(page)).toHaveCount(1)
    near((await resting(line(page))).x, COL(1) + 266 + 7.5, 'last line x')
    await expect(line(page).locator('.pk-dropword')).toHaveCount(0)
  })

  test('a click on the line moves 19–20 before 9–10; one Undo puts the order back', async ({
    page,
  }) => {
    await open(page, 'Book')
    const was = await looks(page)
    await open(page, 'Spread carried')
    await expect(hand(page)).toHaveCount(1)
    expect(await looks(page)).toEqual(was)
    await to(page, GAP_X(0), LABEL_Y(1))
    await expect(line(page)).toHaveCount(1)
    await page.mouse.down()
    await page.mouse.up()
    await expect(hand(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    await expect.poll(() => looks(page)).toEqual(moved(was, 9, 4))
    await expect(spreads(page)).toHaveCount(55)
    await expect(grid(page).locator('[data-source]')).toHaveCount(0)
    const t = toast(page, 'Pages 19–20 moved before 9–10')
    await expect(t).toBeVisible()
    await expect(page.locator('.pk-toast')).toHaveCount(1)
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => looks(page)).toEqual(was)
  })

  test('Esc: the paper goes back to its own place in 240 ms and nothing changes', async ({
    page,
  }) => {
    await open(page, 'Spread carried')
    await expect(hand(page)).toHaveCount(1)
    const was = await looks(page)
    // the way back is read in the page the moment `data-back` lands: the whole book's 59 cells load their pictures
    // meanwhile, and a poll from here can come after the 240 ms are over
    // the observer is installed (first evaluate returns) before Escape; the second evaluate awaits its promise
    await page.evaluate(() => {
      const w = window as unknown as { __back?: Promise<number[]> }
      w.__back = new Promise<number[]>((done) => {
        const read = () => {
          const el = document.querySelector('.pk-spreadhand[data-back]')
          if (!el) return false
          done(
            el
              .getAnimations()
              .map((a) => Number(a.effect?.getTiming().duration)),
          )
          return true
        }
        if (read()) return
        const mo = new MutationObserver(() => {
          if (read()) mo.disconnect()
        })
        mo.observe(document.body, {
          attributes: true,
          attributeFilter: ['data-back'],
          childList: true,
          subtree: true,
        })
      })
    })
    await page.keyboard.press('Escape')
    const timing = await page.evaluate(
      () => (window as unknown as { __back: Promise<number[]> }).__back,
    )
    expect(timing).toContain(240)
    await expect(line(page)).toHaveCount(0)
    await expect(hand(page)).toHaveCount(0)
    await expect(grid(page).locator('[data-source]')).toHaveCount(0)
    expect(await looks(page)).toEqual(was)
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })
})

test.describe('spread-list-panel: carried by the real pointer (WB01)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a press on the label row carries after 4 px; a drop after the last spread moves it to the end', async ({
    page,
  }) => {
    await open(page, 'Book')
    const was = await looks(page)
    const label = cell(page, '3–4').locator('.pk-fp-label')
    expect(await css(label, 'cursor')).toBe('grab')
    // 3–4: row 1, column 3; taken at its page numbers
    const x0 = COL(3) + 10
    const y0 = LABEL_Y(0)
    await page.mouse.move(x0, y0)
    // the pointer on the label row hovers the cell: its paper lifts 4 px in 240 ms. The press lands after the lift,
    // so the hand's place below is the paper's at rest, not the hover's (a press inside the lift left it 0–4 px high)
    const paper = cell(page, '3–4').locator('.pk-fp-paper')
    await animationsSettled(paper)
    expect(await css(paper, 'transform')).toBe('matrix(1, 0, 0, 1, 0, -4)')
    await page.mouse.down()
    await page.mouse.move(x0 + 3, y0)
    await expect(hand(page)).toHaveCount(0)
    await page.mouse.move(x0 + 12, y0 + 6)
    await expect(hand(page)).toHaveCount(1)
    await expect(cell(page, '3–4')).toHaveAttribute('data-source')
    // the paper keeps where it was taken
    const b = await handBox(page)
    near(b.x, COL(3) + 12, 'hand x')
    near(b.y, ROW(0) + 6, 'hand y')
    // the last spread (109–110) is on the twelfth row: the wheel brings it in while the hand is held
    const top = await toLastRow(page)
    await page.mouse.move(GAP_X(1), top + PAPER_H + 12, { steps: 8 })
    await expect(line(page)).toHaveCount(1)
    await page.mouse.up()
    await expect(hand(page)).toHaveCount(0)
    await expect.poll(() => looks(page)).toEqual(moved(was, 1, 54))
    await expect(toast(page, 'Pages 3–4 moved after 109–110')).toBeVisible()
  })

  test('a drop on a paper goes back and changes nothing; a press on Shuffle stays a click', async ({
    page,
  }) => {
    await open(page, 'Book')
    const was = await looks(page)
    const x0 = COL(3) + 10
    const y0 = LABEL_Y(0)
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    await page.mouse.move(COL(1) + 133, ROW(1) + 50, { steps: 6 })
    await expect(hand(page)).toHaveCount(1)
    await expect(line(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(hand(page)).toHaveAttribute('data-back', '')
    await expect(hand(page)).toHaveCount(0)
    expect(await looks(page)).toEqual(was)
    // a click on the label row without moving is no carry
    await page.mouse.click(x0, y0)
    await expect(hand(page)).toHaveCount(0)
    // Shuffle on the row's right end
    const c = cell(page, '3–4')
    await c.hover()
    const shuffle = c.getByRole('button', { name: 'Shuffle pages 3–4' })
    await expect(shuffle).toBeVisible()
    await shuffle.click()
    await expect(hand(page)).toHaveCount(0)
    const now = await looks(page)
    expect(now[1]).not.toEqual(was[1])
    expect(now.filter((_, i) => i !== 1)).toEqual(was.filter((_, i) => i !== 1))
  })
})
