// kit-shelf-unseen-faces (Designer spec kit-shelf-perf): the kit's long row stops drawing three faces per book that
// nobody sees — `block-face` while the cover is shut, `back-in` while the book stands in the row (`is-shelved`), and
// the covers laid out at half size in the row (`--rsc: 0.5`). P1 the wheel run's frames on the `100 books` page;
// P3 the look against the old drawing forced back; P5 the faces that are seen stay drawn.
import type { Page } from '@playwright/test'
import { restingAll } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// Checks motion (the wheel run, hover tips): run with motion on.
test.use({ reducedMotion: 'no-preference' })
test.use({ viewport: { width: 1440, height: 900 } })

const HUNDRED = `/uikit/#/full/personal-site?scenario=${encodeURIComponent('100 books')}`
const ROW_STILL = { frames: 12, quietMs: 600, capMs: 15000 }
/** The frame gate: frames come in 16.7 ms steps; three steps (50.0 ms) meet it, four (66.7 ms) do not. */
const WORST = 58
const MEDIAN = 34
/**
 * The worst-frame line reads only the frames our main thread made long (Owner, Q-49, 2026-12-18): a frame counts when
 * a long animation frame over it ran scripts (their forced style and layout within) for more than one 16.7 ms step.
 * A frame long only on the compositor's side (CI's software renderer draws the 3D faces) is not ours to cut and is
 * not counted; the median line reads every frame.
 */
const SCRIPT_LONG = 16.7
/** The old drawing: the two faces drawn again and the shelved covers at full size. */
const OLD = `.pk-site .ps-b3d .ps-b3d-block-face, .pk-site .ps-b3d .ps-b3d-back-in { visibility: visible !important }
.pk-site .ps-b3d.is-shelved { --rsc: 1 !important; --irsc: 1 !important }`
const CLIP = { x: 0, y: 90, width: 1440, height: 600 }

const site = (page: Page) => page.locator('.pk-site').first()
const app = (page: Page) => site(page).locator('.ps-app')

async function open(page: Page) {
  await page.goto(HUNDRED)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(app(page)).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  await expect(site(page).locator('.ps-hit')).toHaveCount(100)
  await rest(page)
}
const rest = (page: Page) =>
  restingAll([site(page).locator('.ps-b3d')], ROW_STILL)
/** `n` of the page's frames. */
const frames = (page: Page, n = 2) =>
  page.evaluate(
    (k) =>
      new Promise<void>((done) => {
        const step = (left: number) => {
          if (left)
            requestAnimationFrame(() => {
              step(left - 1)
            })
          else done()
        }
        step(k)
      }),
    n,
  )
/** One turn of the wheel on the row (the room hears it wherever the pointer is). */
const wheel = (page: Page, dy: number) =>
  site(page)
    .locator('.ps-room')
    .dispatchEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true })

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? 0
}

