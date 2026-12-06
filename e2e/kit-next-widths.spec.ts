import type { Page } from '@playwright/test'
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
