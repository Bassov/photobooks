import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { resting, type Box } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// Frame styles in Design in the new kit (redesign stage rd-design, item D11): Designer spec `rd-design` 3 (rows
// FrameSection with a style, SaveStyleDialog, StyledFrame), 4.7, 4.10, 5 (IN07–IN09) and 6 D11; hand-off `38`;
// mockup.html. At 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
const SLUG = 'inspector'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 px wide). */
const MM = 1056 / 560
/** The hero on page 7 at Fit: the Thailand book's 05, the whole page (0, 0, 280 × 210 mm; the spread at 42, 223). */
const HERO = { x: 42.03, y: 222.96, width: 280 * MM, height: 210 * MM }
/** 06 on page 8 at Fit (`s1`, the inspector scenarios' photo since Round 89): 362.6, 18.9, 114.8 × 172.2 mm. */
const S1 = {
  x: HERO.x + 362.6 * MM,
  y: HERO.y + 18.9 * MM,
  width: 114.8 * MM,
  height: 172.2 * MM,
}
/** The hero of pages 7–8 as Arrange shows them (IN08): 100, 18, 159 × 84.5 mm. */
const HERO_A = {
  x: HERO.x + 100 * MM,
  y: HERO.y + 18 * MM,
  width: 159 * MM,
  height: 84.5 * MM,
}
const WHITE: readonly number[] = [255, 255, 255]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Box at rest against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await resting(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const frameSection = (page: Page) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({
      has: page.getByRole('heading', { level: 3, name: 'Frame', exact: true }),
    })
const styleButton = (page: Page) =>
  panel(page).getByRole('button', { name: /Style/ })
const list = (page: Page) => page.getByRole('listbox')
const lookField = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })
const styled = (page: Page, id: string) =>
  page.locator(`.pk-styled[data-styled="${id}"]`)
const dialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Save as a style' })

/** The radius as the screen shows it, at rest: the computed one times the camera's scale. */
const screenRadius = async (loc: Locator) =>
  (await resting(loc)).width *
  (await loc.evaluate(
    (el: HTMLElement) =>
      parseFloat(getComputedStyle(el).borderTopLeftRadius) / el.offsetWidth,
  ))

