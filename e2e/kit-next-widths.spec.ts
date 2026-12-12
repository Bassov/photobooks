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

/** rd-shelf H11: the stage's three pages, each with the scenario its full-view row opens. */
const SHELF_PAGES = [
  ['personal-site', '8 books'],
  ['site-lightbox', 'Spread'],
  ['site-preview-mode', 'Spread 2'],
] as const

/** rd-book B20: the stage's eight pages, as `pages/rd-book.ts` lists them. */
const BOOK_PAGES = [
  'spread-list-panel',
  'book-making',
  'drag-place-replace',
  'crop-in-frame',
  'pasteboard-workspace',
  'layouts-shuffle',
  'missing-files',
  'tray-photos',
] as const

/** rd-book B20: the scenarios that set the window, grow the book or open a sheet, popover, menu or dialog. */
const BOOK_SCENARIOS = [
  ['spread-list-panel', 'Window 1024'],
  ['spread-list-panel', 'Book of 78 pages'],
  ['spread-list-panel', 'Spread menu'],
  ['book-making', 'Sorting'],
  ['book-making', 'No photos'],
  ['drag-place-replace', 'Full spread'],
  ['pasteboard-workspace', 'Layouts open'],
  ['layouts-shuffle', 'My templates'],
  ['missing-files', 'Review'],
  ['missing-files', 'The same under the pointer, narrow cell'],
  // not 'Three photos, two in frames': its dialog is the shared `ui/Dialog`, 400 wide with no narrower form, so it
  // leaves a window under 432 (outside the stage's lane; listed in the B20 PR)
  ['tray-photos', 'Chrome asks again'],
] as const

/** rd-cover C15: the stage's three pages, as `pages/rd-cover.ts` lists them. */
const COVER_PAGES = ['cover-editor', 'endpapers', 'book-settings'] as const

/** rd-cover C15: the scenarios that set the window, open a list, popover or toast, or select a photo. */
const COVER_SCENARIOS = [
  ['cover-editor', 'Window 1024'],
  ['cover-editor', 'Short window'],
  ['cover-editor', 'Title font list'],
  ['cover-editor', 'Many fonts, short window'],
  ['cover-editor', 'Long file name being added'],
  ['cover-editor', 'Not a font file: a zip archive'],
  ['cover-editor', 'Photo selected'],
  ['cover-editor', 'Replace'],
  ['cover-editor', 'Photo removed'],
  ['cover-editor', 'Book opens: the title font did not load'],
  ['cover-editor', 'Whole book, narrow cell'],
  ['cover-editor', 'Cover note under the pointer'],
  // not '…: a long font name': its tooltip is the shared `ui/Tooltip` (one line, `white-space: nowrap`) placed by
  // `book/FlatplanCell/noteTip.ts`, 392 wide, so it leaves a window under 404 (outside the stage's lane; listed in
  // the C15 PR)
  ['endpapers', 'With a photo, selected'],
  ['endpapers', 'Photo removed'],
  ['endpapers', 'Whole book: endpaper cells'],
  ['book-settings', 'Short window'],
  ['book-settings', 'Two warnings'],
  ['book-settings', 'Print shop list'],
  ['book-settings', 'Page size list'],
  ['book-settings', 'A wrong number'],
  ['book-settings', 'Page numbers off'],
  // not 'Pages taken away': its toast is the shared `ui/Toast` (one line, `white-space: nowrap`, no narrower form),
  // 421 wide, so it leaves a window under 437 (outside the stage's lane; listed in the C15 PR)
] as const

/** rd-design D22: the stage's eight pages, as `pages/rd-design.ts` lists them. */
const DESIGN_PAGES = [
  'frame-selection-handles',
  'frame-context-menu',
  'layout-grids-settings',
  'layout-grids-render-snap',
  'text-frames',
  'inspector',
  'photos-in-design',
  'design-cover-narrow',
] as const

