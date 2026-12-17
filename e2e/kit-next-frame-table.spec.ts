import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The table, its camera and the status line in the new kit (redesign stage rd-frame, item R7): spec `rd-frame`
// 3 (Table, ZoomItem, StatusLine), 4.1, 4.8, 5 (A14 Zoom menu, A15 Status line, pan in A03) and its R7 check line.
// Numbers: the Studio's measured mock-ups (`out-measure.txt` 05b, 06b), ≤ 0.5 px; colours exact (computed). The
// table holds the Design place at rest (switch-accept C3): its spread is 1224 × 459 at 100 %, fitted with
// Design's insets 20 / 42 / 94 / 42 (rd-design 3).

const NEXT = '/uikit/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = 'rgb(250, 251, 248)'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
/** Design at 1440 × 900: the table is 1140 × 804 under the 56 bar. */
const TABLE = { x: 0, y: 56, width: 1140, height: 804 }
/** Design's spread at fit: 1056 × 396 at 42, 223 of the window (Studio `05b`). */
const FIT = { x: 42, y: 223, width: 1056, height: 396 }

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const view = (page: Page) => page.locator('.pk-table-view')
const sheet = (page: Page) => page.locator('.pk-design-paper')
const arrangePaper = (page: Page) => page.locator('.pk-ontable-paper')
const spreadBar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const zoomItem = (page: Page) =>
  spreadBar(page).getByRole('button', { name: /^Zoom, / })
const zoomMenu = (page: Page) => page.getByRole('menu', { name: 'Zoom' })
const status = (page: Page) => table(page).getByRole('status')

