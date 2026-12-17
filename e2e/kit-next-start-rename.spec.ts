import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Rename and Duplicate on Start (redesign stage rd-start, item S5): spec `rd-start` 3
// (`BookTile`, `TitleField`), 4.2 (Rename, Duplicate), 5 (B03, B05) and its S5 check line. Numbers are the
// Designer's measure of the Studio's 01b at 1440 × 900 (`out/measure.txt`), ≤ 0.5 px; colours exact. D8: one size.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const SURFACE = 'rgb(250, 251, 248)'
const TYPING = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'
const B01 = 'full/recents-home?scenario=Books&still=1'
const B03 = 'full/recents-home?scenario=Rename&still=1'
const B05 = 'full/recents-home?scenario=Duplicate&still=1'
const TYROL = 'Tyrol, March'
/** The field of the fifth tile (spec 3 `TitleField`). */
const FIELD = { x: 1106.19, y: 341.39, width: 193.81, height: 26 }

/** The nine under `Last edited` (the Studio's 01-start). */
const NINE = [
  'Thailand, summer 2026',
  'Japan, in the rain',
  'Ruby',
  'Utah, by Beetle',
  TYROL,
  'Iceland, ring road',
  'The garden year',
  'October',
  'Dublin, on foot',
]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the covers are pictures: wait until all are decoded
  await expect
    .poll(() =>
      page
        .locator('.pk-book-cover img')
        .evaluateAll(
          (els) =>
            els.length > 0 &&
            els.every(
              (el) =>
                (el as HTMLImageElement).complete &&
                (el as HTMLImageElement).naturalWidth > 0,
            ),
        ),
    )
    .toBe(true)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} vs ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const tiles = (page: Page) => grid(page).getByRole('listitem')
const tile = (page: Page, title: string) =>
  tiles(page).filter({
    has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
  })
const more = (t: Locator) => t.getByRole('button', { name: 'More' })
const field = (page: Page) => page.getByRole('textbox', { name: 'Book title' })
const titles = (page: Page) =>
  tiles(page).locator('.pk-book-title').allInnerTexts()
const isFocused = (loc: Locator) =>
  loc.evaluate((el) => el === document.activeElement)

/** Every part of a tile that must stay put while its title is renamed: the tile, the cover, the words'
 *  column, the line under the title and the "…". */
async function parts(t: Locator) {
  return Promise.all([
    box(t),
    box(t.locator('.pk-book-cover')),
    box(t.locator('.pk-book-words')),
    box(t.locator('.pk-book-line')),
    box(more(t)),
  ])
}

async function rename(page: Page, title: string) {
  const t = tile(page, title)
  await more(t).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await expect(field(page)).toBeFocused()
  return t
}

