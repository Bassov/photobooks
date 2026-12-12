import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's folder with no photos (redesign stage rd-book, item B19): Designer spec `rd-book` 3
// (NoPhotosScreen), 5 (BM05–BM07), 6 (B19: `01g`'s boxes and both wordings; no editor bar, Start's bar; the
// toast variant); hand-off 4.2. Boxes are the Designer's measure of the Studio's `01g` at 1440 × 900
// (`out/measure.json`). Sizes ≤ 0.5 px, colours exact. D8: one interface size.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
const BOOKS = '#/feature/recents-home?scenario=Books'
const MAKING = '#/feature/editor-chrome-toolbar?scenario=Making%20the%20book'
const at = (feature: string, name: string) =>
  `full/${feature}?scenario=${encodeURIComponent(name)}&still=1`
const BM05 = at('book-making', 'No photos')
const BM06 = at('book-making', 'No photos: empty folder')
const BM07 = at('book-making', 'Empty folder for a book with photos')
const A03 = at('open-save-project', 'Chrome asks again')

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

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
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k}: ${String(got)} vs ${String(v)}`,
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

/** The classes of the topmost element painted at a point of the window, and of its ancestors. */
const paintedAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      const out: string[] = []
      for (let el = document.elementFromPoint(x, y); el; el = el.parentElement)
        out.push(el.getAttribute('class') ?? '')
      return out.join(' ')
    },
    [x, y] as const,
  )

const HEIC_TEXT =
  'A book is made from JPEG, PNG and WebP photos. 12 of the files here are HEIC, which Chrome cannot open: saved as JPEG, they will come in.'

test.describe('the folder has no photos (BM05, BM06)', () => {
  test('No photos (BM05): 01g’s words, boxes and colours; Start’s bar, no editor bar, no prints', async ({
    page,
  }) => {
    // where A03 paints its three prints: the same places of the blank book, read before BM05
    await open(page, A03)
    const prints = await start(page)
      .locator('.pk-print')
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        }),
      )
    expect(prints).toHaveLength(3)

    await open(page, BM05)
    const root = start(page)
    await expectBox(root, { x: 0, y: 0, width: 1440, height: 900 })
    await expectBox(root.locator('.pk-startbar'), { y: 0, height: 56 })
    // no book is made: no editor frame at all, and the bar painted at the top is Start's
    await expect(page.locator('.pk-frame')).toHaveCount(0)
    for (const x of [40, 720, 1407])
      expect(await paintedAt(page, x, 28)).toContain('pk-startbar')

    const h1 = root.getByRole('heading', { level: 1 })
    await expect(h1).toHaveCount(1)
    await expect(h1).toHaveText('No photos in Thailand 2026.')
    await expectBox(h1, { x: 227.19, y: 342.25, width: 442.42, height: 80.63 })
    expect(
      await css(h1, ['font-weight', 'font-size', 'line-height', 'color']),
    ).toEqual({
      'font-weight': '800',
      'font-size': '36px',
      'line-height': '40.32px',
      color: INK,
    })
    const sub = root.locator('.pk-arrive-sub')
    await expect(sub).toHaveText(
      'Polka found 14 files in the folder, and none of them is a photo it can open.',
    )
    await expectBox(sub, { x: 227.19, y: 440.88, width: 340, height: 46.38 })
    expect(await css(sub, ['font-size', 'color'])).toEqual({
      'font-size': '16px',
      color: INK_2,
    })

    await expect(root.locator('.pk-stp')).toHaveCount(1)
    await expect(root.locator('.pk-stp-n')).toBeHidden()
    const title = root.getByRole('heading', { level: 2 })
    await expect(title).toHaveText('Choose another folder')
    await expectBox(title, { x: 792.8, y: 316.88, height: 22 })
    expect(await css(title, ['font-weight', 'font-size', 'color'])).toEqual({
      'font-weight': '600',
      'font-size': '16px',
      color: INK,
    })
    const text = root.locator('.pk-stp-text')
    await expect(text).toHaveText(HEIC_TEXT)
    await expectBox(text, { x: 792.8, y: 342.88, width: 320, height: 78.25 })
    expect(await css(text, ['font-size', 'color'])).toEqual({
      'font-size': '13.5px',
      color: INK_2,
    })

    const button = root.getByRole('button', { name: 'Choose a folder…' })
    await expectBox(button, { x: 792.8, y: 433.13, width: 176, height: 40 })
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
    await expectBox(button.locator('svg'), { width: 14, height: 14 })
    // the yellow is painted: a pixel inside the button's left padding
    expect((await pixelsAt(button, [{ x: 6, y: 20 }]))[0]).toEqual([
      255, 212, 0, 255,
    ])

    const link = root.getByRole('link', { name: 'Back to your books' })
    const b = await box(button)
    await expectBox(link, { x: 792.8, y: b.y + b.height + 22, height: 17.5 })
    expect(await css(link, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '12.5px',
      'font-weight': '500',
      color: INK,
    })

    const facts = root.locator('.pk-arrive-facts')
    await expect(facts).toHaveText(
      'No book was made, and nothing was saved or changed in the folder.',
    )
    await expectBox(facts, { x: 518, y: 674.75, width: 404, height: 19.5 })
    expect((await css(facts, ['color'])).color).toBe(INK_2)

    // the blank book as A03's, without the loose prints: nothing of a print is painted where A03 has one
    const book = root.locator('.pk-ebook')
    await expectBox(book, { x: 160, y: 198.75, width: 1120, height: 432 })
    for (const p of prints)
      expect(await paintedAt(page, p.x, p.y)).not.toContain('pk-print')
    const body = root.locator('.pk-start-body')
    const bb = await box(body)
    // the print above the book's top edge stands on the ground alone in A03; here the ground shows, as it
    // does 140 px to its left (the ground is a soft gradient: a few levels apart at most)
    const above = prints.reduce((a, p) => (p.y < a.y ? p : a))
    expect(above.y, 'A03 has a print above the book').toBeLessThan(198.75)
    const [painted = [], ground = []] = await pixelsAt(body, [
      { x: above.x - bb.x, y: above.y - bb.y },
      { x: above.x - bb.x - 140, y: above.y - bb.y },
    ])
    for (const c of [0, 1, 2])
      expect(
        Math.abs((painted[c] ?? 0) - (ground[c] ?? 255)),
      ).toBeLessThanOrEqual(4)

    // focus: the bar's "…", the yellow button, the link
    await page.keyboard.press('Tab')
    await expect(root.getByRole('button', { name: 'More' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
  })

  test('No photos: empty folder (BM06): the other line, no HEIC sentence, the same right page', async ({
    page,
  }) => {
    await open(page, BM06)
    const root = start(page)
    await expect(page.locator('.pk-frame')).toHaveCount(0)
    await expect(root.getByRole('heading', { level: 1 })).toHaveText(
      'No photos in Thailand 2026.',
    )
    const sub = root.locator('.pk-arrive-sub')
    await expect(sub).toHaveText('The folder is empty.')
    await expectBox(sub, { x: 227.19 })
    expect(await css(sub, ['font-size', 'color'])).toEqual({
      'font-size': '16px',
      color: INK_2,
    })
    await expect(root.getByRole('heading', { level: 2 })).toHaveText(
      'Choose another folder',
    )
    const text = root.locator('.pk-stp-text')
    await expect(text).toHaveText(
      'A book is made from JPEG, PNG and WebP photos.',
    )
    await expectBox(text, { x: 792.8, width: 320 })
    const button = root.getByRole('button', { name: 'Choose a folder…' })
    await expectBox(button, { x: 792.8, width: 176, height: 40 })
    const b = await box(button)
    await expectBox(root.getByRole('link', { name: 'Back to your books' }), {
      x: 792.8,
      y: b.y + b.height + 22,
    })
    await expect(root.locator('.pk-arrive-facts')).toHaveText(
      'No book was made, and nothing was saved or changed in the folder.',
    )
  })

  test('Choose a folder… goes to the making; Back to your books goes to the books', async ({
    page,
  }) => {
    await open(page, BM05)
    await start(page).getByRole('button', { name: 'Choose a folder…' }).click()
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(MAKING)
    await open(page, BM06)
    await start(page).getByRole('link', { name: 'Back to your books' }).click()
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(BOOKS)
  })
})

test('Empty folder for a book with photos (BM07): the whole book stays, the plain toast says so', async ({
  page,
}) => {
  await open(page, BM07)
  await expect(page.locator('.pk-frame')).toHaveCount(1)
  await expect(page.locator('.pk-flatplan')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Start' })).toHaveCount(0)
  const toast = page.locator('.pk-toast', {
    hasText: 'No photos in Scans. The book keeps Thailand 2026.',
  })
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText(
    'No photos in Scans. The book keeps Thailand 2026.',
  )
  // the plain variant: no mark, no action
  await expect(toast.locator('svg')).toHaveCount(0)
  await expect(toast.locator('.pk-toast-act')).toHaveCount(0)
  expect(
    await css(toast, ['background-color', 'color', 'font-size', 'font-weight']),
  ).toEqual({
    'background-color': INK,
    color: 'rgb(244, 245, 241)',
    'font-size': '13px',
    'font-weight': '500',
  })
  // it stands 26 px above the tray, centred, and is painted on top
  const t = await box(toast)
  const tray = await box(page.locator('.pk-frame-tray'))
  expect(Math.abs(t.y + t.height - (tray.y - 26))).toBeLessThanOrEqual(0.5)
  expect(Math.abs(t.x + t.width / 2 - 720)).toBeLessThanOrEqual(0.5)
  expect(
    await paintedAt(page, t.x + t.width / 2, t.y + t.height / 2),
  ).toContain('pk-toast')
  expect((await pixelsAt(toast, [{ x: 6, y: t.height / 2 }]))[0]).toEqual([
    18, 19, 17, 255,
  ])
})