/** A CSS value as the browser computes it (tokens compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const el = document.createElement('div')
      el.style.setProperty(p, v)
      document.body.append(el)
      const out = getComputedStyle(el).getPropertyValue(p)
      el.remove()
      return out
    },
    [prop, value] as const,
  )
}

async function expectFit(page: Page) {
  await expect(zoomItem(page)).toHaveAccessibleName('Zoom, 86 %')
  await expect(zoomItem(page)).toHaveText('86 %')
  await expectBox(sheet(page), FIT)
}

test('A03 Design: the camera fits the spread at 86 %; Ctrl + wheel zooms at the pointer; Ctrl +, Ctrl −, Ctrl 0', async ({
  page,
}) => {
  await open(page, 'Design')
  await expectBox(table(page), TABLE)
  await expectFit(page)

  // Ctrl + wheel at a point on the sheet: that point stays under the pointer (≤ 1 px)
  const at = { x: 300, y: 300 }
  const before = await box(sheet(page))
  const fx = (at.x - before.x) / before.width
  const fy = (at.y - before.y) / before.height
  await page.mouse.move(at.x, at.y)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -100)
  await page.keyboard.up('Control')
  // one notch is × 1.1: 86.27 % → 95 %
  await expect(zoomItem(page)).toHaveText('95 %')
  const after = await box(sheet(page))
  expect(after.width).toBeCloseTo(before.width * 1.1, 1)
  expect(Math.abs(after.x + fx * after.width - at.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(after.y + fy * after.height - at.y)).toBeLessThanOrEqual(1)

  // Ctrl 0 fits again
  await page.keyboard.press('Control+0')
  await expectFit(page)

  // Ctrl + and Ctrl − step by 1.25 at the table's centre
  const centre = { x: TABLE.x + TABLE.width / 2, y: TABLE.y + TABLE.height / 2 }
  const cx = (centre.x - FIT.x) / FIT.width
  await page.keyboard.press('Control+=')
  await expect(zoomItem(page)).toHaveText('108 %')
  const up = await box(sheet(page))
  expect(up.width).toBeCloseTo(FIT.width * 1.25, 1)
  expect(Math.abs(up.x + cx * up.width - centre.x)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Control+-')
  await expectFit(page)
  await page.keyboard.press('Control+-')
  await expect(zoomItem(page)).toHaveText('69 %')
  // the item reads the per cent, never "Fit"
  await page.keyboard.press('Control+0')
  await expect(zoomItem(page)).not.toContainText('Fit')
})

test('A14 Zoom menu: open at fit, 196 wide, 16 px above the item, right edges in line, Fit ticked; 100 % and back', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Zoom menu')
  await expect(zoomMenu(page)).toBeVisible()
  await expect(zoomItem(page)).toHaveText('86 %')
  const item = await box(zoomItem(page))
  // the Studio's 05b: the item 68 × 32 at y 804, the menu 196 × 68 above it
  await expectBox(zoomItem(page), { y: 804, width: 68, height: 32 })
  await expectBox(zoomMenu(page), {
    x: item.x + item.width - 196,
    y: 804 - 16 - 68,
    width: 196,
    height: 68,
  })
  expect(await css(zoomItem(page), 'background-color')).toBe(TINT_ON)
  expect(await css(zoomMenu(page), 'background-color')).toBe(SURFACE)
  const fit = zoomMenu(page).getByRole('menuitem', { name: /Fit spread/ })
  await expect(fit).toContainText('Ctrl 0')
  await expect(fit.locator('[data-checked]')).toHaveCount(1)
  await expect(zoomMenu(page).getByRole('menuitem')).toHaveText([
    /Fit spread/,
    '100 %',
  ])
  // the open item is painted in --tint-on (a point in its padding, clear of the words)
  // (ink at 10 % over the bar's own paint, read 4 px left of the item)
  const barBox = await box(spreadBar(page))
  const [p, bg = []] = await pixelsAt(spreadBar(page), [
    { x: item.x - barBox.x + 3, y: item.y - barBox.y + 16 },
    { x: item.x - barBox.x - 4, y: item.y - barBox.y + 16 },
  ])
  // (≤ 2 levels: the bar's own paint is not flat under its shadow)
  ;[18, 19, 17].forEach((ink, i) => {
    const want = (bg[i] ?? NaN) * 0.9 + ink * 0.1
    expect(Math.abs((p?.[i] ?? NaN) - want)).toBeLessThanOrEqual(2)
    expect((bg[i] ?? NaN) - (p?.[i] ?? NaN)).toBeGreaterThan(20)
  })

  // 100 %: the spread at its own size, the tick leaves
  await zoomMenu(page).getByRole('menuitem', { name: '100 %' }).click()
  await expect(zoomMenu(page)).toHaveCount(0)
  await expect(zoomItem(page)).toHaveText('100 %')
  await expectBox(sheet(page), { width: 1224, height: 459 })
  expect(await css(zoomItem(page), 'background-color')).not.toBe(TINT_ON)
  await zoomItem(page).click()
  await expect(zoomMenu(page).locator('[data-checked]')).toHaveCount(0)
  await zoomMenu(page)
    .getByRole('menuitem', { name: /Fit spread/ })
    .click()
  await expectFit(page)
  await zoomItem(page).click()
  await expect(zoomMenu(page).locator('[data-checked]')).toHaveCount(1)
})

test('A02 Arrange: no zoom item; the spread stands still as pasteboard-workspace / Spread has it', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expect(zoomItem(page)).toHaveCount(0)
  const b = await box(arrangePaper(page))
  await page.keyboard.press('Control+=')
  await expectBox(arrangePaper(page), { x: b.x, width: b.width })
})

test('pan (A03): Space and H give the hand and its cursor; a drag moves the view only when the spread is larger than the table', async ({
  page,
}) => {
  await open(page, 'Design')
  expect(await css(view(page), 'cursor')).toBe('auto')

  // at fit: the hand, but the view does not move
  await page.mouse.move(500, 400)
  await page.keyboard.down('Space')
  expect(await css(view(page), 'cursor')).toBe('grab')
  await page.mouse.down()
  expect(await css(view(page), 'cursor')).toBe('grabbing')
  await page.mouse.move(600, 450, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Space')
  expect(await css(view(page), 'cursor')).toBe('auto')
  await expectBox(sheet(page), FIT)
  await expect(zoomItem(page)).toHaveText('86 %')

  // zoomed in, 1650 wide on a 1140 table: Space + drag pans across; 618.75 tall fits, so not down
  await page.keyboard.press('Control+=')
  await page.keyboard.press('Control+=')
  await expect(zoomItem(page)).toHaveText('135 %')
  const start = await box(sheet(page))
  await page.keyboard.down('Space')
  await page.mouse.move(500, 400)
  await page.mouse.down()
  await page.mouse.move(460, 380, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Space')
  await expectBox(sheet(page), { x: start.x - 40, y: start.y })

  // H holds the hand until V; clamped: the spread cannot leave the table's left edge
  await page.keyboard.press('h')
  expect(await css(view(page), 'cursor')).toBe('grab')
  await page.mouse.move(300, 400)
  await page.mouse.down()
  await page.mouse.move(1000, 400, { steps: 6 })
  await page.mouse.up()
  await expectBox(sheet(page), { x: 0, y: start.y })
  await page.keyboard.press('v')
  expect(await css(view(page), 'cursor')).toBe('auto')
  // Esc lets the hand go too
  await page.keyboard.press('h')
  expect(await css(view(page), 'cursor')).toBe('grab')
  await page.keyboard.press('Escape')
  expect(await css(view(page), 'cursor')).toBe('auto')
  // without the hand a drag does not pan
  await page.mouse.move(500, 400)
  await page.mouse.down()
  await page.mouse.move(700, 400, { steps: 4 })
  await page.mouse.up()
  await expectBox(sheet(page), { x: 0 })
})

test('A15 Status line: under the rulers at the top centre of the table, the frame look, no button', async ({
  page,
}) => {
  await open(page, 'Status line')
  const line = status(page)
  await expect(line).toHaveText('Vertical guide at 62.6 mm on the left page')
  const b = await box(line)
  // the Studio's 06b: top 90 (34 under the table's top), x centre = the table's centre, 28 tall
  await expectBox(line, { y: 90, height: 28 })
  expect(
    Math.abs(b.x + b.width / 2 - (TABLE.x + TABLE.width / 2)),
  ).toBeLessThanOrEqual(0.5)
  const shadow = await resolved(
    page,
    'box-shadow',
    '0 0 0 1px var(--hair), var(--shadow-contact)',
  )
  expect(
    await line.evaluate((el) => {
      const s = getComputedStyle(el)
      return {
        padding: `${s.paddingLeft} ${s.paddingRight}`,
        radius: s.borderTopLeftRadius,
        bg: s.backgroundColor,
        shadow: s.boxShadow,
        font: `${s.fontSize} ${s.fontWeight}`,
        color: s.color,
        gap: s.columnGap,
        ws: s.whiteSpace,
        pe: s.pointerEvents,
        maxWidth: s.maxWidth,
        live: el.getAttribute('aria-live'),
      }
    }),
  ).toEqual({
    padding: '12px 12px',
    radius: '8px',
    bg: SURFACE,
    shadow,
    font: '12.5px 500',
    color: INK_2,
    gap: '5px',
    ws: 'nowrap',
    pe: 'none',
    maxWidth: 'calc(100% - 32px)',
    live: 'polite',
  })
  expect(await css(line.locator('b'), 'color')).toBe(INK)
  expect(await css(line.locator('b'), 'font-weight')).toBe('600')
  await expect(line.getByRole('button')).toHaveCount(0)
  await expect(line.locator('button, a')).toHaveCount(0)
  // painted: the line's surface in its left padding, on top of the table
  const [p] = await pixelsAt(line, [{ x: 5, y: 14 }])
  expect(p).toEqual([250, 251, 248, 255])

  // Rulers off: the line goes up to 12 under the table's top
  await spreadBar(page).getByRole('button', { name: 'Rulers' }).click()
  await expectBox(line, { y: 68 })
})

/** Records the status line's opacity once per animation frame, and when the pointer is let go. */
async function record(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {
      rec: { t: number; o: number | null }[]
      upAt: number
      recording: boolean
    }
    w.rec = []
    w.upAt = 0
    w.recording = true
    window.addEventListener('pointerup', () => (w.upAt = performance.now()), {
      once: true,
      capture: true,
    })
    const tick = (t: number) => {
      const el = document.querySelector('.pk-table-status')
      w.rec.push({ t, o: el ? Number(getComputedStyle(el).opacity) : null })
      if (w.recording) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

/** Whether a frame since the pointer was let go (or since recording began) read opacity `o` (null: no line). */
async function recorded(page: Page, o: number | null) {
  return page.evaluate((want) => {
    const w = window as unknown as {
      rec: { t: number; o: number | null }[]
      upAt: number
    }
    return w.rec.some((r) => r.t >= w.upAt && r.o === want)
  }, o)
}

async function stop(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as {
      rec: { t: number; o: number | null }[]
      upAt: number
      recording: boolean
    }
    w.recording = false
    return { rec: w.rec, upAt: w.upAt }
  })
}

