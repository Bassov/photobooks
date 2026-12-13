import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Book settings (redesign stage rd-cover, item C11): spec rd-cover 3 (`BookSettings`, `WarnBlock`), 4.7 (the
// popover, the short window), 6 (C11), scenarios BS01 and BS11; Studio `12-book-settings` (measured: 276, 51,
// 348 × 677) and `mockup.png` (1440 × 760, three warnings: 701 tall, content 848). Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
/** The popover hangs from the size button, which sits right of the title: the x pins below are the Studio's (for a
 *  shorter title); `Thailand, summer 2026` moves the button and the whole popover this far right (rd-demo-book 4). */
const DX = 14.859375
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const HAIR = 'rgba(18, 19, 17, 0.1)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const SURFACE = [250, 251, 248, 255]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/book-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const sizeButton = (page: Page) => page.locator('.pk-topbar .pk-size')
const dialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Book settings' })
const pop = (page: Page) => page.locator('.pk-bs')
const groups = (page: Page) => pop(page).locator('.pk-bs-grp')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect
    .soft(
      Math.abs(got - want),
      `${what} = ${String(got)}, want ${String(want)}`,
    )
    .toBeLessThanOrEqual(0.5)
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  what: string,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    near(b[k as keyof typeof b], k === 'x' ? v + DX : v, `${what} ${k}`)
  }
}

/** The popover's settled box (it fades in over --t-state). */
async function settled(page: Page) {
  await expect(pop(page)).toBeVisible()
  await expect(pop(page)).not.toHaveAttribute('data-entering')
  await expect.poll(() => css(pop(page), 'opacity')).toBe('1')
}

