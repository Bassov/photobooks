import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's Start screen, a folder carried over the window (redesign stage rd-start, item S7): spec
// `rd-start` 2 (the frame and the toasts absolute in the root), 3 (`DropFrame`, `EmptyBook` `lifted`), 4.2
// ("A folder over the window"), 5 (A05, B12) and its S7 check line; hand-off 4.4 (the Studio demo's
// `.dropframe`, editor.css 180–187). Label 161 × 34.89 at 639.5, 831.11 (`out/measure.txt`). Drags are
// synthetic DragEvents with a DataTransfer: `new File([], "Trip")` stands for a folder (spec 4.2, Designer
// decision), a JPEG for a single photo. Sizes ≤ 0.5 px, colours exact. D8: one interface size.

const NEXT = '/uikit/'
const YELLOW = 'rgb(255, 212, 0)'
const WASH = 'rgba(255, 212, 0, 0.07)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const MAKING =
  /#\/feature\/editor-chrome-toolbar\?scenario=Making%20the%20book$/
const NOT_A_FOLDER = 'Drop a folder of photos. Single photos are not taken.'
const LIBRARY_FIRST =
  'Choose the library folder first: the book needs somewhere to be kept.'

const osp = (name: string, still = true) =>
  `full/open-save-project?scenario=${encodeURIComponent(name)}${still ? '&still=1' : ''}`
const rh = (name: string, still = true) =>
  `full/recents-home?scenario=${encodeURIComponent(name)}${still ? '&still=1' : ''}`
const A01 = osp('First run')
const A02 = osp('Library chosen')
const A05 = osp('Drop a folder')
const B01 = rh('Books')
const B12 = rh('Drop a folder')

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-still')
  await page.evaluate(() => document.fonts.ready)
}

const start = (page: Page) => page.getByRole('region', { name: 'Start' })
const frame = (page: Page) => page.locator('.pk-dropframe')
const label = (page: Page) => frame(page).locator('span')

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(Math.abs(b[k as keyof typeof b] - v), k).toBeLessThanOrEqual(0.5)
}

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) => {
      const s = getComputedStyle(el)
      return Object.fromEntries(ps.map((p) => [p, s.getPropertyValue(p)]))
    },
    [...props],
  )
}

type Carried = 'trip' | 'jpeg' | 'text'
type DragType = 'dragenter' | 'dragover' | 'dragleave' | 'drop'

/** A synthetic drag event on `target` (default: the part under the bar), bubbling to Start's root. */
async function drag(
  page: Page,
  type: DragType,
  carried: Carried,
  target = '.pk-start-body',
) {
  return page.evaluate(
    ([t, c, sel]) => {
      const dt = new DataTransfer()
      if (c === 'text') dt.setData('text/plain', 'Trip')
      else if (c === 'trip') dt.items.add(new File([], 'Trip'))
      else
        dt.items.add(
          new File([new Uint8Array([255, 216, 255])], 'IMG_0001.jpg', {
            type: 'image/jpeg',
          }),
        )
      const el = document.querySelector(sel)
      if (!el) throw new Error(`no ${sel}`)
      // true when the screen took the event (preventDefault)
      return !el.dispatchEvent(
        new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }),
      )
    },
    [type, carried, target] as const,
  )
}

