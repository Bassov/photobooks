import type { Locator, Page } from '@playwright/test'
import { BASE } from '../uikit/next/src/sample/thailand.data'
import { photoSrc } from '../uikit/next/src/sample/photos'
import { expect, test } from './fixtures/coverage'

// The new kit's Start screen, first run (redesign stage rd-start, item S1): spec `rd-start` 3 (StartBar,
// FirstRun, EmptyBook, Steps, SampleLine), 4.1, 5 (A01, A02) and its S1 check line; hand-off 4.7 (the
// headline is 800). Numbers are the Designer's measure of the Studio's 01-start-empty and 01-start-library
// at 1440 × 900 (`out/measure.txt`), ≤ 0.5 px; colours exact. D8: one interface size.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const YELLOW = 'rgb(255, 212, 0)'
const A01 = 'full/open-save-project?scenario=First%20run&still=1'
const A02 = 'full/open-save-project?scenario=Library%20chosen&still=1'

test.use({ viewport: { width: 1440, height: 900 } })

function watchRequests(page: Page) {
  const urls: string[] = []
  page.on('request', (r) => urls.push(r.url()))
  return urls
}

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the prints are pictures: wait until all three are decoded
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

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(b[k as keyof typeof b], `${loc.toString()} ${k}`).toBeCloseTo(v, 0)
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

/** A clipped screenshot of `loc`, read in the page: [r, g, b] at each point (fractions of the width and
 *  height; a negative fraction counts from the far edge, −0.002 is the last pixels) and how many colours
 *  it has (each channel to 16 levels). */
async function shotPixels(
  page: Page,
  loc: Locator,
  points: readonly (readonly [number, number])[] = [],
) {
  const png = await loc.screenshot()
  return page.evaluate(
    async ([b64, pts]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = new OffscreenCanvas(img.width, img.height)
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, img.width, img.height).data
      const kinds = new Set<number>()
      for (let i = 0; i < d.length; i += 4)
        kinds.add(
          ((d[i] ?? 0) >> 4) * 256 +
            ((d[i + 1] ?? 0) >> 4) * 16 +
            ((d[i + 2] ?? 0) >> 4),
        )
      const at = pts.map(([fx, fy]) => {
        const x = Math.min(
          img.width - 1,
          Math.round((fx < 0 ? 1 + fx : fx) * img.width),
        )
        const y = Math.min(
          img.height - 1,
          Math.round((fy < 0 ? 1 + fy : fy) * img.height),
        )
        const i = (y * img.width + x) * 4
        return [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0]
      })
      return { at, kinds: kinds.size }
    },
    [png.toString('base64'), points] as const,
  )
}

const start = (page: Page) => page.getByRole('region', { name: 'Start' })
const steps = (page: Page) => page.locator('.pk-stp')

