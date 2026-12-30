import type { Locator, Page } from '@playwright/test'
import { sampleOf } from '../uikit/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The making's flight into the book in the new kit (redesign stage rd-book, item B18): spec `rd-book` 4.1, 5
// (`book-making` 03 Into the book, 04 Reduced motion) and its B18 check line; hand-off 4.1 (`02f`). Numbers are the
// hand-off's: one cell every clamp(50, 1500 / cells, 120) ms (17 cells: 88), a cell 380 ms from 0.94, a photo leaves
// 90 ms after its cell, 45 ms after the one before it, flies 520 ms; the unused fly to the tray after the last cell,
// 480 ms; the whole cells × step + 620 ms (≈ 2.1 s). Boxes ≤ 0.5 px; motion sampled per animation frame.

test.use({ reducedMotion: 'no-preference' })

const NEXT = '/uikit/'
const SLUG = 'book-making'
const TOAST = '91 photos from Thailand 2026'
const CELLS = 59
const STEP = Math.max(50, Math.min(120, 1500 / CELLS))
const STILL_AT = 900
const FLY_MS = 520
const TOTAL = CELLS * STEP + 620
/** The cell at `i` (the cover first, as drawn) comes in this many steps after the flight starts: the cover last. */
const order = (i: number) => (i === 0 ? CELLS - 1 : i - 1)
/** When the k-th photo of spread s leaves the sheet. */
const leaves = (s: number, k: number) => order(s + 2) * STEP + 90 + k * 45
const INK_7 = 'rgba(18, 19, 17, 0.07)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, hold: boolean) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}${hold ? '&hold=1' : ''}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const table = (page: Page) => page.locator('main.pk-frame-table')
const making = (page: Page) => page.locator('.pk-making')
const status = (page: Page) => table(page).locator('.pk-table-status')
const tray = (page: Page) => page.locator('.pk-frame-tray')
const count = (page: Page) =>
  tray(page).locator('.pk-tray-l1 span.pk-tray-mono')
const trayTile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast').filter({ hasText: text })
const UNUSED = ['88', '89', '90']

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('no box')
  return b
}

/** The page's own clock, past the still's 1.2 s. */
const pastTheStill = (page: Page) =>
  page.evaluate(() => new Promise((r) => setTimeout(r, 2000)))

/** `--shadow-lifted` as the browser computes a box shadow. */
const lifted = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'))
    probe.style.boxShadow = 'var(--shadow-lifted)'
    const v = getComputedStyle(probe).boxShadow
    probe.remove()
    return v
  })

async function expectBookMade(page: Page) {
  await expect(making(page)).toHaveCount(0)
  await expect(page.locator('.pk-mk-air')).toHaveCount(0)
  await expect(page.locator('.pk-flatplan')).toBeVisible()
  await expect(btn(page, 'Skip')).toHaveCount(0)
  await expect(btn(page, 'Finish')).toBeEnabled()
  await expect(toast(page, TOAST)).toBeVisible()
  await expect(count(page)).toHaveText('88 of 91 placed')
  // nothing of the flight stays on the whole book
  const left = await page
    .locator('.pk-flatplan')
    .evaluate(
      (fp) =>
        [fp, ...fp.querySelectorAll('*')].flatMap((el) => el.getAnimations())
          .length,
    )
  expect(left).toBe(0)
}

/** The whole book's cells: each one's animation and its opacity now; each frame with a photo, its look now. */
const bookNow = (page: Page) =>
  page.locator('.pk-flatplan .pk-fp-grid').evaluate((grid) =>
    [...grid.children].map((cell) => {
      const a = cell.getAnimations()[0]
      const t = a?.effect?.getTiming()
      const kf = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? []
      return {
        delay: Number(t?.delay),
        duration: Number(t?.duration),
        easing: String(t?.easing),
        from: {
          opacity: String(kf[0]?.opacity),
          transform: String(kf[0]?.transform),
        },
        to: {
          opacity: String(kf.at(-1)?.opacity),
          transform: String(kf.at(-1)?.transform),
        },
        opacity: Number(getComputedStyle(cell).opacity),
        slots: [
          ...cell.querySelectorAll<HTMLElement>('.pk-slot[data-kind="photo"]'),
        ].map((s) => ({
          ground: getComputedStyle(s).backgroundColor,
          img: getComputedStyle(s.querySelector('img') ?? s).visibility,
          src: s.querySelector('img')?.getAttribute('src') ?? '',
        })),
      }
    }),
  )