/** rd-design D22: the scenarios that set the window, open a menu, list, dialog, tooltip or toast, or show the tray. */
const DESIGN_SCENARIOS = [
  ['frame-context-menu', 'Photo frame'],
  ['frame-context-menu', 'Empty frame'],
  ['frame-context-menu', 'Text frame'],
  ['frame-context-menu', 'Locked frame'],
  ['frame-context-menu', 'Three frames'],
  ['frame-context-menu', 'From the keyboard'],
  ['frame-context-menu', 'Frame deleted'],
  // not 'Three frames deleted' and 'Fill empty frames, one photo': their toasts are the shared `ui/Toast` (one line,
  // `white-space: nowrap`, no narrower form) mounted by `design/demo`, with the D19 sentences from
  // `design/demo/clipboard.ts` and `fill.ts`; 405 and 353 wide, they leave a window under 437 and 385 (outside the
  // stage's lane; listed in the D22 PR)
  ['text-frames', 'From photo, the list open'],
  ['inspector', 'A frame style, the list open'],
  ['inspector', 'Save as a style'],
  ['inspector', 'A short window'],
  ['photos-in-design', 'Photos shown'],
  ['photos-in-design', 'Place photo…'],
  ['photos-in-design', 'A placed photo under the pointer'],
  ['photos-in-design', 'Going to its place'],
  ['photos-in-design', 'Fill, frames left over'],
  ['photos-in-design', 'Fill off'],
  ['design-cover-narrow', 'The Cover in Design'],
  ['design-cover-narrow', 'The Endpaper in Design'],
  ['design-cover-narrow', '1024 wide'],
  ['design-cover-narrow', '880 wide'],
] as const

/** rd-masters M16: the stage's four pages, as `pages/rd-masters.ts` lists them. */
const MASTERS_PAGES = [
  'masters-row',
  'parent-spreads',
  'master-tag',
  'master-items',
] as const

