import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item demo-wait-site (Designer Spec rd-demo-book-1 5, 8 check 9; hand-off 4.7): the site, the reader and the
// closed book hold a picture's colour until it arrives. The reader at 7–8 with 06 held: its frame in 06's tone, the
// turn onto it no slower than with the picture there; RD15: the lost frame keeps its `dominant`, no `is-empty`; the
// closed book in Preview and in the gathering into Finish with 91 held: the photograph's area of the front in 91's
// tone with the title. (A picture with no colour keeping `is-empty` is pinned in `shelf/site/engine.test.ts`: every
// photograph of the kit's library has a colour.)

const NEXT = '/uikit/'
const TONE_06 = [65, 56, 44] // #41382c
const TONE_91 = 'rgb(30, 37, 38)' // #1e2526

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

const site = (page: Page) => page.locator('.pk-site').first()
const front = (page: Page) => site(page).locator('.ps-reader-front')
const book = (page: Page) => front(page).locator('.ps-rd-book')
const num = (page: Page) => front(page).locator('.ps-rd-num')

async function scenario(page: Page, slug: string, name: string) {
  await page.goto(`${NEXT}#/full/${slug}?scenario=${encodeURIComponent(name)}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
}

async function reading(page: Page, slug: string, name: string) {
  await scenario(page, slug, name)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText(/^7–8 \//)
}

const rgbOf = (s: string) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number)
const far = (a: number[] = [], b: number[] = []) =>
  Math.max(...[0, 1, 2].map((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0))))

async function boxIn(of: Locator, loc: Locator) {
  const o = await of.boundingBox()
  const b = await loc.boundingBox()
  if (!o || !b) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height }
}

/** The frame of `id` on the page in view (the one not on the leaf). */
const frame = (page: Page, id: string) =>
  book(page).locator(`.ps-pb-slot[data-photo="thailand/${id}"]`).first()
/** Its ground: 7–8 as Design left them have a style, the photo inside the mat in `.ps-pb-slot-in`. */
const groundOf = (page: Page, id: string) =>
  frame(page, id).locator('.ps-pb-slot-in')

/** One turn by `key`, from its keydown to the leaf lying flat again (ms). */
const turn = (page: Page, key: 'ArrowLeft' | 'ArrowRight') =>
  front(page).evaluate(
    (el, k) =>
      new Promise<number>((done, fail) => {
        const leaf = el.querySelector<HTMLElement>('.ps-rd-leaf')
        if (!leaf) {
          fail(new Error('no leaf'))
          return
        }
        let up = false
        const t0 = performance.now()
        const tick = () => {
          if (!leaf.hidden) up = true
          else if (up) {
            done(performance.now() - t0)
            return
          }
          if (performance.now() - t0 > 5000) {
            fail(new Error('no turn'))
            return
          }
          requestAnimationFrame(tick)
        }
        el.dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true }),
        )
        requestAnimationFrame(tick)
      }),
    key,
  )

/** Back to 5–6 and onto 7–8 again, three times: the quickest turn onto 7–8 (the least disturbed by the machine).
 *  Under a 4× slower CPU, as on CI: a frame with more to do must not make the turn longer (the reader's spring runs on
 *  the frames' clock, not on when each frame's work ended). */
async function turnOnto78(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const times: number[] = []
  for (let k = 0; k < 3; k++) {
    await turn(page, 'ArrowLeft')
    await expect(num(page)).toHaveText(/^5–6 \//)
    times.push(await turn(page, 'ArrowRight'))
    await expect(num(page)).toHaveText(/^7–8 \//)
  }
  return Math.min(...times)
}

test.describe('check 9: the reader', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('A photo arriving: 06 waits in its tone, painted; the strip past 9–10 waits unasked; nothing is said', async ({
    page,
  }) => {
    await reading(page, 'site-lightbox', 'A photo arriving')
    const f = frame(page, '06')
    const img = f.locator('img')
    await expect(img).toHaveAttribute('data-pic', 'wait')
    expect(await img.getAttribute('src')).toBeNull()
    await expect(img).toHaveCSS('opacity', '0')
    const g = groundOf(page, '06')
    await expect(g).toHaveCSS('background-color', 'rgb(65, 56, 44)')
    await expect(f.locator('.is-empty')).toHaveCount(0)
    // 05 beside it arrives
    await expect(frame(page, '05').locator('img')).toHaveAttribute(
      'data-pic',
      'there',
    )
    const b = await boxIn(front(page), g)
    const [mid, edge] = await pixelsAt(front(page), [
      { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      { x: b.x + b.w * 0.1, y: b.y + b.h * 0.1 }, // inside the line and the corners
    ])
    expect(far(mid, TONE_06), `tone ${String(mid)}`).toBeLessThanOrEqual(1)
    expect(
      far(edge, TONE_06),
      `tone near the corner ${String(edge)}`,
    ).toBeLessThanOrEqual(1)
    // the strip's pictures past pages 9–10 are never asked; those up to them are
    const strip = front(page).locator('.ps-rd-strip')
    const past = await strip.locator('.ps-rd-tab').evaluateAll((tabs) =>
      tabs
        .filter((t) => Number((t as HTMLElement).dataset.v) > 5)
        .flatMap((t) => [...t.querySelectorAll('img.ps-pic')])
        .map((i) => [i.getAttribute('data-pic'), i.hasAttribute('src')]),
    )
    expect(past.length).toBeGreaterThan(0)
    expect(past).toEqual(past.map(() => ['wait', false]))
    await expect(site(page).getByRole('status')).toBeHidden()
  })

  test('the turn onto 7–8 with 06 held takes no longer than with 06 there; its frame holds the tone', async ({
    context,
    photoNet,
  }) => {
    // with the picture there (each run in a page of its own, closed after, so the two do not share the machine)
    const first = await context.newPage()
    await reading(first, 'site-lightbox', 'A spread made in Design')
    await expect(
      frame(first, '06').locator('img.ps-pic:not(.ps-pic-under)'),
    ).toHaveAttribute('data-pic', 'there')
    const there = await turnOnto78(first)
    await first.close()

    // 06 held at every width (a page of its own, its pictures asked afresh): the page turns at once, its frame in
    // its tone
    photoNet.hold((id) => id === '06')
    const page = await context.newPage()
    await reading(page, 'site-lightbox', 'A spread made in Design')
    const img = frame(page, '06').locator('img.ps-pic:not(.ps-pic-under)')
    await expect(img).toHaveAttribute('data-pic', 'wait')
    const held = await turnOnto78(page)
    await expect(img).toHaveAttribute('data-pic', 'wait')
    await expect(groundOf(page, '06')).toHaveCSS(
      'background-color',
      'rgb(65, 56, 44)',
    )
    expect(
      held,
      `held ${String(held)} ms, there ${String(there)} ms`,
    ).toBeLessThanOrEqual(there * 1.15 + 34)

    // the picture arrives: it fades in over 240 ms to 1, the frame's box unchanged
    const before = await frame(page, '06').boundingBox()
    photoNet.release((id) => id === '06')
    await expect(img).toHaveAttribute('data-pic', 'there')
    await expect(img).toHaveCSS('opacity', '1')
    expect(await frame(page, '06').boundingBox()).toEqual(before)
  })

  test('RD15 A photo that did not load keeps its dominant: no is-empty, its picture failed, painted', async ({
    page,
  }) => {
    await scenario(page, 'site-lightbox', 'A photo that did not load')
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    const lost = book(page)
      .locator('.ps-pb-slot[data-photo="dublin-black-and-white/07"]')
      .first()
    await expect(lost.locator('img')).toHaveAttribute('data-pic', 'failed')
    await expect(lost.locator('img')).toHaveCSS('opacity', '0')
    await expect(book(page).locator('.is-empty')).toHaveCount(0)
    const ground = await lost.evaluate(
      (e) =>
        getComputedStyle(e.querySelector('.ps-pb-slot-in') ?? e)
          .backgroundColor,
    )
    expect(ground).not.toBe('rgba(0, 0, 0, 0)')
    const b = await boxIn(front(page), lost)
    const [mid] = await pixelsAt(front(page), [
      { x: b.x + b.w / 2, y: b.y + b.h / 2 },
    ])
    expect(
      far(mid, rgbOf(ground)),
      `dominant ${String(mid)}`,
    ).toBeLessThanOrEqual(1)
  })
})

/** The front of a closed book: its photograph's area in 91's tone, its picture waiting, its title drawn. */
async function frontHeld(cover: Locator) {
  await expect(cover).toHaveCount(1)
  const img = cover.locator('img.ps-pic:not(.ps-pic-under)')
  await expect(img).toHaveAttribute('data-pic', 'wait')
  await expect(img).toHaveCSS('opacity', '0')
  const area = await img.evaluate(
    (i) => getComputedStyle(i.parentElement ?? i).backgroundColor,
  )
  expect(area).toBe(TONE_91)
  await expect(cover.locator('.ps-pb-cover-title')).not.toHaveText('')
}

test.describe('check 9: the closed book with 91 held', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('Preview: the book in the hand, its front in 91 tone with the title, painted', async ({
    page,
    photoNet,
  }) => {
    photoNet.hold((id) => id === '91')
    await page.goto(
      `${NEXT}#/demo?scenario=${encodeURIComponent('Whole book')}`,
    )
    await expect(page.locator('main[data-page="demo"] .pk-demo')).toBeVisible()
    await page
      .locator('.pk-demo-part header.pk-topbar')
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    const layer = page.getByRole('dialog', { name: 'Preview' })
    const pv = layer.locator('.pk-site.ps-pv')
    await expect(pv).toHaveAttribute('data-state', 'hand')
    const cover = pv.locator(
      '.ps-b3d-stage .ps-b3d .ps-pb-cover.ps-pb-face-front',
    )
    await frontHeld(cover)
    // paint: the front's photograph area, away from the title, is the tone
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter(
                (a) =>
                  a.playState === 'running' &&
                  a.effect?.getTiming().iterations !== Infinity,
              ).length,
        ),
      )
      .toBe(0)
    const c = await boxIn(layer, cover)
    const [mid] = await pixelsAt(layer, [
      { x: c.x + c.w * 0.6, y: c.y + c.h * 0.3 },
    ])
    expect(
      far(mid, rgbOf(TONE_91)),
      `front ${String(mid)}`,
    ).toBeLessThanOrEqual(6)
  })

  test('Finish: the book gathering into Finish holds the tone on its front with the title', async ({
    page,
    photoNet,
  }) => {
    photoNet.hold((id) => id === '91')
    await page.clock.install({ time: 0 })
    await page.goto(
      `${NEXT}#/demo?scenario=${encodeURIComponent('Whole book')}`,
    )
    await expect(page.locator('main[data-page="demo"] .pk-demo')).toBeVisible()
    const finish = page
      .locator('.pk-demo-part header.pk-topbar')
      .getByRole('button', { name: /^Finish/ })
    await expect(finish).toBeVisible()
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(now + 1000)
    await finish.click()
    const gathered = page.locator('.pk-demo-gather .ps-b3d')
    await expect
      .poll(async () => {
        await page.clock.runFor(100)
        return gathered.count()
      })
      .toBe(1)
    await frontHeld(gathered.locator('.ps-pb-cover.ps-pb-face-front'))
  })
})
