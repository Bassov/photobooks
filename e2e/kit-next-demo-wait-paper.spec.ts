import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/src/sample/photos'
import { PHOTOS } from '../uikit/src/sample/thailand.data'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// L2 demo-wait-paper: a picture on its way on paper and photo places (Designer Spec rd-demo-book-1 3, 7 and 8,
// checks 1–5 and 8; hand-off `74`, `75`). 1440 × 900 with the fade on; positions ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const TONE_05 = 'rgb(181, 158, 128)'
const STAND_IN_05 = [184, 152, 104] // the stand-in keeps `dominant` (Spec 1, Designer decision)
const TONE_03 = 'rgb(69, 66, 50)'
const TONE_90 = 'rgb(73, 76, 52)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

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

/** check 2's record: opacity samples `[ms, opacity]` per frame and the opacity transition's `[type, elapsedTime]`. */
interface Fade {
  seen: number[][]
  events: [string, number][]
}
type FadeWindow = Window & { __fade?: Promise<Fade> }

const rgb = (s: string) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number)

/** `#rrggbb` as the computed `rgb(r, g, b)`. */
const hex = (h = '') =>
  `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`

/** The frame on `spread` that holds picture `id` (by its alt). */
const slotOf = (spread: Locator, id: string) =>
  spread.locator('.pk-slot').filter({
    has: spread.page().locator(`img[alt="${photoOf(id).alt}"]`),
  })

/** The place's own picture (not the narrower one under it). */
const picOf = (place: Locator) => place.locator('.pk-pic:not(.pk-pic-under)')

const table = (page: Page) =>
  page.locator('.pk-ontable-paper').getByRole('group', { name: 'Pages 7–8' })
const tile = (page: Page, id: string) =>
  page.locator(`.pk-tile[data-photo="${id}"]`)

/** The RGB at the middle of `loc`, from one clipped screenshot. */
async function middle(loc: Locator) {
  const b = await box(loc)
  const [px] = await pixelsAt(loc, [{ x: b.width / 2, y: b.height / 2 }])
  return (px ?? []).slice(0, 3)
}

test('check 1: a frame waits in its tone, everything else is drawn at once', async ({
  page,
}) => {
  await open(page, 'pasteboard-workspace', 'A photo arriving')
  const spread = table(page)
  const slot = slotOf(spread, '05')
  await expect(slot).toHaveCount(1)
  // the left page of the spread on the table, 692 × 519
  await expectBox(slot, { width: 692, height: 519 })
  expect(await css(slot, 'background-color')).toBe(TONE_05)
  const pic = picOf(slot)
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  expect(await css(pic, 'opacity')).toBe('0')
  // paint: the frame's middle is its tone, flat (no stand-in, no alt, no broken sign)
  expect(await middle(slot)).toEqual(rgb(TONE_05))
  expect(await css(slot, 'background-image')).toBe('none')
  expect(await css(slot, 'box-shadow')).toBe('none')
  // 06 is there; the page number, the pager and the tray's count are drawn while 05 waits
  await expect(picOf(slotOf(spread, '06'))).toHaveAttribute('data-pic', 'there')
  await expect(
    spread.locator('.pk-master-item[data-kind="number"]', { hasText: /^8$/ }),
  ).toHaveCount(1)
  await expect(page.getByText('7–8 / 110', { exact: true })).toBeVisible()
  await expect(page.getByText('88 of 91 placed')).toBeVisible()
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'wait')
})

test('check 2: the picture fades in over 240 ms and nothing moves', async ({
  page,
  photoNet,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  photoNet.hold((id) => id === '05')
  await open(page, 'pasteboard-workspace', 'Spread')
  const spread = page.getByRole('group', { name: 'Pages 7–8' })
  const slot = slotOf(spread, '05')
  const pic = picOf(slot)
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  expect(await css(slot, 'background-color')).toBe(TONE_05)
  const rects = () =>
    spread
      .locator('.pk-slot, .pk-caption, .pk-master-item')
      .evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect()
          return [r.x, r.y, r.width, r.height]
        }),
      )
  const before = await rects()
  // Handshake: the opacity sampler and the transition listeners are running in the page before the picture is
  // released. (Releasing next to a not yet awaited evaluate let the fade start, or end, before the first sample.)
  await pic.evaluate((img) => {
    const fade: Fade = { seen: [], events: [] }
    for (const type of ['transitionrun', 'transitionend'])
      img.addEventListener(type, (e) => {
        if (e instanceof TransitionEvent && e.propertyName === 'opacity')
          fade.events.push([e.type, e.elapsedTime])
      })
    const t0 = performance.now()
    ;(window as FadeWindow).__fade = new Promise((resolve) => {
      const tick = () => {
        fade.seen.push([
          performance.now() - t0,
          Number(getComputedStyle(img).opacity),
        ])
        const ended = fade.events.some(([type]) => type === 'transitionend')
        if (!ended && performance.now() - t0 < 5000) requestAnimationFrame(tick)
        else resolve(fade)
      }
      tick()
    })
  })
  photoNet.release()
  const fade = await page.evaluate(() => (window as FadeWindow).__fade)
  const log = JSON.stringify(fade)
  const { seen = [], events = [] } = fade ?? {}
  // sampled from before the fade: it starts at 0, passes through, ends at 1
  expect(seen[0]?.[1], log).toBe(0)
  const inside = seen.filter(([, o]) => (o ?? 0) > 0 && (o ?? 0) < 1)
  expect(inside.length, log).toBeGreaterThan(1)
  expect(seen.at(-1)?.[1], log).toBe(1)
  // the fade ran once, whole: 240 ms by the browser's own clock (frame samples drift under load)
  expect(events, log).toEqual([
    ['transitionrun', 0],
    ['transitionend', 0.24],
  ])
  expect(await css(pic, 'transition-duration')).toBe('0.24s')
  await expect(pic).toHaveAttribute('data-pic', 'there')
  expect(await rects()).toEqual(before)
})