/** rd-masters M16: the scenarios that open a menu, tooltip, toast or a name in place, add masters or a master. */
const MASTERS_SCENARIOS = [
  ['masters-row', 'Master menu'],
  ['masters-row', 'The default master: Delete off'],
  ['masters-row', 'Rename'],
  // not 'Master deleted, with Undo' and 'Another master, changed items kept': their toasts are the shared `ui/Toast`
  // (one line, `white-space: nowrap`, no narrower form) mounted by `masters/demo/TagDemo.tsx`; 373 and 494 wide,
  // they leave a window under 405 and 526 (outside the stage item's lane; listed in the M16 PR)
  ['masters-row', 'Five masters, a long name'],
  ['parent-spreads', 'Frame tool under the pointer'],
  ['parent-spreads', 'New master'],
  ['parent-spreads', 'Item selected'],
  ['master-tag', 'Tag menu'],
  ['master-tag', 'A spread with no master'],
  ['master-tag', 'Another master, nothing changed'],
  ['master-items', 'A click says'],
  ['master-items', 'Item menu'],
  ['master-items', "Changed item's menu"],
  ['master-items', 'Hidden, with Undo'],
  ['master-items', 'Reset to master, with Undo'],
] as const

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
  // rd-settings T10: the screen and its four pages; the scenarios that set the frame's window (ST10–ST12); the
  // pages in the full view, where the window is the Settings page's box (its four forms, spec 4.1)
  { name: 'screen settings', path: 'screen/settings' },
  { name: 'feature site-settings', path: 'feature/site-settings' },
  {
    name: 'feature site-settings, Window 1024 (ST10)',
    path: 'feature/site-settings?scenario=Window%201024',
  },
  {
    name: 'feature site-settings, Window 900 (ST11)',
    path: 'feature/site-settings?scenario=Window%20900',
  },
  {
    name: 'feature site-settings, Window 480 (ST12)',
    path: 'feature/site-settings?scenario=Window%20480',
  },
  { name: 'feature settings-hosting', path: 'feature/settings-hosting' },
  {
    name: 'feature settings-hosting-setup',
    path: 'feature/settings-hosting-setup',
  },
  {
    name: 'feature settings-print-shops',
    path: 'feature/settings-print-shops',
  },
  { name: 'full view site-settings', path: 'full/site-settings' },
  {
    name: 'full view settings-hosting, Check failed',
    path: 'full/settings-hosting?scenario=Check%20failed',
  },
  {
    name: 'full view settings-hosting-setup',
    path: 'full/settings-hosting-setup',
  },
  {
    name: 'full view settings-print-shops',
    path: 'full/settings-print-shops',
  },
  // rd-shelf H11: the screen and its three pages, and the pages in the full view, where the site fills the window
  ...SHELF_PAGES.map(([slug, scenario]) => [
    { name: `feature ${slug}`, path: `feature/${slug}` },
    {
      name: `full view ${slug}, ${scenario}`,
      path: `full/${slug}?scenario=${encodeURIComponent(scenario)}`,
    },
  ]).flat(),
  { name: 'screen shelf', path: 'screen/shelf' },
  // rd-book B20: the screen and its eight pages, and the pages in the full view, where the editor fills the window
  { name: 'screen book', path: 'screen/book' },
  ...BOOK_PAGES.map((slug) => [
    { name: `feature ${slug}`, path: `feature/${slug}` },
    { name: `full view ${slug}`, path: `full/${slug}` },
  ]).flat(),
  ...BOOK_SCENARIOS.map(([slug, scenario]) => ({
    name: `full view ${slug}, ${scenario}`,
    path: `full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  })),
  // rd-cover C15: the screen and its three pages, and the pages in the full view, where the editor fills the window
  { name: 'screen cover', path: 'screen/cover' },
  ...COVER_PAGES.map((slug) => [
    { name: `feature ${slug}`, path: `feature/${slug}` },
    { name: `full view ${slug}`, path: `full/${slug}` },
  ]).flat(),
  ...COVER_SCENARIOS.map(([slug, scenario]) => ({
    name: `full view ${slug}, ${scenario}`,
    path: `full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  })),
  // rd-design D22: the screen and its eight pages, and the pages in the full view, where the editor fills the window
  { name: 'screen design', path: 'screen/design' },
  ...DESIGN_PAGES.map((slug) => [
    { name: `feature ${slug}`, path: `feature/${slug}` },
    { name: `full view ${slug}`, path: `full/${slug}` },
  ]).flat(),
  ...DESIGN_SCENARIOS.map(([slug, scenario]) => ({
    name: `full view ${slug}, ${scenario}`,
    path: `full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  })),
  // rd-masters M16: the screen and its four pages, and the pages in the full view, where the editor fills the window
  { name: 'screen masters', path: 'screen/masters' },
  ...MASTERS_PAGES.map((slug) => [
    { name: `feature ${slug}`, path: `feature/${slug}` },
    { name: `full view ${slug}`, path: `full/${slug}` },
  ]).flat(),
  ...MASTERS_SCENARIOS.map(([slug, scenario]) => ({
    name: `full view ${slug}, ${scenario}`,
    path: `full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  })),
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

// rd-shelf H11 (spec `rd-shelf` 7): the shelf's rows also at the two laptop windows the stage names, 1280 × 720 and
// 1024 × 768 (the table's walk keeps the height at 900).
test.describe('rd-shelf pages at 1280 × 720 and 1024 × 768', () => {
  const shelfRows = PAGES.filter(
    (r) =>
      r.path === 'screen/shelf' ||
      SHELF_PAGES.some(([slug]) => r.path.includes(slug)),
  )
  for (const row of shelfRows)
    test(`${row.name} fits 1280 × 720 and 1024 × 768`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.goto(`${NEXT}#/${row.path}`)
      await expect(page.locator('main[data-page]')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      for (const [width, height] of [
        [1280, 720],
        [1024, 768],
      ] as const) {
        await page.setViewportSize({ width, height })
        await page.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            ),
        )
        expect
          .soft(
            await misfits(page),
            `${row.name} at ${String(width)} × ${String(height)}`,
          )
          .toEqual([])
      }
    })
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
    ).toHaveAttribute('aria-valuetext', 'Page 59 of 110, 46 %')
    await expect(
      cards(page).nth(1).getByRole('progressbar', { name: 'Publish online' }),
    ).toHaveAttribute('aria-valuetext', 'Uploading changed files, 64 %')
    await expect(
      cards(page).nth(2).locator(':scope > .pk-btn'),
    ).toHaveAttribute('aria-disabled', 'true')
  })
})