test('A15 Status line: a drag shows the next sample at once; it leaves over 240 ms after the drag ends, comes in over 120 ms', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Status line')
  const line = status(page)
  // the held line stands (its 120 ms in is over)
  await expect.poll(async () => Number(await css(line, 'opacity'))).toBe(1)
  await line.evaluate((el) => {
    el.setAttribute('data-was-held', '')
  })

  // a drag over the table: the standing line takes the next sample at once, in place (no fade)
  await page.mouse.move(500, 500)
  await page.mouse.down()
  await page.mouse.move(520, 510, { steps: 2 })
  await expect(line).toHaveText(
    'Drop on another photo to swap them, or on the tray to take it out',
  )
  await expect(line).toHaveAttribute('data-was-held', '')
  expect(Number(await css(line, 'opacity'))).toBe(1)

  // let go: it fades out over 240 ms, then leaves the DOM
  await record(page)
  await page.mouse.up()
  await expect(line).toHaveCount(0)
  await expect.poll(() => recorded(page, null)).toBe(true)
  const out = await stop(page)
  const after = out.rec.filter((r) => r.t >= out.upAt)
  const gone = after.find((r) => r.o === null)
  expect(gone, 'the line leaves').toBeDefined()
  const fading = after.filter((r) => r.o !== null && r.o > 0 && r.o < 1)
  expect(fading.length, 'frames while it fades').toBeGreaterThan(3)
  // half way through, about half faded (linear over 240 ms)
  const mid = after.find((r) => r.t - out.upAt >= 120 && r.o !== null)
  expect(mid?.o ?? 0).toBeGreaterThan(0.25)
  expect(mid?.o ?? 1).toBeLessThan(0.75)
  expect((gone?.t ?? 0) - out.upAt).toBeGreaterThanOrEqual(230)
  expect((gone?.t ?? 0) - out.upAt).toBeLessThan(400)

  // the next drag: the next sample comes in over 120 ms
  await record(page)
  await page.mouse.move(500, 500)
  await page.mouse.down()
  await page.mouse.move(520, 510, { steps: 2 })
  await expect(line).toHaveText(
    '3 photos in hand. Drop on a frame, a spread, or between two spreads',
  )
  await expect.poll(() => recorded(page, 1)).toBe(true)
  const inn = await stop(page)
  const shown = inn.rec.filter((r) => r.o !== null)
  const first = shown[0]
  const full = shown.find((r) => r.o === 1)
  expect(first?.o ?? 1).toBeLessThan(0.5)
  expect((full?.t ?? 0) - (first?.t ?? 0)).toBeGreaterThan(60)
  expect((full?.t ?? 1000) - (first?.t ?? 0)).toBeLessThan(220)
  await page.mouse.up()
})

