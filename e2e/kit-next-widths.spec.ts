import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit at every width (redesign stage rd-foundation, item F15): spec `rd-foundation-1` 5 "F15
// kit-next-widths" and 6 F15, with the narrow rules of its 1–4 (cards one column and no side list under 1100,
// card `overflow-x: auto`, the bar under 720). No interface size (D8).
//
// A table: PAGES (rows) × WIDTHS (columns), one test per row that walks every width. Each width checks
// `fitsWidth`: the page does not scroll sideways, nothing lies outside the window (except inside a box that
// clips or scrolls, as a card), and the bar's children do not overlap.
//
// Stage widths items (N8 finish, T10 settings, B20 book, C15 cover, D22 design, M16 frame, H11 shelf) add rows
// for their pages to PAGES (a hash path, plus `prepare` when the state needs a step after load); do not
// copy the helper.

const NEXT = '/uikit/next/'
const WIDTHS = [1440, 1280, 1100, 1099, 1024, 720, 719, 390, 360] as const

interface Row {
  /** what the row is, in the test title */
  name: string
  /** the hash path after `#/` */
  path: string
  /** a step after load that puts the page into the state under test */
  prepare?: (page: Page) => Promise<void>
}

const PAGES: readonly Row[] = [
  { name: 'index', path: '' },
  {
    name: 'index, nothing matches (15b)',
    path: '',
    prepare: async (page) => {
      await page.getByRole('searchbox').fill('calendar')
      await expect(page.locator('.pk-idx-none')).toBeVisible()
    },
  },
  { name: 'feature kit-sample', path: 'feature/kit-sample' },
  { name: 'screen kit-sample', path: 'screen/kit-sample' },
  { name: 'full view kit-sample', path: 'full/kit-sample' },
  { name: 'not built', path: 'feature/missing-files' },
  { name: 'unknown slug', path: 'feature/no-such-page' },
  { name: 'Components, Foundations', path: 'components/colour' },
  { name: 'Components, Actions', path: 'components/buttons' },
  { name: 'Components, Fields', path: 'components/fields' },
  { name: 'Components, Feedback', path: 'components/progress' },
  { name: 'Components, Overlays', path: 'components/menus' },
  { name: 'Credits', path: 'credits' },
  // rd-finish N8: the screen and its four pages; the scenarios that grow the sheet or set the frame's window
  { name: 'screen finish', path: 'screen/finish' },
  { name: 'feature finish-sheet', path: 'feature/finish-sheet' },
  {
    name: 'feature finish-sheet, Short window (FS03)',
    path: 'feature/finish-sheet?scenario=Short%20window',
  },
  {
    name: 'feature finish-sheet, Window 1024 (FS04)',
    path: 'feature/finish-sheet?scenario=Window%201024',
  },
  {
    name: "feature finish-sheet, No book's side (FS05)",
    path: "feature/finish-sheet?scenario=No%20book's%20side",
  },
  {
    name: 'feature finish-sheet, Two runs (FS06)',
    path: 'feature/finish-sheet?scenario=Two%20runs',
  },
  { name: 'feature pdf-export', path: 'feature/pdf-export' },
  {
    name: 'feature pdf-export, Long list',
    path: 'feature/pdf-export?scenario=Long%20list',
  },
  { name: 'feature in-app-publish', path: 'feature/in-app-publish' },
  { name: 'feature static-export', path: 'feature/static-export' },
  { name: 'full view finish-sheet', path: 'full/finish-sheet' },
]

function heightFor(width: number) {
  return width < 720 ? 844 : 900
}

/** What does not fit at the current width: page-level sideways scroll, elements outside the window (not inside a
 *  box that clips or scrolls), overlapping bar children. Empty when the page fits. */
