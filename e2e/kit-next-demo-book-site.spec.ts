import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item B9 demo-book-site (Designer Spec rd-demo-book 4 `Site`, 5 checks 6 and 7): the site's reader shows the sample
// book `Thailand, summer 2026` at rest, every spread from the kit's paper. Read in Preview (`site-preview-mode`,
// `Spread 2`): pages 7–8 hold 05 on [0, 0, 0.5, 1] and 06 on [0.6475, 0.09, 0.205, 0.82] (362.6, 18.9, 114.8 ×
// 172.2 mm) at 1600, the reader's zoom asks them at 3840; pages 107–108 are Black; 109–110 have no picture.
// Positions ≤ 0.5 px, from the layout (unaffected by the leaf's 3D turn).

const NEXT = '/uikit/next/'
const BLACK = 'rgb(17, 17, 17)'

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-preview .pk-site.ps-pv')

/** The open book's own drawn spread of `view` (not the strip's or All pages' pictures). */
async function opened(page: Page, view: number): Promise<Locator> {
  const tab = site(page).locator(
    `.ps-rd-tab[data-v="${String(view)}"] .ps-pb-spread`,
  )
  const id = (await tab.getAttribute('data-spread')) ?? ''
  expect(id).not.toBe('')
  return site(page).locator(
    `.ps-pb-spread[data-spread="${id}"]:not(.ps-rd-strip *):not(.ps-rd-grid *)`,
  )
}

/** The reader has landed on `view`: the strip's current tab and the leaf down (its own rAF spring). */
async function landed(page: Page, view: number) {
  await expect
    .poll(() =>
      site(page).evaluate((root) => {
        const on = root.querySelector<HTMLElement>('.ps-rd-tab.on')?.dataset.v
        const leaf = root.querySelector<HTMLElement>('.ps-rd-leaf')
        return leaf?.hidden === true ? on : undefined
      }),
    )
    .toBe(String(view))
}

/** The frames of a drawn spread in its own px, from the layout's computed lengths (not the turned boxes). */
const frames = (spread: Locator) =>
  spread.first().evaluate((sp: HTMLElement) => {
    const px = (e: Element, k: 'left' | 'top' | 'width' | 'height') =>
      parseFloat(getComputedStyle(e)[k])
    return [...sp.querySelectorAll<HTMLElement>('.ps-pb-slot')].map((s) => ({
      photo: s.dataset.photo,
      px: [px(s, 'left'), px(s, 'top'), px(s, 'width'), px(s, 'height')],
      W: px(sp, 'width'),
      H: px(sp, 'height'),
      src: s.querySelector('img')?.getAttribute('src') ?? '',
    }))
  })