/** The photos in flight now: their box, shadow, and their animation's timing and ends. */
const ghostsNow = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.pk-mk-air .pk-mk-fly')]
      .filter((g) => getComputedStyle(g).visibility === 'visible')
      .map((g) => {
        const r = g.getBoundingClientRect()
        const t = g.getAnimations()[0]?.effect?.getTiming()
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          shadow: getComputedStyle(g).boxShadow,
          duration: Number(t?.duration),
          src: g.querySelector('img')?.getAttribute('src') ?? '',
        }
      }),
  )

// the sample picture an address shows, at any width (a tray tile at 160, a cell at 640, the paper at 1600)
const idOf = (src: string) => sampleOf(src)?.id ?? ''
/** The photos that have landed by the still (900 ms: `leaves(s, k)` + 520 ≤ 900 on this book, 50 ms a cell). */
const LANDED = ['01', '02', '03', '04', '05', '06', '07']

test('BM03 Into the book (`?hold=1`): 900 ms in, cells in order 88 ms apart from 0.94, waiting frames ink 7 %, photos in flight on `--shadow-lifted`, the tray at 5 of 38; it holds', async ({
  page,
}) => {
  await open(page, 'Into the book', true)
  await expect(page.locator('.pk-making[data-phase="fly"]')).toHaveCount(1)
  await expect(btn(page, 'Skip')).toBeVisible()
  await expect(status(page)).toHaveText(
    'Sorted by date taken. Laying out 110 pages',
  )
  expect(Math.round(STEP)).toBe(50)
  await expect(page.locator('.pk-mk-air .pk-mk-fly').first()).toBeAttached()

  const check = async () => {
    const cells = await bookNow(page)
    expect(cells).toHaveLength(CELLS)
    cells.forEach((c, i) => {
      // the front endpaper first, the spreads, the back endpaper and back cover, the cover last
      expect(
        Math.abs(c.delay - order(i) * STEP),
        `cell ${String(i)} delay`,
      ).toBeLessThan(0.01)
      expect(c.duration).toBe(380)
      expect(c.from).toEqual({ opacity: '0', transform: 'scale(0.94)' })
      expect(c.to).toEqual({ opacity: '1', transform: 'none' })
      if (order(i) * STEP + 380 <= STILL_AT)
        expect(c.opacity, `cell ${String(i)} in`).toBe(1)
      if (order(i) * STEP >= STILL_AT)
        expect(c.opacity, `cell ${String(i)} to come`).toBe(0)
    })
    // the spreads ease out; the cover comes on the spring
    expect(cells[2]?.easing).toBe('cubic-bezier(0.2, 0.8, 0.2, 1)')
    expect(cells[0]?.easing).toMatch(/^linear\(/)
    // each frame waits as ink at 7 %, its photo unseen, until its photo lands
    let landed = 0
    let waiting = 0
    const landedIds: string[] = []
    for (let s = 0; s < CELLS - 4; s++)
      (cells[s + 2]?.slots ?? []).forEach((slot, k) => {
        if (leaves(s, k) + FLY_MS <= STILL_AT) {
          landed++
          landedIds.push(idOf(slot.src))
          expect(slot.img).toBe('visible')
          expect(slot.ground).not.toBe(INK_7)
        } else {
          waiting++
          expect(slot.ground, `spread ${String(s)} frame ${String(k)}`).toBe(
            INK_7,
          )
          expect(slot.img).toBe('hidden')
        }
      })
    expect(landed).toBe(LANDED.length)
    expect(waiting).toBe(87 - LANDED.length)
    // the photos in flight: each one left before 900 ms and lands after it, on the lifted shadow, in 520 ms
    let inFlight = 0
    for (let s = 0; s < CELLS - 4; s++)
      (cells[s + 2]?.slots ?? []).forEach((_, k) => {
        if (leaves(s, k) < STILL_AT && leaves(s, k) + FLY_MS > STILL_AT)
          inFlight++
      })
    const ghosts = await ghostsNow(page)
    expect(ghosts).toHaveLength(inFlight)
    const shadow = await lifted(page)
    for (const g of ghosts) {
      expect(g.shadow).toBe(shadow)
      expect(g.duration).toBe(FLY_MS)
    }
    // the tray: the count runs with them; a landed photo's tile at 70 % with the tick, the others at 22 % without
    await expect(count(page)).toHaveText(
      `${String(LANDED.length)} of 91 placed`,
    )
    expect(landedIds.sort()).toEqual(LANDED)
    for (const id of landedIds) {
      await expect(trayTile(page, id)).toHaveCSS('opacity', '0.7')
      await expect(trayTile(page, id).locator('.pk-tile-mark')).toHaveCSS(
        'opacity',
        '1',
      )
    }
    // the first photo still to land
    await expect(trayTile(page, '08')).toHaveCSS('opacity', '0.22')
    await expect(trayTile(page, '08').locator('.pk-tile-mark')).toHaveCSS(
      'opacity',
      '0',
    )
    // the unused photos' tiles are places of the table's colour until they come
    for (const id of UNUSED) {
      await expect(trayTile(page, id)).toHaveAttribute(
        'data-status',
        'arriving',
      )
      await expect(trayTile(page, id).locator('img')).toHaveCount(0)
    }
    return ghosts
  }
  const before = await check()
  await pastTheStill(page)
  expect(await check()).toEqual(before)
})

test('BM03 paint: the landed frames show their photos where the sheet has left them uncovered', async ({
  page,
}) => {
  await open(page, 'Into the book', true)
  await expect(page.locator('.pk-mk-air .pk-mk-fly').first()).toBeAttached()
  // points inside the frames landed by 900 ms (pages 1–2, 3–4, 5–6's first) that no photo still on the sheet and
  // no photo in flight covers: the sheet's photos stand over the whole book until they leave
  const points = await page.evaluate(() => {
    const shown = (el: Element) => {
      const cs = getComputedStyle(el)
      return cs.visibility === 'visible' && Number(cs.opacity) > 0
    }
    const covers = [
      ...document.querySelectorAll(
        '.pk-making .pk-mk-tile, .pk-mk-air .pk-mk-fly',
      ),
    ]
      .filter(shown)
      .map((el) => el.getBoundingClientRect())
    const free = (x: number, y: number) =>
      !covers.some(
        (r) =>
          x >= r.left - 1 &&
          x <= r.right + 1 &&
          y >= r.top - 1 &&
          y <= r.bottom + 1,
      )
    const grid = document.querySelector('.pk-flatplan .pk-fp-grid')
    const slots = [2, 3, 4].flatMap((c) => [
      ...(grid?.children[c]?.querySelectorAll('.pk-slot[data-kind="photo"]') ??
        []),
    ])
    return slots
      .filter(
        (s) =>
          getComputedStyle(s.querySelector('img') ?? s).visibility ===
          'visible',
      )
      .flatMap((s) => {
        const r = s.getBoundingClientRect()
        return Array.from({ length: 36 }, (_, i) => ({
          x: r.x + r.width * (0.1 + 0.16 * (i % 6)),
          y: r.y + r.height * (0.1 + 0.16 * Math.floor(i / 6)),
        }))
      })
      .filter((p) => free(p.x, p.y))
  })
  expect(points.length).toBeGreaterThanOrEqual(6)
  const t = await box(table(page))
  const px = await pixelsAt(
    table(page),
    points.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
  )
  // a photo paints there: not the page's white, not the waiting frame's flat ink 7 % (238), and not one flat colour
  const flat = (c: number[] | undefined, v: number) =>
    [0, 1, 2].every((k) => Math.abs((c?.[k] ?? 0) - v) <= 2)
  expect(px.filter((c) => flat(c, 255) || flat(c, 238)).length).toBeLessThan(
    px.length / 4,
  )
  const spread = (k: number) =>
    Math.max(...px.map((c) => c[k] ?? 0)) -
    Math.min(...px.map((c) => c[k] ?? 0))
  expect(Math.max(spread(0), spread(1), spread(2))).toBeGreaterThan(30)
})

/** What BM03's sampler saw per animation frame: each flight's timing, ends and frames, the sheet's photos, the
 *  tray's count and one tile, the frames' times. */
interface PlaysOn {
  flights: {
    src: string
    duration: number
    delay: number
    first: number
    last: number
    from: number[]
    to: number[]
    shadows: string[]
  }[]
  sheet: Record<string, number[]>
  counts: string[]
  tile: { opacity: string; mark: string }[]
  times: number[]
}

test('BM03 plays on: each photo flies 520 ms from the sheet to its frame, the count runs to 34 of 38, the unused fly to the tray after the last cell in 480 ms, then the whole book and the toast', async ({
  page,
}) => {
  // the sampling starts with the document, before the kit's scripts: the still stands 1.2 s, and the page's load
  // (the sample's pictures, the fonts) can take longer than that, so a sampler started after `goto` misses flights
  await page.addInitScript(() => {
    ;(window as unknown as { playsOn: unknown }).playsOn = new Promise<PlaysOn>(
      (resolve) => {
        const ids = new WeakMap<Element, number>()
        interface F {
          src: string
          duration: number
          delay: number
          first: number
          last: number
          from: number[]
          to: number[]
          shadows: string[]
        }
        const flights: F[] = []
        const sheet: Record<string, number[]> = {}
        const counts: string[] = []
        const tile: { opacity: string; mark: string }[] = []
        const px = (v: unknown) => Number.parseFloat(String(v))
        const times: number[] = []
        // from the frame the sheet first stands (the kit may still be mounting) to the frame it is gone
        let seen = false
        const tick = (now: number) => {
          const root = document.querySelector('.pk-making')
          if (!root) {
            if (seen) resolve({ flights, sheet, counts, tile, times })
            else requestAnimationFrame(tick)
            return
          }
          seen = true
          times.push(now)
          for (const el of root.querySelectorAll<HTMLElement>('.pk-mk-tile')) {
            const id = el.dataset.photo ?? ''
            if (sheet[id]) continue
            const r = el.getBoundingClientRect()
            sheet[id] = [r.x, r.y, r.width, r.height]
          }
          const c =
            document.querySelector(
              '.pk-frame-tray .pk-tray-l1 span.pk-tray-mono',
            )?.textContent ?? ''
          if (counts.at(-1) !== c) counts.push(c)
          // the first tile still to land at the still (08 on this book)
          const t06 = document.querySelector('.pk-frame-tray [data-photo="08"]')
          if (t06)
            tile.push({
              opacity: getComputedStyle(t06).opacity,
              mark: getComputedStyle(t06.querySelector('.pk-tile-mark') ?? t06)
                .opacity,
            })
          for (const g of document.querySelectorAll<HTMLElement>(
            '.pk-mk-air .pk-mk-fly',
          )) {
            if (!ids.has(g)) {
              const a = g.getAnimations()[0]
              const t = a?.effect?.getTiming()
              const kf =
                (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? []
              const edge = (k: ComputedKeyframe | undefined) => [
                px(k?.left),
                px(k?.top),
                px(k?.width),
                px(k?.height),
              ]
              ids.set(g, flights.length)
              flights.push({
                src: g.querySelector('img')?.getAttribute('src') ?? '',
                duration: Number(t?.duration),
                delay: Number(t?.delay),
                first: -1,
                last: -1,
                from: edge(kf[0]),
                to: edge(kf.at(-1)),
                shadows: [],
              })
            }
            const f = flights[ids.get(g) ?? 0]
            if (!f || getComputedStyle(g).visibility !== 'visible') continue
            if (f.first < 0) f.first = times.length - 1
            f.last = times.length - 1
            const sh = getComputedStyle(g).boxShadow
            if (!f.shadows.includes(sh)) f.shadows.push(sh)
          }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      },
    )
  })
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent('Into the book')}`,
  )
  const got = await page.evaluate(
    () => (window as unknown as { playsOn: Promise<PlaysOn> }).playsOn,
  )
  await expectBookMade(page)
  const shadow = await lifted(page)

  // into the frames: every photo that had not landed by the still, each from a photo of the sheet to its frame
  const toFrames = got.flights.filter((f) => f.duration === FLY_MS)
  const toTray = got.flights.filter((f) => f.duration === 480)
  expect(toFrames).toHaveLength(87 - LANDED.length)
  expect(toTray).toHaveLength(UNUSED.length)
  const slots = await page
    .locator('.pk-flatplan .pk-slot[data-kind="photo"]')
    .evaluateAll((els) =>
      els.map((s) => {
        const r = s.getBoundingClientRect()
        return {
          src: s.querySelector('img')?.getAttribute('src') ?? '',
          b: [r.x, r.y, r.width, r.height],
        }
      }),
    )
  const near = (a: number[], b: number[]) =>
    a.every((v, k) => Math.abs(v - (b[k] ?? NaN)) <= 0.5)
  const sheetBoxes = Object.values(got.sheet)
  for (const f of toFrames) {
    expect(
      slots.some((s) => idOf(s.src) === idOf(f.src) && near(f.to, s.b)),
      `${f.src} lands on its frame`,
    ).toBe(true)
    expect(
      sheetBoxes.some((b) => near(f.from, b)),
      `${f.src} leaves the sheet`,
    ).toBe(true)
    expect(f.shadows).toEqual([shadow])
  }
  // per animation frame: a photo leaving after the still flies for 520 ms. First seen on frame f0 and last on f1,
  // it left after frame f0 − 1 and was gone by frame f1 + 1: its flight lies between t[f1] − t[f0] and
  // t[f1 + 1] − t[f0 − 1], whatever the frames' pace
  const after = toFrames.filter((f) => f.delay > STILL_AT + 50)
  expect(after.length).toBeGreaterThan(10)
  const at = (i: number) => got.times[i] ?? NaN
  for (const f of after) {
    expect(at(f.last) - at(f.first)).toBeLessThanOrEqual(FLY_MS)
    expect(at(f.last + 1) - at(f.first - 1)).toBeGreaterThanOrEqual(FLY_MS)
  }
  // the unused: after the last cell, 480 ms, from the sheet to their own tiles in the tray
  for (const f of toTray) {
    expect(f.delay).toBeCloseTo(CELLS * STEP, 6)
    const id = idOf(f.src)
    expect(UNUSED).toContain(id)
    expect(near(f.from, got.sheet[id] ?? [])).toBe(true)
    const t = await box(trayTile(page, id))
    expect(
      near(f.to, [t.x, t.y, t.width, t.height]),
      `${id} to its tile: ${JSON.stringify([f.to, t])}`,
    ).toBe(true)
    await expect(trayTile(page, id)).toHaveAttribute('data-status', 'ready')
  }
  // the count runs with the photos, one landing at a time, from the still's 5 to 34
  const n = got.counts.map((c) => Number(/^(\d+) of 91 placed$/.exec(c)?.[1]))
  expect(n[0]).toBe(LANDED.length)
  // the 87 photos of the pages land; the cover's 91 is counted with the made book (`88 of 91 placed` above)
  expect(n.at(-1)).toBe(87)
  expect(n.length).toBeGreaterThan(10)
  for (let i = 1; i < n.length; i++)
    expect(n[i]).toBeGreaterThan(n[i - 1] ?? 99)
  // a placed tile: 22 % without the tick, then 70 % with it once its photo lands
  expect(got.tile[0]).toEqual({ opacity: '0.22', mark: '0' })
  expect(got.tile.at(-1)).toEqual({ opacity: '0.7', mark: '1' })
})

test('BM02 Sorting plays on into the flight: from 0 of 38 placed with `Laying out 26 pages`, the flight takes cells × step + 620 ms (≈ 2.1 s)', async ({
  page,
}) => {
  // on a CPU twice as slow, as a busy runner is: the flight keeps its length however long the page's frames take
  // (a book committed behind them, or a clock started before the flight's commit ends, is 60–80 ms off here)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 2 })
  await open(page, 'Sorting', false)
  const got = await page.evaluate(
    () =>
      new Promise<{
        start: number
        end: number
        status: string
        count: string
      }>((resolve) => {
        // the moments the DOM changes: the flight's phase set, the sheet gone. Each is seen at the end of its commit's
        // task: the flight's mounts the whole book (tens of ms under load), the sheet's end only takes the sheet
        // away, so the kit times the flight from its commit's end and takes the sheet away in the timer's task
        let start = -1
        let statusText = ''
        let countText = ''
        const watch = new MutationObserver(() => {
          const now = performance.now()
          const root = document.querySelector('.pk-making')
          if (root?.getAttribute('data-phase') === 'fly' && start < 0) {
            start = now
            statusText =
              document.querySelector('.pk-table-status')?.textContent ?? ''
            countText =
              document.querySelector(
                '.pk-frame-tray .pk-tray-l1 span.pk-tray-mono',
              )?.textContent ?? ''
          }
          if (!root && start >= 0) {
            watch.disconnect()
            resolve({ start, end: now, status: statusText, count: countText })
          }
        })
        watch.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['data-phase'],
        })
      }),
  )
  expect(got.status).toBe('Sorted by date taken. Laying out 110 pages')
  expect(got.count).toBe('0 of 91 placed')
  expect(TOTAL).toBe(3570)
  expect(Math.abs(got.end - got.start - TOTAL)).toBeLessThanOrEqual(50)
  await expectBookMade(page)
})

test('BM03 a key in flight shows the whole book at once', async ({ page }) => {
  await open(page, 'Into the book', true)
  await expect(page.locator('.pk-mk-air .pk-mk-fly').first()).toBeAttached()
  await page.keyboard.press('k')
  await expectBookMade(page)
})

interface Reduced {
  transforms: Record<string, string[]>
  sheet: number[]
  book: number[]
  flights: number
  fades: number[]
}

/** Per animation frame until the making ends: each sheet photo's and cell's transform, the fade's two opacities.
 *  The sampling starts with the document, before the kit's scripts: the sheet stands 1.2 s, and the page's load (the
 *  sample's pictures, the fonts) can take longer, so a sampler started after `goto` can miss the whole fade. */
async function sampleReduced(page: Page, scenario: string): Promise<Reduced> {
  await page.addInitScript(() => {
    ;(window as unknown as { reduced: unknown }).reduced = new Promise<Reduced>(
      (resolve) => {
        const transforms: Record<string, string[]> = {}
        const sheet: number[] = []
        const book: number[] = []
        let flights = 0
        let fades: number[] = []
        // from the frame the sheet first stands (the kit may still be mounting) to the frame it is gone
        let seen = false
        const tick = () => {
          const root = document.querySelector<HTMLElement>('.pk-making')
          if (!root) {
            if (!seen) {
              requestAnimationFrame(tick)
              return
            }
            resolve({ transforms, sheet, book, flights, fades })
            return
          }
          seen = true
          const fp = document.querySelector<HTMLElement>('.pk-flatplan')
          flights += document.querySelectorAll('.pk-mk-fly').length
          if (fades.length === 0 && fp)
            fades = [root, fp].map((el) =>
              Number(el.getAnimations()[0]?.effect?.getTiming().duration),
            )
          sheet.push(Number(getComputedStyle(root).opacity))
          if (fp) book.push(Number(getComputedStyle(fp).opacity))
          const els = [
            ...root.querySelectorAll<HTMLElement>('.pk-mk-tile'),
            ...(fp?.querySelectorAll<HTMLElement>('.pk-fp-cell, .pk-slot') ??
              []),
          ]
          els.forEach((el, i) => {
            const k = `${el.className}#${String(i)}`
            const v = getComputedStyle(el).transform
            const seen = (transforms[k] ??= [])
            if (!seen.includes(v)) seen.push(v)
          })
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      },
    )
  })
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  return page.evaluate(
    () => (window as unknown as { reduced: Promise<Reduced> }).reduced,
  )
}