function misfits(page: Page) {
  return page.evaluate(() => {
    const out: string[] = []
    const root = document.documentElement
    if (root.scrollWidth > root.clientWidth)
      out.push(
        `page scrolls sideways: ${String(root.scrollWidth)} > ${String(root.clientWidth)}`,
      )
    const right = root.clientWidth
    const label = (el: Element) => {
      const cls =
        typeof el.className === 'string'
          ? el.className.trim().split(/\s+/)[0]
          : ''
      return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`
    }
    /** holds absolutely positioned descendants (their containing block) */
    const holds = (cs: CSSStyleDeclaration) =>
      cs.position !== 'static' ||
      cs.transform !== 'none' ||
      /paint|layout|strict|content/.test(cs.contain)
    /** the box is clipped by an ancestor (overflow-x other than visible) that is checked itself. An absolutely
     *  positioned box escapes the clip of every ancestor below its containing block (a visually hidden input in
     *  a card that is not positioned widens the page) */
    const clipped = (el: Element) => {
      let escapes = getComputedStyle(el).position === 'absolute'
      for (
        let p = el.parentElement;
        p && p !== document.body && p !== root;
        p = p.parentElement
      ) {
        const cs = getComputedStyle(p)
        if (escapes && !holds(cs)) continue
        if (cs.overflowX !== 'visible') return true
        escapes = cs.position === 'absolute'
      }
      return false
    }
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      if (r.left >= -0.5 && r.right <= right + 0.5) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.position === 'fixed') continue
      if (clipped(el)) continue
      out.push(
        `${label(el)} lies outside: ${r.left.toFixed(1)}…${r.right.toFixed(1)} of ${String(right)}`,
      )
    }
    const bar = document.querySelector('.pk-kitbar')
    if (bar) {
      const b = bar.getBoundingClientRect()
      const kids = Array.from(bar.children)
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0)
      for (const { el, r } of kids)
        if (r.left < b.left - 0.5 || r.right > b.right + 0.5)
          out.push(`bar child ${label(el)} leaves the bar`)
      kids.forEach((kid, i) => {
        const prev = kids[i - 1]
        if (prev && kid.r.left < prev.r.right - 0.5)
          out.push(`bar children overlap: ${label(prev.el)} / ${label(kid.el)}`)
      })
    }
    return out
  })
}

for (const row of PAGES)
  test(`${row.name} fits every width`, async ({ page }) => {
    await page.setViewportSize({
      width: WIDTHS[0],
      height: heightFor(WIDTHS[0]),
    })
    await page.goto(`${NEXT}#/${row.path}`)
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await row.prepare?.(page)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: heightFor(width) })
      // container queries and layout settle on the next frame
      await page.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
      )
      expect
        .soft(await misfits(page), `${row.name} at ${String(width)}`)
        .toEqual([])
    }
  })