test('BS01: the popover from the size button, 348 × 677 at (276, 51), the four groups at rest', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(page)
  await expect(dialog(page)).toBeVisible()
  await expect(sizeButton(page)).toHaveAttribute('aria-expanded', 'true')

  const button = await box(sizeButton(page))
  const p = await box(pop(page))
  near(p.x, button.x, 'left edge at the size button')
  near(p.y, button.y + button.height + 8, '8 px under the size button')
  await expectBox(
    pop(page),
    { x: 276, y: 51, width: 348, height: 677 },
    'popover',
  )
  expect(await css(pop(page), 'padding')).toBe('2px 16px 6px')
  expect(await css(pop(page), 'border-radius')).toBe('12px')

  // groups: Size 150, Pages 115, Page numbers 221, Print 183; gap 6, padding-bottom 12, a hairline above all but the first
  await expect(groups(page).locator('.pk-bs-h')).toHaveText([
    'Size',
    'Pages',
    'Page numbers',
    'Print',
  ])
  const grp = [
    [53, 150],
    [203, 115],
    [318, 221],
    [539, 183],
  ] as const
  for (const [i, [y, height]] of grp.entries()) {
    const g = groups(page).nth(i)
    await expectBox(g, { x: 292, y, width: 316, height }, `group ${String(i)}`)
    expect(await css(g, 'row-gap')).toBe('6px')
    expect(await css(g, 'padding-bottom')).toBe('12px')
    expect(await css(g, 'border-top')).toBe(
      i === 0 ? '0px none rgb(18, 19, 17)' : `1px solid ${HAIR}`,
    )
    const h = g.locator('.pk-bs-h')
    await expectBox(h, { height: 34 }, `heading ${String(i)}`)
    expect(await css(h, 'font-weight')).toBe('600')
    expect(await css(h, 'font-size')).toBe('13px')
    expect(await css(h, 'color')).toBe(INK)
  }

  // rows: the label column 104, 8 px, the control column 204 from x 404; 28 tall, 30 with a segmented
  const label = (name: string) =>
    pop(page).locator('.pk-label, .pk-bs-label, .pk-switch-label', {
      hasText: new RegExp(`^${name}$`),
    })
  const labels: [string, number, number][] = [
    ['Page size', 93, 28],
    ['Orientation', 127, 30],
    ['W × H', 163, 28],
    ['Pages', 244, 28],
    ['Position', 393, 30],
    ['Start at', 429, 28],
    ['Format', 463, 30],
    ['Print shop', 580, 28],
    ['Cover material', 648, 28],
    ['Lamination', 682, 28],
  ]
  for (const [name, top, h] of labels) {
    const l = label(name)
    const b = await box(l)
    near(b.x, 292 + DX, `${name} label x`)
    near(b.y + b.height / 2, top + h / 2, `${name} label centred in its row`)
    expect(await css(l, 'font-size')).toBe('12.5px')
    expect(await css(l, 'font-weight')).toBe('400')
    expect(await css(l, 'color')).toBe(INK_2)
  }
  await expectBox(
    pop(page).locator('.pk-select-btn').first(),
    { x: 404, y: 93, width: 204, height: 28 },
    'Page size field',
  )
  await expect(pop(page).locator('.pk-select-btn').first()).toContainText(
    'Custom',
  )
  await expectBox(
    pop(page).locator('.pk-seg').first(),
    { x: 404, y: 127, width: 204, height: 30 },
    'Orientation',
  )
  await expect(
    pop(page).locator('.pk-seg-item[data-selected]').first(),
  ).toHaveText('Landscape')
  await expectBox(
    pop(page).getByRole('textbox', { name: 'Width' }).locator('xpath=..'),
    { x: 404, y: 163, width: 98, height: 28 },
    'W',
  )
  await expectBox(
    pop(page).getByRole('textbox', { name: 'Height' }).locator('xpath=..'),
    { x: 510, y: 163, width: 98, height: 28 },
    'H',
  )
  await expect(pop(page).getByRole('textbox', { name: 'Width' })).toHaveValue(
    '280',
  )
  await expect(pop(page).getByRole('textbox', { name: 'Height' })).toHaveValue(
    '210',
  )

  // Pages: the stepper 71 × 28 with the sample book's three digits (110, hand-off rd-demo-book 4.8), its hint 8 px
  // after it in 11.5 --ink-2
  await expectBox(
    pop(page).locator('.pk-step'),
    { x: 404, y: 244, width: 71, height: 28 },
    'stepper',
  )
  await expect(pop(page).getByRole('textbox', { name: 'Pages' })).toHaveValue(
    '110',
  )
  const hint = pop(page).locator('.pk-bs-note').first()
  await expect(hint).toHaveText('20–120, in twos')
  await expectBox(hint, { x: 483 }, 'Pages hint')
  expect(await css(hint, 'font-size')).toBe('11.5px')
  expect(await css(hint, 'color')).toBe(INK_2)

  // switches 30 × 18 at the row's right end, on
  const switches: [string, number][] = [
    ['Endpapers', 283],
    ['Show', 364],
    ['Skip first page', 504],
  ]
  for (const [name, y] of switches) {
    const s = pop(page).getByRole('switch', { name })
    await expect(s).toBeChecked()
    await expectBox(
      pop(page)
        .locator('.pk-switch', { hasText: name })
        .locator('.pk-switch-track'),
      { x: 578, y, width: 30, height: 18 },
      `${name} switch`,
    )
  }
  await expectBox(
    pop(page).getByRole('textbox', { name: 'Start at' }).locator('xpath=..'),
    { x: 404, y: 429, width: 204, height: 28 },
    'Start at',
  )
  await expect(pop(page).locator('.pk-seg-item[data-selected]')).toHaveText([
    'Landscape',
    'Outer',
    '1 2 3',
  ])

  // Print: the shop, its line, Cover material, Lamination
  const selects = pop(page).locator('.pk-select-btn')
  await expect(selects).toHaveText(['Custom', 'Generic', 'Printed', 'Matte'])
  await expectBox(
    selects.nth(1),
    { x: 404, y: 580, width: 204, height: 28 },
    'Print shop',
  )
  const line = pop(page).locator('.pk-bs-note').nth(1)
  await expect(line).toHaveText('Bleed 3 mm, safe 5 mm')
  await expectBox(line, { x: 404 }, 'shop line')
  near(
    (await box(line)).y + (await box(line)).height / 2,
    628,
    'shop line centred in its row',
  )
  await expectBox(
    selects.nth(3),
    { x: 404, y: 682, width: 204, height: 28 },
    'Lamination',
  )
})