function expectReduced(got: Reduced) {
  // nothing flies and nothing changes its transform
  expect(got.flights).toBe(0)
  expect(Object.keys(got.transforms).length).toBeGreaterThan(91 + CELLS)
  for (const [k, v] of Object.entries(got.transforms))
    expect(v, k).toHaveLength(1)
  // the sheet cross-fades to the whole book in 240 ms
  expect(got.fades).toEqual([240, 240])
  for (let i = 1; i < got.sheet.length; i++)
    expect(got.sheet[i]).toBeLessThanOrEqual(got.sheet[i - 1] ?? 0)
  for (let i = 1; i < got.book.length; i++)
    expect(got.book[i]).toBeGreaterThanOrEqual(got.book[i - 1] ?? 1)
  expect(got.sheet.some((v) => v > 0.05 && v < 0.95)).toBe(true)
}

test('BM04 Reduced motion (`?hold=1`): the sorted sheet over the whole book, which waits unseen; it holds', async ({
  page,
}) => {
  await open(page, 'Reduced motion', true)
  await expect(page.locator('.pk-making[data-phase="fly"]')).toHaveCount(1)
  await expect(status(page)).toHaveText(
    'Sorted by date taken. Laying out 110 pages',
  )
  await expect(page.locator('.pk-making .pk-mk-tile')).toHaveCount(91)
  const check = async () => {
    await expect(making(page)).toHaveCSS('opacity', '1')
    await expect(page.locator('.pk-flatplan')).toHaveCSS('opacity', '0')
    await expect(page.locator('.pk-mk-fly')).toHaveCount(0)
    await expect(count(page)).toHaveText('0 of 91 placed')
  }
  await check()
  await pastTheStill(page)
  await check()
})

test('BM04 plays on: no flight and no transform changes, a 240 ms cross-fade, then the whole book', async ({
  page,
}) => {
  expectReduced(await sampleReduced(page, 'Reduced motion'))
  await expectBookMade(page)
})

test('the system’s reduced motion: Into the book takes the reduced path', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expectReduced(await sampleReduced(page, 'Into the book'))
  await expectBookMade(page)
})