/** StartBar and FirstRun: the same in A01 and A02 (spec 3). */
async function expectShell(page: Page) {
  const root = start(page)
  await expectBox(root, { x: 0, y: 0, width: 1440, height: 900 })
  expect(await css(root, ['container-name', 'container-type'])).toEqual({
    'container-name': 'start',
    'container-type': 'size',
  })
  // the bar: 56, padding 0 16, no ground and no hairline
  const bar = root.locator('.pk-startbar')
  await expectBox(bar, { x: 0, y: 0, width: 1440, height: 56 })
  expect(
    await css(bar, [
      'padding',
      'background-color',
      'box-shadow',
      'border-bottom-width',
    ]),
  ).toEqual({
    padding: '0px 16px',
    'background-color': 'rgba(0, 0, 0, 0)',
    'box-shadow': 'none',
    'border-bottom-width': '0px',
  })
  await expectBox(bar.locator('.pk-startbar-logo'), {
    x: 16,
    y: 19.5,
    width: 60.83,
    height: 17,
  })
  await expect(bar.getByRole('img', { name: 'Polka' })).toBeVisible()
  const more = bar.getByRole('button', { name: 'More' })
  await expectBox(more, { x: 1390, y: 11, width: 34, height: 34 })
  expect((await css(more, ['border-radius']))['border-radius']).toBe('10px')

  // the first run: the book and the words over it
  const arrive = root.locator('.pk-arrive')
  await expectBox(arrive, { x: 0, y: 56, width: 1440, height: 844 })
  expect(await css(arrive, ['padding', 'row-gap'])).toEqual({
    padding: '0px 72px 63px',
    'row-gap': '44px',
  })
  await expectBox(root.locator('.pk-arrive-copy'), {
    x: 160,
    y: 198.75,
    width: 1120,
    height: 432,
  })
  await expectBox(root.locator('.pk-ebook'), {
    x: 160,
    y: 198.75,
    width: 1120,
    height: 432,
  })
  await expectBox(root.locator('.pk-ebook-blank'), {
    x: 160,
    y: 198.75,
    width: 1120,
    height: 432,
  })
  // the left page: padding 0 9 % 0 12 %; the right page: 0 8 % 0 13 %
  await expectBox(root.locator('.pk-arrive-say'), {
    x: 160,
    y: 322.09,
    width: 560,
    height: 185.31,
  })
  expect((await css(root.locator('.pk-arrive-say'), ['padding'])).padding).toBe(
    '0px 50.3906px 0px 67.1875px',
  )
  expect((await css(root.locator('.pk-arrive-do'), ['padding'])).padding).toBe(
    '0px 44.7969px 0px 72.7969px',
  )

  // h1: the page's only one, 800 36 / 40.32, −0.792 px, balanced
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  const h1 = root.getByRole('heading', { level: 1 })
  await expect(h1).toHaveText(
    'Give it a folder of photos and get back a book, already laid out.',
  )
  await expectBox(h1, { x: 227.19, y: 322.09, width: 442.42, height: 120.94 })
  expect(
    await css(h1, [
      'font-weight',
      'font-size',
      'line-height',
      'letter-spacing',
      'color',
      'text-wrap-style',
      'margin-bottom',
    ]),
  ).toEqual({
    'font-weight': '800',
    'font-size': '36px',
    'line-height': '40.32px',
    'letter-spacing': '-0.792px',
    color: INK,
    'text-wrap-style': 'balance',
    'margin-bottom': '18px',
  })
  expect((await css(h1, ['font-family']))['font-family']).toMatch(
    /^"Schibsted Grotesk"/,
  )
  const sub = root.locator('.pk-arrive-sub')
  await expect(sub).toHaveText(
    'Change the pages you care about and leave the rest as they are.',
  )
  await expectBox(sub, { x: 227.19, y: 461.03, width: 340, height: 46.38 })
  expect(
    await css(sub, ['font-weight', 'font-size', 'line-height', 'color']),
  ).toEqual({
    'font-weight': '400',
    'font-size': '16px',
    'line-height': '23.2px',
    color: INK_2,
  })
  const facts = root.locator('.pk-arrive-facts')
  await expect(facts).toHaveText(
    'Your photos and books stay on this computer, and there is no account to make. Works in Chrome and Edge.',
  )
  await expectBox(facts, { x: 400.5, y: 674.75, width: 639, height: 19.5 })
  expect(
    await css(facts, [
      'font-weight',
      'font-size',
      'line-height',
      'color',
      'text-align',
    ]),
  ).toEqual({
    'font-weight': '400',
    'font-size': '13px',
    'line-height': '19.5px',
    color: INK_2,
    'text-align': 'center',
  })

  // EmptyBook: aria-hidden; prints 17 % at −7 %, 74 %, −7°; 10 % at 91 %, −24 %, 6°; 15 % at 92 %, 78 %, 4°
  await expect(root.locator('.pk-ebook')).toHaveAttribute('aria-hidden', 'true')
  const prints = root.locator('.pk-print')
  await expect(prints).toHaveCount(3)
  const want = [
    {
      x: 73.62,
      y: 507.35,
      width: 206.38,
      height: 164.97,
      tf: 'matrix(0.992546, -0.121869, 0.121869, 0.992546, 0, 0)',
    },
    // the sample's 11 (2 : 3) and 08 (4 : 3) at their own ratios (Designer Spec rd-demo-book 4)
    {
      x: 1170.72,
      y: 89.68,
      width: 128.94,
      height: 178.69,
      tf: 'matrix(0.994522, 0.104528, -0.104528, 0.994522, 0, 0)',
    },
    {
      x: 1186.2,
      y: 530,
      width: 176.38,
      height: 137.44,
      tf: 'matrix(0.997564, 0.0697565, -0.0697565, 0.997564, 0, 0)',
    },
  ]
  for (const [i, w] of want.entries()) {
    const p = prints.nth(i)
    await expectBox(p, { x: w.x, y: w.y, width: w.width, height: w.height })
    expect(
      await css(p, [
        'transform',
        'background-color',
        'border-radius',
        'box-shadow',
      ]),
    ).toEqual({
      transform: w.tf,
      'background-color': 'rgb(255, 255, 255)',
      'border-radius': '1px',
      'box-shadow':
        'rgba(18, 19, 17, 0.14) 0px 1px 1px 0px, rgba(18, 19, 17, 0.36) 0px 10px 22px -12px',
    })
    expect(
      Number.parseFloat((await css(p, ['padding-top']))['padding-top'] ?? ''),
    ).toBeCloseTo(7.83, 1)
  }
}

