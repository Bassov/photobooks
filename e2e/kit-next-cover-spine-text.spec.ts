import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { COLOURS } from '../uikit/next/src/cover/demo/cover'

// The spine typed in its field (redesign stage rd-cover, item C6): spec rd-cover 3 (`Spine selected, SpineField`),
// 4.4, 4.8, 6 (C6), scenario CV17; rd-cover-2 3, 4.10.1–4.10.3, 6 (C6), scenarios CV44, CV45. Colours exact, sizes
// ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(244, 245, 241)'
const PAGE = 'rgb(255, 255, 255)'
/** The spine's type on the bar's grey-green and on the near-black (engine `stampOn`). */
const STAMP_GREEN = 'rgb(228, 231, 231)'
const STAMP_DARK = 'rgb(229, 229, 230)'
/** The bar's grey-green: light enough for the ink line alone (the sample book's own `#324249` is dark). */
const GREEN = '#829394'
const TITLE = 'Thailand, summer 2026'
/** The spine at 110 pages (30 mm) and its type (spec 4.1's rule at 1440 × 900). */
const SPINE_W = 69.3
const SPINE_TYPE = '22.6px'
const FIELD_SHADOW = `${INK} 0px 0px 0px 1px, rgba(18, 19, 17, 0.16) 0px 1px 1px 0px, rgba(18, 19, 17, 0.28) 0px 14px 28px -10px`

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

const face = (page: Page, which: 'back' | 'spine' | 'front') =>
  page.locator(`.pk-coverset-face[data-face="${which}"]`)
const spine = (page: Page) => page.locator('.pk-coverset .pk-spine')
const mark = (page: Page) => spine(page).locator('.pk-spine-mark')
const spineText = (page: Page) => page.locator('.pk-coverset-spinetext')
const field = (page: Page) => page.getByRole('textbox', { name: 'Spine text' })
const title = (page: Page) =>
  page.locator('.pk-coverset .pk-covertext[data-place="title"]')
const swatch = (page: Page, hex: string) =>
  page
    .getByRole('toolbar', { name: 'Cover' })
    .getByRole('group', { name: 'Colour', exact: true })
    .getByRole('button', { name: hex, exact: true })

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The mark lies on the spine's own box (inset 0). */
async function expectOnSpine(page: Page) {
  const s = await box(face(page, 'spine'))
  const m = await box(mark(page))
  near(m.x, s.x, 'mark left')
  near(m.y, s.y, 'mark top')
  near(m.width, s.width, 'mark width')
  near(m.height, s.height, 'mark height')
}

/** The field: rd-book's caption field, 8 px inside the front's left edge, 22 px under the cover's top. */
async function expectField(page: Page) {
  const f = field(page)
  await expect(f).toBeFocused()
  const b = await box(f)
  const front = await box(face(page, 'front'))
  near(b.x - front.x, 8, 'field from the front')
  near(b.y - front.y, 22, 'field under the top')
  near(b.height, 25.55, 'field height')
  expect(await css(f, 'font-size')).toBe('13px')
  expect(await css(f, 'line-height')).toBe('17.55px')
  expect(await css(f, 'padding')).toBe('4px 8px')
  expect(await css(f, 'border-radius')).toBe('4px')
  expect(await css(f, 'color')).toBe(INK)
  expect(await css(f, 'background-color')).toBe(PAGE)
  expect(await css(f, 'box-shadow')).toBe(FIELD_SHADOW)
}

