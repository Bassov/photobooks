import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The frame menu in Design in the new kit (redesign stage rd-design, item D14): Designer spec `rd-design` 2
// (`FrameMenu`), 5 (`frame-context-menu` FM01–FM06), 6 (D14); hand-off rd-design 4.4 (`05c`, `39`, `08`). Numbers are
// the Studio's at 1440 × 900, ≤ 0.5 px; colours exact. The stills' menus stand 8 px in from the window's left edge
// (the kit's floating rule; the mock-ups draw them at 5 and 7).

const NEXT = '/uikit/'
const SLUG = 'frame-context-menu'
/** The paper at Fit: its top left corner and px a mm (1056 / 560). */
const PAPER = { x: 42.03, y: 222.96 }
const PX_MM = 1056 / 560
/** The hero on page 7: 05, the whole page (0, 0, 280 × 210 mm). */
const HERO = { x: PAPER.x, y: PAPER.y, width: 280 * PX_MM, height: 210 * PX_MM }
/** The hero's lower left corner on whole pixels (as the mock-ups round a menu's place): x 42, y 619. */
const CORNER_X = Math.round(HERO.x)
const CORNER_Y = Math.round(HERO.y + HERO.height)
/** The menu's top there: 448 tall, it has no room under y 619 in the 900 px window, so it stands above the corner,
 *  its foot on it (y 171). */
const MENU_AT_CORNER_Y = CORNER_Y - 448
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const EDGE = 8

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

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

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

const menu = (page: Page) => page.getByRole('menu', { name: 'Frame' })
const row = (page: Page, name: string) =>
  menu(page).getByRole('menuitem', { name, exact: true })
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const layer = (page: Page) => page.locator('.pk-insp-capline')
const labels = (page: Page) =>
  menu(page).locator('.pk-mi-label').allTextContents()

/** The darkest pixel of a row's words (the sum of its three channels). */
async function darkest(rowLoc: Locator) {
  const label = rowLoc.locator('.pk-mi-label')
  const b = await box(label)
  const pts = []
  for (let y = 1; y < b.height - 1; y += 1)
    for (let x = 0; x < b.width; x += 1) pts.push({ x, y })
  const px = await pixelsAt(label, pts)
  const sum = ([r = 255, g = 255, bl = 255]: readonly number[]) => r + g + bl
  return px
    .map((p) => p.slice(0, 3))
    .reduce((min, p) => (sum(p) < sum(min) ? p : min), [255, 255, 255])
}

