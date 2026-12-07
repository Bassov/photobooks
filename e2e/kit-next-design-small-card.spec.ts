import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's card Small frame (redesign stage rd-design, item D25): Designer spec rd-masters-1 3.4 and its
// section 6 line "The card: four figures 300, 330, 400, 300 wide; figure 3's six frames show 8, 8, 4, 4, 4, 4
// handles". Stages and captions as the Turn cursor card's (rd-design-1 3.3). Figure 3 holds the real `Handles`.

const NEXT = '/uikit/next/'
const GROUND = [238, 240, 236, 255] // #eef0ec
const SURFACE = [250, 251, 248, 255] // --surface #fafbf8
const INK = [18, 19, 17, 255] // --ink

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof Box] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof Box])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

test.describe('rd-masters-1 D25: the card Small frame', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${NEXT}#/components`)
    await page.evaluate(() => document.fonts.ready)
  })

  test('four figures 300, 330, 400, 300 wide, stages 230 tall, the card registered after Turn cursor', async ({
    page,
  }) => {
    const card = page.locator('#card-small-frame')
    await expect(card).toBeVisible()
    await expect(card).toContainText(
      'Which handles a selected frame shows, by its size on the screen. Under 48 px a side is short',
    )
    // after the Turn cursor card in the page's order
    await expect(
      page.locator('#card-turn-cursor ~ [id^="card-"]').first(),
    ).toHaveId('card-small-frame')
    await card.scrollIntoViewIfNeeded()
    const figures = card.locator('figure')
    await expect(figures).toHaveCount(4)
    for (const [i, w] of [300, 330, 400, 300].entries()) {
      await expectBox(figures.nth(i), { width: w })
      await expectBox(figures.nth(i).locator('.pk-sfstage'), {
        width: w,
        height: 230,
      })
    }
    await expect(card.locator('figcaption b')).toHaveText([
      'Both sides 48 px or more:',
      'On the line, and outside it.',
      'Three sets, at their real size.',
      'What the pointer meets',
    ])
    // figure 4: the turn cursor's picture, image 0, three times its size
    const cur = figures.nth(3).locator('.pk-turncur')
    await expect(cur).toHaveCount(1)
    await expectBox(cur, { width: 72, height: 72 })
  })

  test('figure 3: six frames at their real size with the real Handles: 8, 8, 4, 4, 4, 4', async ({
    page,
  }) => {
    const fig = page.locator('#card-small-frame figure').nth(2)
    await fig.scrollIntoViewIfNeeded()
    // id, size, set, handles, label, a handle centre's distance out of the box (on the line: 0)
    const sizes = [
      ['96x60', 96, 60, 'line', 8, 'eight, on the line', 0],
      ['48x48', 48, 48, 'line', 8, 'eight, on the line', 0],
      ['96x24', 96, 24, 'sides', 4, 'four, at the sides', 6.5],
      ['24x48', 24, 48, 'sides', 4, 'four, at the sides', 6.5],
      ['40x40', 40, 40, 'corners', 4, 'four, at the corners', 6.5],
      ['9.4x9.4', 9.4, 9.4, 'corners', 4, 'four, at the corners', 6.5],
    ] as const
    const cells = fig.locator('[data-size]')
    await expect(cells).toHaveCount(6)
    for (const [i, [id, w, h, mode, count, words, outBy]] of sizes.entries()) {
      const cell = cells.nth(i)
      await expect(cell).toHaveAttribute('data-size', id)
      const frame = cell.locator('i')
      await expectBox(frame, { width: w, height: h })
      await expect(cell.locator('.pk-handles')).toHaveAttribute(
        'data-handles',
        mode,
      )
      await expect(cell.locator('.pk-handle')).toHaveCount(count)
      await expect(cell.locator(':scope > span')).toHaveText(
        `${String(w)} × ${String(h)}${words}`,
      )
      // every handle 9 × 9 at the real size; on the line, or 6.5 px outside it on a small frame
      const fb = await box(frame)
      for (const hb of await Promise.all(
        (await cell.locator('.pk-handle').all()).map(box),
      )) {
        expect(Math.abs(hb.width - 9)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(hb.height - 9)).toBeLessThanOrEqual(0.5)
        const c = centre(hb)
        const out = Math.max(
          fb.x - c.x,
          c.x - (fb.x + fb.width),
          fb.y - c.y,
          c.y - (fb.y + fb.height),
        )
        expect(Math.abs(out - outBy)).toBeLessThanOrEqual(0.5)
      }
    }
  })

  test("paint: figure 3's handles show on the ground #eef0ec, surface in an ink ring", async ({
    page,
  }) => {
    const fig = page.locator('#card-small-frame figure').nth(2)
    await fig.scrollIntoViewIfNeeded()
    const stage = fig.locator('.pk-sfstage')
    const sb = await box(stage)
    const at = (p: { x: number; y: number }) => ({
      x: p.x - sb.x,
      y: p.y - sb.y,
    })
    // 96 × 60: the `n` handle on the line; the ground 14 px under it; its ring 5.5 px above its centre
    const big = fig.locator('[data-size="96x60"]')
    const n = centre(await box(big.locator('[data-handle="n"]')))
    // 9.4 × 9.4: the ground in the frame's middle; the `nw` handle outside its corner
    const tiny = fig.locator('[data-size="9.4x9.4"]')
    const mid = centre(await box(tiny.locator('i')))
    const nw = centre(await box(tiny.locator('[data-handle="nw"]')))
    // the ring (1.5 px ink from 4.5 to 6 px above the centre) is read on the four whole pixel rows
    // 4 to 7 px up: where the card stands on the page decides whether one row is solid ink or two
    // rows share it, so the rows' ink coverage is summed (1.5 px of ink, whatever the phase)
    const [handle, ground, tinyGround, tinyHandle, ...ring] = await pixelsAt(
      stage,
      [
        at(n),
        at({ x: n.x, y: n.y + 14 }),
        at(mid),
        at(nw),
        ...[4, 5, 6, 7].map((up) => at({ x: n.x, y: n.y - up })),
      ],
    )
    expect(handle).toEqual(SURFACE)
    expect(ground).toEqual(GROUND)
    const lum = (px: number[] | undefined) =>
      ((px?.at(0) ?? 0) + (px?.at(1) ?? 0) + (px?.at(2) ?? 0)) / 3
    // paper either side of the ring: the surface inside, the ground outside (mean of the two)
    const paper = (lum(SURFACE) + lum(GROUND)) / 2
    const inkPx = ring.reduce(
      (sum, px) => sum + Math.max(0, (paper - lum(px)) / (paper - lum(INK))),
      0,
    )
    expect(Math.abs(inkPx - 1.5)).toBeLessThanOrEqual(0.2)
    expect(tinyGround).toEqual(GROUND)
    expect(tinyHandle).toEqual(SURFACE)
  })
})