async function duplicate(page: Page, title: string) {
  const t = tile(page, title)
  await more(t).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

test.describe('Rename', () => {
  test('B03: the field lies over the title, 9 px to its left, to the column’s end; the title selected; nothing else moves', async ({
    page,
  }) => {
    await open(page, B01)
    const t = tile(page, TYROL)
    const title = await box(t.locator('.pk-book-title'))
    const rest = await parts(t)

    await open(page, B03)
    const f = field(page)
    await expectBox(f, FIELD)
    await expectBox(f, { x: title.x - 9 })
    // its right edge is the text column's: 8 px before the "…"
    const words = await box(t.locator('.pk-book-words'))
    await expectBox(f, { x: words.x + words.width - FIELD.width })
    expect(await f.inputValue()).toBe(TYROL)
    expect(await isFocused(f)).toBe(true)
    expect(
      await f.evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([0, TYROL.length])
    const after = await parts(t)
    for (const [i, b] of after.entries())
      for (const k of ['x', 'y', 'width', 'height'] as const)
        expect(
          Math.abs(b[k] - (rest[i]?.[k] ?? NaN)),
          `part ${String(i)} ${k}`,
        ).toBeLessThanOrEqual(0.5)

    // the look: F4's typing field at 26 (spec 3)
    const look = await f.evaluate((el) => {
      const s = getComputedStyle(el)
      return [
        s.boxShadow,
        s.backgroundColor,
        s.borderRadius,
        s.fontWeight,
        s.fontSize,
        s.letterSpacing,
        s.paddingLeft,
        s.paddingRight,
        s.color,
      ]
    })
    expect(look).toEqual([
      TYPING,
      SURFACE,
      '8px',
      '600',
      '14px',
      '-0.14px',
      '9px',
      '8px',
      INK,
    ])
    // the words stay where they were: the field's text starts at the title's x
    const textX = await f.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.left + parseFloat(getComputedStyle(el).paddingLeft)
    })
    expect(Math.abs(textX - title.x)).toBeLessThanOrEqual(0.5)
  })

  test('the editing state is painted: the ink ring on the surface, the typed words inside, nothing over it', async ({
    page,
  }) => {
    await open(page, B03)
    const f = field(page)
    await page.keyboard.press('End')
    await page.keyboard.type(' in snow')
    const b = await box(f)
    // nothing lies over the field: the topmost element at its middle and near its ends is the field
    const top = await page.evaluate(
      ([x, y, w, h]) =>
        [x + 2, x + w / 2, x + w - 2].map(
          (px) => document.elementFromPoint(px, y + h / 2)?.className ?? '',
        ),
      [b.x, b.y, b.width, b.height] as const,
    )
    expect(top).toEqual(['pk-tilefld', 'pk-tilefld', 'pk-tilefld'])

    const png = await f.screenshot()
    const seen = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height)
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const at = (x: number, y: number) => [
        ...ctx.getImageData(x, y, 1, 1).data.slice(0, 3),
      ]
      const mid = Math.floor(img.height / 2)
      // the ground inside, past the words (they end before 80 % of the width)
      const ground = at(Math.floor(img.width * 0.9), mid)
      const d = ctx.getImageData(0, 0, img.width, img.height).data
      let dark = 0
      for (let i = 0; i < d.length; i += 4)
        if ((d[i] ?? 255) < 90 && (d[i + 1] ?? 255) < 90) dark++
      return {
        left: at(0, mid),
        topEdge: at(Math.floor(img.width / 2), 0),
        ground,
        dark: dark / (d.length / 4),
      }
    }, png.toString('base64'))
    // the 1.5 px ink ring at both edges (anti-aliased: darker than mid-grey)
    for (const px of [seen.left, seen.topEdge])
      for (const ch of px) expect(ch).toBeLessThan(90)
    // the surface inside
    expect(seen.ground).toEqual([250, 251, 248])
    // the typed words are drawn (more ink than the ring alone)
    expect(seen.dark).toBeGreaterThan(0.08)
  })

  test('from the menu: Enter keeps the trimmed text; the focus is on the "…"; nothing moves', async ({
    page,
  }) => {
    await open(page, B01)
    const t = tile(page, TYROL)
    const rest = await parts(t)
    await rename(page, TYROL)
    expect(
      await field(page).evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([0, TYROL.length])
    await expectBox(field(page), FIELD)
    await page.keyboard.type('  Tyrol in March  ')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    const renamed = tile(page, 'Tyrol in March')
    await expect(renamed.locator('.pk-book-title')).toHaveText('Tyrol in March')
    await expect(more(renamed)).toBeFocused()
    // no toast
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveCount(0)
    const after = await parts(renamed)
    for (const [i, b] of after.entries())
      for (const k of ['x', 'y', 'width', 'height'] as const)
        expect(
          Math.abs(b[k] - (rest[i]?.[k] ?? NaN)),
          `part ${String(i)} ${k}`,
        ).toBeLessThanOrEqual(0.5)
  })

  test('Esc and an empty field keep the old title; the focus is on the "…"', async ({
    page,
  }) => {
    await open(page, B01)
    await rename(page, TYROL)
    await page.keyboard.type('Something else')
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await expect(more(tile(page, TYROL))).toBeFocused()
    expect(await titles(page)).toEqual(NINE)

    await rename(page, TYROL)
    await page.keyboard.press('Backspace')
    await expect(field(page)).toHaveValue('')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    await expect(more(tile(page, TYROL))).toBeFocused()

    await rename(page, TYROL)
    await page.keyboard.type('   ')
    await page.keyboard.press('Enter')
    expect(await titles(page)).toEqual(NINE)
  })

  test('a click elsewhere keeps the new title (blur); an empty one there keeps the old', async ({
    page,
  }) => {
    await open(page, B01)
    await rename(page, TYROL)
    await page.keyboard.type('Alps, March')
    await page.getByRole('heading', { level: 1, name: 'Your books' }).click()
    await expect(field(page)).toHaveCount(0)
    expect(await titles(page)).toEqual(
      NINE.map((n) => (n === TYROL ? 'Alps, March' : n)),
    )

    await rename(page, 'Alps, March')
    await page.keyboard.press('Delete')
    await page.getByRole('heading', { level: 1, name: 'Your books' }).click()
    await expect(field(page)).toHaveCount(0)
    await expect(tile(page, 'Alps, March')).toHaveCount(1)
  })

  test('a long text scrolls inside the field; the field keeps its box', async ({
    page,
  }) => {
    await open(page, B03)
    const f = field(page)
    await page.keyboard.type(
      'Grandmother Vera’s ninetieth at Lake Garda, with everyone',
    )
    await expectBox(f, FIELD)
    const s = await f.evaluate((el: HTMLInputElement) => ({
      over: el.scrollWidth > el.clientWidth,
      left: el.scrollLeft,
    }))
    expect(s.over).toBe(true)
    // the caret at the end is in sight: the text has scrolled
    expect(s.left).toBeGreaterThan(0)
  })
})