test.describe('FM01 Photo frame', () => {
  test('the menu beside the hero: 214 × 448, padding 6, radius 12, the rows of a photo frame', async ({
    page,
  }) => {
    await open(page, 'Photo frame')
    await expect(menu(page)).toBeVisible()
    // `05c`: 12 px left of the frame, 6 px over its top (the paper's top: 217); the window's 8 px keep it in
    await expectBox(menu(page), {
      x: EDGE,
      y: Math.round(HERO.y - 6),
      width: 214,
      height: 448,
    })
    expect(await css(menu(page), ['padding', 'border-radius'])).toEqual({
      padding: '6px',
      'border-radius': '12px',
    })
    expect(await labels(page)).toEqual([
      'Replace photo…',
      'Remove photo',
      'Fit photo to frame',
      'Crop',
      'Cut',
      'Copy',
      'Paste',
      'Duplicate',
      'Bring to front',
      'Bring forward',
      'Send backward',
      'Send to back',
      'Lock',
      'Delete frame',
    ])
    await expect(menu(page).locator('.pk-msep')).toHaveCount(4)
  })

  test('a row 28 tall in 13 px, its key at the right in mono 11.5 --ink-2; the rule 1 px, margin 5 4', async ({
    page,
  }) => {
    await open(page, 'Photo frame')
    const cut = row(page, 'Cut Ctrl X')
    const m = await box(menu(page))
    await expectBox(cut, { height: 28, x: m.x + 6, width: 214 - 12 })
    expect((await css(cut, ['font-size']))['font-size']).toBe('13px')
    const key = cut.locator('.pk-mi-keys')
    await expect(key).toHaveText('Ctrl X')
    const k = await css(key, ['font-size', 'color', 'font-family'])
    expect(k['font-size']).toBe('11.5px')
    expect(k.color).toBe(INK_2)
    expect(k['font-family']).toContain('Geist Mono')
    // the key's right edge at the row's padding (10 px)
    const kb = await box(key)
    const rb = await box(cut)
    expect(
      Math.abs(kb.x + kb.width - (rb.x + rb.width - 10)),
    ).toBeLessThanOrEqual(0.5)
    const rule = menu(page).locator('.pk-msep').first()
    await expectBox(rule, { height: 1, x: m.x + 6 + 4, width: 214 - 12 - 8 })
    expect(await css(rule, ['margin-top', 'margin-bottom'])).toEqual({
      'margin-top': '5px',
      'margin-bottom': '5px',
    })
  })

  test('an off row: --ink-3, painted so, and a click on it does nothing', async ({
    page,
  }) => {
    await open(page, 'Photo frame')
    const paste = row(page, 'Paste Ctrl V')
    await expect(paste).toHaveAttribute('aria-disabled', 'true')
    expect((await css(paste, ['color'])).color).toBe(INK_3)
    // paint: the darkest pixel of `Paste` is --ink-3's, of `Copy` the ink's
    const off = await darkest(paste)
    const on = await darkest(row(page, 'Copy Ctrl C'))
    const ink3 = [142, 146, 139]
    expect(off.every((v, i) => Math.abs(v - (ink3[i] ?? 0)) <= 12)).toBe(true)
    expect(on.every((v) => v < 60)).toBe(true)
    await paste.click({ force: true })
    await expect(menu(page)).toBeVisible()
    await expect(layer(page)).toHaveText('layer 1 of 2')
  })

  test('an order row moves the frame in the stack: layer 1 of 2 → 2 of 2, back to 1 of 2', async ({
    page,
  }) => {
    // pages 7–8 as the book has them: the hero under 06
    await open(page, 'Photo frame')
    await expect(layer(page)).toHaveText('layer 1 of 2')
    await row(page, 'Bring forward Ctrl ]').click()
    await expect(menu(page)).toHaveCount(0)
    await expect(layer(page)).toHaveText('layer 2 of 2')
    // the keys are the spread's again: Shift F10 opens it at the hero's lower left corner
    await page.keyboard.press('Shift+F10')
    await expect(menu(page)).toBeVisible()
    await expectBox(menu(page), {
      x: CORNER_X,
      y: MENU_AT_CORNER_Y,
      width: 214,
      height: 448,
    })
    await row(page, 'Send to back Ctrl Shift [').click()
    await expect(layer(page)).toHaveText('layer 1 of 2')
    // at the back: its two rows are off
    await page.keyboard.press('Shift+F10')
    await expect(row(page, 'Send backward Ctrl [')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(row(page, 'Send to back Ctrl Shift [')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(row(page, 'Bring forward Ctrl ]')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  test('Esc closes it; Lock locks the frame', async ({ page }) => {
    await open(page, 'Photo frame')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await page.keyboard.press('Shift+F10')
    await row(page, 'Lock Ctrl L').click()
    await expect(frame(page, 'hero')).toHaveAttribute('data-locked', '')
    await page.keyboard.press('Shift+F10')
    await expect(row(page, 'Unlock Ctrl L')).toBeVisible()
    await expect(row(page, 'Cut Ctrl X')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })
})

test.describe('FM02–FM05 the other kinds', () => {
  for (const [name, height, first] of [
    ['Empty frame', 364, 'Place photo…'],
    ['Text frame', 364, 'Edit text'],
    ['Locked frame', 448, 'Replace photo…'],
    ['Three frames', 325, 'Cut'],
  ] as const) {
    test(`${name}: 214 × ${String(height)}`, async ({ page }) => {
      await open(page, name)
      await expect(menu(page)).toBeVisible()
      await expectBox(menu(page), { width: 214, height })
      expect((await labels(page))[0]).toBe(first)
    })
  }

  test('FM04 Locked frame: Cut and Delete frame off, Unlock', async ({
    page,
  }) => {
    await open(page, 'Locked frame')
    await expect(row(page, 'Cut Ctrl X')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(row(page, 'Delete frame Del')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(row(page, 'Unlock Ctrl L')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(row(page, 'Replace photo…')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  test('FM05 Three frames: Delete 3 frames; beside the group, its foot 2 px under it', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await expect(row(page, 'Delete 3 frames Del')).toBeVisible()
    const boxes = await Promise.all(
      ['s1', 's2', 'hand-1'].map((id) => box(frame(page, id))),
    )
    const bottoms = boxes.map((b) => b.y + b.height)
    // `08`: 10 px left of the group (its left: `s2`, 182 mm), 214 wide
    const left = Math.min(...boxes.map((b) => b.x))
    const m = await box(menu(page))
    expect(m.x).toBeCloseTo(Math.max(EDGE, Math.round(left - 10 - 214)), 0)
    expect(
      Math.abs(m.y + m.height - Math.round(Math.max(...bottoms) + 2)),
    ).toBeLessThanOrEqual(0.5)
  })

  test('FM03 Text frame: Edit text puts the caret in', async ({ page }) => {
    await open(page, 'Text frame')
    await row(page, 'Edit text Enter').click()
    await expect(menu(page)).toHaveCount(0)
    await expect(page.locator('.pk-text-caret')).toHaveCount(1)
  })
})

test.describe('FM06 From the keyboard and the pointer', () => {
  test('FM06: the menu at the hero lower left corner', async ({ page }) => {
    await open(page, 'From the keyboard')
    await expect(menu(page)).toBeVisible()
    await expectBox(menu(page), {
      x: CORNER_X,
      y: MENU_AT_CORNER_Y,
      width: 214,
      height: 448,
    })
    await expect(row(page, 'Replace photo…')).toBeFocused()
  })

  test('a right click on a frame selects it and opens its menu at the pointer; on the paper nothing', async ({
    page,
  }) => {
    await open(page, 'From the keyboard')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    const s1 = await box(frame(page, 's1'))
    const x = Math.round(s1.x + s1.width / 2)
    const y = Math.round(s1.y + 10)
    await page.mouse.click(x, y, { button: 'right' })
    await expect(frame(page, 's1')).toHaveAttribute('data-selected', '')
    await expect(frame(page, 'hero')).not.toHaveAttribute('data-selected', '')
    await expectBox(menu(page), { x, y, width: 214, height: 448 })
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    // the paper in page 8's lower right corner (550, 200 mm): no frame there
    await page.mouse.click(PAPER.x + 550 * PX_MM, PAPER.y + 200 * PX_MM, {
      button: 'right',
    })
    await expect(menu(page)).toHaveCount(0)
  })
})
