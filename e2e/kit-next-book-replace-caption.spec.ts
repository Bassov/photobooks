import type { Locator, Page } from '@playwright/test'
import { photoOf, photoSrc } from '../uikit/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { drawnTile } from './fixtures/trayStrip'

// The new kit's Replace through the tray and the caption (redesign stage rd-book, item B9): Designer spec `rd-book`
// 3 (`CaptionField`: 13 / 1.35, padding 4 8, radius 4, 1 px ink + the object's shadow, 9 px under the photo, the
// box 8 px left of it, 25.55 tall), 6 (B9) and the hand-off 4.5; scenarios DP08 on `#/full/drag-place-replace`,
// PW02, PW03 on `#/full/pasteboard-workspace` (R1, round 87 M265: 06's own frame, caption `Bangkok, June`). Real
// pointer and keys; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const REPLACING = 'Click a photo in the tray for this frame. Esc keeps this one'
const CAPTION = 'Bangkok, June'

/** Pages 7–8 on the table at 1440 × 900: the paper 1384 wide at (28, 133); the spread is 560 × 210 mm. */
const PAPER = { x: 28, y: 133, width: 1384 }
const MM = PAPER.width / 560
const frameBox = (x: number, y: number, w: number, h: number) => ({
  x: PAPER.x + x * MM,
  y: PAPER.y + y * MM,
  width: w * MM,
  height: h * MM,
})
/** kit.js `F.hero` (R2 `Hero + grid`, DP08); TALL: 06's own frame on 7–8 in R1, the sample as it is (PW02, PW03). */
const HERO = frameBox(100, 18, 159, 84.5)
const TALL = frameBox(362.6, 18.9, 114.8, 172.2)
/** `03f`: the caption field under the tall photo (spec 6 B9): 8 px left of it, 9 px under it, 25.55 tall. */
const FIELD = {
  x: TALL.x - 8,
  y: TALL.y + TALL.height + 9,
  width: 104.72,
  height: 25.55,
}

/** Tray tiles by what they show (the Thailand book, R2 `Hero + grid` on 7–8: 05 the hero, 89 in the second small
 *  frame, 90 unplaced). */
const TILE = {
  '05': photoOf('05').alt,
  '90': photoOf('90').alt,
  '89': photoOf('89').alt,
} as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-still')
  await page.evaluate(() => document.fonts.ready)
}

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

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const spread = (page: Page) => page.getByRole('group', { name: 'Pages 7–8' })
const slot = (page: Page, i: number) =>
  spread(page).locator(`.pk-slot[data-slot="${String(i)}"]`)
const ring = (page: Page) => page.locator('.pk-pif')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const toggle = (page: Page, name: 'Replace' | 'Caption') =>
  bar(page).getByRole('button', { name })
const status = (page: Page) => page.locator('.pk-table-status')
const tile = (page: Page, id: keyof typeof TILE) =>
  page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name: TILE[id], exact: true })
const field = (page: Page) => page.getByRole('textbox', { name: 'Caption' })
const resting = (page: Page) => spread(page).locator('.pk-caption')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })

/** Frame `i` shows photo `nn` of the series (waits for the spread to follow). On a swap the picture drawn before
 *  lies under the frame's own (`.pk-pic-under`) until it has drawn; once settled the frame holds that one picture. */
const expectPhoto = async (page: Page, i: number, nn: keyof typeof TILE) => {
  await expect(
    slot(page, i).locator('img.pk-pic:not(.pk-pic-under)'),
  ).toHaveAttribute('src', photoSrc(nn, 1600))
  await expect(slot(page, i).locator('img')).toHaveCount(1)
}

/** A colour over another at an alpha, as the screen paints it. */
const over = (top: number[], alpha: number, under: number[]) =>
  top.map((c, i) => c * alpha + (under[i] ?? 0) * (1 - alpha))
const rgbOf = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number)

