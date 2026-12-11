import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { BACK_TEXT, COLOURS } from '../uikit/next/src/cover/demo/cover'

// The text places of the cover (redesign stage rd-cover, item C5): spec rd-cover 3 (`CoverText`), 4.4, 4.8, 6 (C5),
// scenarios CV13–CV16; rd-cover-2 3, 4.10.1–4.10.3, 6 (C5), scenario CV36. Colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(244, 245, 241)'
const YELLOW = 'rgb(255, 212, 0)'
const WHITE = 'rgb(255, 255, 255)'
/** The back's text on the sample book's cloth (engine `stampOn('#324249')`, a dark cloth) and on the near-black. */
const STAMP_BOOK = 'rgb(225, 231, 234)'
const STAMP_DARK = 'rgb(229, 229, 230)'
/** The stamp on the bar's light grey-green `#829394`. */
const STAMP_GREY = 'rgb(228, 231, 231)'
/** The back's sentence being typed, its last word not yet typed (scenario `13-cover-text.ts`). */
const DRAFT = 'Bangkok, Koh Samui, Ayutthaya and the'
const TITLE = 'Thailand, summer 2026'
/** The cloths with light marks: the sample book's own, the blue and the near-black. */
const DARK = new Set(['#324249', '#1f5a73', '#1d1d1f'])
/** The bar's grey-green: a light cloth, ink marks. */
const GREEN = '#829394'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // settle: the set is laid out from the table's measure
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

const place = (page: Page, which: 'title' | 'back') =>
  page.locator(`.pk-coverset .pk-covertext[data-place="${which}"]`)
const mark = (loc: Locator) => loc.locator('.pk-covertext-box')
const caret = (loc: Locator) => loc.locator('.pk-covertext-caret')
const backFace = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="back"]')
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

/** The outline as its longhands (the shorthand's serialised order varies). */
const ring = async (loc: Locator) => ({
  color: await css(loc, 'outline-color'),
  style: await css(loc, 'outline-style'),
  width: await css(loc, 'outline-width'),
})

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The mark stands `dy` above and below the place and `dx` at its sides. */
async function expectOut(loc: Locator, dy: number, dx: number) {
  const p = await box(loc)
  const m = await box(mark(loc))
  near(p.x - m.x, dx, 'left')
  near(m.x + m.width - (p.x + p.width), dx, 'right')
  near(p.y - m.y, dy, 'top')
  near(m.y + m.height - (p.y + p.height), dy, 'bottom')
}

async function expectCaret(loc: Locator, colour: string) {
  const c = caret(loc)
  await expect(c).toHaveCount(1)
  const b = await box(c)
  near(b.width, 1.5, 'caret width')
  near(b.height, parseFloat(await css(loc, 'font-size')), 'caret height')
  expect(await css(c, 'background-color')).toBe(colour)
}