test.describe('kit-next cover: the spine typed (C6)', () => {
  test('CV17: the 2 px ink line, the field, letters as typed; Esc, Enter, Undo and the follow rule', async ({
    page,
  }) => {
    await open(page, 'Spine typed')
    const s = spine(page)
    await expect(s).toHaveAttribute('data-state', 'typed')
    await expectOnSpine(page)
    // the sample book's `#324249` is a dark cloth: the pair of lines (rd-cover-2 4.10.3)
    expect(await css(mark(page), 'box-shadow')).toBe(
      `${INK} 0px 0px 0px 2px, ${ON_INK} 0px 0px 0px 2px inset`,
    )
    expect(await css(mark(page), 'opacity')).toBe('1')
    expect(await css(mark(page), 'border-radius')).toBe('2px')
    await expectField(page)
    // the spine at 110 pages and its type (spec 4.1)
    near((await box(face(page, 'spine'))).width, SPINE_W, 'spine width')
    expect(await css(spineText(page), 'font-size')).toBe(SPINE_TYPE)
    await expect(field(page)).toHaveValue(TITLE)

    // letters appear on the spine as typed; Esc brings the old text back and the focus to the spine
    await page.keyboard.type(' Hi')
    await expect(spineText(page)).toHaveText(`${TITLE} Hi`)
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await expect(spineText(page)).toHaveText(TITLE)
    await expect(s).toBeFocused()
    await expect(s).toHaveAccessibleName(`Spine text: ${TITLE}`)

    // Enter starts typing; Enter keeps
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('Control+a')
    await page.keyboard.type('Our year')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    await expect(s).toBeFocused()
    await expect(spineText(page)).toHaveText('Our year')

    // once edited the spine no longer follows the title
    await title(page).click()
    await page.keyboard.type(' X')
    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText(`${TITLE} X`)
    await expect(spineText(page)).toHaveText('Our year')

    // one step of Undo each: the title, then the spine, which follows the title again
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    await page.keyboard.press('Control+z')
    await expect(title(page)).toHaveText(TITLE)
    await page.mouse.move(0, 0)
    await undo.hover()
    await expect(page.getByRole('tooltip')).toContainText(
      'Undo Change the spine text',
    )
    await undo.click()
    await expect(spineText(page)).toHaveText(TITLE)
    await title(page).click()
    await page.keyboard.type(' Y')
    await expect(spineText(page)).toHaveText(`${TITLE} Y`)
    await page.keyboard.press('Escape')

    // a spine cleared by hand stays empty and no longer follows the title
    await s.click()
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Backspace')
    await expect(spineText(page)).toHaveText('')
    await page.locator('.pk-coverset-table').click({ position: { x: 5, y: 5 } })
    await expect(field(page)).toHaveCount(0)
    await expect(s).toHaveAccessibleName('Spine text: Add text on the spine')
    await title(page).click()
    await page.keyboard.type(' Z')
    await page.keyboard.press('Enter')
    await expect(spineText(page)).toHaveText('')
  })

  test('CV17: a long text is cut 5 % above the spine’s lower edge; the field grows to the front − 16', async ({
    page,
  }) => {
    await open(page, 'Spine typed')
    await page.keyboard.type(
      ' and the whole long summer by the sea, with friends, family, the dog, the boat, the old house on the hill and all the rain',
    )
    const sp = await box(face(page, 'spine'))
    const t = await box(spineText(page))
    near(t.y - sp.y, 0.05 * sp.height, 'text from the top')
    near(
      sp.y + sp.height - (t.y + t.height),
      0.05 * sp.height,
      'cut above the bottom',
    )
    expect(await css(spineText(page), 'overflow-y')).toBe('clip')
    const f = await box(field(page))
    const front = await box(face(page, 'front'))
    near(f.width, front.width - 16, 'field width')
    // a press on the spine while typed keeps the field
    await spine(page).click()
    await expect(field(page)).toBeFocused()
  })

  test('CV44: the dark spine under the pointer: the line unchanged; the field unchanged; the ink ring by Tab', async ({
    page,
  }) => {
    await open(page, 'Dark colour: spine under the pointer')
    const s = spine(page)
    await expect(s).toHaveAttribute('data-state', 'hover')
    await expectOnSpine(page)
    expect(await css(mark(page), 'box-shadow')).toBe(
      `${STAMP_DARK} 0px 0px 0px 1px inset`,
    )
    expect(await css(mark(page), 'opacity')).toBe('0.6')
    expect(await css(s, 'cursor')).toBe('text')
    // the real pointer takes over: away, the spine alone; back, the line
    await page.mouse.move(5, 300)
    await expect(s).toHaveAttribute('data-state', 'rest')
    await expect(mark(page)).toHaveCount(0)
    await s.hover()
    await expect(s).toHaveAttribute('data-state', 'hover')

    // the keyboard's ring stands on the table: ink on the near-black, 2 px away
    await page.mouse.move(5, 300)
    await page.locator('.pk-coverset .pk-covertext[data-place="back"]').focus()
    await page.keyboard.press('Tab')
    await expect(s).toBeFocused()
    expect(await css(s, 'outline-color')).toBe(INK)
    expect(await css(s, 'outline-style')).toBe('solid')
    expect(await css(s, 'outline-width')).toBe('2px')
    expect(await css(s, 'outline-offset')).toBe('2px')

    // F2 opens the field, unchanged on the dark book
    await page.keyboard.press('F2')
    await expectField(page)
  })

  test('CV45: the dark spine typed: the pair of lines, painted; the green picked keeps typing with the ink line alone', async ({
    page,
  }) => {
    await open(page, 'Dark colour: spine typed')
    const s = spine(page)
    await expect(s).toHaveAttribute('data-state', 'typed')
    await expectOnSpine(page)
    expect(await css(mark(page), 'box-shadow')).toBe(
      `${INK} 0px 0px 0px 2px, ${ON_INK} 0px 0px 0px 2px inset`,
    )
    expect(await css(mark(page), 'border-radius')).toBe('2px')
    // 65.3 px between the light lines for the 22.6 px type
    near(
      (await box(face(page, 'spine'))).width - 4,
      SPINE_W - 4,
      'between the light lines',
    )
    expect(await css(spineText(page), 'font-size')).toBe(SPINE_TYPE)
    expect(await css(spineText(page), 'color')).toBe(STAMP_DARK)
    await expectField(page)

    // paint: ink just outside the spine, the light line just inside, the cloth inside that
    const set = page.locator('.pk-coverset')
    const at = await box(set)
    const sp = await box(face(page, 'spine'))
    const y = sp.y + 12 - at.y
    const [outside = [], inside = [], cloth = []] = await pixelsAt(set, [
      { x: sp.x - 1.5 - at.x, y },
      { x: sp.x + 1 - at.x, y },
      { x: sp.x + 6 - at.x, y },
    ])
    expect(
      Math.max(...outside.slice(0, 3)),
      `ink ${String(outside)}`,
    ).toBeLessThan(40)
    expect(
      Math.min(...inside.slice(0, 3)),
      `light ${String(inside)}`,
    ).toBeGreaterThan(225)
    expect(
      Math.max(...cloth.slice(0, 3)),
      `cloth ${String(cloth)}`,
    ).toBeLessThan(45)

    // the green picked while typed: the field stays, the ink line alone, letters still go to the spine
    expect(COLOURS).toContain(GREEN)
    await swatch(page, GREEN).click()
    await expect(s).toHaveAttribute('data-state', 'typed')
    await expect(field(page)).toBeFocused()
    expect(await css(mark(page), 'box-shadow')).toBe(`${INK} 0px 0px 0px 2px`)
    expect(await css(spineText(page), 'color')).toBe(STAMP_GREEN)
    await page.keyboard.type('!')
    await expect(spineText(page)).toHaveText(`${TITLE}!`)
    await expectField(page)
  })
})