test.describe('drag-place-replace', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('DP08 Replace: on at 24 %, the status line, the tile under the pointer lifts 3 px without a cross', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Replace')
    await expectBox(ring(page), HERO)
    await expect(toggle(page, 'Replace')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(status(page)).toHaveText(REPLACING)
    await expect(status(page).locator('b')).toHaveText('Esc')

    // Replace on: the bar's 24 % tint, by paint (the bar's ink under it)
    const on = toggle(page, 'Replace')
    expect(await css(on, 'background-color')).toBe('rgba(244, 245, 241, 0.24)')
    const barBg = rgbOf(await css(bar(page), 'background-color'))
    const [b, r] = [await box(bar(page)), await box(on)]
    const [lit = []] = await pixelsAt(bar(page), [
      { x: r.x - b.x + 3, y: r.y - b.y + 3 },
    ])
    const want = over([244, 245, 241], 0.24, barBg)
    expect(lit).toHaveLength(4)
    // the blend is stored in 8 bits: within 1.5 of the exact mix
    for (const [i, c] of lit.slice(0, 3).entries())
      expect(
        Math.abs(c - (want[i] ?? -9)),
        `channel ${String(i)}`,
      ).toBeLessThanOrEqual(1.5)

    // the tile under the pointer: up 3 px over 120 ms, no cross
    const t = tile(page, '90')
    await t.scrollIntoViewIfNeeded()
    const rest = await box(t)
    await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2)
    await expect(t).toHaveAttribute('data-hovered', 'true')
    expect(await css(t, 'transition-duration')).toContain('0.12s')
    await expect.poll(async () => (await box(t)).y).toBeCloseTo(rest.y - 3, 1)
    await expect(t.locator('button, [role="button"]')).toHaveCount(0)
    await expect(page.locator('.pk-tray')).toHaveAttribute('data-choose', '')
  })

  test('DP08 Replace: a click places the photo and switches Replace off; a placed tile swaps', async ({
    page,
  }) => {
    await open(page, 'drag-place-replace', 'Replace')
    await expectPhoto(page, 0, '05')
    await expect(tile(page, '90')).not.toHaveAttribute('data-placed', '')
    await expect(tile(page, '05')).toHaveAttribute('data-placed', '')

    await tile(page, '90').click()
    await expectPhoto(page, 0, '90')
    await expect(toggle(page, 'Replace')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(status(page)).toHaveCount(0)
    // the photo stays selected; the one it replaced goes back to the tray
    await expectBox(ring(page), HERO)
    // the strip draws the tiles near its view (perf-thumb-warm-slice): each tile scrolled to
    await drawnTile(page.locator('.pk-tray-strip'), '90')
    await expect(tile(page, '90')).toHaveAttribute('data-placed', '')
    await drawnTile(page.locator('.pk-tray-strip'), '05')
    await expect(tile(page, '05')).not.toHaveAttribute('data-placed', '')
    await expect(page.locator('.pk-tray-l1')).toContainText('90 of 91 placed')

    // Replace off: a click on a tile picks it and the frame keeps its photo
    await tile(page, '05').click()
    await expectPhoto(page, 0, '90')

    // one step of Undo
    await page.keyboard.press('Control+z')
    await expectPhoto(page, 0, '05')
    await expect(tile(page, '05')).toHaveAttribute('data-placed', '')

    // a placed tile: the two photos swap frames
    await toggle(page, 'Replace').click()
    await expect(toggle(page, 'Replace')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await drawnTile(page.locator('.pk-tray-strip'), '89')
    await tile(page, '89').click()
    await expectPhoto(page, 0, '89')
    await expectPhoto(page, 2, '05')
    await expect(toggle(page, 'Replace')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expectBox(ring(page), HERO)

    // Esc with Replace on keeps this one
    await toggle(page, 'Replace').click()
    await page.keyboard.press('Escape')
    await expect(toggle(page, 'Replace')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expectPhoto(page, 0, '89')
    await expect(ring(page)).toHaveCount(1)
  })
})

test.describe('pasteboard-workspace', () => {
  test('PW02 Caption typed: the field in place under the tall photo, its box and look', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Caption typed')
    await expectBox(ring(page), TALL)
    await expect(toggle(page, 'Caption')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue(CAPTION)
    await expectBox(field(page), FIELD)
    const f = field(page)
    expect(await css(f, 'font-size')).toBe('13px')
    expect(await css(f, 'line-height')).toBe('17.55px')
    expect(await css(f, 'color')).toBe(INK)
    expect(await css(f, 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await css(f, 'padding')).toBe('4px 8px')
    expect(await css(f, 'border-radius')).toBe('4px')
    expect(
      (await css(f, 'box-shadow')).startsWith(`${INK} 0px 0px 0px 1px, `),
    ).toBe(true)
    // the first letter under the photo's left edge, the box 9 px under the photo
    expect(Math.abs(FIELD.x + 8 - TALL.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(FIELD.y - 9 - (TALL.y + TALL.height))).toBeLessThanOrEqual(
      0.5,
    )

    // by paint: the page's white in the padding, the text in ink over the photo's paper
    const [pad = []] = await pixelsAt(f, [{ x: 3, y: FIELD.height / 2 }])
    expect(pad.slice(0, 3)).toEqual([255, 255, 255])
    const line = await pixelsAt(
      f,
      Array.from({ length: 60 }, (_, i) => ({ x: 9 + i * 2, y: 12.5 })),
    )
    expect(line.filter((c) => (c[0] ?? 255) < 90).length).toBeGreaterThan(3)
  })

  test('PW02 Caption typed: Enter keeps it, Esc leaves the old one, it grows to the photo + 16 then scrolls', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Caption typed')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    await expect(resting(page)).toHaveText(CAPTION)
    await expect(toggle(page, 'Caption')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expectBox(ring(page), TALL)

    // Esc: the old caption stays, the photo stays selected
    await toggle(page, 'Caption').click()
    await expect(field(page)).toHaveValue(CAPTION)
    await page.keyboard.type(' at noon')
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await expect(resting(page)).toHaveText(CAPTION)
    await expect(ring(page)).toHaveCount(1)

    // a long caption: the field stops at the photo's width + 16 and scrolls inside on one line
    await toggle(page, 'Caption').click()
    await page.keyboard.type(', the north shore in the late afternoon light')
    // the field takes its text's width on the render step after a key (its twin's ResizeObserver), so the width
    // is waited for: right after the last keys it can still be the width of a letter or two before
    await expect
      .poll(async () =>
        Math.abs((await box(field(page))).width - (TALL.width + 16)),
      )
      .toBeLessThanOrEqual(0.5)
    await expectBox(field(page), { height: FIELD.height })
    expect(
      await field(page).evaluate((el) => el.scrollWidth > el.clientWidth),
    ).toBe(true)
    // a click elsewhere (the bare paper right of the photo) keeps it
    await page.mouse.click(TALL.x + TALL.width + 40, PAPER.y + 60)
    await expect(field(page)).toHaveCount(0)
    await expect(resting(page)).toContainText('late afternoon light')
  })

  test('PW03 Caption at rest: the book’s type under the photo; a double click edits; empty → toast with Undo', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Caption at rest')
    await expect(field(page)).toHaveCount(0)
    await expect(ring(page)).toHaveCount(0)
    const c = resting(page)
    await expect(c).toHaveText(CAPTION)
    // engine.css `.pb-caption`: 0.8 cqw of the paper, ink 2, one line; the first letter under the photo's edge
    expect(Number.parseFloat(await css(c, 'font-size'))).toBeCloseTo(
      PAPER.width * 0.008,
      2,
    )
    expect(await css(c, 'color')).toBe(INK_2)
    expect(await css(c, 'white-space')).toBe('nowrap')
    const pad = Number.parseFloat(await css(c, 'padding-left'))
    expect(Math.abs((await box(c)).x + pad - TALL.x)).toBeLessThanOrEqual(0.5)
    expect((await box(c)).y).toBeGreaterThan(TALL.y + TALL.height)

    // a double click: the tall photo selected, Caption on, the field over the caption with its words
    await c.dblclick()
    await expectBox(ring(page), TALL)
    await expect(toggle(page, 'Caption')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(field(page)).toHaveValue(CAPTION)
    await expectBox(field(page), FIELD)
    await expect(resting(page)).toHaveCount(0)

    // empty: the caption is removed, a toast with Undo puts it back
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    await expect(resting(page)).toHaveCount(0)
    const t = toast(page, 'Caption removed')
    await expect(t).toBeVisible()
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect(resting(page)).toHaveText(CAPTION)
  })
})