test.describe('Duplicate', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('B05: the copy stands first, edited just now', async ({ page }) => {
    await open(page, B05)
    expect(await titles(page)).toEqual([`${TYROL} (copy)`, ...NINE])
    await expect(tiles(page).first().locator('.pk-book-line')).toHaveText(
      '14 pages, edited just now',
    )
  })

  test('from the menu: (copy) first, then (copy 2); no toast; the focus stays on the opener', async ({
    page,
  }) => {
    await open(page, B01)
    await duplicate(page, TYROL)
    expect(await titles(page)).toEqual([`${TYROL} (copy)`, ...NINE])
    await expect(tiles(page).first().locator('.pk-book-line')).toHaveText(
      '14 pages, edited just now',
    )
    await expect(more(tile(page, TYROL))).toBeFocused()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('status')).toHaveCount(0)

    await duplicate(page, TYROL)
    expect(await titles(page)).toEqual([
      `${TYROL} (copy 2)`,
      `${TYROL} (copy)`,
      ...NINE,
    ])
    // a copy of a copy counts from its book's title
    await duplicate(page, `${TYROL} (copy)`)
    expect((await titles(page))[0]).toBe(`${TYROL} (copy 3)`)
  })

  test('the others move to their new places over --t-move', async ({
    page,
  }) => {
    await open(page, B01)
    const sample = tile(page, 'Thailand, summer 2026')
    const from = await box(sample)
    // record the tiles' animations as they start (the move is over before a later look could see it)
    await page.evaluate(() => {
      const seen: {
        title: string
        from: string
        duration: number
        easing: string
      }[] = []
      ;(window as unknown as { moves: typeof seen }).moves = seen
      const animate: Element['animate'] = Reflect.get(
        Element.prototype,
        'animate',
      )
      Element.prototype.animate = function (this: Element, frames, opts) {
        const list = frames as Keyframe[]
        const o = opts as KeyframeAnimationOptions
        if (this.classList.contains('pk-booktile'))
          seen.push({
            title: this.querySelector('.pk-book-title')?.textContent ?? '',
            from: String(list[0]?.translate ?? ''),
            duration: Number(o.duration),
            easing: String(o.easing),
          })
        return animate.call(this, frames, opts)
      }
    })
    await duplicate(page, TYROL)
    const moves = await page.evaluate(
      () =>
        (
          window as unknown as {
            moves: {
              title: string
              from: string
              duration: number
              easing: string
            }[]
          }
        ).moves,
    )
    // the nine each move one place on, from where they stood; the copy just appears
    expect(moves.map((m) => m.title).sort()).toEqual([...NINE].sort())
    for (const m of moves) {
      expect(m.duration).toBe(240)
      expect(m.easing).toMatch(/^linear\(0, 0\.19 5%/)
    }
    // the sample starts from its old place, one column to the left of the new one
    const sampleMove = moves.find((m) => m.title === NINE[0])
    await expect
      .poll(() => sample.evaluate((el) => el.getAnimations().length))
      .toBe(0)
    const to = await box(sample)
    const [dx, dy] = (sampleMove?.from ?? '').split(' ').map(parseFloat)
    expect(Math.abs((dx ?? NaN) - (from.x - to.x))).toBeLessThanOrEqual(0.5)
    expect(dy).toBe(0)
    expect(to.x - from.x).toBeGreaterThan(200)
  })
})