test('the whole book: no camera, no zoom item, no status line', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expect(zoomItem(page)).toHaveCount(0)
  await expect(status(page)).toHaveCount(0)
  const book = table(page).getByRole('region', { name: 'Whole book' })
  const b = await box(book)
  await page.keyboard.press('Control+=')
  await expectBox(book, { x: b.x, width: b.width })
})

for (const [scenario, bottom, under, gap] of [
  // a spread in Design: the one-line tray (40) + 76, so the toast stands 12 above the bar under the spread
  ['Design', 40 + 76, spreadBar, 12],
  // the whole book: the full tray (98) + 26 above it
  [
    'Whole book',
    98 + 26,
    (page: Page) => page.getByRole('region', { name: 'Photos' }),
    26,
  ],
] as const)
  test(`--pk-toast-bottom in ${scenario}: ${String(bottom)} px, the toast painted above it`, async ({
    page,
  }) => {
    await open(page, scenario)
    await page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent('pk-frame-toast', {
          detail: { text: 'Spread duplicated' },
        }),
      ),
    )
    const toast = page.locator('.pk-toast', { hasText: 'Spread duplicated' })
    await expect(toast).toBeVisible()
    const column = page.locator('.pk-toasts')
    expect(await css(column, '--pk-toast-bottom')).toBe(`${String(bottom)}px`)
    const t = await box(toast)
    expect(Math.abs(t.y + t.height - (900 - bottom))).toBeLessThanOrEqual(0.5)
    const below = await box(under(page))
    expect(Math.abs(below.y - (t.y + t.height) - gap)).toBeLessThanOrEqual(0.5)
    // painted where it stands, once it has come in: ink at its left padding
    await toast.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
    )
    const [p] = await pixelsAt(toast, [{ x: 6, y: t.height / 2 }])
    expect(p).toEqual([18, 19, 17, 255])
  })