// rd-settings T10: the scenarios of `site-settings` that set the frame's window (spec `rd-settings` 4.1 table and 5
// ST10–ST12; x and y in the scenario's window) and the section select at 719 (in the Settings page's box).
test.describe('rd-settings ST10–ST12 and the select at 719', () => {
  test.use({ reducedMotion: 'reduce' })

  const set = (page: Page) => page.locator('.pk-set')
  const col = (page: Page) => page.locator('.pk-set-col')
  const card = (page: Page) => page.locator('.pk-set-card')
  const title = (page: Page) => page.locator('#pk-set-title')
  const pick = (page: Page) => page.getByRole('button', { name: /Section/ })

  async function open(page: Page, path: string) {
    await page.goto(`${NEXT}#/full/${path}`)
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(set(page)).toBeVisible()
  }

  /** The box in the scenario's window (`.pk-set-win`, else the Settings page's box), each given value ≤ 0.5 px. */
  async function expectBox(
    page: Page,
    loc: Locator,
    want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  ) {
    const win = page.locator('.pk-set-win')
    const frame = (await win.count()) > 0 ? win : page.locator('.pk-set-host')
    const o = await frame.boundingBox()
    const b = await loc.boundingBox()
    if (o === null || b === null) throw new Error(`no box: ${loc.toString()}`)
    const got = { x: b.x - o.x, y: b.y - o.y, width: b.width, height: b.height }
    for (const [k, v] of Object.entries(want) as [keyof typeof got, number][])
      expect(
        Math.abs(got[k] - v),
        `${loc.toString()} ${k} = ${String(got[k])}, want ${String(v)}`,
      ).toBeLessThanOrEqual(0.5)
    return got
  }

  test.describe('in the full view at 1440 × 900', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('ST10 Window 1024: Print shops, fluid, the card takes what is left (344)', async ({
      page,
    }) => {
      await open(page, 'site-settings?scenario=Window%201024')
      await expect(page.locator('.pk-set-win')).toHaveAttribute(
        'data-window',
        '1024x768',
      )
      await expect(set(page)).toHaveAttribute('data-form', 'fluid')
      await expect(title(page)).toHaveText('Print shops')
      await expectBox(page, set(page), { x: 16, width: 1024 - 32 })
      await expectBox(page, col(page), { x: 204, y: 84, width: 420 })
      await expectBox(page, card(page), { x: 664, y: 132, width: 344 })
    })

    test('ST11 Window 900: the keys failed, the card under the column, 24 px', async ({
      page,
    }) => {
      await open(page, 'site-settings?scenario=Window%20900')
      await expect(page.locator('.pk-set-win')).toHaveAttribute(
        'data-window',
        '900x768',
      )
      await expect(set(page)).toHaveAttribute('data-form', 'under')
      await expect(title(page)).toHaveText('Hosting')
      const column = await expectBox(page, col(page), {
        x: 204,
        y: 84,
        width: 420,
      })
      const under = await expectBox(page, card(page), {
        x: 204,
        y: 616.83,
        width: 420,
        height: 470.31,
      })
      expect(
        Math.abs(under.y - (column.y + column.height) - 24),
      ).toBeLessThanOrEqual(0.5)
      // the card taller than the window: the page under the bar scrolls, the window does not widen
      const scroll = page.locator('.pk-set-scroll')
      const [seen, all] = await scroll.evaluate((el) => [
        el.clientHeight,
        el.scrollHeight,
      ])
      expect(all).toBeGreaterThan(seen)
      expect(await misfits(page)).toEqual([])
    })

    test('ST12 Window 480: Hosting in steps, one column at 16, 84, 420', async ({
      page,
    }) => {
      await open(page, 'site-settings?scenario=Window%20480')
      await expect(page.locator('.pk-set-win')).toHaveAttribute(
        'data-window',
        '480x800',
      )
      await expect(set(page)).toHaveAttribute('data-form', 'one')
      await expect(
        page.getByRole('navigation', { name: 'Settings' }),
      ).toHaveCount(0)
      await expectBox(page, col(page), { x: 16, y: 84, width: 420 })
      await expectBox(page, pick(page), {
        x: 16,
        y: 84,
        width: 240,
        height: 28,
      })
      await expectBox(page, title(page), { x: 16, y: 128 })
      await expect(page.locator('.pk-set-steps')).toBeVisible()
      await expect(card(page)).toHaveCount(0)
    })
  })

  test('the select at 719: Print shops, select 16, 84; title 128; the card 24 under the column', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: heightFor(720) })
    await open(page, 'settings-print-shops')
    await expect(set(page)).toHaveAttribute('data-form', 'under')
    await expect(pick(page)).toHaveCount(0)
    await page.setViewportSize({ width: 719, height: heightFor(719) })
    await expect(set(page)).toHaveAttribute('data-form', 'one')
    await expect(
      page.getByRole('navigation', { name: 'Settings' }),
    ).toHaveCount(0)
    await expectBox(page, pick(page), { x: 16, y: 84, width: 240, height: 28 })
    await expectBox(page, title(page), { x: 16, y: 128 })
    // the card under the column, 24 under its content. The spec's 472 was measured on the Studio's narrow mock-up,
    // whose list is one 54 px row shorter than PS01's as pinned at 1440 (`New print shop` at 430,
    // kit-next-settings-shops): here the column ends at 502, the card at 526
    const column = await expectBox(page, col(page), {
      x: 16,
      y: 84,
      width: 420,
    })
    const under = await expectBox(page, card(page), { x: 16, width: 420 })
    expect(
      Math.abs(under.y - (column.y + column.height) - 24),
    ).toBeLessThanOrEqual(0.5)
    expect(await misfits(page)).toEqual([])
  })
})

