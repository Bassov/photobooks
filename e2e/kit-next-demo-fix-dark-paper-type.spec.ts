import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { pixelsAt } from './fixtures/paintProbe'

// Owner demo fix (Addendum 2 item 4; the cover's tone rule rd-cover-2 on a spread): in `#/demo` Design a dark
// Background (Charcoal, Black) turns the paper's type light (title, running heads, page numbers, ≥ 3 : 1 against
// the paper); a light one (Cream) gives the ink back.

test.use({ viewport: { width: 1440, height: 900 } })

const paper = (page: Page) => page.locator('.pk-design-paper')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const swatch = (page: Page, name: string) =>
  panel(page)
    .getByRole('radio', { name: `Background ${name}` })
    .or(panel(page).getByRole('button', { name: `Background ${name}` }))

// pages 7–8 of the Thailand book carry no title and master A no running head (Spec rd-demo-book §4): the paper's
// type there is its page number, the 8
const texts = (page: Page) => ({
  number: paper(page).locator('.pk-master-item[data-kind="number"]').last(),
})

const linear = (c: number) => {
  const v = c / 255
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const lum = ([r = 0, g = 0, b = 0]: readonly number[]) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
const contrast = (a: readonly number[], b: readonly number[]) =>
  (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
const rgbOf = (css: string) => (css.match(/\d+/g) ?? []).slice(0, 3).map(Number)

/** The bare paper's colour 6 px in from its right edge, half way down (a margin: no frame, no master item; page 7
 *  of the Thailand book is one photo to its edges). */
async function paperColour(page: Page) {
  const b = await paper(page).boundingBox()
  if (b === null) throw new Error('no paper')
  const [rgba = []] = await pixelsAt(paper(page), [
    { x: b.width - 6, y: b.height / 2 },
  ])
  return rgba.slice(0, 3)
}

/** The painted type: the pixel of the text's clipped screenshot that stands furthest from the paper. */
async function typeColour(loc: Locator, ground: readonly number[]) {
  const png = (await loc.screenshot({ scale: 'css' })).toString('base64')
  return loc.page().evaluate(
    async ({ png, ground }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const { data } = ctx.getImageData(0, 0, img.width, img.height)
      let best = [0, 0, 0]
      let far = -1
      for (let i = 0; i < data.length; i += 4) {
        const px = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0]
        const d = px.reduce((s, v, k) => s + Math.abs(v - (ground[k] ?? 0)), 0)
        if (d > far) [far, best] = [d, px]
      }
      return best
    },
    { png, ground: [...ground] },
  )
}

/** Each text's painted and computed contrast against the paper. */
async function contrasts(page: Page) {
  const ground = await paperColour(page)
  const out: Record<string, { paint: number; computed: number }> = {}
  for (const [name, loc] of Object.entries(texts(page))) {
    await expect(loc, name).toBeVisible()
    const css = await loc.evaluate((el) => getComputedStyle(el).color)
    out[name] = {
      paint: contrast(await typeColour(loc, ground), ground),
      computed: contrast(rgbOf(css), ground),
    }
  }
  return { ground, out }
}

test.beforeEach(async ({ page }) => {
  await openDemo(page, 'Design')
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await expect(
    panel(page).getByRole('heading', { name: 'Spread' }),
  ).toBeVisible()
})

for (const dark of ['Charcoal', 'Black']) {
  test(`${dark} turns the page number light; Cream gives the ink back`, async ({
    page,
  }) => {
    const ink = await contrasts(page)
    const title = texts(page).number
    const inkTitle = await title.evaluate((el) => getComputedStyle(el).color)

    await swatch(page, dark).click()
    await expect
      .poll(async () => lum(await paperColour(page)))
      .toBeLessThan(0.05)
    const { ground, out } = await contrasts(page)
    for (const [name, c] of Object.entries(out)) {
      expect(
        c.paint,
        `${dark} ${name} painted vs paper ${String(ground)}`,
      ).toBeGreaterThanOrEqual(3)
      expect(
        c.computed,
        `${dark} ${name} computed vs paper`,
      ).toBeGreaterThanOrEqual(3)
    }
    // light, not the ink: lighter than the paper
    expect(
      lum(rgbOf(await title.evaluate((el) => getComputedStyle(el).color))),
    ).toBeGreaterThan(lum(ground))

    await swatch(page, 'Cream').click()
    await expect
      .poll(async () => lum(await paperColour(page)))
      .toBeGreaterThan(0.7)
    const back = await contrasts(page)
    for (const [name, c] of Object.entries(back.out)) {
      expect(c.paint, `Cream ${name} painted`).toBeGreaterThanOrEqual(3)
      expect(c.computed, `Cream ${name} computed`).toBeGreaterThanOrEqual(3)
    }
    // the ink again: the same colour as before any background
    await expect(title).toHaveCSS('color', inkTitle)
    expect(Object.keys(ink.out)).toEqual(Object.keys(back.out))
  })
}