test.describe('the frame (B12)', () => {
  test('box, dash, wash and label: 10 px in, radius 14, 2 px dashed yellow, label 161 × 34.89, 22 px up', async ({
    page,
  }) => {
    await open(page, B12)
    await expect(frame(page)).toHaveAttribute('data-over', '')
    await expect(frame(page)).toHaveAttribute('aria-hidden', 'true')
    await expectBox(frame(page), { x: 10, y: 10, width: 1420, height: 880 })
    expect(
      await css(frame(page), [
        'border-top-style',
        'border-top-width',
        'border-top-color',
        'border-top-left-radius',
        'background-color',
        'opacity',
        'pointer-events',
        'position',
      ]),
    ).toEqual({
      'border-top-style': 'dashed',
      'border-top-width': '2px',
      'border-top-color': YELLOW,
      'border-top-left-radius': '14px',
      'background-color': WASH,
      opacity: '1',
      'pointer-events': 'none',
      position: 'absolute',
    })
    await expectBox(label(page), {
      x: 639.5,
      y: 831.11,
      width: 161,
      height: 34.89,
    })
    // 22 px up from the frame's inner bottom edge (890 − 2 border)
    const l = await box(label(page))
    expect(Math.abs(888 - (l.y + l.height) - 22)).toBeLessThanOrEqual(0.5)
    await expect(label(page)).toHaveText('Drop to make a book')
    expect(
      await css(label(page), [
        'background-color',
        'color',
        'padding-top',
        'padding-left',
        'border-top-left-radius',
        'font-weight',
        'font-size',
        'box-shadow',
      ]),
    ).toEqual({
      'background-color': YELLOW,
      color: 'rgb(18, 19, 17)',
      'padding-top': '8px',
      'padding-left': '14px',
      'border-top-left-radius': '10px',
      'font-weight': '600',
      'font-size': '13.5px',
      'box-shadow': CONTACT,
    })
  })

  test('paint: the label is yellow, the edge is dashed, the wash tints the ground', async ({
    page,
  }) => {
    await open(page, B01)
    const root = start(page)
    // a point of plain ground inside the frame, and points along the top edge's middle (y 11)
    const ground = { x: 30, y: 600 }
    const edge = Array.from({ length: 40 }, (_, i) => ({ x: 200 + i, y: 11 }))
    const [before = []] = await pixelsAt(root, [ground])
    await open(page, B12)
    const [after = []] = await pixelsAt(start(page), [ground])
    const dash = await pixelsAt(start(page), edge)
    // the label's ground, inside its padding (above the words): the yellow itself
    const lb = await box(label(page))
    const run = await pixelsAt(
      start(page),
      Array.from({ length: 12 }, (_, i) => ({ x: lb.x + 3 + i, y: lb.y + 3 })),
    )
    expect(run.every(([r, g, b]) => r === 255 && g === 212 && b === 0)).toBe(
      true,
    )
    // dashed: some of the edge's pixels are the yellow, some are the ground between dashes
    const yellow = dash.filter(
      ([r = 0, g = 0, b = 255]) => r > 240 && g > 195 && b < 40,
    ).length
    expect(yellow).toBeGreaterThan(5)
    expect(yellow).toBeLessThan(dash.length)
    // the wash: yellow at 7 % over the ground (red rises, blue drops by 7 %)
    const [r0 = 0, , b0 = 0] = before
    const [r1 = 0, , b1 = 0] = after
    expect(Math.abs(b1 - Math.round(b0 * 0.93))).toBeLessThanOrEqual(2)
    expect(
      Math.abs(r1 - Math.round(r0 * 0.93 + 255 * 0.07)),
    ).toBeLessThanOrEqual(2)
  })

  test('never in the pointer’s way: a click under the label reaches the screen', async ({
    page,
  }) => {
    await open(page, B12)
    const l = await box(label(page))
    const hit = await page.evaluate(
      ([x, y]) => {
        const el = document.elementFromPoint(x, y)
        return el?.closest('.pk-dropframe') === null
      },
      [l.x + l.width / 2, l.y + l.height / 2] as const,
    )
    expect(hit).toBe(true)
    // a tile's cover under the frame still opens its book
    await page.locator('.pk-book-cover').first().click()
    await expect(page).toHaveURL(
      /#\/feature\/editor-chrome-toolbar\?scenario=Whole%20book$/,
    )
  })

  test('120 ms: the frame fades in over --t-state when it is not still', async ({
    page,
  }) => {
    await open(page, rh('Books', false))
    expect(
      await css(frame(page), [
        'transition-property',
        'transition-duration',
        'opacity',
      ]),
    ).toEqual({
      'transition-property': 'opacity',
      'transition-duration': '0.12s',
      opacity: '0',
    })
    await drag(page, 'dragenter', 'trip')
    await expect(frame(page)).toHaveAttribute('data-over', '')
    await expect
      .poll(async () => (await css(frame(page), ['opacity'])).opacity)
      .toBe('1')
  })
})

test.describe('the drag (B01)', () => {
  test('shown only for a drag that carries files; leaves on dragleave of the root, on drop and on Esc', async ({
    page,
  }) => {
    await open(page, B01)
    await expect(frame(page)).not.toHaveAttribute('data-over')
    // text carried over is not ours: no frame, the event is not taken
    expect(await drag(page, 'dragenter', 'text')).toBe(false)
    await expect(frame(page)).not.toHaveAttribute('data-over')

    expect(await drag(page, 'dragenter', 'trip')).toBe(true)
    await expect(frame(page)).toHaveAttribute('data-over', '')
    // going from the body into a child and back: still shown
    await drag(page, 'dragenter', 'trip', '.pk-book-cover')
    await drag(page, 'dragleave', 'trip')
    await expect(frame(page)).toHaveAttribute('data-over', '')
    expect(await drag(page, 'dragover', 'trip', '.pk-book-cover')).toBe(true)
    await drag(page, 'dragleave', 'trip', '.pk-book-cover')
    await expect(frame(page)).not.toHaveAttribute('data-over')

    await drag(page, 'dragenter', 'trip')
    await expect(frame(page)).toHaveAttribute('data-over', '')
    await page.keyboard.press('Escape')
    await expect(frame(page)).not.toHaveAttribute('data-over')

    await drag(page, 'dragenter', 'jpeg')
    await expect(frame(page)).toHaveAttribute('data-over', '')
    await drag(page, 'drop', 'jpeg')
    await expect(frame(page)).not.toHaveAttribute('data-over')
  })

  test('with books the screen under the frame does not change', async ({
    page,
  }) => {
    await open(page, B01)
    const rects = () =>
      page.locator('.pk-start-body *').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return [r.x, r.y, r.width, r.height, getComputedStyle(el).transform]
        }),
      )
    const before = await rects()
    await drag(page, 'dragenter', 'trip')
    await expect(frame(page)).toHaveAttribute('data-over', '')
    expect(await rects()).toEqual(before)
  })

  test('a folder makes a book; a JPEG is refused with a plain toast in the root', async ({
    page,
  }) => {
    await open(page, B01)
    await drag(page, 'dragenter', 'jpeg')
    expect(await drag(page, 'drop', 'jpeg')).toBe(true)
    const toast = start(page).locator('.pk-toast')
    await expect(toast).toHaveText(NOT_A_FOLDER)
    await expect(toast).toHaveAttribute('role', 'status')
    // the toast stands in Start's root, centred, 26 px above its bottom edge
    const t = await box(toast)
    expect(Math.abs(t.x + t.width / 2 - 720)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(900 - (t.y + t.height) - 26)).toBeLessThanOrEqual(0.5)

    await drag(page, 'dragenter', 'trip')
    await drag(page, 'drop', 'trip')
    await expect(page).toHaveURL(MAKING)
  })
})

