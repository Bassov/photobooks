import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item P4 rd-paper-site (Designer spec rd-demo-1 4.2, 4.4, 4.6, 6 P4; accepted `57b`): the site's engine draws a
// spread made in Design. PV06 Preview reading the hero at view 4, RD16 the published reader at view 4 with its strip
// and `All pages`. The book is the sample `Thailand, summer 2026` (Designer Spec rd-demo-book 4, R2: pages 7–8 after
// a visit to Design). Pages 7–8: its two frames (05, 06), no empty frame, master A's number 7 and no running head
// (master A has none), the Title and Body, the book's own style (6 / 0.5 / 0) turned 4°; the line never under 1 px
// and drawn at 40 % on a spread under 560 px; master A's page numbers on every other page (no engine folio).

const NEXT = '/uikit/next/'
const SCENARIO = 'A spread made in Design'
/** The reader's view of pages 7–8 (view 0 is the title). */
const VIEW = '4'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, root: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(SCENARIO)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  const site = page.locator(root)
  await expect(site.locator('.ps-reader-front')).toHaveClass(/\bis-on\b/)
  await calm(page)
  return site
}

/** Fonts in, every picture decoded, nothing animating. */
async function calm(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [
            ...document.querySelectorAll<HTMLImageElement>('.pk-site img'),
          ].every((im) => im.complete) &&
          document.getAnimations().filter((a) => a.playState === 'running')
            .length === 0,
      ),
    )
    .toBe(true)
}

interface Drawn {
  w: number
  slots: number
  empty: number
  heads: number
  numbers: string[]
  texts: string[]
  folios: number
  own: { lw: number; inset: number; rotate: string; shadow: string } | null
  title: string
}

/** What a drawn spread holds, read from its layout (unaffected by the leaf's 3D turn). */
const drawn = (spread: Locator): Promise<Drawn> =>
  spread.evaluate((sp) => {
    const cs = (e: Element) => getComputedStyle(e)
    const slot = sp.querySelector(
      '.ps-pb-slot[data-look][data-line][style*="--ps-mat:6"]',
    )
    const inner = slot?.querySelector('.ps-pb-slot-in')
    const shadow = slot ? cs(slot).boxShadow : ''
    const nums = (shadow.match(/-?[\d.]+px/g) ?? []).map(parseFloat)
    const title = sp.querySelector(
      '.ps-pb-text[data-style="title"] > div > div',
    )
    return {
      w: parseFloat(cs(sp).width),
      slots: sp.querySelectorAll('.ps-pb-slot').length,
      // a lost photo: the empty look with no colour, a failed picture in its colour (Designer Spec rd-demo-book-1 5)
      empty: sp.querySelectorAll('.is-empty, img[data-pic="failed"]').length,
      heads: sp.querySelectorAll('.ps-pb-item[data-kind="head"]').length,
      numbers: [...sp.querySelectorAll('.ps-pb-item[data-kind="number"]')].map(
        (e) => e.textContent,
      ),
      texts: [...sp.querySelectorAll<HTMLElement>('.ps-pb-text')].map(
        (e) => e.dataset.style ?? '',
      ),
      folios: sp.querySelectorAll('.ps-pb-folio').length,
      own:
        slot && inner
          ? {
              lw: nums[3] ?? 0,
              inset: parseFloat(cs(inner).left),
              rotate: cs(slot).rotate,
              shadow,
            }
          : null,
      title: title ? cs(title).transform : '',
    }
  })

/** Pages 7–8 as printed, the own style's line and mat by the spread's width W (1 mm = W / 560). */
function expectDesigned(d: Drawn) {
  expect(d.slots).toBe(2)
  expect(d.empty).toBe(0)
  expect(d.heads).toBe(0)
  expect(d.numbers).toEqual(['7'])
  expect(d.texts).toEqual(['title', 'body'])
  expect(d.folios).toBe(0)
  const own = d.own
  expect(own).not.toBeNull()
  if (!own) return
  const lw = Math.max(1, (d.w * 0.5) / 560)
  expect(own.lw).toBeCloseTo(lw, 1)
  expect(own.inset).toBeCloseTo((d.w * 6) / 560 + lw, 1)
  expect(own.rotate).toBe('4deg')
}

/** The book's own drawn spreads (not the strip's or All pages' pictures), by spread id. */
const book = (site: Locator, id: string, not = false) =>
  site.locator(
    `.ps-pb-spread${not ? `:not([data-spread="${id}"])` : `[data-spread="${id}"]`}` +
      ':not(.ps-rd-strip *):not(.ps-rd-grid *)',
  )