// rd-masters M16, MR12 (spec `rd-masters` 4.1, 6 M16): the Masters row 880 wide, in the full view where the editor
// fills the window: two masters a line, `New master` on the second, 175 further down; the row 385 tall. 385 is two
// lines of master cells (36 + 159 + 16 + 159 + 14 + the 1 px rule), so the row holds three masters, MR10's A, B, C:
// with two, `New master` (135) would be the second line alone and the row 361.
test('rd-masters MR12: at 880 two masters a line, New master on the second, row 385', async ({
  page,
}) => {
  await page.setViewportSize({ width: 880, height: heightFor(880) })
  await page.goto(
    `${NEXT}#/full/masters-row?scenario=${encodeURIComponent('Three masters, one in focus')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const cells = page.getByRole('group', { name: 'Masters' })
  const box = async (l: Locator) => {
    const b = await l.boundingBox()
    expect(b, 'in the page').not.toBeNull()
    return b ?? { x: 0, y: 0, width: 0, height: 0 }
  }
  const a = await box(cells.locator('[data-letter="A"]'))
  const b = await box(cells.locator('[data-letter="B"]'))
  const c = await box(cells.locator('[data-letter="C"]'))
  const add = await box(cells.getByRole('button', { name: 'New master' }))
  const row = await box(page.locator('.pk-mrow'))
  // A and B on the first line, side by side
  expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5)
  expect(b.x).toBeGreaterThan(a.x + a.width)
  // C starts the second line, a cell and the 16 px gap further down; New master beside it, last
  expect(Math.abs(c.x - a.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(c.y - a.y - 175)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(add.y - c.y)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(add.x - b.x)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(row.height - 385),
    `row ${JSON.stringify(row)}`,
  ).toBeLessThanOrEqual(0.5)
  expect(await misfits(page)).toEqual([])
})
