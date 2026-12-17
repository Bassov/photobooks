import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { type Box, resting, restingIn } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// Fill empty frames and the layouts by key in Design, new kit (redesign stage rd-design, item D19): Designer spec
// `rd-design` 4.8, 5 (`photos-in-design` PD06–PD09), 6 D19; hand-off `rd-design` 4.8 (`39`). Pages 7–8,
// 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
const ONE = '1 photo placed in the empty frame on page 8'
// The sample book leaves three photos unplaced (88, 89, 90); pages 7–8 as Arrange shows them hold 88 and 89 (hand-off
// switch-accept C2), so one, 90, is left for a fill of the spread as it stands
const FOUR = '1 photo placed. 3 frames are still empty'
const LEFT_OVER = '3 photos placed. 3 frames are still empty'
const NO_FRAMES = 'No empty frames in the book'
const ALL_PLACED = 'Every photo is placed'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/photos-in-design?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  await expect
    .poll(
      async () => {
        const b = await resting(loc)
        return Object.entries(want).every(
          ([k, v]) => Math.abs(b[k as keyof Box] - v) <= 0.5,
        )
      },
      { message: `${loc.toString()} ${JSON.stringify(want)}` },
    )
    .toBe(true)
}

const tray = (page: Page) => page.locator('footer.pk-frame-tray')
const fill = (page: Page) =>
  page.getByRole('button', { name: 'Fill empty frames' })
const toast = (page: Page) => page.locator('.pk-toast')
const undo = (page: Page) => toast(page).getByRole('button', { name: 'Undo' })
const tip = (page: Page) => page.getByRole('tooltip')
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
/** A photo drawn on the spread, by its number: the sample book's file at any width (`…/NN-160.webp`). */
const placed = (page: Page, nn: string) =>
  page.locator(`.pk-design-paper img[src*="/${nn}-"]`)
const status = (page: Page) => page.locator('.pk-table-status')

/** Off: rd-frame's off look, still focusable, its tooltip says why under the pointer. */
async function expectOff(page: Page, why: string) {
  await expect(fill(page)).toHaveAttribute('aria-disabled', 'true')
  const ink3 = await fill(page).evaluate((el) => {
    const s = el.appendChild(document.createElement('span'))
    s.style.color = 'var(--ink-3)'
    const c = getComputedStyle(s).color
    s.remove()
    return c
  })
  await expect(fill(page)).toHaveCSS('color', ink3)
  await page.mouse.move(10, 10)
  await fill(page).hover()
  await expect(tip(page)).toHaveText(why)
  await expectBox(tip(page), { y: 790, height: 28 })
}

/** Records when the next key goes down and when the status line starts to leave (`is-out`). */
async function watchStatus(page: Page) {
  await page.evaluate(() => {
    const note = { pressed: 0 } as { pressed: number; out?: number }
    ;(window as unknown as { layNote: typeof note }).layNote = note
    window.addEventListener(
      'keydown',
      () => (note.pressed = performance.now()),
      { capture: true, once: true },
    )
    new MutationObserver((_, obs) => {
      if (
        note.out === undefined &&
        document.querySelector('.pk-table-status.is-out')
      ) {
        note.out = performance.now()
        obs.disconnect()
      }
    }).observe(document.body, {
      subtree: true,
      attributes: true,
      childList: true,
    })
  })
  return () =>
    page.evaluate(() => {
      const n = (
        window as unknown as { layNote: { pressed: number; out?: number } }
      ).layNote
      return n.out === undefined ? -1 : n.out - n.pressed
    })
}

