import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The inspector for several frames and for a locked frame in the new kit (redesign stage rd-design, item D13):
// Designer spec `rd-design` 3 (rows AlignSection, DistributeSection, OrderSection), 5 (IN10, IN11), 6 D13; hand-off
// 4.1 (locked, `05d`) and 4.3 (several, `08`, `08c`). Studio kit.css `.k-iseg.is-two`, `.k-order`,
// `.k-val.is-quiet`. At 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
const SLUG = 'inspector'
/** The inspector's left edge: the window less its 300. */
const LEFT = 1140
/** Under the header (56 + 65.9). */
const TOP = 121.9
const INK_2: readonly number[] = [91, 95, 89]
const INK_3: readonly number[] = [142, 146, 139]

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

type Box = Record<'x' | 'y' | 'width' | 'height', number>

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page, name: string) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
const lock = (page: Page) => panel(page).getByRole('switch', { name: 'Lock' })
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })

/** The darkest paint of a box, per channel (text: its stems carry the text's own colour). */
async function darkest(loc: Locator): Promise<number[]> {
  const b = await box(loc)
  const pts = Array.from(
    { length: Math.floor(b.width) * Math.floor(b.height) },
    (_, i) => ({
      x: i % Math.floor(b.width),
      y: Math.floor(i / Math.floor(b.width)),
    }),
  )
  const px = await pixelsAt(loc, pts)
  const painted = px.filter((c) => c.length === 4)
  expect(painted.length, 'no pixels').toBeGreaterThan(0)
  // each channel's own minimum: subpixel text puts a channel's full ink on a neighbouring pixel
  return [0, 1, 2].map((k) => Math.min(...painted.map((c) => c[k] ?? 255)))
}

/** Each channel within 6 of the wanted colour (the ink-2 and ink-3 steps are ~50 apart). */
function expectNear(probed: readonly number[], want: readonly number[]) {
  for (let i = 0; i < 3; i++)
    expect(
      Math.abs((probed[i] ?? -1) - (want[i] ?? 0)),
      `channel ${String(i)} of ${String(probed)}`,
    ).toBeLessThanOrEqual(6)
}