test('check 7, 6: the reader draws the sample at rest: 7–8 by the table at 1600, zoom at 3840; 107–108 Black; 109–110 text only', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/full/site-preview-mode?scenario=Spread%202`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page).locator('.ps-reader-front')).toHaveClass(/\bis-on\b/)
  await landed(page, 2)
  await page.keyboard.press('ArrowRight')
  await landed(page, 3)
  await page.keyboard.press('ArrowRight')
  await landed(page, 4)

  // check 7: pages 7–8, the two boxes of Spec 4 (positions ≤ 0.5 px of the drawn spread)
  const seven = await opened(page, 4)
  const got = await frames(seven)
  expect(got.map((f) => f.photo)).toEqual(['thailand/05', 'thailand/06'])
  const want = [
    [0, 0, 0.5, 1],
    [0.6475, 0.09, 0.205, 0.82],
  ] as const
  got.forEach((f, i) => {
    const [x = NaN, y = NaN, w = NaN, h = NaN] = want[i] ?? []
    const [px = NaN, py = NaN, pw = NaN, ph = NaN] = f.px
    for (const [a, b, what] of [
      [px, x * f.W, 'x'],
      [py, y * f.H, 'y'],
      [pw, w * f.W, 'w'],
      [ph, h * f.H, 'h'],
    ] as const)
      expect(Math.abs(a - b), `${String(f.photo)} ${what}`).toBeLessThanOrEqual(
        0.5,
      )
  })
  // check 6: the reader's spread at 1600
  for (const f of got) expect(f.src).toMatch(/\/0[56]-1600\.webp$/)

  // check 6: zoomed, the open spread's pictures are asked at 3840 (swapped in once decoded)
  await page.keyboard.press('+')
  await expect(site(page).locator('.ps-reader-front')).toHaveClass(
    /\bis-zoomed\b/,
  )
  await expect
    .poll(() =>
      seven.evaluateAll((els) =>
        els.flatMap((e) =>
          [...e.querySelectorAll('.ps-pb-slot img')].map((i) =>
            i.getAttribute('src'),
          ),
        ),
      ),
    )
    .toEqual(
      expect.arrayContaining([
        expect.stringMatching(/\/05-3840\.webp$/),
        expect.stringMatching(/\/06-3840\.webp$/),
      ]),
    )
  const srcs = await seven.evaluateAll((els) =>
    els.flatMap((e) =>
      [...e.querySelectorAll('.ps-pb-slot img')].map((i) =>
        i.getAttribute('src'),
      ),
    ),
  )
  expect(srcs.every((s) => (s ?? '').endsWith('-3840.webp'))).toBe(true)
  await page.keyboard.press('0')
  await expect(site(page).locator('.ps-reader-front')).not.toHaveClass(
    /\bis-zoomed\b/,
  )

  // the book's other Black, pages 21–22 (view 11), painted: a point of each page no frame covers reads the ground
  for (let v = 5; v <= 11; v++) {
    await page.keyboard.press('ArrowRight')
    await landed(page, v)
  }
  const dark = await opened(page, 11)
  await expect(dark.first()).toHaveAttribute('data-ground', '#111111')
  for (const sp of await dark.all()) {
    const point = await sp.evaluate((el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      const page = el.closest('.ps-pb-page')?.getBoundingClientRect() ?? r
      const slots = [...el.querySelectorAll('.ps-pb-slot')].map((s) =>
        s.getBoundingClientRect(),
      )
      // the visible page of this copy, away from the fold's shade and the paper's edge
      for (let fy = 0.03; fy < 0.97; fy += 0.01)
        for (let fx = 0.03; fx < 0.97; fx += 0.01) {
          const x = page.x + fx * page.width
          const y = page.y + fy * page.height
          const g = (x - r.x) / r.width
          if (g > 0.44 && g < 0.56) continue
          if (
            slots.some(
              (s) =>
                x > s.left - 4 &&
                x < s.right + 4 &&
                y > s.top - 4 &&
                y < s.bottom + 4,
            )
          )
            continue
          return { x: x - r.x, y: y - r.y }
        }
      return null
    })
    expect(point).not.toBeNull()
    const [rgb = []] = await pixelsAt(sp, [point ?? { x: 0, y: 0 }])
    const [r = 255, g = 255, b = 255] = rgb
    expect(Math.max(r, g, b), `paper at ${JSON.stringify(point)}`).toBeLessThan(
      40,
    )
  }

  // check 7: 109–110 (the last spread, before the end card) holds no picture, its five text frames
  await page.keyboard.press('End')
  const end = Number(
    await site(page).locator('.ps-rd-tab').last().getAttribute('data-v'),
  )
  await landed(page, end)
  await page.keyboard.press('ArrowLeft')
  await landed(page, end - 1)
  const last = await opened(page, end - 1)
  await expect(last.first().locator('.ps-pb-slot')).toHaveCount(0)
  await expect(last.first().locator('.ps-pb-text')).toHaveCount(5)

  // check 7: 107–108 is Black (picture 87 runs over the whole spread, so its paper is read, not seen)
  await page.keyboard.press('ArrowLeft')
  await landed(page, end - 2)
  const black = await opened(page, end - 2)
  await expect(black.first()).toHaveAttribute('data-ground', '#111111')
  for (const side of ['l', 'r'])
    await expect(black.first().locator(`.ps-pb-paper-${side}`)).toHaveCSS(
      'background-color',
      BLACK,
    )
  await expect(black.first().locator('.ps-pb-slot')).toHaveAttribute(
    'data-photo',
    'thailand/87',
  )
})
