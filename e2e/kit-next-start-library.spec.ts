import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Start screen, the library's two states and the first run's narrow rules (redesign stage
// rd-start, item S2): spec `rd-start` 4.1 ("Chrome asks again", "Folder not found"), 4.3 (the first run
// under 1000 and 760 by Start's own width), 5 (A03, A04, A06, A07) and its S2 check line; hand-off 4.5,
// 4.6. A03's numbers are the Designer's measure of the Studio's 01-start-allow at 1440 × 900
// (`out/measure.txt`); A04 is that screen with other words. Sizes ≤ 0.5 px, colours exact. D8: one
// interface size.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
const BOOKS = '#/feature/recents-home?scenario=Books'
const at = (name: string) =>
  `full/open-save-project?scenario=${encodeURIComponent(name)}&still=1`
const A03 = at('Chrome asks again')
const A04 = at('Folder not found')
const A06 = at('880 wide')
const A07 = at('390 wide')

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the prints are pictures: wait until the ones shown are decoded
  await expect
    .poll(() =>
      page
        .locator('.pk-print img')
        .evaluateAll((els) =>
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

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px; `dx` / `dy` shift the
 *  expected x / y (a root that does not start at 0, 0). */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  [dx, dy]: readonly [number, number] = [0, 0],
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const shift = k === 'x' ? dx : k === 'y' ? dy : 0
    expect(
      Math.abs(b[k as keyof typeof b] - (v + shift)),
      `${loc.toString()} ${k}: ${String(b[k as keyof typeof b])} vs ${String(v + shift)}`,
    ).toBeLessThanOrEqual(0.5)
  }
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

const start = (page: Page) => page.getByRole('region', { name: 'Start' })
const shownPrints = (page: Page) =>
  start(page)
    .locator('.pk-print')
    .evaluateAll(
      (els) =>
        els.filter((el) => getComputedStyle(el).display !== 'none').length,
    )

/** No sideways scroll anywhere in the root: the root, the part under the bar, the first run. */
async function expectNoSidewaysScroll(page: Page) {
  const over = await start(page).evaluate((root) =>
    [root, ...root.querySelectorAll('.pk-start-body, .pk-arrive')].map(
      (el) => el.scrollWidth - el.clientWidth,
    ),
  )
  expect(over).toEqual([0, 0, 0])
}

interface OneStep {
  h1: string
  line: string
  title: string
  text: string
  button: string
  facts: string
  /** Boxes at 1440 × 900. */
  at: {
    h1: { y: number; height: number }
    steps: { y: number; height: number }
    title: number
    text: { y: number; height: number }
    button: { y: number; width: number }
    link: number
    facts: { x: number; width: number }
  }
}

/** A03 and A04: the left page's words, one step without a number, the yellow button, the link flush. */
async function expectOneStep(page: Page, s: OneStep) {
  const root = start(page)
  await expectBox(root, { x: 0, y: 0, width: 1440, height: 900 })
  await expectBox(root.locator('.pk-startbar'), { height: 56 })
  await expect(root.getByRole('heading', { level: 1 })).toHaveCount(1)
  const h1 = root.getByRole('heading', { level: 1 })
  await expect(h1).toHaveText(s.h1)
  await expectBox(h1, { x: 227.19, width: 442.42, ...s.at.h1 })
  expect(
    await css(h1, ['font-weight', 'font-size', 'line-height', 'color']),
  ).toEqual({
    'font-weight': '800',
    'font-size': '36px',
    'line-height': '40.32px',
    color: INK,
  })
  const sub = root.locator('.pk-arrive-sub')
  await expect(sub).toHaveText(s.line)
  await expectBox(sub, { x: 227.19, y: 440.88, width: 340, height: 46.38 })
  expect(await css(sub, ['font-size', 'color'])).toEqual({
    'font-size': '16px',
    color: INK_2,
  })
  // one step: no number column, the words at the right page's text edge
  const list = root.locator('.pk-steps')
  await expect(list).toHaveAttribute('data-one', '')
  await expectBox(list, { x: 792.8, width: 442.41, ...s.at.steps })
  await expect(root.locator('.pk-stp')).toHaveCount(1)
  await expect(root.locator('.pk-stp-n')).toBeHidden()
  const title = root.getByRole('heading', { level: 2 })
  await expect(title).toHaveText(s.title)
  await expectBox(title, { x: 792.8, y: s.at.title, height: 22 })
  expect(await css(title, ['font-weight', 'font-size', 'color'])).toEqual({
    'font-weight': '600',
    'font-size': '16px',
    color: INK,
  })
  const text = root.locator('.pk-stp-text')
  await expect(text).toHaveText(s.text)
  await expectBox(text, { x: 792.8, width: 320, ...s.at.text })
  expect((await css(text, ['color'])).color).toBe(INK_2)
  const button = root.getByRole('button', { name: s.button })
  await expectBox(button, { x: 792.8, height: 40, ...s.at.button })
  await expect(button).toHaveAttribute('data-form', 'main')
  expect(
    await css(button, [
      'background-color',
      'color',
      'font-size',
      'font-weight',
    ]),
  ).toEqual({
    'background-color': YELLOW,
    color: INK,
    'font-size': '14.5px',
    'font-weight': '600',
  })
  // the link stands flush under the step
  const sample = root.locator('.pk-sample')
  await expect(sample).toHaveAttribute('data-flush', '')
  await expect(sample).toHaveText('Use another folder…')
  const link = root.getByRole('link', { name: 'Use another folder…' })
  await expectBox(link, { x: 792.8, y: s.at.link, width: 116, height: 17.5 })
  expect(await css(link, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12.5px',
    'font-weight': '500',
    color: INK,
  })
  const facts = root.locator('.pk-arrive-facts')
  await expect(facts).toHaveText(s.facts)
  await expectBox(facts, { y: 674.75, height: 19.5, ...s.at.facts })
  expect((await css(facts, ['color', 'text-align'])).color).toBe(INK_2)
  // the wide first run: the book and the three prints as in A01
  await expectBox(root.locator('.pk-ebook'), {
    x: 160,
    y: 198.75,
    width: 1120,
    height: 432,
  })
  expect(await shownPrints(page)).toBe(3)
  // focus: the bar's "…", the yellow button, the link
  await page.keyboard.press('Tab')
  await expect(root.getByRole('button', { name: 'More' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(link).toBeFocused()
}

/** `Use another folder…` goes to "Library chosen" with Albums; the focus goes on to its yellow button. */
async function expectAnotherFolder(page: Page) {
  const root = start(page)
  await root.getByRole('link', { name: 'Use another folder…' }).click()
  await expect(
    root.getByRole('heading', { level: 2, name: 'Books are kept in Albums' }),
  ).toBeVisible()
  await expect(root.locator('.pk-stp-line')).toContainText('Pictures / Albums')
  await expect(
    root.getByRole('button', { name: 'Choose a photo folder…' }),
  ).toBeFocused()
}

test.describe('the library cannot be read yet', () => {
  test('Chrome asks again (A03): words, boxes, colours, focus', async ({
    page,
  }) => {
    await open(page, A03)
    await expectOneStep(page, {
      h1: 'Your books are in the folder Polka.',
      line: 'Chrome asks again when you come back to the site.',
      title: 'Let Chrome open the folder',
      text: 'Your books come back as you left them. Choose “Allow on every visit” in Chrome’s question and it will not ask again.',
      button: 'Allow access to Polka',
      facts:
        'Nothing is moved or deleted when you allow access or choose another folder.',
      at: {
        h1: { y: 342.25, height: 80.63 },
        steps: { y: 326.66, height: 136.69 },
        title: 326.66,
        text: { y: 352.66, height: 58.69 },
        button: { y: 423.34, width: 208 },
        link: 485.34,
        facts: { x: 490, width: 460 },
      },
    })
    // the button carries the folder mark, 14 px
    const mark = start(page)
      .getByRole('button', { name: 'Allow access to Polka' })
      .locator('svg')
    await expect(mark).toHaveCount(1)
    await expectBox(mark, { width: 14, height: 14 })
  })

  test('Chrome asks again: Allow goes to the books; another folder goes to Albums', async ({
    page,
  }) => {
    await open(page, A03)
    await start(page)
      .getByRole('button', { name: 'Allow access to Polka' })
      .click()
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(BOOKS)
    await open(page, A03)
    await expectAnotherFolder(page)
  })

  test('Folder not found (A04): words, boxes, colours, focus', async ({
    page,
  }) => {
    await open(page, A04)
    await expectOneStep(page, {
      h1: 'Polka cannot find the folder Polka.',
      line: 'If it is on a drive that is not plugged in, connect the drive.',
      title: 'Look for it again',
      text: 'Your books are where you left them. Nothing was deleted.',
      button: 'Try again',
      facts: 'Nothing is moved or deleted when you choose another folder.',
      at: {
        h1: { y: 342.25, height: 80.63 },
        steps: { y: 336.44, height: 117.13 },
        title: 336.44,
        text: { y: 362.44, height: 39.13 },
        button: { y: 413.56, width: 99 },
        link: 475.56,
        facts: { x: 538, width: 364 },
      },
    })
    // `Try again` has no mark
    await expect(
      start(page).getByRole('button', { name: 'Try again' }).locator('svg'),
    ).toHaveCount(0)
  })

  test('Folder not found: Try again goes to the books; another folder goes to Albums', async ({
    page,
  }) => {
    await open(page, A04)
    await start(page).getByRole('button', { name: 'Try again' }).click()
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(BOOKS)
    await open(page, A04)
    await expectAnotherFolder(page)
  })
})

/** The narrow first run: the book on top and centred, the words under it at the left, the h1 by the clamp. */
async function expectNarrow(
  page: Page,
  w: number,
  h: number,
  want: {
    bar: number
    pad: number
    book: number
    h1: number
    line: string
    prints: number
  },
) {
  const root = start(page)
  const x0 = (1440 - w) / 2
  await expectBox(root, { x: x0, y: 0, width: w, height: h })
  await expectBox(root.locator('.pk-startbar'), {
    x: x0,
    y: 0,
    width: w,
    height: want.bar,
  })
  const book = root.locator('.pk-ebook')
  const words = root.locator('.pk-arrive-copy')
  const facts = root.locator('.pk-arrive-facts')
  // the book on top, 8 px under the bar, centred
  await expectBox(
    book,
    { x: (w - want.book) / 2, y: want.bar + 8, width: want.book },
    [x0, 0],
  )
  const [b, c, f] = [await box(book), await box(words), await box(facts)]
  expect(c.y).toBeGreaterThan(b.y + b.height)
  expect(f.y).toBeGreaterThan(c.y + c.height)
  // the words at the left, no page indent, the column's width
  await expectBox(words, { x: want.pad, width: w - 2 * want.pad }, [x0, 0])
  await expectBox(root.getByRole('heading', { level: 1 }), { x: want.pad }, [
    x0,
    0,
  ])
  await expectBox(root.locator('.pk-stp').first(), { x: want.pad }, [x0, 0])
  await expectBox(facts, { x: want.pad }, [x0, 0])
  expect((await css(facts, ['text-align']))['text-align']).toBe('left')
  expect(
    (await css(root.getByRole('heading', { level: 1 }), ['font-size']))[
      'font-size'
    ],
  ).toBe(`${String(want.h1)}px`)
  expect(
    (await css(root.locator('.pk-arrive-sub'), ['font-size']))['font-size'],
  ).toBe(want.line)
  expect(await shownPrints(page)).toBe(want.prints)
  await expectNoSidewaysScroll(page)
}

test.describe('narrow', () => {
  test('880 wide (A06): the book on top, the words under it, h1 by the clamp, no sideways scroll', async ({
    page,
  }) => {
    await open(page, A06)
    // under 1000: padding max(20, 5cqw) = 44, the book min(88 %, 620), h1 clamp(25, 3.4cqw, 32)
    await expectNarrow(page, 880, 900, {
      bar: 56,
      pad: 44,
      book: 620,
      h1: 29.92,
      line: '13.5px',
      prints: 3,
    })
    const root = start(page)
    await expect(
      root.getByRole('button', { name: 'Choose the library folder…' }),
    ).toBeVisible()
    // the part under the bar scrolls inside
    expect(
      (await css(root.locator('.pk-arrive'), ['overflow-y']))['overflow-y'],
    ).toBe('auto')
  })

  test('390 wide (A07): bar 52, one print, h1 by the clamp, no sideways scroll; painted', async ({
    page,
  }) => {
    await open(page, A07)
    // under 760: padding 20, the book 88 %, h1 clamp(25, 7.2cqw, 32), the line 15
    await expectNarrow(page, 390, 844, {
      bar: 52,
      pad: 20,
      book: 308,
      h1: 28.08,
      line: '15px',
      prints: 1,
    })
    const root = start(page)
    const x0 = (1440 - 390) / 2
    // the one print left: the book's third div (Studio .print:nth-of-type(3)), 33 % at −1 %, 58 %
    const print = root.locator('.pk-print').first()
    await expect(print).toBeVisible()
    await expectBox(
      print,
      { x: 33.66, y: 122.98, width: 110.16, height: 88.05 },
      [x0, 0],
    )
    // the first run's yellow button keeps 40 and its own width (spec 4.3)
    const button = root.getByRole('button', { name: 'Choose a photo folder…' })
    await expectBox(button, { height: 40, width: 199 })

    // paint: a clipped screenshot of the root — the bar's band is the screen's ground (no bar ground),
    // the print shows a photograph, the yellow button is yellow
    const r = await box(root)
    const p = await box(print)
    const bt = await box(button)
    const png = await root.screenshot()
    const px = await page.evaluate(
      async ([b64, pts]) => {
        const img = new Image()
        img.src = `data:image/png;base64,${b64}`
        await img.decode()
        const c = new OffscreenCanvas(img.width, img.height)
        const ctx = c.getContext('2d')
        if (!ctx) throw new Error('no 2d context')
        ctx.drawImage(img, 0, 0)
        const d = ctx.getImageData(0, 0, img.width, img.height).data
        const read = ([x, y]: readonly [number, number]) => {
          const i = (Math.round(y) * img.width + Math.round(x)) * 4
          return [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0]
        }
        // the photograph's colours inside the print's middle half
        const [px0, py0, pw, ph] = pts.print
        const kinds = new Set<number>()
        for (let y = py0 + ph / 4; y < py0 + (ph * 3) / 4; y += 2)
          for (let x = px0 + pw / 4; x < px0 + (pw * 3) / 4; x += 2) {
            const [rr = 0, gg = 0, bb = 0] = read([x, y])
            kinds.add((rr >> 4) * 256 + (gg >> 4) * 16 + (bb >> 4))
          }
        return {
          width: img.width,
          button: read(pts.button),
          kinds: kinds.size,
          mid: read([px0 + pw / 2, py0 + ph / 2]),
          right: read(pts.right),
        }
      },
      [
        png.toString('base64'),
        {
          print: [p.x - r.x, p.y - r.y, p.width, p.height] as const,
          button: [bt.x - r.x + 6, bt.y - r.y + 20] as const,
          right: [r.width - 4, p.y - r.y + p.height / 2] as const,
        },
      ] as const,
    )
    expect(px.width).toBe(390)
    expect(px.button).toEqual([255, 212, 0])
    // a photograph, not a blank card: the sample's prints are dark stand-ins in e2e (the fixture's flat
    // `dominant`), so the middle is the photograph's colour, not the card's white
    expect(px.kinds).toBeGreaterThan(0)
    expect(Math.max(...px.mid)).toBeLessThan(220)
    // no print at the right edge of the book's row (the other two are not shown): the ground, light
    expect(Math.min(...px.right)).toBeGreaterThan(220)
  })
})

test.describe('the page', () => {
  test('feature page: the four scenarios join A01 and A02 in their files’ order', async ({
    page,
  }) => {
    await open(page, 'feature/open-save-project')
    await expect(
      page.locator('.pk-pg-switch > [role="radiogroup"]').getByRole('radio'),
    ).toHaveText([
      'First run',
      'Library chosen',
      'Chrome asks again',
      'Folder not found',
      'Drop a folder',
      '880 wide',
      '390 wide',
    ])
  })
})