test('check 3: a picture already there is drawn again with no fade; reduced motion has none', async ({
  page,
}) => {
  await open(page, 'pasteboard-workspace', 'Spread')
  const spread = page.getByRole('group', { name: 'Pages 7–8' })
  await expect(picOf(slotOf(spread, '05'))).toHaveAttribute('data-pic', 'there')
  const src = await picOf(slotOf(spread, '05')).getAttribute('src')
  // record the opacity of every new picture of that address before its first paint
  await page.evaluate((want) => {
    const seen: string[] = []
    ;(window as { __seen?: string[] }).__seen = seen
    new MutationObserver((list) => {
      for (const m of list)
        for (const n of m.addedNodes)
          if (n instanceof Element)
            for (const img of [n, ...n.querySelectorAll('img')])
              if (
                img instanceof HTMLImageElement &&
                img.getAttribute('src') === want
              )
                seen.push(getComputedStyle(img).opacity)
    }).observe(document.body, { childList: true, subtree: true })
  }, src)
  // the same spread drawn again: another scenario of the page, then back
  await page.goto(
    `${NEXT}#/full/pasteboard-workspace?scenario=A%20photo%20arriving`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.goto(`${NEXT}#/full/pasteboard-workspace?scenario=Spread`)
  await expect(
    picOf(slotOf(page.getByRole('group', { name: 'Pages 7–8' }), '05')),
  ).toHaveAttribute('data-pic', 'there')
  const seen = await page.evaluate(
    () => (window as { __seen?: string[] }).__seen ?? [],
  )
  expect(seen.length).toBeGreaterThan(0)
  expect(
    seen.every((o) => o === '1'),
    JSON.stringify(seen),
  ).toBe(true)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(
    await css(
      picOf(slotOf(page.getByRole('group', { name: 'Pages 7–8' }), '05')),
      'transition-duration',
    ),
  ).toBe('0s')
})

test('check 4: larger over smaller, the 640 file until the 1600 is there', async ({
  page,
  photoNet,
}) => {
  photoNet.hold((_, width) => width === 1600)
  await open(page, 'spread-list-panel', 'Book')
  const cell = page.getByRole('group', { name: 'Pages 7–8' })
  await expect(picOf(slotOf(cell, '05'))).toHaveAttribute('data-pic', 'there')
  await cell.click()
  const spread = table(page)
  const slot = slotOf(spread, '05')
  const under = slot.locator('img.pk-pic-under')
  await expect(under).toHaveCount(1)
  expect(await under.getAttribute('src')).toMatch(/\/05-640\.webp$/)
  await expectBox(under, await box(slot))
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'wait')
  // paint: the stand-in's colour, not the tone
  expect(await middle(slot)).toEqual(STAND_IN_05)
  photoNet.release()
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'there')
  await expect(slot.locator('img')).toHaveCount(1)
  expect(await slot.locator('img').getAttribute('src')).toMatch(
    /\/05-1600\.webp$/,
  )
})

test('check 5: a cell and the tiles wait in their tones; a cell below the edge is not asked', async ({
  page,
}) => {
  await open(page, 'tray-photos', 'Photos arriving')
  // the cell of pages 7–8: the frame of 05, 133 × 99.75, its tone
  const cell = page.getByRole('group', { name: 'Pages 7–8' })
  const slot = slotOf(cell, '05')
  await expectBox(slot, { width: 133, height: 99.75 })
  expect(await css(slot, 'background-color')).toBe(TONE_05)
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'wait')
  expect(await middle(slot)).toEqual(rgb(TONE_05))
  // tile 03: placed, waiting, its tone at 0.38 with the tick and its shadow
  const t03 = tile(page, '03')
  await t03.scrollIntoViewIfNeeded()
  expect(await css(t03, 'background-color')).toBe(TONE_03)
  expect(await css(t03, 'opacity')).toBe('0.38')
  expect(await css(t03, 'box-shadow')).toBe(CONTACT)
  await expect(picOf(t03)).toHaveAttribute('data-pic', 'wait')
  await expectBox(t03.locator('.pk-tile-mark'), { width: 14, height: 14 })
  // tile 90: unplaced, waiting, its tone at full strength
  const t90 = tile(page, '90')
  expect(await css(t90, 'background-color')).toBe(TONE_90)
  expect(await css(t90, 'opacity')).toBe('1')
  await expectBox(t90, { height: 63.89 })
  await expect(picOf(t90)).toHaveAttribute('data-pic', 'wait')
  expect(await middle(t90)).toEqual(rgb(TONE_90))
  // 88 and 01 are there
  await expect(picOf(tile(page, '88'))).toHaveAttribute('data-pic', 'there')
  await expect(picOf(tile(page, '01'))).toHaveAttribute('data-pic', 'there')
})