test.describe('kit shelf frame-budget gates', () => {
  test('P1 kit 100 books: every frame our scripts make long under 58 ms, the median at most 34 ms, in a 3 s wheel run', async ({
    page,
  }) => {
    await open(page)
    // a warm-up turn of the wheel: the first gesture's own costs are not the run's (polka-site-shelf S4)
    await page.mouse.move(700, 400)
    await page.mouse.wheel(0, 200)
    await frames(page, 30)
    const run = await site(page).evaluate(
      (root, scriptLong) =>
        new Promise<{
          frames: number[]
          ours: number[]
          wheels: number
          long: string[]
        }>((done) => {
          const room = root.querySelector('.ps-room')
          if (!room) throw new Error('no room')
          const out = {
            frames: [] as number[],
            ours: [] as number[],
            wheels: 0,
            long: [] as string[],
          }
          // the main thread's long animation frames: their scripts pick the frames the worst line reads (`ours`); the
          // note splits a long frame into scripts, style and layout, and the rest up to the frame's end (paint, commit)
          const loafs: {
            start: number
            end: number
            scripts: number
            style: number
            render: number
          }[] = []
          const obs = new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              const l = e as PerformanceEntry & {
                renderStart: number
                styleAndLayoutStart: number
                scripts?: { duration: number }[]
              }
              const end = e.startTime + e.duration
              loafs.push({
                start: e.startTime,
                end,
                scripts: (l.scripts ?? []).reduce((n, s) => n + s.duration, 0),
                style: l.styleAndLayoutStart ? end - l.styleAndLayoutStart : 0,
                render: l.renderStart ? end - l.renderStart : 0,
              })
            }
          })
          obs.observe({ type: 'long-animation-frame' })
          const stamps: number[] = []
          const t0 = performance.now()
          let prev = t0
          const tick = (now: number) => {
            if (now > t0) {
              out.frames.push(now - prev)
              stamps.push(now)
            }
            prev = now
            // along the row and back, 12 px a frame: ~1.4 s each way
            room.dispatchEvent(
              new WheelEvent('wheel', {
                deltaY: now - t0 < 1500 ? 12 : -12,
                bubbles: true,
                cancelable: true,
              }),
            )
            out.wheels++
            if (now - t0 < 3000) requestAnimationFrame(tick)
            else
              setTimeout(() => {
                obs.disconnect()
                const ms = (n: number) => n.toFixed(0)
                out.frames.forEach((f, i) => {
                  const end = stamps[i] ?? 0
                  const over = loafs.filter(
                    (x) => x.end > end - f && x.start < end,
                  )
                  if (over.some((x) => x.scripts > scriptLong)) out.ours.push(f)
                  if (f <= 50) return
                  const l = over[0]
                  out.long.push(
                    `#${String(i)} ${ms(f)} ms: ` +
                      (l
                        ? `main thread ${ms(l.end - l.start)} ms (scripts ${ms(l.scripts)}, style+layout+paint ${ms(l.style)}, render ${ms(l.render)})`
                        : 'no long animation frame on the main thread'),
                  )
                })
                done(out)
              }, 500)
          }
          requestAnimationFrame(tick)
        }),
      SCRIPT_LONG,
    )
    const worst = Math.max(0, ...run.ours)
    const note = `median frame ${median(run.frames).toFixed(1)} ms, worst ${Math.max(...run.frames).toFixed(1)} ms, worst with scripts over ${String(SCRIPT_LONG)} ms ${worst.toFixed(1)} ms (${String(run.ours.length)} such frames), ${String(run.frames.filter((f) => f > 50).length)} of ${String(run.frames.length)} over 50 ms${run.long.map((l) => `; ${l}`).join('')}`
    test.info().annotations.push({ type: 'kit wheel run', description: note })
    expect(run.wheels, 'the run turned the wheel').toBeGreaterThan(10)
    expect(
      worst,
      `every frame our scripts made long under ${String(WORST)} ms — ${note}`,
    ).toBeLessThan(WORST)
    expect(
      median(run.frames),
      `median at most ${String(MEDIAN)} ms — ${note}`,
    ).toBeLessThanOrEqual(MEDIAN)
  })
})

interface Diff {
  share: number
  widest: number
}

/** Pixels differing by more than 12 levels between two stills, and the widest run of columns holding 20 or more. */
function diffOf(page: Page, a: Buffer, b: Buffer): Promise<Diff> {
  return page.evaluate(
    async ([x, y]) => {
      const load = async (d: string) => {
        const img = new Image()
        img.src = `data:image/png;base64,${d}`
        await img.decode()
        const c = new OffscreenCanvas(img.width, img.height)
        const g = c.getContext('2d')
        if (!g) throw new Error('no 2d')
        g.drawImage(img, 0, 0)
        return {
          w: img.width,
          h: img.height,
          d: g.getImageData(0, 0, img.width, img.height).data,
        }
      }
      const [p, q] = [await load(x), await load(y)]
      const cols = new Array<number>(p.w).fill(0)
      let n = 0
      for (let i = 0; i < p.d.length; i += 4) {
        const d = Math.max(
          Math.abs((p.d[i] ?? 0) - (q.d[i] ?? 0)),
          Math.abs((p.d[i + 1] ?? 0) - (q.d[i + 1] ?? 0)),
          Math.abs((p.d[i + 2] ?? 0) - (q.d[i + 2] ?? 0)),
        )
        if (d > 12) {
          n++
          const col = (i / 4) % p.w
          cols[col] = (cols[col] ?? 0) + 1
        }
      }
      let run = 0,
        widest = 0
      for (const c of cols) {
        run = c >= 20 ? run + 1 : 0
        widest = Math.max(widest, run)
      }
      return { share: n / (p.w * p.h), widest }
    },
    [a.toString('base64'), b.toString('base64')] as const,
  )
}

