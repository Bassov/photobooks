import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The inspector's Text section in Design in the new kit (redesign stage rd-design, item D17): Designer spec
// `rd-design` 3 (`TextSection`), 4.6 (live parts, `From photo`, the warning), 5 (TX01 panel, TX07, TX08), 6 D17;
// Studio `07`, `07b` (measure.json). Numbers at 1440 × 900, ≤ 0.5 px; colours and weights exact.

const NEXT = '/uikit/'
const SLUG = 'text-frames'
/** The inspector's left edge: 1440 less its 300. */
const INSP = 1140
/** One cqw of the paper as laid out (1224 px wide; the camera's zoom shows it 1056 wide at Fit): computed sizes. */
const CQW = 1224 / 100
const INK = 'rgb(18, 19, 17)'
const SURFACE = [250, 251, 248]
const INK_RGB = [18, 19, 17]
const DATE = 'June 2026'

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

const insp = (page: Page) => page.locator('aside[aria-label="Inspector"]')
const section = (page: Page) =>
  insp(page).locator('.pk-sec', {
    has: page.locator('.pk-sec-h', { hasText: /^Text$/ }),
  })
const field = (page: Page) => insp(page).getByRole('textbox', { name: 'Text' })
const chips = (page: Page) => field(page).locator('.pk-insp-chip')
const token = (page: Page, name: string) =>
  insp(page).locator('.pk-insp-token', { hasText: new RegExp(`^${name}$`) })
const fromPhoto = (page: Page) =>
  insp(page).getByRole('button', { name: /From photo/ })
const warn = (page: Page) => insp(page).locator('.pk-insp-warn')
const textFrame = (page: Page, nth = -1) =>
  nth < 0
    ? page.locator('.pk-text-frame').last()
    : page.locator('.pk-text-frame').nth(nth)
const frameText = (loc: Locator) =>
  loc
    .locator('.pk-text-frame-box > div')
    .evaluate((el) => (el as HTMLElement).innerText)

/** The frame's type: weight, size in px, line height as a ratio of the size, family. */
const typeOf = (loc: Locator) =>
  loc.locator('.pk-text-frame-box').evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      weight: cs.fontWeight,
      size: parseFloat(cs.fontSize),
      line: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
      family: cs.fontFamily,
      align: cs.textAlign,
      colour: cs.color,
    }
  })