test('check 5: the whole book while its pictures arrive; a cell below the edge waits unasked', async ({
  page,
}) => {
  const asked: string[] = []
  page.on('request', (r) => asked.push(r.url()))
  await open(page, 'spread-list-panel', 'Photos arriving')
  const cell = page.getByRole('group', { name: 'Pages 7–8' })
  const slot = slotOf(cell, '05')
  await expectBox(slot, { width: 133, height: 99.75 })
  expect(await css(slot, 'background-color')).toBe(TONE_05)
  expect(await middle(slot)).toEqual(rgb(TONE_05))
  await expect(picOf(slotOf(cell, '06'))).toHaveAttribute('data-pic', 'there')

  // the last picture of the whole book, below the window's edge: lazy, waiting in its tone, its address not asked
  // (Chromium's own lazy margin, 1250 px, reaches past the book's end at 1440 × 900, so the scenario's hold keeps it)
  const far = page
    .getByRole('region', { name: 'Whole book' })
    .locator('.pk-pic')
    .last()
  expect((await box(far)).y).toBeGreaterThan(900)
  await expect(far).toHaveAttribute('loading', 'lazy')
  await expect(far).toHaveAttribute('data-pic', 'wait')
  const alt = (await far.getAttribute('alt')) ?? ''
  const id = PHOTOS.find((p) => p.alt === alt)?.id ?? ''
  expect(id).not.toBe('')
  const farSlot = far.locator(
    'xpath=ancestor::*[contains(@class, "pk-slot")][1]',
  )
  expect(await css(farSlot, 'background-color')).toBe(hex(photoOf(id).tone))
  expect(asked.filter((u) => u.endsWith(`/${id}-640.webp`))).toEqual([])
})

test('check 8: at Fit the ground is the picture’s own box, the paper beside it', async ({
  page,
  photoNet,
}) => {
  photoNet.hold((id) => id === '06')
  await open(page, 'photos-in-design', 'One line')
  const paper = page.locator('.pk-design-paper')
  // s1 is 06 on page 8, narrower than its frame: Fit leaves paper above and below it
  await page.locator('.pk-design-over [data-frame="s1"]').click()
  await page
    .getByRole('complementary', { name: 'Inspector' })
    .getByRole('radiogroup', { name: 'Fill or fit' })
    .getByRole('radio', { name: 'Fit' })
    .click()
  const slot = paper.locator('.pk-slot[data-fit="contain"]')
  await expect(slot).toHaveCount(1)
  const ground = slot.locator('.pk-slot-fit > span')
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'wait')
  expect(await css(ground, 'background-color')).toBe(hex(photoOf('06').tone))
  expect(await css(slot, 'background-color')).toBe('rgba(0, 0, 0, 0)')
  const g = await box(ground)
  const s = await box(slot)
  // 06 is narrower than its frame's box: paper above and below it
  expect(g.width).toBeCloseTo(s.width, 0)
  expect(g.height).toBeLessThan(s.height - 4)
  // paint: the paper above the ground, the tone in it
  const above = { x: s.width / 2, y: (g.y - s.y) / 2 }
  const inGround = { x: s.width / 2, y: g.y - s.y + g.height / 2 }
  const paperRgb = rgb(await css(paper, 'background-color'))
  const [p0, t0] = await pixelsAt(slot, [above, inGround])
  expect(p0?.slice(0, 3)).toEqual(paperRgb)
  expect(t0?.slice(0, 3)).toEqual(rgb(await css(ground, 'background-color')))
  photoNet.release()
  await expect(picOf(slot)).toHaveAttribute('data-pic', 'there')
  // the picture's own rect (contain, by its focus) is the ground's
  const shown = await picOf(slot).evaluate((img: HTMLImageElement) => {
    const r = img.getBoundingClientRect()
    const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight)
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k]
    const [fx, fy] = getComputedStyle(img)
      .objectPosition.split(' ')
      .map((v) => parseFloat(v) / 100)
    return {
      x: r.x + (r.width - w) * (fx ?? 0.5),
      y: r.y + (r.height - h) * (fy ?? 0.5),
      width: w,
      height: h,
    }
  })
  await expectBox(ground, shown)
  expect(await box(ground)).toEqual(g)
  const [p1] = await pixelsAt(slot, [above])
  expect(p1?.slice(0, 3)).toEqual(paperRgb)
})