test('BS01: the size button opens it (painted over the book), focus on Page size; Esc closes, focus back', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(page)
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
  await expect(sizeButton(page)).toBeFocused()
  await expect(sizeButton(page)).toHaveAttribute('aria-expanded', 'false')

  await sizeButton(page).click()
  await settled(page)
  await expect(
    pop(page).getByRole('button', { name: /Page size/ }),
  ).toBeFocused()
  // painted: the popover's surface on top at its padding, inside its box
  const at = await pixelsAt(pop(page), [
    { x: 6, y: 300 },
    { x: 340, y: 20 },
  ])
  for (const px of at) expect(px).toEqual(SURFACE)
  const hit = await pop(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && el.contains(top)
  })
  expect(hit).toBe(true)

  // Tab runs top to bottom: Page size, Orientation
  await page.keyboard.press('Tab')
  await expect(
    pop(page).locator('.pk-seg').first().locator(':focus'),
  ).toHaveText(/^(Portrait|Landscape)$/)

  // a click outside closes it, focus back on the size button
  await page.mouse.click(1000, 600)
  await expect(pop(page)).toHaveCount(0)
  await expect(sizeButton(page)).toBeFocused()
})

test.describe('BS11: a short window', () => {
  test.use({ viewport: { width: 1440, height: 760 } })

  test('three warnings: 701 tall at (276, 51), content 848, scrolls inside', async ({
    page,
  }) => {
    await open(page, 'Short window')
    await settled(page)
    await expectBox(
      pop(page),
      { x: 276, y: 51, width: 348, height: 701 },
      'popover',
    )
    const scroll = await pop(page).evaluate((el) => ({
      scroll: el.scrollHeight,
      client: el.clientHeight,
      overflow: getComputedStyle(el).overflowY,
    }))
    near(scroll.scroll, 848, 'content height')
    expect(scroll.overflow).toBe('auto')

    const warns = pop(page).locator('.pk-bs-warn')
    await expect(warns).toHaveCount(3)
    await expect(warns.locator('b')).toHaveText([
      // spec 4.7's order (C14): page width, page height, bleed, fewest pages, most pages
      'Lulu Photo book takes pages from 15.2 cm.',
      'Lulu Photo book takes a bleed of 3.175 mm.',
      'Lulu Photo book prints 24 pages or more.',
    ])
    const w0 = await box(warns.nth(0))
    const w1 = await box(warns.nth(1))
    near(w0.width, 316, 'warning width')
    near(w0.height, 51, 'warning height at two lines')
    near(w1.y - (w0.y + w0.height), 6, '6 px between warnings')
    expect(await css(warns.first(), 'background-color')).toBe(FILL)
    expect(await css(warns.first(), 'padding')).toBe('8px 10px')
    expect(await css(warns.first(), 'border-radius')).toBe('6px')
    expect(await css(warns.first(), 'color')).toBe(INK)
    expect(await css(warns.first().locator('b'), 'font-weight')).toBe('600')
    await expect(pop(page).locator('.pk-bs-note')).toHaveText([
      '24–240, in twos',
      'Bleed 3.175 mm, safe 12.7 mm',
    ])

    // the wheel over it scrolls it, not the page; Lamination comes into view
    const p = await box(pop(page))
    await page.mouse.move(p.x + 200, p.y + 400)
    await page.mouse.wheel(0, 400)
    await expect
      .poll(() => pop(page).evaluate((el) => el.scrollTop))
      .toBeCloseTo(848 - 701, 0)
    await expect(
      pop(page).getByRole('button', { name: /Lamination/ }),
    ).toBeInViewport()
    await expectBox(
      pop(page),
      { y: 51, height: 701 },
      'popover after the scroll',
    )
  })
})