test.describe('first run (A01)', () => {
  test('StartBar, FirstRun, EmptyBook, Steps, SampleLine: boxes, type, colours', async ({
    page,
  }) => {
    await open(page, A01)
    await expectShell(page)
    const root = start(page)
    const list = root.locator('.pk-steps')
    await expectBox(list, {
      x: 792.8,
      y: 283.59,
      width: 442.41,
      height: 221.81,
    })
    expect((await css(list, ['row-gap']))['row-gap']).toBe('20px')
    await expect(steps(page)).toHaveCount(2)
    const [s1, s2] = [steps(page).nth(0), steps(page).nth(1)]
    await expectBox(s1, { x: 792.8, y: 283.59, width: 442.41, height: 136.69 })
    await expectBox(s2, { x: 792.8, y: 440.28, width: 442.41, height: 65.13 })
    expect((await css(s1, ['column-gap']))['column-gap']).toBe('10px')
    expect((await css(s1, ['opacity'])).opacity).toBe('1')
    expect((await css(s2, ['opacity'])).opacity).toBe('0.42')
    for (const [i, s] of [s1, s2].entries()) {
      const n = s.locator('.pk-stp-n')
      await expect(n).toHaveText(String(i + 1))
      await expectBox(n, { x: 792.8, width: 22, height: 22 })
      expect(
        await css(n, ['font-weight', 'font-size', 'line-height', 'color']),
      ).toEqual({
        'font-weight': '600',
        'font-size': '15px',
        'line-height': '22px',
        color: INK_3,
      })
      const t = s.getByRole('heading', { level: 2 })
      await expectBox(t, { x: 824.8, width: 410.41, height: 22 })
      expect(
        await css(t, [
          'font-weight',
          'font-size',
          'line-height',
          'letter-spacing',
          'color',
        ]),
      ).toEqual({
        'font-weight': '600',
        'font-size': '16px',
        'line-height': '22px',
        'letter-spacing': '-0.16px',
        color: INK,
      })
      const p = s.locator('.pk-stp-text')
      await expectBox(p, { x: 824.8, width: 320 })
      expect(await css(p, ['font-size', 'line-height', 'color'])).toEqual({
        'font-size': '13.5px',
        'line-height': '19.575px',
        color: INK_2,
      })
    }
    await expect(s1.getByRole('heading')).toHaveText(
      'Choose where your books are kept',
    )
    await expect(s2.getByRole('heading')).toHaveText(
      'Choose the photos for your first book',
    )
    await expectBox(s1.locator('.pk-stp-text'), { y: 309.59, height: 58.69 })
    await expectBox(s2.locator('.pk-stp-text'), { y: 466.28, height: 39.13 })
    await expect(s2.locator('.pk-stp-text')).toHaveText(
      'One folder of photos. They are read where they are.',
    )

    // the step's button: Button form="main" 40 tall, padding 0 18, 600 14.5, 12 px under the text
    const btn = s1.getByRole('button', { name: 'Choose the library folder…' })
    await expectBox(btn, { x: 824.8, y: 380.28, width: 218, height: 40 })
    expect(
      await css(btn, [
        'background-color',
        'color',
        'padding',
        'font-size',
        'font-weight',
        'border-radius',
        'column-gap',
      ]),
    ).toEqual({
      'background-color': YELLOW,
      color: INK,
      padding: '0px 18px',
      'font-size': '14.5px',
      'font-weight': '600',
      'border-radius': '10px',
      'column-gap': '7px',
    })
    await expect(s2.getByRole('button')).toHaveCount(0)

    // SampleLine: 32 px in, 22 px under, 13 --ink-2, the link 12.5 / 500
    const sample = root.locator('.pk-sample')
    await expectBox(sample, {
      x: 824.8,
      y: 527.41,
      width: 410.41,
      height: 18.5,
    })
    expect(
      await css(sample, ['font-size', 'color', 'column-gap', 'align-items']),
    ).toEqual({
      'font-size': '13px',
      color: INK_2,
      'column-gap': '10px',
      'align-items': 'baseline',
    })
    await expect(sample).toHaveText(
      'Try the sample trip91 photos, nothing is saved',
    )
    const link = sample.getByRole('link', { name: 'Try the sample trip' })
    await expectBox(link, { x: 824.8, y: 528.41, width: 109, height: 17.5 })
    expect(await css(link, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '12.5px',
      'font-weight': '500',
      color: INK,
    })
  })

  test('focus order: the bar\'s "…", then the right page top to bottom', async ({
    page,
  }) => {
    await open(page, A01)
    const root = start(page)
    // from the top of the document (nothing focused yet)
    await expect(page.locator(':focus')).toHaveCount(0)
    await page.keyboard.press('Tab')
    await expect(root.getByRole('button', { name: 'More' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(
      root.getByRole('button', { name: 'Choose the library folder…' }),
    ).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(
      root.getByRole('link', { name: 'Try the sample trip' }),
    ).toBeFocused()
  })

  test('the empty book and the prints are painted (clipped screenshots)', async ({
    page,
  }) => {
    await open(page, A01)
    const root = start(page)
    // the book: two white pages, the gutter between them, the block's grey under the pages' edge
    // inside the left page, away from the words: white; the right page's inner shade at the gutter
    const book = await shotPixels(page, root.locator('.pk-ebook-blank'), [
      [0.05, 0.1],
      [0.502, 0.5],
    ])
    expect(book.at[0]).toEqual([255, 255, 255])
    expect(book.at[1]?.[0]).toBeLessThan(245)
    // the block shows under the pages' bottom edge: its grey
    const block = await shotPixels(page, root.locator('.pk-ebook-block'), [
      [0.5, -0.002],
    ])
    expect(block.at[0]?.[0]).toBeLessThan(230)
    expect(block.at[0]?.[0]).toBeGreaterThan(180)
    // each print: a white border round a photograph (in e2e the fixture's two-colour stand-in of the sample's
    // photo, scaled: its colour, its dark corner, the border and their edges)
    for (const p of await root.locator('.pk-print').all()) {
      const shot = await shotPixels(page, p, [[0.5, 0.5]])
      expect(shot.kinds).toBeGreaterThan(3)
      expect(shot.at[0]).not.toEqual([255, 255, 255])
    }
    // the prints lie over the book's corners: at a print's centre the print is above the book (the
    // words' layer above both is transparent and paints nothing there)
    for (const p of await root.locator('.pk-print').all()) {
      const b = await box(p)
      const order = await page.evaluate(
        ([x, y]) =>
          document
            .elementsFromPoint(x, y)
            .map((el) =>
              el.closest('.pk-print')
                ? 'print'
                : el.closest('.pk-ebook-blank')
                  ? 'book'
                  : el.closest('.pk-arrive-copy')
                    ? 'copy'
                    : 'other',
            ),
        [b.x + b.width / 2, b.y + b.height / 2] as const,
      )
      const first = order.find((k) => k !== 'copy')
      expect(first).toBe('print')
    }
  })

  test("A01's button leads to A02; the focus goes on to the next yellow button", async ({
    page,
  }) => {
    await open(page, A01)
    const root = start(page)
    await root
      .getByRole('button', { name: 'Choose the library folder…' })
      .click()
    await expect(steps(page).nth(0).getByRole('heading')).toHaveText(
      'Books are kept in Polka',
    )
    await expect(steps(page).nth(0).locator('.pk-stp-line')).toHaveText(
      'Pictures / PolkaChange',
    )
    const next = root.getByRole('button', { name: 'Choose a photo folder…' })
    await expect(next).toBeFocused()
    await expectBox(next, { x: 824.8, y: 455.63, width: 199, height: 40 })
  })
})

test.describe('library chosen (A02)', () => {
  test('the done step, the line with Change, step 2 with the button', async ({
    page,
  }) => {
    await open(page, A02)
    await expectShell(page)
    const root = start(page)
    await expectBox(root.locator('.pk-steps'), {
      x: 792.8,
      y: 293.38,
      width: 442.41,
      height: 202.25,
    })
    const [s1, s2] = [steps(page).nth(0), steps(page).nth(1)]
    await expectBox(s1, { x: 792.8, y: 293.38, width: 442.41, height: 45.56 })
    await expectBox(s2, { x: 792.8, y: 358.94, width: 442.41, height: 136.69 })
    expect((await css(s1, ['opacity'])).opacity).toBe('1')
    expect((await css(s2, ['opacity'])).opacity).toBe('1')
    // done: the tick, 15 px, ink, 4 px down, in the number column
    const n = s1.locator('.pk-stp-n')
    await expectBox(n, { x: 792.8, y: 293.38, width: 22, height: 25 })
    const tick = n.locator('svg')
    await expectBox(tick, { width: 15, height: 15 })
    expect(await css(tick, ['color', 'margin-top'])).toEqual({
      color: INK,
      'margin-top': '4px',
    })
    await expect(s2.locator('.pk-stp-n')).toHaveText('2')
    await expect(s1.getByRole('heading', { level: 2 })).toHaveText(
      'Books are kept in Polka',
    )
    await expectBox(s1.getByRole('heading'), {
      x: 824.8,
      y: 293.38,
      width: 410.41,
      height: 22,
    })
    const line = s1.locator('.pk-stp-line')
    await expectBox(line, { x: 824.8, y: 319.38, width: 320, height: 19.56 })
    expect(
      await css(line, ['column-gap', 'align-items', 'color', 'font-size']),
    ).toEqual({
      'column-gap': '12px',
      'align-items': 'baseline',
      color: INK_2,
      'font-size': '13.5px',
    })
    await expect(line.locator('span').first()).toHaveText('Pictures / Polka')
    const change = line.getByRole('link', { name: 'Change' })
    await expectBox(change, { x: 939.8, y: 320.38, width: 44, height: 18.13 })
    expect(await css(change, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '12.5px',
      'font-weight': '500',
      color: INK,
    })
    await expect(s2.getByRole('heading')).toHaveText(
      'Choose the photos for your first book',
    )
    await expect(s2.locator('.pk-stp-text')).toHaveText(
      'One folder of photos. They are read where they are. You can also drop the folder anywhere in this window.',
    )
    await expectBox(s2.locator('.pk-stp-text'), {
      x: 824.8,
      y: 384.94,
      width: 320,
      height: 58.69,
    })
    const btn = s2.getByRole('button', { name: 'Choose a photo folder…' })
    await expectBox(btn, { x: 824.8, y: 455.63, width: 199, height: 40 })
    expect((await css(btn, ['background-color']))['background-color']).toBe(
      YELLOW,
    )
    await expectBox(root.locator('.pk-sample'), {
      x: 824.8,
      y: 517.63,
      width: 410.41,
      height: 18.5,
    })
    await expectBox(root.getByRole('link', { name: 'Try the sample trip' }), {
      x: 824.8,
      y: 518.63,
      width: 109,
      height: 17.5,
    })
  })

  test('Change swaps the folder to Albums', async ({ page }) => {
    await open(page, A02)
    const s1 = steps(page).nth(0)
    await s1.getByRole('link', { name: 'Change' }).click()
    await expect(s1.getByRole('heading')).toHaveText('Books are kept in Albums')
    await expect(s1.locator('.pk-stp-line span').first()).toHaveText(
      'Pictures / Albums',
    )
  })

  test('a photo folder or the sample makes a book: the frame page, Making the book', async ({
    page,
  }) => {
    await open(page, A02)
    await start(page)
      .getByRole('button', { name: 'Choose a photo folder…' })
      .click()
    await expect(page).toHaveURL(
      /#\/feature\/editor-chrome-toolbar\?scenario=Making%20the%20book$/,
    )
    await open(page, A01)
    await start(page).getByRole('link', { name: 'Try the sample trip' }).click()
    await expect(page).toHaveURL(
      /#\/feature\/editor-chrome-toolbar\?scenario=Making%20the%20book$/,
    )
  })
})

test.describe('the page and the tree', () => {
  test('feature page: two scenarios from the files, in their order; notes; still', async ({
    page,
  }) => {
    await open(page, 'feature/open-save-project')
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'First run and the library folder',
      }),
    ).toBeVisible()
    const seg = page.locator('.pk-pg-switch > [role="radiogroup"]')
    await expect(seg.getByRole('radio')).toHaveText([
      'First run',
      'Library chosen',
      // S2 (rd-start-library) adds A03, A04, A06, A07 as files
      'Chrome asks again',
      'Folder not found',
      // S7 (rd-start-drop) adds A05
      'Drop a folder',
      '880 wide',
      '390 wide',
    ])
    await expect(page.getByText('Not built yet')).toHaveCount(0)
    const demo = page.getByRole('region', { name: 'Demo' })
    await expect(demo.getByRole('region', { name: 'Start' })).toBeVisible()
    await expect(
      demo.getByRole('button', { name: 'Choose the library folder…' }),
    ).toBeVisible()
    await seg.getByRole('radio', { name: 'Library chosen' }).click()
    await expect(
      demo.getByRole('button', { name: 'Choose a photo folder…' }),
    ).toBeVisible()
    // without &still=1 the screen moves; with it, nothing does
    await expect(demo.locator('.pk-start')).not.toHaveAttribute('data-still')
    expect(
      (await css(demo.locator('.pk-print').first(), ['transition-duration']))[
        'transition-duration'
      ],
    ).toBe('0.42s')
    await open(page, A01)
    await expect(start(page)).toHaveAttribute('data-still', '')
    expect(
      (
        await css(start(page).locator('.pk-print').first(), [
          'transition-duration',
        ])
      )['transition-duration'],
    ).toBe('0s')
  })

  test('the index lists the page as built: two scenarios', async ({ page }) => {
    await page.goto(`${NEXT}#/`)
    const row = page.locator('.pk-idx-row[href="#/feature/open-save-project"]')
    await expect(row).toHaveAttribute('data-built', 'true')
    await expect(row.locator('.pk-idx-row-cell')).toHaveText('7 scenarios')
    await expect(row.locator('.pk-idx-row-name')).toHaveText(
      'First run and the library folder',
    )
  })

  test('fonts are the self-hosted ones; no request leaves the origin; covers and prints load', async ({
    page,
    request,
  }) => {
    const urls = watchRequests(page)
    await open(page, A01)
    await open(page, A02)
    // the headline's face: the self-hosted variable Schibsted Grotesk (400 to 900) covers 800, loaded
    const faces = await page.evaluate(() =>
      [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`),
    )
    expect(faces).toContain('Schibsted Grotesk 400 900')
    expect(
      await page.evaluate(() =>
        document.fonts.check('800 36px "Schibsted Grotesk"'),
      ),
    ).toBe(true)
    const origin = new URL(page.url()).origin
    // the sample book's photographs come from its host (answered by the coverage fixture), nothing else leaves
    const off = urls.filter(
      (u) =>
        !/^(data|blob):/.test(u) &&
        new URL(u).origin !== origin &&
        !u.startsWith(BASE),
    )
    expect(urls.length).toBeGreaterThan(5)
    expect(off).toEqual([])
    const fonts = urls.filter((u) => u.endsWith('.woff2'))
    expect(fonts.length).toBeGreaterThan(0)
    for (const f of fonts)
      expect(f.startsWith(`${origin}${NEXT}fonts/`), f).toBe(true)
    // the three loose prints: the sample's 03, 11 and 08 at 640 (Designer Spec rd-demo-book 4)
    for (const n of ['03', '11', '08']) expect(urls).toContain(photoSrc(n, 640))
    for (const slug of [
      'tokyo-in-the-rain',
      'ruby-the-spaniel',
      'red-rock-road',
      'tyrol-in-march',
      'iceland-by-defender',
      'the-garden-year',
      'october-by-the-lake',
      'dublin-black-and-white',
    ]) {
      const r = await request.get(`${NEXT}start/covers/${slug}.jpg`)
      expect(r.status(), slug).toBe(200)
      const body = await r.body()
      // a JPEG, 2x: 320 px tall and a little more
      expect(body.subarray(0, 3).toString('hex'), slug).toBe('ffd8ff')
    }
    const credits = await request.get(`${NEXT}start/CREDITS.md`)
    expect(credits.status()).toBe(200)
    // the covers' files are credited; the sample's tile and prints come from the sample host, not from files here
    const words = await credits.text()
    expect(words).toContain('`covers/<slug>.jpg`')
    expect(words).toContain('`Thailand, summer 2026`')
  })

  test('Credits: the series rows and the note on Start', async ({ page }) => {
    await page.goto(`${NEXT}#/credits`)
    const photos = page.getByRole('region', {
      name: 'Photographs, from Wikimedia Commons',
    })
    await expect(photos.getByRole('listitem')).toHaveCount(9)
    for (const name of [
      'Thailand, summer 2026',
      'Japan, in the rain',
      'Ruby',
      'Utah, by Beetle',
      'Tyrol, March',
      'Iceland, ring road',
      'The garden year',
      'October',
      'Dublin, on foot',
    ])
      await expect(
        photos.getByRole('listitem').filter({ hasText: name }),
      ).toHaveCount(1)
    await expect(photos.locator('.pk-cred-note')).toHaveText([
      "On Start, each sample book's cover is its series' cover photograph with the book's title set on it; the three loose prints beside the empty book are from Thailand, summer 2026.",
      'The photographs of Thailand, summer 2026 are loaded from polka-demo-photos…workers.dev and are not in the repository.',
      'On the Archive page, the pictures of the old demo and of the walkthrough show Bäume im Nebel (Dülmen, 2020), a photograph by Dietmar Rabich from Wikimedia Commons, CC BY-SA 4.0, cropped and resized. The two pictures are under the same licence.',
    ])
  })
})