test.describe('kit next: Design, the Text section (rd-design D17)', () => {
  test('TX07 Body with live parts: the section 312.5 tall, its rows, the chips (paint), Body 0.92cqw / 1.45 on the page', async ({
    page,
  }) => {
    await open(page, 'Body with live parts')
    await expect(insp(page).locator('.pk-insp-title')).toHaveText('Text')
    await expect(insp(page).locator('.pk-insp-sub')).toHaveText('Page 7')
    await expectBox(section(page), { x: INSP, width: 300, height: 312.5 })
    const top = (await box(section(page))).y

    // Style: Title / Caption / Body, 30 tall, Body chosen; Align: three in 184 × 30 at x 100
    const style = insp(page).locator('.pk-insp-text-seg .pk-seg')
    await expectBox(style, {
      x: INSP + 100,
      width: 184,
      height: 30,
      y: top + 35,
    })
    await expect(style.locator('[data-selected]')).toHaveText('Body')
    const align = insp(page).locator('.pk-insp-iseg').first()
    await expectBox(align, {
      x: INSP + 100,
      y: top + 73,
      width: 184,
      height: 30,
    })
    await expect(align.locator('.pk-insp-iseg-btn')).toHaveCount(3)
    await expect(align.locator('[data-selected]')).toHaveAttribute(
      'aria-label',
      'Align left',
    )

    // the field: 268 wide, 52 tall at x 16; a live part a chip 19.5 tall, 500 11.5
    await expectBox(field(page), {
      x: INSP + 16,
      y: top + 111,
      width: 268,
      height: 52,
    })
    await expect(chips(page)).toHaveText(['Caption', 'Date'])
    await expectBox(chips(page).first(), { x: INSP + 24, height: 19.5 })
    const chipFont = await chips(page)
      .first()
      .evaluate(
        (el) =>
          `${getComputedStyle(el).fontWeight} ${getComputedStyle(el).fontSize}`,
      )
    expect(chipFont).toBe('500 11.5px')
    // painted: ink 9 % on the surface inside the chip, the bare surface beside it
    const chip = await box(chips(page).first())
    const fieldBox = await box(field(page))
    const [inChip, beside] = await pixelsAt(field(page), [
      { x: chip.x - fieldBox.x + 3, y: chip.y - fieldBox.y + 3 },
      { x: fieldBox.width - 6, y: fieldBox.height - 6 },
    ])
    const want = SURFACE.map((c, i) =>
      Math.round(c * 0.91 + (INK_RGB[i] ?? 0) * 0.09),
    )
    for (let i = 0; i < 3; i++) {
      expect(Math.abs((inChip?.[i] ?? 0) - (want[i] ?? 0))).toBeLessThanOrEqual(
        2,
      )
      expect(
        Math.abs((beside?.[i] ?? 0) - (SURFACE[i] ?? 0)),
      ).toBeLessThanOrEqual(2)
    }

    // Insert: five parts, 23.5 tall, 5 apart, wrapping from x 100
    const tokens = insp(page).locator('.pk-insp-token')
    await expect(tokens).toHaveText([
      'Date',
      'Title',
      'Caption',
      'Camera',
      'Spread',
    ])
    await expectBox(tokens.nth(0), {
      x: INSP + 100,
      y: top + 171,
      height: 23.5,
    })
    const t0 = await box(tokens.nth(0))
    const t1 = await box(tokens.nth(1))
    expect(Math.abs(t1.x - (t0.x + t0.width + 5))).toBeLessThanOrEqual(0.5)
    await expectBox(tokens.nth(3), { x: INSP + 100, y: top + 171 + 23.5 + 5 })

    // From photo 184 × 28 at x 100; the warning 31.5 tall at x 16, 268 wide
    await expectBox(fromPhoto(page), {
      x: INSP + 100,
      y: top + 231,
      width: 184,
      height: 28,
    })
    await expect(fromPhoto(page)).toContainText('Photo on page 7')
    await expectBox(warn(page), {
      x: INSP + 16,
      y: top + 267,
      width: 268,
      height: 31.5,
    })
    await expect(warn(page)).toHaveText(
      'Text overflows the frame, 1 line hidden',
    )

    // on the page: plain text, Body 400 0.92cqw / 1.45
    const f = textFrame(page)
    expect((await frameText(f)).replace(/\s+/g, ' ')).toBe(
      `Rain at night, Bangkok. ${DATE}`,
    )
    const t = await typeOf(f)
    expect(t.weight).toBe('400')
    expect(Math.abs(t.size - 0.92 * CQW)).toBeLessThanOrEqual(0.01)
    expect(Math.abs(t.line - 1.45)).toBeLessThanOrEqual(0.001)
  })

  test('TX07 Style and Align change the frame: Caption 0.8cqw / 1.3 mono --ink-2, Title; centre', async ({
    page,
  }) => {
    await open(page, 'Body with live parts')
    const f = textFrame(page)
    await insp(page).locator('.pk-seg-item', { hasText: 'Caption' }).click()
    let t = await typeOf(f)
    expect(t.weight).toBe('400')
    expect(Math.abs(t.size - 0.8 * CQW)).toBeLessThanOrEqual(0.01)
    expect(Math.abs(t.line - 1.3)).toBeLessThanOrEqual(0.001)
    // the engine's caption: --font-mono, --ink-2
    const [mono, ink2] = await f.evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'))
      probe.style.font = '10px var(--font-mono)'
      probe.style.color = 'var(--ink-2)'
      const cs = getComputedStyle(probe)
      const out = [cs.fontFamily, cs.color]
      probe.remove()
      return out
    })
    expect(t.family).toBe(mono)
    expect(t.colour).toBe(ink2)
    await insp(page).locator('.pk-seg-item', { hasText: 'Title' }).click()
    t = await typeOf(f)
    expect(t.weight).toBe('500')
    expect(Math.abs(t.size - 2.2 * CQW)).toBeLessThanOrEqual(0.01)
    expect(t.align).toBe('start')
    await insp(page).locator('[aria-label="Align centre"]').click()
    expect((await typeOf(f)).align).toBe('center')
  })

  test('TX02 New text frame: 237 tall, the field says where to type; Insert puts a chip at the caret, From photo comes with it', async ({
    page,
  }) => {
    await open(page, 'New text frame')
    await expectBox(section(page), { x: INSP, height: 237 })
    await expect(field(page)).toHaveAttribute('data-empty', '')
    // `Type on the page, or here` in --ink-3 (a word of its own over the field since r66 M213)
    const placeholder = insp(page).locator('.pk-insp-area-ph')
    await expect(placeholder).toHaveText('Type on the page, or here')
    const [colour, ink3] = await placeholder.evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'))
      probe.style.color = 'var(--ink-3)'
      const ink = getComputedStyle(probe).color
      probe.remove()
      return [getComputedStyle(el).color, ink]
    })
    expect(colour).toBe(ink3)
    await expect(fromPhoto(page)).toHaveCount(0)
    await expect(warn(page)).toHaveCount(0)

    // typed on the page: `ab`, the caret back one; Date goes in between
    await page.keyboard.type('ab')
    await page.keyboard.press('ArrowLeft')
    await token(page, 'Date').click()
    await expect(chips(page)).toHaveText(['Date'])
    expect(await field(page).evaluate((el) => el.textContent)).toBe('aDateb')
    const f = textFrame(page)
    expect(await frameText(f)).toBe(`a${DATE}b`)
    // the caret stands after the part on the page
    const caretAfter = await f
      .locator('.pk-text-frame-box > div')
      .evaluate((el) => {
        const c = el.querySelector('.pk-text-caret')
        return c?.previousSibling?.textContent ?? null
      })
    expect(caretAfter).toBe(`a${DATE}`)
    await expect(fromPhoto(page)).toContainText('Photo on page 7')
    await page.keyboard.type('c')
    expect(await frameText(f)).toBe(`a${DATE}cb`)
  })

  test('TX02 typed here: the field types into the frame; Insert at the field caret', async ({
    page,
  }) => {
    await open(page, 'New text frame')
    await field(page).click()
    await page.keyboard.type('Hello ')
    const f = textFrame(page)
    await expect.poll(() => frameText(f)).toBe('Hello ')
    await token(page, 'Title').click()
    await expect(chips(page)).toHaveText(['Title'])
    await page.keyboard.type('!')
    await expect
      .poll(() => field(page).evaluate((el) => el.textContent))
      .toBe('Hello Title!')
    await expect.poll(() => frameText(f)).toMatch(/^Hello .+!$/)
  })

  test('D17 the warning appears with the first hidden line', async ({
    page,
  }) => {
    await open(page, 'New text frame')
    // the free columns are 84.5 mm tall: ten Body lines fit
    await page.keyboard.type('a')
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Enter')
      await page.keyboard.type('a')
    }
    await expect(warn(page)).toHaveCount(0)
    await page.keyboard.press('Enter')
    await page.keyboard.type('a')
    await expect(warn(page)).toHaveText(
      'Text overflows the frame, 1 line hidden',
    )
    await page.keyboard.press('Enter')
    await page.keyboard.type('a')
    await expect(warn(page)).toHaveText(
      'Text overflows the frame, 2 lines hidden',
    )
    const icon = await warn(page).locator('svg').boundingBox()
    expect(icon?.width).toBe(14)
    const font = await warn(page).evaluate(
      (el) =>
        `${getComputedStyle(el).fontWeight} ${getComputedStyle(el).fontSize}`,
    )
    expect(font).toBe('500 12.5px')
  })

  test('TX08 From photo, the list open: the spread photo frames in reading order; a row shows its frame 1 px', async ({
    page,
  }) => {
    await open(page, 'From photo, the list open')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    const rows = list.getByRole('option')
    // pages 7–8 as Arrange shows them: page 7 the hero (05), then 88 and 89 under it left to right; page 8 the
    // tall one (06) (the empty frame is not named)
    await expect(rows).toHaveText([
      'Photo on page 7',
      'Photo 2 on page 7',
      'Photo 3 on page 7',
      'Photo on page 8',
    ])
    await expectBox(list, { x: INSP + 100, width: 184 })

    const hover = page.locator('.pk-frame-outline[data-state="hover"]')
    await expect(hover).toHaveCount(0)
    await rows.first().hover()
    await expect(hover).toHaveCount(1)
    const ring = await hover.evaluate((el) => getComputedStyle(el).boxShadow)
    expect(ring).toContain(INK)
    await expectBox(hover, await box(page.locator('[data-frame="hero"]')))
    // the second row names another frame
    await rows.nth(1).hover()
    await expect(hover).toHaveCount(1)
    const other = await box(hover)
    const hero = await box(page.locator('[data-frame="hero"]'))
    expect(
      Math.abs(other.x - hero.x) + Math.abs(other.y - hero.y),
    ).toBeGreaterThan(1)
    await page.keyboard.press('Escape')
    await expect(hover).toHaveCount(0)
  })

  test('TX01 Typing: the panel reads the typed title; a key on the page runs in the field', async ({
    page,
  }) => {
    await open(page, 'Typing')
    await expect(insp(page).locator('.pk-insp-title')).toHaveText('Text')
    await expect(insp(page).locator('.pk-insp-sub')).toHaveText('Page 8')
    await expect(insp(page).locator('.pk-seg-item[data-selected]')).toHaveText(
      'Title',
    )
    // `07` (r66 M213): the title is the parts `Caption. Date` from the photo on page 8
    await expect(field(page)).toHaveText('Caption. Date')
    await expect(chips(page)).toHaveText(['Caption', 'Date'])
    await expect(warn(page)).toHaveText(
      'Text overflows the frame, 1 line hidden',
    )
    await expect(fromPhoto(page)).toContainText('Photo on page 8')
    await page.keyboard.type('!')
    await expect(field(page)).toHaveText('Caption.! Date')
  })
})