test.describe('kit-next cover text (C5)', () => {
  test('CV13: under the pointer, 1 px in the text colour at 60 %, 7 / 12 px out; the real pointer too', async ({
    page,
  }) => {
    await open(page, 'Text under the pointer')
    const back = place(page, 'back')
    await expect(back).toHaveAttribute('data-state', 'hover')
    const p = await box(back)
    near(p.width, 303, 'back text width')
    near(p.height, 23.19, 'back text height')
    await expectOut(back, 7, 12)
    expect(await css(mark(back), 'box-shadow')).toBe(
      `${STAMP_BOOK} 0px 0px 0px 1px`,
    )
    expect(await css(mark(back), 'opacity')).toBe('0.6')
    expect(await css(back, 'cursor')).toBe('text')
    // the pointer leaves: the type alone; over the title: its line in the title's colour (white over photo 91)
    const title = place(page, 'title')
    await title.hover()
    await expect(back).toHaveAttribute('data-state', 'rest')
    await expect(mark(back)).toHaveCount(0)
    await expect(title).toHaveAttribute('data-state', 'hover')
    await expectOut(title, 7, 12)
    expect(await css(mark(title), 'box-shadow')).toBe(
      `${WHITE} 0px 0px 0px 1px`,
    )
  })

  test('CV14: the title typed, the 2 px box 9 / 14 px out and the caret (light over the photo)', async ({
    page,
  }) => {
    await open(page, 'Title typed')
    const title = place(page, 'title')
    await expect(title).toHaveAttribute('data-state', 'typed')
    await expectOut(title, 9, 14)
    expect(await css(mark(title), 'box-shadow')).toBe(
      `${ON_INK} 0px 0px 0px 2px`,
    )
    await expectCaret(title, WHITE)
    // the box is the only mark: no ring around the place
    expect(await css(title, 'outline-style')).toBe('none')
    // letters typed show at once, the title and the spine follow
    await page.keyboard.type(' Hi')
    await expect(title).toContainText(`${TITLE} Hi`)
    await expect(page.locator('.pk-coverset-spinetext')).toHaveText(
      `${TITLE} Hi`,
    )
  })

  test('CV15: the back typed; Esc restores, Enter keeps, one Undo step, Redo', async ({
    page,
  }) => {
    await open(page, 'Back text typed')
    const back = place(page, 'back')
    await expect(back).toHaveAttribute('data-state', 'typed')
    await expect(back).toContainText(DRAFT)
    await expectOut(back, 9, 14)
    // the sample book's cloth is dark: the light box (rd-cover-2 4.10.1)
    expect(await css(mark(back), 'box-shadow')).toBe(
      `${ON_INK} 0px 0px 0px 2px`,
    )
    await expectCaret(back, STAMP_BOOK)
    // paint: the light box's left line and the caret show on the cloth
    const face = await box(backFace(page))
    const m = await box(mark(back))
    const c = await box(caret(back))
    const [line = [], tip = []] = await pixelsAt(backFace(page), [
      { x: m.x - 1 - face.x, y: m.y + m.height / 2 - face.y },
      { x: c.x + c.width / 2 - face.x, y: c.y + c.height / 2 - face.y },
    ])
    expect(
      Math.min(...line.slice(0, 3)),
      `box line ${String(line)}`,
    ).toBeGreaterThan(200)
    expect(
      Math.min(...tip.slice(0, 3)),
      `caret ${String(tip)}`,
    ).toBeGreaterThan(150)

    // Esc: the old text, the place at rest with the focus
    await page.keyboard.press('Escape')
    await expect(back).toHaveAttribute('data-state', 'rest')
    await expect(back).toHaveText(BACK_TEXT)
    await expect(back).toBeFocused()

    // Enter starts typing; the letters, Enter keeps them
    await page.keyboard.press('Enter')
    await expect(back).toHaveAttribute('data-state', 'typed')
    await page.keyboard.type(' Love')
    await page.keyboard.press('Enter')
    await expect(back).toHaveAttribute('data-state', 'rest')
    await expect(back).toHaveText(`${BACK_TEXT} Love`)
    await expect(back).toHaveAccessibleName(`Back text: ${BACK_TEXT} Love`)

    // one step of Undo: the bar names it, Undo puts the old text back, Redo again
    const undo = page.getByRole('button', { name: 'Undo', exact: true })
    // RAC shows a tooltip after a pointer move (hover modality)
    await page.mouse.move(0, 0)
    await undo.hover()
    await expect(page.getByRole('tooltip')).toContainText(
      'Undo Change the back text',
    )
    await undo.click()
    await expect(back).toHaveText(BACK_TEXT)
    await page.getByRole('button', { name: 'Redo', exact: true }).click()
    await expect(back).toHaveText(`${BACK_TEXT} Love`)

    // a click elsewhere keeps; F2 starts typing; nothing changed makes no step
    await back.click()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await page.locator('.pk-coverset-table').click({ position: { x: 5, y: 5 } })
    await expect(back).toHaveAttribute('data-state', 'rest')
    await expect(back).toHaveText(`${BACK_TEXT} Love!`)
    await page.keyboard.press('Control+z')
    await expect(back).toHaveText(`${BACK_TEXT} Love`)
    await back.focus()
    await page.keyboard.press('F2')
    await expect(back).toHaveAttribute('data-state', 'typed')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Control+z')
    await expect(back).toHaveText(BACK_TEXT)
  })

  test('CV16: empty places say what goes there at 55 %, on the Cover screen only', async ({
    page,
  }) => {
    await open(page, 'Empty text places')
    const title = place(page, 'title')
    const back = place(page, 'back')
    await expect(title).toHaveText('Add a title')
    await expect(back).toHaveText('Add text on the back')
    await expect(title).toHaveAccessibleName('Front title: Add a title')
    for (const [loc, colour] of [
      [title, WHITE],
      [back, STAMP_BOOK],
    ] as const) {
      const words = loc.locator('.pk-covertext-empty')
      expect(await css(words, 'opacity')).toBe('0.55')
      expect(await css(words, 'color')).toBe(colour)
    }
    // the spine is empty; typing a title fills the place
    await expect(page.locator('.pk-coverset-spinetext')).toHaveText('')
    await title.click()
    await expect(caret(title)).toHaveCount(1)
    await page.keyboard.type('Summer')
    await page.keyboard.press('Enter')
    await expect(title).toHaveText('Summer')
    // the whole book's cells: the back cover keeps no words of an empty place
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(page.locator('.pk-cover').first()).toBeVisible()
    await expect(page.getByText('Add text on the back')).toHaveCount(0)
    await expect(page.locator('.pk-covertext')).toHaveCount(0)
  })

  test('CV36: the dark colour, the light box and caret; the six colours; the yellow ring', async ({
    page,
  }) => {
    await open(page, 'Dark colour: text typed')
    const back = place(page, 'back')
    await expect(back).toHaveAttribute('data-state', 'typed')
    await expectOut(back, 9, 14)
    expect(await css(mark(back), 'box-shadow')).toBe(
      `${ON_INK} 0px 0px 0px 2px`,
    )
    await expectCaret(back, STAMP_DARK)
    // paint: the light line and the light caret on the near-black
    const face = await box(backFace(page))
    const m = await box(mark(back))
    const c = await box(caret(back))
    const [line = [], tip = [], cloth = []] = await pixelsAt(backFace(page), [
      { x: m.x - 1 - face.x, y: m.y + m.height / 2 - face.y },
      { x: c.x + c.width / 2 - face.x, y: c.y + c.height / 2 - face.y },
      { x: m.x - 20 - face.x, y: m.y + m.height / 2 - face.y },
    ])
    expect(
      Math.min(...line.slice(0, 3)),
      `box line ${String(line)}`,
    ).toBeGreaterThan(200)
    expect(
      Math.min(...tip.slice(0, 3)),
      `caret ${String(tip)}`,
    ).toBeGreaterThan(100)
    expect(
      Math.max(...cloth.slice(0, 3)),
      `cloth ${String(cloth)}`,
    ).toBeLessThan(60)

    // each colour picked while typing: the box stays, light on the blue and the near-black, ink on the others
    for (const hex of COLOURS) {
      await swatch(page, hex).click()
      await expect(swatch(page, hex)).toHaveAttribute('aria-pressed', 'true')
      await expect(back).toHaveAttribute('data-state', 'typed')
      expect(await css(mark(back), 'box-shadow'), hex).toBe(
        `${DARK.has(hex) ? ON_INK : INK} 0px 0px 0px 2px`,
      )
      const now = await box(mark(back))
      near(now.x, m.x, `${hex} box x`)
      near(now.y, m.y, `${hex} box y`)
      near(now.width, m.width, `${hex} box width`)
    }
    // the typing goes on after the picks
    await page.keyboard.type('.')
    await expect(back).toContainText(`${DRAFT}.`)

    // the keyboard's ring: yellow on the near-black, ink on the grey-green, 2 px, 2 px away
    await page.keyboard.press('Escape')
    await swatch(page, '#1d1d1f').click()
    // the ring is the keyboard's: a key, then the focus (Shift + Tab from the spine, which stands between the back
    // and the title since C6, spec 4.8)
    await page.locator('.pk-coverset .pk-spine').focus()
    await page.keyboard.press('Shift+Tab')
    await expect(back).toBeFocused()
    expect(await ring(back)).toEqual({
      color: YELLOW,
      style: 'solid',
      width: '2px',
    })
    expect(await css(back, 'outline-offset')).toBe('2px')
    expect(await css(back, 'border-radius')).toBe('2px')
    await swatch(page, GREEN).click()
    await page.locator('.pk-coverset .pk-spine').focus()
    await page.keyboard.press('Shift+Tab')
    await expect(back).toBeFocused()
    expect(await ring(back)).toEqual({
      color: INK,
      style: 'solid',
      width: '2px',
    })
  })
})