test('P3 the row looks as with the old drawing: ≤ 0.8 % of the clip differs, no run wider than 3 columns', async ({
  page,
}) => {
  await open(page)
  await page.mouse.move(700, 30)
  await rest(page)
  const look = async (where: string) => {
    const now = await page.screenshot({ clip: CLIP })
    const old = await page.addStyleTag({ content: OLD })
    await frames(page, 4)
    const before = await page.screenshot({ clip: CLIP })
    await old.evaluate((s) => {
      s.parentNode?.removeChild(s)
    })
    await frames(page, 4)
    // the page compared with itself differs nowhere: the probe sees what it should
    const again = await page.screenshot({ clip: CLIP })
    expect(
      (await diffOf(page, now, again)).share,
      `${where}: the page against itself`,
    ).toBe(0)
    const d = await diffOf(page, before, now)
    test.info().annotations.push({
      type: `P3 ${where}`,
      description: `${(d.share * 100).toFixed(2)} % differ, widest run ${String(d.widest)} columns`,
    })
    expect(
      d.share,
      `${where}: share of the clip that differs`,
    ).toBeLessThanOrEqual(0.008)
    expect(d.widest, `${where}: widest run of columns`).toBeLessThanOrEqual(3)
  }
  await expect(site(page).locator('.ps-b3d.is-shelved').first()).toBeAttached()
  await look("the row's start")
  await wheel(page, 1200)
  await rest(page)
  await look('1200 px along')
})

/** Each book's state: in the row standing (`ry` near 90) or not, its classes and the two faces' visibility. */
const books = (page: Page) =>
  site(page)
    .locator('.ps-b3d')
    .evaluateAll((els) =>
      els.map((el) => {
        const vis = (sel: string) => {
          const f = el.querySelector(sel)
          return f ? getComputedStyle(f).visibility : 'none'
        }
        const body =
          el.querySelector<HTMLElement>('.ps-b3d-body')?.style.transform ?? ''
        const ry = Number(/rotateY\((-?[\d.]+)deg\)/.exec(body)?.[1] ?? 'NaN')
        return {
          ry,
          tip:
            el.querySelector<HTMLElement>('.ps-b3d-tip')?.style.transform ?? '',
          shelved: el.classList.contains('is-shelved'),
          ajar: el.classList.contains('is-ajar'),
          blockFace: vis('.ps-b3d-block-face'),
          backIn: vis('.ps-b3d-back-in'),
        }
      }),
    )

test('P5 the faces that are seen stay drawn: the book in hand, opened, and a hovered spine', async ({
  page,
}) => {
  await open(page)
  await page.mouse.move(700, 30)
  await rest(page)
  // the book in hand, shut: turned towards the eye, its last page hidden, the back board's inner face drawn
  const hand = (await books(page)).filter((b) => Math.abs(b.ry - 90) > 30)
  expect(hand).toHaveLength(1)
  expect(hand[0]).toMatchObject({
    shelved: false,
    ajar: false,
    blockFace: 'hidden',
    backIn: 'visible',
  })
  // a spine at rest in the row: shelved, its back board's inner face not drawn
  const row = (await books(page)).filter((b) => b.shelved)
  expect(row.length).toBeGreaterThan(10)
  for (const b of row)
    expect(b).toMatchObject({ tip: '', backIn: 'hidden', blockFace: 'hidden' })

  // a hovered spine tips (7.5°): no longer shelved, `back-in` drawn
  const spine = site(page)
    .locator('.ps-hit:not(.is-facing):not([hidden])')
    .nth(3)
  await spine.hover()
  await expect
    .poll(async () =>
      (await books(page)).filter((b) => b.tip.includes('rotateX(-7.5')),
    )
    .toEqual([expect.objectContaining({ shelved: false, backIn: 'visible' })])

  // opened in the hand: the cover lifted, the last page drawn
  await site(page).locator('.ps-hit.is-facing').hover()
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(1)
  await expect
    .poll(async () => (await books(page)).filter((b) => b.ajar))
    .toEqual([
      expect.objectContaining({
        shelved: false,
        blockFace: 'visible',
        backIn: 'visible',
      }),
    ])
})