// rd-finish N8: the scenarios of `finish-sheet` that set the frame's window or fill the sheet (spec `rd-finish` 4.1
// table and 5 FS03–FS06; numbers from its `out/measure.json` `cases`, x and y in the scenario's window), in the
// full view at 1440 × 900.
test.describe('rd-finish FS03–FS06 in the full view', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

  const finish = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
  const right = (page: Page) => finish(page).locator('.pk-finish-body')
  const cards = (page: Page) => finish(page).locator('.pk-out')

  async function openScenario(page: Page, scenario: string) {
    await page.goto(
      `${NEXT}#/full/finish-sheet?scenario=${encodeURIComponent(scenario)}`,
    )
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(finish(page)).toBeVisible()
  }

  /** The sheet's box in the scenario's window (`.pk-finish-win`, else the page), each value ≤ 0.5 px. */
  async function expectSheet(
    page: Page,
    want: { x: number; y: number; width: number; height: number },
  ) {
    const win = page.locator('.pk-finish-win')
    const o = (await win.count()) > 0 ? await win.boundingBox() : null
    const b = await finish(page).boundingBox()
    if (b === null) throw new Error('no sheet box')
    const got = {
      x: b.x - (o?.x ?? 0),
      y: b.y - (o?.y ?? 0),
      width: b.width,
      height: b.height,
    }
    for (const k of ['x', 'y', 'width', 'height'] as const)
      expect(
        Math.abs(got[k] - want[k]),
        `sheet ${k} = ${String(got[k])}, want ${String(want[k])}`,
      ).toBeLessThanOrEqual(0.5)
  }

  async function boxOf(loc: Locator) {
    const b = await loc.boundingBox()
    if (b === null) throw new Error(`no box: ${loc.toString()}`)
    return b
  }

  /** The right side: seen (its height) of all (its content's height). */
  const seenOfAll = (page: Page) =>
    right(page).evaluate((el) => [el.clientHeight, el.scrollHeight])

  test('FS03 Short window: 1440 × 560, the sheet 528, the right side scrolls', async ({
    page,
  }) => {
    await openScenario(page, 'Short window')
    await expect(page.locator('.pk-finish-win')).toHaveAttribute(
      'data-window',
      '1440x560',
    )
    await expectSheet(page, { x: 200, y: 16, width: 1040, height: 528 })
    await expect(finish(page)).toHaveAttribute('data-form', 'full')
    const [seen, all] = await seenOfAll(page)
    expect(seen).toBe(528)
    expect(all).toBeGreaterThan(seen ?? 0)
    // it scrolls: focusable while it does, and the last card comes into view at the bottom
    await expect(right(page)).toHaveAttribute('tabindex', '0')
    await right(page).evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    const last = await boxOf(cards(page).last())
    const body = await boxOf(right(page))
    expect(last.y + last.height).toBeLessThanOrEqual(body.y + body.height + 0.5)
  })

  test('FS04 Window 1024: 1024 × 768, a folder chosen, the narrow sheet 992 × 625.31', async ({
    page,
  }) => {
    await openScenario(page, 'Window 1024')
    await expect(page.locator('.pk-finish-win')).toHaveAttribute(
      'data-window',
      '1024x768',
    )
    await expect(finish(page)).toHaveAttribute('data-form', 'narrow')
    await expectSheet(page, { x: 16, y: 74, width: 992, height: 625.31 })
    expect(await seenOfAll(page)).toEqual([625, 625])
    const site = cards(page).nth(2)
    await expect(
      site.getByRole('button', { name: 'Save website' }),
    ).toBeVisible()
    await expect(
      site.getByRole('link', { name: 'Change folder…' }),
    ).toBeVisible()
    // 13g: the website card 130 tall with the folder chosen
    expect(Math.abs((await boxOf(site)).height - 130)).toBeLessThanOrEqual(0.5)
    const side = await boxOf(finish(page).locator('.pk-finish-book'))
    const book = await boxOf(finish(page).locator('.pk-finish-book-cover'))
    expect(Math.abs(side.width - 352)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(book.width - 252)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(book.height - 189)).toBeLessThanOrEqual(0.5)
  })

  test("FS05 No book's side: 880 × 700, the right side alone, 640 wide, centred", async ({
    page,
  }) => {
    await openScenario(page, "No book's side")
    await expect(page.locator('.pk-finish-win')).toHaveAttribute(
      'data-window',
      '880x700',
    )
    await expect(finish(page)).toHaveAttribute('data-form', 'alone')
    await expectSheet(page, { x: 120, y: 40, width: 640, height: 620 })
    await expect(finish(page).locator('.pk-finish-book')).toBeHidden()
  })

  test('FS06 Two runs: PDF 46 %, Publish 64 %, the website waits', async ({
    page,
  }) => {
    // the runs stand still: the clock paused before the scenario's 3 s stand ends
    const t0 = new Date('2026-12-06T10:00:00Z')
    await page.clock.install({ time: t0 })
    await page.clock.pauseAt(new Date(t0.getTime() + 1000))
    await openScenario(page, 'Two runs')
    await expectSheet(page, { x: 200, y: 140, width: 1040, height: 620 })
    expect(await seenOfAll(page)).toEqual([620, 620])
    await expect(
      cards(page).nth(0).getByRole('progressbar', { name: 'Print-ready PDF' }),
    ).toHaveAttribute('aria-valuetext', 'Page 14 of 26, 46 %')
    await expect(
      cards(page).nth(1).getByRole('progressbar', { name: 'Publish online' }),
    ).toHaveAttribute('aria-valuetext', 'Uploading changed files, 64 %')
    await expect(
      cards(page).nth(2).locator(':scope > .pk-btn'),
    ).toHaveAttribute('aria-disabled', 'true')
  })
})