/** The picked words' ground (`.pk-covertext-sel::before`, not turned): its laid-out size, centred on the words. */
const ground = (loc: Locator) =>
  loc.locator('.pk-covertext-sel').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const b = getComputedStyle(el, '::before')
    const width = parseFloat(b.width)
    const height = parseFloat(b.height)
    return {
      x: r.x,
      y: r.y + r.height / 2 - height / 2,
      width,
      height,
      colour: b.backgroundColor,
      zIndex: b.zIndex,
      own: getComputedStyle(el).backgroundColor,
      words: el.textContent,
    }
  })

const nearBox = (
  got: { x: number; y: number; width: number; height: number },
  want: [number, number, number, number],
  what: string,
) => {
  near(got.x, want[0], `${what} x`)
  near(got.y, want[1], `${what} y`)
  near(got.width, want[2], `${what} width`)
  near(got.height, want[3], `${what} height`)
}

const luma = (p: number[]) => (p[0] ?? 0) + (p[1] ?? 0) + (p[2] ?? 0)

test.describe('kit-next cover text: words picked (C23, rd-design-2-1 4)', () => {
  // the first on the bar's light grey-green (the ink ground), the second on the near-black (the light ground)
  for (const [scenario, colour, stamp, darker] of [
    [
      'Back text typed, words picked',
      'rgba(18, 19, 17, 0.16)',
      STAMP_GREY,
      true,
    ],
    [
      'Dark colour: text typed, words picked',
      'rgba(244, 245, 241, 0.24)',
      STAMP_DARK,
      false,
    ],
  ] as const)
    test(`${scenario}: the line-high ground under "nd the", the caret at its start`, async ({
      page,
    }) => {
      await open(page, scenario)
      const back = place(page, 'back')
      await expect(back).toHaveAttribute('data-state', 'typed')
      await expect(back).toContainText(DRAFT)
      expect(await css(back, 'isolation')).toBe('isolate')
      const g = await ground(back)
      expect(g.words).toBe('nd the')
      nearBox(g, [444.63, 335.09, 40, 23.19], 'ground')
      expect(g.colour).toBe(colour)
      expect(g.zIndex).toBe('-1')
      expect(g.own).toBe('rgba(0, 0, 0, 0)')
      // the caret: unchanged, in the text's colour, before the picked words
      await expectCaret(back, stamp)
      nearBox(await box(caret(back)), [443.59, 336.92, 1.5, 16], 'caret')

      // paint: the ground's top above the letters differs from the cloth just above it
      const face = await box(backFace(page))
      const x = g.x + g.width - 2 - face.x
      const [inside = [], outside = []] = await pixelsAt(backFace(page), [
        { x, y: g.y + 1.5 - face.y },
        { x, y: g.y - 2 - face.y },
      ])
      const diff = luma(outside) - luma(inside)
      expect(
        darker ? diff : -diff,
        `ground ${String(inside)} vs cloth ${String(outside)}`,
      ).toBeGreaterThan(20)

      // typing goes in place of the pick
      await page.keyboard.type('i')
      await expect(back).toContainText('Bangkok, Koh Samui, Ayutthaya ai')
      await expect(back.locator('.pk-covertext-sel')).toHaveCount(0)
    })

  test('Title typed: six Shift ← pick "r 2026", the title line high', async ({
    page,
  }) => {
    await open(page, 'Title typed')
    const title = place(page, 'title')
    await expect(title).toHaveAttribute('data-state', 'typed')
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowLeft')
    await expect(title.locator('.pk-covertext-sel')).toHaveText('r 2026')
    const g = await ground(title)
    // the white title over photo 91: the light ground
    nearBox(g, [1089.42, 531.02, 95.73, 28.28], 'ground')
    expect(g.colour).toBe('rgba(244, 245, 241, 0.24)')
  })

  test('Spine typed: six Shift ← pick in the field; the spine draws no pick of its own', async ({
    page,
  }) => {
    await open(page, 'Spine typed')
    const f = page.getByRole('textbox', { name: 'Spine text' })
    await expect(f).toBeFocused()
    const len = (await f.inputValue()).length
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowLeft')
    expect(
      await f.evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([len - 6, len])
    await expect(page.locator('.pk-covertext-sel')).toHaveCount(0)
  })
})