test.describe('IN11 Several, one locked', () => {
  test('D13: Align 79, Distribute 79, Order 115; the buttons 268, 96, 136 × 30; the header counts', async ({
    page,
  }) => {
    await open(page, 'Several, one locked')
    const head = panel(page).locator('.pk-insp-h')
    await expect(head.getByRole('heading', { level: 2 })).toHaveText('3 frames')
    await expect(head.locator('.pk-insp-sub')).toHaveText('2 photos, 1 empty')
    await expect(panel(page).locator('section.pk-sec')).toHaveCount(3)

    await expectBox(section(page, 'Align'), {
      x: LEFT,
      y: TOP,
      width: 300,
      height: 79,
    })
    const align = panel(page).getByRole('group', { name: 'Align' })
    await expectBox(align, {
      x: LEFT + 16,
      y: TOP + 35,
      width: 268,
      height: 30,
    })
    await expect(align.getByRole('button')).toHaveCount(6)
    await expect(align.getByRole('button').nth(0)).toHaveAccessibleName(
      'Align left',
    )

    await expectBox(section(page, 'Distribute'), { y: TOP + 79, height: 79 })
    const dist = panel(page).getByRole('group', { name: 'Distribute' })
    await expectBox(dist, {
      x: LEFT + 16,
      y: TOP + 79 + 35,
      width: 96,
      height: 30,
    })
    await expect(dist.getByRole('button')).toHaveCount(2)

    const orderTop = TOP + 158
    await expectBox(section(page, 'Order'), { y: orderTop, height: 115 })
    const order = panel(page).getByRole('group', { name: 'Order' })
    await expectBox(order, {
      x: LEFT + 16,
      y: orderTop + 35,
      width: 136,
      height: 30,
    })
    const layers = panel(page).locator('.pk-insp-layers')
    await expect(layers).toHaveText('layers 3–5 of 6')
    await expectBox(layers, { x: LEFT + 16 + 136 + 10 })
    const css = await layers.evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.fontSize, s.color]
    })
    expect(css).toEqual(['11.5px', 'rgb(91, 95, 89)'])
  })

  test('D13: `1 of 3 locked` 11.5 --ink-2 ends 8 px before the switch; the switch is off until all are locked', async ({
    page,
  }) => {
    await open(page, 'Several, one locked')
    const count = panel(page).locator('.pk-insp-count')
    await expect(count).toHaveText('1 of 3 locked')
    const track = panel(page).locator('.pk-insp-lock .pk-switch-track')
    const orderTop = TOP + 158
    // the Lock row 28 tall, 8 under the buttons; the switch 30 × 18 at x 254
    await expectBox(track, {
      x: LEFT + 254,
      y: orderTop + 35 + 30 + 8 + 5,
      width: 30,
      height: 18,
    })
    const c = await box(count)
    expect(Math.abs(c.x + c.width - (LEFT + 254 - 8))).toBeLessThanOrEqual(0.5)
    expect(
      await count.evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.fontSize, s.color]
      }),
    ).toEqual(['11.5px', 'rgb(91, 95, 89)'])
    // by paint: the count's stems are --ink-2, not the ink of the word `Lock`
    expectNear(await darkest(count), INK_2)

    await expect(lock(page)).not.toBeChecked()
    // the locked frame has its lock on the page
    await expect(page.locator('[data-frame="hand-1"]')).toHaveAttribute(
      'data-locked',
      '',
    )
    await track.click()
    await expect(lock(page)).toBeChecked()
    await expect(count).toHaveCount(0)
    await expect(
      panel(page).getByRole('button', { name: 'Align left' }),
    ).toBeDisabled()
    // on, it unlocks them all
    await track.click()
    await expect(lock(page)).not.toBeChecked()
    await expect(count).toHaveCount(0)
    await expect(page.locator('[data-frame="hand-1"]')).not.toHaveAttribute(
      'data-locked',
      '',
    )
  })

  test('D13: Align and Distribute move the others, the locked frame stays; Order moves the three as one', async ({
    page,
  }) => {
    await open(page, 'Several, one locked')
    const s1 = page.locator('[data-frame="s1"]')
    const s2 = page.locator('[data-frame="s2"]')
    const empty = page.locator('[data-frame="hand-1"]')
    const before = { s1: await box(s1), s2: await box(s2), e: await box(empty) }
    await panel(page).getByRole('button', { name: 'Align top' }).click()
    const top = Math.min(before.s1.y, before.s2.y, before.e.y)
    await expectBox(s1, { y: top })
    await expectBox(s2, { y: top })
    await expectBox(empty, before.e)

    // across, pages 7–8 as Arrange shows them run s1, s2 (88, 89 on page 7), the empty frame (page 8): s1 and the
    // locked empty frame are the outermost and hold their places, s2 between goes to equal gaps (23.5 mm each)
    const aligned = { s1: await box(s1), s2: await box(s2) }
    await panel(page)
      .getByRole('button', { name: 'Distribute horizontally' })
      .click()
    await expectBox(s1, aligned.s1)
    const gap =
      (before.e.x - (aligned.s1.x + aligned.s1.width) - aligned.s2.width) / 2
    expect(gap).toBeCloseTo(23.5 * (1056 / 560), 1)
    await expectBox(s2, {
      ...aligned.s2,
      x: aligned.s1.x + aligned.s1.width + gap,
    })
    await expectBox(empty, before.e)

    await panel(page).getByRole('button', { name: 'Send to back' }).click()
    await expect(panel(page).locator('.pk-insp-layers')).toHaveText(
      'layers 1–3 of 6',
    )
    await expect(
      panel(page).getByRole('button', { name: 'Send backward' }),
    ).toBeDisabled()
    await panel(page).getByRole('button', { name: 'Bring to front' }).click()
    await expect(panel(page).locator('.pk-insp-layers')).toHaveText(
      'layers 4–6 of 6',
    )
    await expect(
      panel(page).getByRole('button', { name: 'Bring forward' }),
    ).toBeDisabled()
  })
})

test.describe('IN10 Locked', () => {
  test('D13: locked single: five fields off, header `Page 8, locked`, Lock on; the words --ink-3 by paint', async ({
    page,
  }) => {
    await open(page, 'Locked')
    const head = panel(page).locator('.pk-insp-h')
    await expect(head.getByRole('heading', { level: 2 })).toHaveText('Photo')
    // 06 on page 8 (Round 89)
    await expect(head.locator('.pk-insp-sub')).toHaveText('Page 8, locked')
    await expect(lock(page)).toBeChecked()
    for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
      await expect(field(page, name)).toBeDisabled()
    await expect(field(page, 'X')).not.toBeFocused()
    await expectBox(section(page, 'Frame'), { y: TOP + 326.5, height: 274 })
    const label = panel(page).locator('.pk-insp-xy .pk-label').first()
    expect(await label.evaluate((el) => getComputedStyle(el).color)).toBe(
      'rgb(142, 146, 139)',
    )
    // by paint: the off word `X` is --ink-3
    expectNear(await darkest(label), INK_3)
    // the lock on the page
    await expect(page.locator('[data-frame="s1"]')).toHaveAttribute(
      'data-locked',
      '',
    )
  })
})