test.describe('the first run (A05, A01, A02)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('A05: the frame shown and the empty book lifted (−6 px, ×1.012; prints straightened); Esc puts it down', async ({
    page,
  }) => {
    await open(page, A05)
    await expect(frame(page)).toHaveAttribute('data-over', '')
    await expectBox(label(page), {
      x: 639.5,
      y: 831.11,
      width: 161,
      height: 34.89,
    })
    const book = page.locator('.pk-ebook')
    await expect(book).toHaveAttribute('data-lifted', '')
    expect(
      (await css(book.locator('.pk-ebook-blank'), ['transform'])).transform,
    ).toBe('matrix(1.012, 0, 0, 1.012, 0, -6)')
    // a print at −7° stands at −3.5°, ×0.97
    const t =
      (await css(book.locator('.pk-print').first(), ['transform'])).transform ??
      ''
    const [a = 0, b = 0] = t.slice(7, -1).split(',').map(Number)
    expect(Math.atan2(b, a) * (180 / Math.PI)).toBeCloseTo(-3.5, 3)
    expect(Math.hypot(a, b)).toBeCloseTo(0.97, 4)

    await page.keyboard.press('Escape')
    await expect(frame(page)).not.toHaveAttribute('data-over')
    await expect(book).not.toHaveAttribute('data-lifted')
    expect(
      (await css(book.locator('.pk-ebook-blank'), ['transform'])).transform,
    ).toBe('none')
  })

  test('A02: a drag lifts the book; a folder makes a book; a JPEG is refused', async ({
    page,
  }) => {
    await open(page, A02)
    const book = page.locator('.pk-ebook')
    await expect(book).not.toHaveAttribute('data-lifted')
    await drag(page, 'dragenter', 'trip')
    await expect(book).toHaveAttribute('data-lifted', '')
    await drag(page, 'dragleave', 'trip')
    await expect(book).not.toHaveAttribute('data-lifted')

    await drag(page, 'dragenter', 'jpeg')
    await drag(page, 'drop', 'jpeg')
    await expect(start(page).locator('.pk-toast')).toHaveText(NOT_A_FOLDER)
    await expect(book).not.toHaveAttribute('data-lifted')

    await drag(page, 'dragenter', 'trip')
    await drag(page, 'drop', 'trip')
    await expect(page).toHaveURL(MAKING)
  })

  test('A01: before a library is chosen there is no frame, and a drop is refused with its sentence', async ({
    page,
  }) => {
    await open(page, A01)
    expect(await drag(page, 'dragenter', 'trip')).toBe(true)
    await expect(frame(page)).not.toHaveAttribute('data-over')
    await expect(page.locator('.pk-ebook')).not.toHaveAttribute('data-lifted')
    expect(await drag(page, 'drop', 'trip')).toBe(true)
    await expect(start(page).locator('.pk-toast')).toHaveText(LIBRARY_FIRST)
    await expect(page).not.toHaveURL(MAKING)
  })
})

test.describe('the pages', () => {
  test('A05 and B12 are scenarios of their pages', async ({ page }) => {
    await open(page, 'feature/open-save-project')
    const seg = page.locator('.pk-pg-switch > [role="radiogroup"]')
    await expect(
      seg.getByRole('radio', { name: 'Drop a folder' }),
    ).toBeVisible()
    // recents-home has eight scenarios: more than seven segments, so the Select
    await open(page, 'feature/recents-home')
    await page.locator('.pk-pg-select .pk-select-btn').click()
    await expect(
      page.getByRole('listbox').getByRole('option', { name: 'Drop a folder' }),
    ).toBeVisible()
  })
})
