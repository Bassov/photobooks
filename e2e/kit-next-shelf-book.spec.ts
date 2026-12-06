import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item H1 rd-shelf-book (spec rd-shelf 6 "Book", 7 H1): the book object of the personal site, ported from the
// Studio's core/book3d.js and core/engine.js into the new kit's site box. The closed book at `facing` stands where
// the demo holds `Ruby` in hand at SH01 (1440 × 900); the poses `spine`, `facing` and `ajar` exist; the cover is
// painted; every class the site writes is under `.pk-site` and carries the site's prefix.

const NEXT = '/uikit/next/'
const SLUG = 'shelf-book'
// out/measure.json `demo-1440` handStage[0]: the `.b3d` box of `Ruby`, the book in hand, in the 1440 × 900 window
const RUBY = { x: 357.47, y: 235.25, w: 408.48, h: 408.48 }

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(site(page).locator('.ps-b3d')).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
}
const site = (page: Page) => page.locator('.pk-site')
/** The book's box in the site's box, once two frames in a row agree. */
async function bookBox(page: Page) {
  const read = () =>
    site(page).evaluate((root) => {
      const r = root.getBoundingClientRect()
      const b = root.querySelector('.ps-b3d')?.getBoundingClientRect()
      if (!b) return null
      return { x: b.x - r.x, y: b.y - r.y, w: b.width, h: b.height }
    })
  let prev = await read()
  await expect
    .poll(async () => {
      const now = await read()
      const same = JSON.stringify(now) === JSON.stringify(prev)
      prev = now
      return same
    })
    .toBe(true)
  return prev
}
/** The turn about the vertical axis written on an element of the book, in degrees. */
const turnY = async (page: Page, cls: string) => {
  const t = await site(page)
    .locator(cls)
    .evaluate((el: HTMLElement) => el.style.transform)
  return Number(/rotateY\((-?[\d.]+)deg\)/.exec(t)?.[1])
}
async function rect(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

test('Book: the closed book at facing has the demo box of Ruby at SH01', async ({
  page,
}) => {
  await open(page, 'Facing')
  await expect(site(page)).toHaveAttribute('data-pose', 'facing')
  const root = await rect(site(page))
  expect([root.width, root.height]).toEqual([1440, 900])
  await expect(site(page).locator('.ps-b3d')).toHaveAttribute(
    'data-slug',
    'ruby-the-spaniel',
  )
  const b = await bookBox(page)
  expect(b).not.toBeNull()
  expect(Math.abs((b?.x ?? 0) - RUBY.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs((b?.y ?? 0) - RUBY.y)).toBeLessThanOrEqual(0.5)
  expect(Math.abs((b?.w ?? 0) - RUBY.w)).toBeLessThanOrEqual(0.5)
  expect(Math.abs((b?.h ?? 0) - RUBY.h)).toBeLessThanOrEqual(0.5)
  expect(await turnY(page, '.ps-b3d-body')).toBe(24)
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(0)
})

test('Book: the poses spine, facing and ajar exist', async ({ page }) => {
  await open(page, 'Spine')
  await bookBox(page)
  // a spine left of the middle is turned a little past 90° by the long lens, towards the camera's middle
  const spine = await turnY(page, '.ps-b3d-body')
  expect(spine).toBeGreaterThan(90)
  expect(spine).toBeLessThan(95)
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(0)

  await open(page, 'Ajar')
  await bookBox(page)
  expect(await turnY(page, '.ps-b3d-body')).toBe(-10)
  await expect(site(page).locator('.ps-b3d.is-ajar')).toHaveCount(1)
  expect(await turnY(page, '.ps-b3d-front')).toBe(-158)
  await expect(site(page).locator('.ps-b3d-leaf')).not.toHaveCount(0)
})

test('Book: the cover shows, its cloth and its photograph painted', async ({
  page,
}) => {
  await open(page, 'Facing')
  await bookBox(page)
  const cover = site(page).locator('.ps-b3d-front-out')
  await expect(cover.locator('img')).toHaveJSProperty('complete', true)
  await expect
    .poll(() =>
      cover.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth),
    )
    .toBeGreaterThan(0)
  const r = await rect(cover)
  const s = await rect(site(page))
  // Ruby is design B: the cloth #7b2d26 round a tipped-in photograph. The cloth at the cover's left margin, the
  // photograph in its middle (spec rd-shelf 3, the book's parts)
  const at = (fx: number, fy: number) => ({
    x: r.x - s.x + r.width * fx,
    y: r.y - s.y + r.height * fy,
  })
  const [cloth, photo, paper] = await pixelsAt(site(page), [
    at(0.12, 0.5),
    at(0.5, 0.4),
    { x: 40, y: 40 },
  ])
  const [cr = 0, cg = 0, cb = 0] = cloth ?? []
  expect(cr - cg).toBeGreaterThan(30)
  expect(cr - cb).toBeGreaterThan(30)
  expect(cr).toBeLessThan(160)
  const far = (a: number[] = [], b: number[] = []) =>
    a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)
  expect(far(photo, cloth)).toBeGreaterThan(30)
  expect(far(cloth, paper)).toBeGreaterThan(100)
})

test('Book: every class under .pk-site has the site prefix, every site rule is under .pk-site', async ({
  page,
}) => {
  for (const scenario of ['Facing', 'Ajar']) {
    await open(page, scenario)
    await bookBox(page)
    const leaks = await site(page).evaluate((root) =>
      [...root.querySelectorAll('*')]
        .flatMap((el) => [...el.classList])
        .filter((c) => !/^(ps-|is-)/.test(c) && c !== 'on'),
    )
    expect(leaks).toEqual([])
  }
  const rules = await page.evaluate(() => {
    const out: string[] = []
    const walk = (list: CSSRuleList) => {
      for (const r of list) {
        if (r instanceof CSSStyleRule && r.selectorText.includes('.ps-'))
          out.push(r.selectorText)
        if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
      }
    }
    for (const sh of document.styleSheets) walk(sh.cssRules)
    return out
  })
  expect(rules.length).toBeGreaterThan(50)
  const outside = rules.filter((sel) =>
    sel.split(',').some((part) => !part.trim().startsWith('.pk-site ')),
  )
  expect(outside).toEqual([])
})