test.describe('kit next: frame styles (rd-design D11)', () => {
  test('IN07: the Style list open with its rows, the heading Your own, the three numbers', async ({
    page,
  }) => {
    await open(page, 'A frame style, the list open')
    const rows = list(page).getByRole('option')
    await expect(rows).toHaveText([
      'None',
      'White mat',
      'Hairline',
      'Soft corners',
      'Wide mat, thin line',
      'Save as a style…',
    ])
    await expect(
      list(page).getByRole('option', { name: 'White mat', exact: true }),
    ).toHaveAttribute('aria-selected', 'true')
    const head = list(page).getByText('Your own', { exact: true })
    await expect(head).toBeVisible()
    await expectBox(head, { height: 26 })
    await expect(list(page).getByRole('separator')).toHaveCount(2)
    // the list is the select's own width, its left edge at the control's (spec 4.0)
    const field = await resting(styleButton(page))
    await expectBox(list(page), { x: field.x, width: 184 })
    expect(field.width).toBeCloseTo(184, 0)
    // the three rows under Style, the numbers changed by hand; the section 382 tall (spec 3)
    await expect(lookField(page, 'Mat')).toHaveValue('6')
    await expect(lookField(page, 'Line')).toHaveValue('0.5')
    await expect(lookField(page, 'Corners')).toHaveValue('0')
    await page.keyboard.press('Escape')
    await expect(list(page)).toBeHidden()
    await expectBox(frameSection(page), { height: 382 })
    await expect(styleButton(page)).toContainText('White mat')
    // the changed White mat on the page: line 0.5 mm at the edge, mat 6 mm inside it, by paint. 06 stands inside
    // the paper on the grid's column and margin lines, which paint over its line: Grid and Guides off, and Esc
    // clears the selection ring
    const bar = page.getByRole('toolbar', { name: 'Spread' })
    for (const view of ['Grid', 'Guides']) {
      const button = bar.getByRole('button', { name: view, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'false')
    }
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Escape')
    await expect(panel(page).getByRole('heading', { level: 2 })).toHaveText(
      'Spread',
    )
    const s1 = styled(page, 's1')
    await expectBox(s1, S1)
    const photo = s1.locator('.pk-styled-photo')
    await expectBox(photo, { x: S1.x + 6.5 * MM, y: S1.y + 6.5 * MM })
    const y = S1.height / 4
    // the line is under a pixel wide at Fit and 06's frame starts at x .78: the darkest of the three edge
    // columns carries it
    const [edge0, edge1, edge2, mat] = await pixelsAt(s1, [
      { x: 0, y },
      { x: 1, y },
      { x: 2, y },
      { x: 0.5 * MM + 3 * MM, y },
    ])
    const edge = [edge0, edge1, edge2].map((p) =>
      Math.max(...(p ?? [255]).slice(0, 3)),
    )
    expect(Math.min(...edge)).toBeLessThan(140)
    expect((mat ?? []).slice(0, 3)).toEqual(WHITE)
  })

  test('None shows no rows; a style brings Mat, Line, Corners and draws on the page', async ({
    page,
  }) => {
    await open(page, 'Frame')
    await expect(styleButton(page)).toContainText('None')
    await expect(lookField(page, 'Mat')).toHaveCount(0)
    await expectBox(frameSection(page), { height: 274 })
    await expect(page.locator('.pk-styled')).toHaveCount(0)
    await styleButton(page).click()
    await list(page).getByRole('option', { name: 'Hairline' }).click()
    await expect(lookField(page, 'Mat')).toHaveValue('0')
    await expect(lookField(page, 'Line')).toHaveValue('0.3')
    await expect(lookField(page, 'Corners')).toHaveValue('0')
    await expectBox(frameSection(page), { height: 382 })
    await expect(styled(page, 's1')).toHaveAttribute('data-style', 'hairline')
    // a number typed by hand keeps the name; clamped on leaving (Corners 0–12, the product's: rd-prod-w3 KD6)
    await lookField(page, 'Corners').fill('500')
    await lookField(page, 'Corners').press('Tab')
    await expect(lookField(page, 'Corners')).toHaveValue('12')
    await expect(styleButton(page)).toContainText('Hairline')
    await styleButton(page).click()
    await list(page).getByRole('option', { name: 'None' }).click()
    await expect(lookField(page, 'Mat')).toHaveCount(0)
    await expect(page.locator('.pk-styled')).toHaveCount(0)
  })

  test('IN08: the built-in styles on the page, mat 5.66 px and radius 7.54 px at Fit', async ({
    page,
  }) => {
    await open(page, 'The built-in styles on the page')
    // pages 7–8 as Arrange shows them: the hero over s1 and s2 on page 7
    const mat = styled(page, 'hero')
    await expectBox(mat, HERO_A)
    const inner = await resting(mat.locator('.pk-styled-photo'))
    expect(Math.abs(inner.x - HERO_A.x - 5.66)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(inner.y - HERO_A.y - 5.66)).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(HERO_A.x + HERO_A.width - (inner.x + inner.width) - 5.66),
    ).toBeLessThanOrEqual(0.5)
    // the mat is white paint around the photo (the paper is white too: the photo stands in from the edge)
    const [m] = await pixelsAt(mat, [{ x: 2.8, y: HERO_A.height / 4 }])
    expect((m ?? []).slice(0, 3)).toEqual(WHITE)
    const soft = styled(page, 's2')
    expect(Math.abs((await screenRadius(soft)) - 7.54)).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs((await screenRadius(soft.locator('.pk-styled-photo'))) - 7.54),
    ).toBeLessThanOrEqual(0.5)
    // Hairline: 0.3 mm (0.57 px at Fit) floored to 1 px of the screen inside the edge, the photo inside it
    // (rd-demo-1 4.2: `.pk-styled` is the frame's slot, `.pk-styled-photo` its inner box)
    const hair = styled(page, 's1')
    await expect(hair).toHaveAttribute('data-style', 'hairline')
    await expect(hair).toHaveClass(/pk-slot/)
    const h = await resting(hair)
    const hp = await resting(hair.locator('.pk-styled-photo'))
    expect(Math.abs(hp.x - h.x - 1)).toBeLessThanOrEqual(0.25)
    // nothing selected: the Spread panel
    await expect(
      panel(page).getByRole('heading', { level: 2, name: 'Spread' }),
    ).toBeVisible()
  })

  test('IN09: Save as a style, 400 wide; empty name off; a name in use; Enter saves under Your own', async ({
    page,
  }) => {
    await open(page, 'Save as a style')
    const d = dialog(page)
    // the dialog's fade and rise (scale 0.985 → 1) have run: expectBox reads it at rest
    await expect(d).toBeVisible()
    await expectBox(d, { width: 400, height: 181 })
    const name = d.getByRole('textbox', { name: 'Name' })
    await expect(name).toHaveValue('White mat 2')
    await expect(name).toBeFocused()
    expect(
      await name.evaluate((el) => {
        const i = el as HTMLInputElement
        return [i.selectionStart, i.selectionEnd]
      }),
    ).toEqual([0, 'White mat 2'.length])
    await expectBox(d.locator('.pk-fld'), { width: 356, height: 28 })
    const save = d.getByRole('button', { name: 'Save style' })
    const cancel = d.getByRole('button', { name: 'Cancel' })
    await expectBox(save, { width: 98, height: 34 })
    await expectBox(cancel, { width: 76, height: 34 })
    await expect(save).toBeEnabled()
    // empty: Save style off
    await name.fill('  ')
    await expect(save).toBeDisabled()
    // a name in use: the field's wrong state and the message under it
    await name.fill('wide mat, thin line')
    await expect(d.getByText('A style with this name exists')).toBeVisible()
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(save).toBeDisabled()
    await expectBox(d, { width: 400, height: 207.6 })
    await name.press('Enter')
    await expect(d).toBeVisible()
    // saved: the style stands under Your own and is the frame's
    await name.fill('Mine')
    await name.press('Enter')
    await expect(d).toBeHidden()
    await expect(styleButton(page)).toContainText('Mine')
    await expect(lookField(page, 'Mat')).toHaveValue('3')
    await styleButton(page).click()
    await expect(list(page).getByRole('option')).toHaveText([
      'None',
      'White mat',
      'Hairline',
      'Soft corners',
      'Wide mat, thin line',
      'Mine',
      'Save as a style…',
    ])
    // an own style proposes its own name, which is in use; Esc cancels and keeps the style
    await list(page).getByRole('option', { name: 'Save as a style…' }).click()
    await expect(d.getByRole('textbox', { name: 'Name' })).toHaveValue('Mine')
    await expect(d.getByText('A style with this name exists')).toBeVisible()
    await expect(d.getByRole('textbox', { name: 'Name' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await expect(styleButton(page)).toContainText('Mine')
    await expect(styleButton(page)).toBeFocused()
  })
})