async function checkReader(page: Page, site: Locator) {
  const tab = site.locator(`.ps-rd-tab[data-v="${VIEW}"] .ps-pb-spread`)
  const id = (await tab.getAttribute('data-spread')) ?? ''
  expect(id).not.toBe('')

  // the open book: pages 7–8 as Design left them (both pages, each a clipped copy of the spread)
  const open = book(site, id)
  await expect.poll(() => open.count()).toBeGreaterThanOrEqual(1)
  for (const sp of await open.all()) {
    const d = await drawn(sp)
    expectDesigned(d)
    expect(d.w).toBeGreaterThanOrEqual(560)
    expect(d.own?.shadow).toContain('rgb(28, 27, 26)')
  }
  // the other pages drawn keep the engine's page numbers
  await page.keyboard.press('ArrowRight')
  // the turn is the reader's own rAF spring, not a Web Animation: wait until it has landed on the next view
  // (the strip's current tab moved on and the leaf is down), then for its pictures
  await expect
    .poll(() =>
      site.evaluate((root, from) => {
        const on = root.querySelector<HTMLElement>('.ps-rd-tab.on')?.dataset.v
        const leaf = root.querySelector<HTMLElement>('.ps-rd-leaf')
        return on !== undefined && on !== from && leaf?.hidden === true
      }, VIEW),
    )
    .toBe(true)
  await calm(page)
  const others = await book(site, id, true).evaluateAll((els) =>
    els.map((e) => ({
      folios: e.querySelectorAll('.ps-pb-folio').length,
      numbers: [...e.querySelectorAll('.ps-pb-item[data-kind="number"]')].map(
        (n) => n.textContent,
      ),
    })),
  )
  expect(others.length).toBeGreaterThan(0)
  expect(others.every((o) => o.folios === 0)).toBe(true)
  // pages 9–10, now open: master A's two numbers
  expect(others.flatMap((o) => o.numbers)).toEqual(
    expect.arrayContaining(['9', '10']),
  )

  // the strip's picture: under 160 px, the 40 % line, the Title at a quarter
  const strip = await drawn(tab)
  expectDesigned(strip)
  expect(strip.w).toBeLessThan(160)
  expect(strip.own?.shadow).toContain('rgba(28, 27, 26, 0.4)')
  expect(strip.title).toBe('matrix(0.25, 0, 0, 0.25, 0, 0)')
}

/** The text frame is on top where it stands (nothing covers it) and its type is painted: ink darker than the paper. */
async function painted(text: Locator) {
  const top = await text.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hit = document.elementsFromPoint(
      r.x + r.width / 2,
      r.y + r.height / 2,
    )[0]
    css.remove()
    return hit !== undefined && el.contains(hit)
  })
  expect(top).toBe(true)
  const box = await text.boundingBox()
  if (!box) throw new Error('text frame not laid out')
  const points = []
  for (let y = 1; y < box.height - 1; y += 1)
    for (let x = 1; x < box.width - 1; x += 1) points.push({ x, y })
  const lum = (await pixelsAt(text, points)).map(
    ([r = 0, g = 0, b = 0]) => 0.2126 * r + 0.7152 * g + 0.0722 * b,
  )
  expect(Math.max(...lum) - Math.min(...lum)).toBeGreaterThan(60)
}

test('PV06 Preview at view 4: pages 7–8 as Design left them, the strip with the 40 % line, folios elsewhere', async ({
  page,
}) => {
  const site = await open(
    page,
    'site-preview-mode',
    '.pk-preview .pk-site.ps-pv',
  )
  await checkReader(page, site)
})

test('RD16 the reader at view 4: the same, and All pages draws both text frames on 7–8', async ({
  page,
}) => {
  const site = await open(page, 'site-lightbox', '.pk-site')
  await checkReader(page, site)

  await site.getByRole('button', { name: 'All pages' }).click()
  const cell = site.locator(`.ps-rd-grid .ps-rd-cell[data-v="${VIEW}"]`)
  await expect(cell).toBeVisible()
  await calm(page)
  const sp = cell.locator('.ps-pb-spread')
  expectDesigned(await drawn(sp))
  const texts = sp.locator('.ps-pb-text')
  await expect(texts).toHaveCount(2)
  for (const t of await texts.all()) await painted(t)
})