test.describe('kit next: Design, Fill empty frames and layouts by key (rd-design D19)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('PD06 Fill empty frames, one photo: the toast and its Undo; then off with its reason', async ({
    page,
  }) => {
    await open(page, 'Fill empty frames, one photo')
    await expect(toast(page)).toContainText(ONE)
    await expectBox(toast(page), { x: 543.5, y: 690, width: 353, height: 36 })
    await expect(undo(page)).toBeVisible()
    await expect(placed(page, '90')).toHaveCount(1)
    await expect(tray(page)).toContainText('91 of 91 placed')
    // beside the folder button `Thailand 2026` (159 wide): at 976
    await expectBox(fill(page), { x: 976, y: 833.5, width: 143, height: 34 })
    await expectOff(page, NO_FRAMES)
    // Undo empties the frame again and the button is on
    await undo(page).click()
    await expect(toast(page)).toHaveCount(0)
    await expect(placed(page, '90')).toHaveCount(0)
    await expect(tray(page)).toContainText('90 of 91 placed')
    await expect(fill(page)).not.toHaveAttribute('aria-disabled', 'true')
  })

  test('the toast is painted over the table: its ground and its words', async ({
    page,
  }) => {
    await open(page, 'Fill empty frames, one photo')
    await expect(toast(page)).toContainText(ONE)
    const table = page.locator('main.pk-frame-table')
    // the toast fades in (pk-toast-fade): read its paint only once that animation has finished
    const t = await restingIn(table, toast(page))
    const ground = await toast(page).evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    const rgb = (ground.match(/\d+/g) ?? []).slice(0, 3).map(Number)
    const y = t.y + t.height / 2
    const [edge, beside] = await pixelsAt(table, [
      { x: t.x + 6, y },
      { x: t.x - 12, y },
    ])
    const far = (a: readonly number[], c: readonly number[]) =>
      Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - (c[i] ?? 0))))
    // inside its left padding the toast's own ground is painted, unlike the table just beside it
    expect(far(edge ?? [], rgb)).toBeLessThanOrEqual(6)
    expect(far(beside ?? [], rgb)).toBeGreaterThan(40)
  })

  test('Photos shown: Fill fills page 8 with the first unplaced photo in one step of Undo', async ({
    page,
  }) => {
    await open(page, 'Photos shown')
    await expect(fill(page)).not.toHaveAttribute('aria-disabled', 'true')
    await fill(page).hover()
    // on, it has no tooltip
    await expect(tip(page)).toHaveCount(0)
    await fill(page).click()
    await expect(toast(page)).toContainText(ONE)
    await expect(placed(page, '90')).toHaveCount(1)
    // Ctrl Z takes the fill back as one step
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Control+z')
    await expect(placed(page, '90')).toHaveCount(0)
    await expect(fill(page)).not.toHaveAttribute('aria-disabled', 'true')
  })

  test('four empty frames: the unplaced photos go in and the toast says so', async ({
    page,
  }) => {
    await open(page, 'Photos shown')
    const paper = await resting(page.locator('.pk-design-paper'))
    // three frames drawn on page 7's free columns (the Frame tool goes back to Select after each)
    for (const [x, y] of [
      [40, 40],
      [40, 200],
      [110, 40],
    ] as const) {
      await page.locator('.pk-design-table').focus()
      await page.keyboard.press('f')
      await page.mouse.move(paper.x + x, paper.y + y)
      await page.mouse.down()
      await page.mouse.move(paper.x + x + 60, paper.y + y + 70, { steps: 6 })
      await page.mouse.up()
    }
    await expect(
      page.locator('.pk-design-paper .pk-slot[data-kind="empty"]'),
    ).toHaveCount(4)
    await fill(page).click()
    await expect(toast(page)).toContainText(FOUR)
    await expect(placed(page, '90')).toHaveCount(1)
    await expect(tray(page)).toContainText('91 of 91 placed')
  })

  test('PD07 Fill, frames left over: the toast counts the frames left; off: every photo is placed', async ({
    page,
  }) => {
    await open(page, 'Fill, frames left over')
    await expect(toast(page)).toContainText(LEFT_OVER)
    await expectBox(toast(page), { x: 553.5, y: 690, width: 333, height: 36 })
    await expect(undo(page)).toBeVisible()
    await expect(tray(page)).toContainText('91 of 91 placed')
    for (const nn of ['88', '89', '90'])
      await expect(placed(page, nn)).toHaveCount(1)
    await expectOff(page, ALL_PLACED)
    await undo(page).click()
    await expect(placed(page, '89')).toHaveCount(0)
    await expect(
      page.locator('.pk-design-paper .pk-slot[data-kind="empty"]'),
    ).toHaveCount(4)
  })

  test('PD08 Fill off: the button off, its tooltip standing; a layout key says only one fits', async ({
    page,
  }) => {
    await open(page, 'Fill off')
    await expect(fill(page)).toHaveAttribute('aria-disabled', 'true')
    await expect(tip(page)).toHaveText(NO_FRAMES)
    // the button stands beside the folder button `Thailand 2026` (at 976): its tooltip at 953
    await expectBox(tip(page), { x: 953, y: 790, width: 189, height: 28 })
    // off does nothing
    await fill(page).click({ force: true })
    await expect(toast(page)).toHaveCount(0)
    // five photos on pages 7–8: only Hero + grid has a frame for each
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Shift+BracketRight')
    await expect(status(page)).toHaveText('Only one layout fits these photos')
    await expect(frame(page, 'hand-1')).toHaveCount(1)
  })

  test('PD09 A layout by key: Layout 2 of 5, Hero + grid; Shift [ and Shift ] step, the line stands 2.5 s', async ({
    page,
  }) => {
    await open(page, 'A layout by key')
    await expect(status(page)).toHaveText('Layout 2 of 5, Hero + grid')
    await expect(status(page).locator('b')).toHaveText('Hero + grid')
    await expect(status(page).locator('b')).toHaveCSS('font-weight', '600')
    await expectBox(status(page), { x: 483.5, y: 68, width: 173, height: 28 })
    await expectBox(frame(page, 'hero'), {
      x: 230.56,
      y: 256.93,
      width: 299.82,
      height: 159.34,
    })
    await expectBox(frame(page, 'hand-1'), { x: 609.59, y: 425.7 })
    // Shift [ goes back to the first: four frames, the empty one gone
    await page.locator('.pk-design-table').focus()
    const stood = await watchStatus(page)
    await page.keyboard.press('Shift+BracketLeft')
    await expect(status(page)).toHaveText('Layout 1 of 5, Three and one')
    await expect(frame(page, 'hand-1')).toHaveCount(0)
    // the hero's photo, the sample book's 05
    await expect(placed(page, '05')).toHaveCount(1)
    await expect.poll(stood, { timeout: 5000 }).toBeGreaterThan(0)
    const ms = await stood()
    expect(ms).toBeGreaterThanOrEqual(2450)
    expect(ms).toBeLessThan(2900)
    await expect(status(page)).toHaveCount(0)
    // Shift ] comes back to Hero + grid, its frames where they were
    await page.keyboard.press('Shift+BracketRight')
    await expect(status(page)).toHaveText('Layout 2 of 5, Hero + grid')
    await expectBox(frame(page, 'hero'), {
      x: 230.56,
      y: 256.93,
      width: 299.82,
      height: 159.34,
    })
    await expect(frame(page, 'hand-1')).toHaveCount(1)
    // and round the end: Shift ] four times more comes to the first again
    for (const name of [
      'Layout 3 of 5, Four on a line',
      'Layout 4 of 5, Wave and two',
      'Layout 5 of 5, Contact sheet',
      'Layout 1 of 5, Three and one',
    ]) {
      await page.keyboard.press('Shift+BracketRight')
      await expect(status(page)).toHaveText(name)
    }
  })
})
