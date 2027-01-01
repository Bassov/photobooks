import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  freshDemo,
  rows,
  sortOut,
  walk,
  type Listed,
  type Place,
} from './fixtures/demoWalk'

// Every place of the new kit's `#/demo` at 1440 × 900, every control pressed (Owner review 2026-12-10, "The
// traps": dead controls are found before the Owner presses them at the talk). A control that changes nothing is a
// failure unless one of the three lists below names it: an open PR fixes it (`KNOWN_PENDING`), it is found and
// waits for its item (`FOUND`), or it is quiet at rest by design (`AT_REST`). A listed control that comes alive
// is noted (`stale`) so its row is dropped; the lists only shrink.

const part = (page: Page) => page.locator('.pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const over = (page: Page, id: string) =>
  part(page).locator(`.pk-design-over [data-frame="${id}"]`)

type Step = (page: Page) => Promise<void>
const at = (
  scenario: string,
  name = scenario,
  then?: Step,
  more: Partial<Place> = {},
): Place => ({
  name,
  ...more,
  open: async (page) => {
    await freshDemo(page, scenario)
    await then?.(page)
  },
})
const pick = (id: string) => async (page: Page) => {
  await over(page, id).click()
  await expect(over(page, id)).toHaveAttribute('data-selected', '')
}
/** A text frame the spec makes on pages 7–8 (they have none in the Thailand book): the Text tool's click at page 7's
 *  margin box corner (60 × 14 mm, Body), a word typed, Esc: `text-1`, selected, the caret out. */
const addText = async (page: Page) => {
  const m = await part(page).locator('.pk-grid-margin').first().boundingBox()
  expect(m).not.toBeNull()
  await page.locator('body').press('t')
  await page.mouse.click((m?.x ?? 0) + 4, (m?.y ?? 0) + 4)
  await page.keyboard.type('Thailand')
  await page.keyboard.press('Escape')
  await expect(over(page, 'text-1')).toHaveAttribute('data-selected', '')
}
const siteReady = async (page: Page) => {
  await expect(part(page).locator('.pk-site .ps-app')).toHaveClass(
    /\bis-ready\b/,
  )
}
const settingsPage = (name: string) =>
  at('Settings', `Settings › ${name}`, async (page) => {
    await part(page).getByRole('link', { name, exact: true }).click()
  })

const DESIGN = 'Design, nothing selected'
const PHOTO = 'Design, a photo frame selected'
const TEXT = 'Design, a text frame selected'
const MASTER = 'A master being edited'

const PLACES: Place[] = [
  at('First run'),
  at('Books'),
  at('Books', 'New book', async (page) => {
    await part(page).getByRole('button', { name: 'New book…' }).click()
  }),
  at('Whole book'),
  at('Spread'),
  at(
    'Spread',
    'Spread, a photo’s bar',
    async (page) => {
      await part(page).locator('.pk-spread img').first().dblclick()
      await expect(
        part(page).getByRole('toolbar', { name: 'Photo' }),
      ).toBeVisible()
    },
    { scope: '.pk-pbar' },
  ),
  // the sheet `All layouts` opens: a press that changes the page reopens the place, so its controls are a place
  at(
    'Spread',
    'Spread, the Layouts sheet',
    async (page) => {
      await part(page)
        .locator('.pk-spreadbar')
        .getByRole('button', { name: 'All layouts', exact: true })
        .click()
      await expect(part(page).locator('.pk-lsheet')).toBeVisible()
    },
    { scope: '.pk-lsheet' },
  ),
  at('Design', DESIGN),
  at('Design', PHOTO, pick('hero')),
  at(
    'Design',
    'Design, a photo frame’s Adjust',
    async (page) => {
      await pick('hero')(page)
      await part(page)
        .getByRole('button', { name: /^Adjust/ })
        .click()
    },
    { scope: '.pk-insp-fold-b' },
  ),
  // R2: the Thailand pages 7–8 have no text frame (Spec rd-demo-book §4); the two text places make one first
  at('Design', TEXT, addText),
  at('Design', 'Design, the hero frame’s menu', undefined, {
    menu: async (page) => {
      await over(page, 'hero').click({ button: 'right' })
    },
  }),
  at('Design', 'Design, the text frame’s menu', addText, {
    menu: async (page) => {
      await over(page, 'text-1').click({ button: 'right' })
    },
  }),
  at('Masters'),
  at('Masters', MASTER, async (page) => {
    await part(page).locator('.pk-mcell[data-letter="A"]').dblclick()
    await expect(part(page).locator('.pk-master-edit')).toBeVisible()
  }),
  at('Cover'),
  at('Cover', 'Endpaper', async (page) => {
    await part(page)
      .getByRole('toolbar', { name: 'Cover', exact: true })
      .getByRole('button', { name: 'Next spread' })
      .click()
    await expect(
      part(page).getByRole('toolbar', { name: 'Endpaper', exact: true }),
    ).toBeVisible()
  }),
  at('Finish'),
  at('Finish', 'Finish, Options open', async (page) => {
    await page
      .getByRole('dialog', { name: 'Finish' })
      .getByRole('button', { name: /^Options/ })
      .click()
  }),
  at('Settings'),
  settingsPage('Hosting'),
  settingsPage('Print shops'),
  settingsPage('Site'),
  at('Published site', 'Published site, the shelf', siteReady, {
    keep: '.pk-demo-cmd',
  }),
  at(
    'Published site',
    'Published site, the reader',
    async (page) => {
      await siteReady(page)
      await part(page).locator('.ps-open').click()
      await expect(part(page).locator('.ps-reader-front')).toHaveClass(
        /\bis-on\b/,
      )
    },
    // the shelf stays under the reader: only the reader and the way back are walked. The strip has a tab per
    // spread (62 in the Thailand book, one click handler): each press turns the page (past the middle the strip
    // glides too) and the place opens again after it, ~3.5 s a tab, ~210 s a walk at rest and over 240 s on a busy
    // CI runner. A spread tab and `End` are pressed once each.
    {
      keep: '.pk-demo-cmd',
      scope: '.ps-reader-front, header.pk-demo-strip',
      once: '.ps-rd-strip [role=tab]',
    },
  ),
  at('Whole book', 'Preview', async (page) => {
    await bar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    await expect(page.getByRole('dialog', { name: 'Preview' })).toBeVisible()
  }),
]

const SIZE = '28 × 21 cm110 pages'
const FOLDER = [
  'Thailand 2026 › Check for new photos',
  'Thailand 2026 › Change photo folder…',
]
const ZOOM_FIT = 'Zoom, 86 % › Fit spreadCtrl 0'

/** Dead on main, fixed by an open PR: drop the rows when it merges. */
const KNOWN_PENDING: Listed[] = [
  ...rows(['Spread'], ['Previous spread', 'Next spread'], { pr: 1007 }),
  ...rows(
    [DESIGN, PHOTO, TEXT, 'Masters', MASTER],
    ['Preview', 'Finish', 'More › Settings'],
    { pr: 1007 },
  ),
  ...rows(['Masters'], ['Books'], { pr: 1007 }),
  ...rows([MASTER], ['Arrange'], { pr: 1013 }),
  ...rows(['Cover', 'Endpaper'], ['Preview', 'Finish'], { pr: 1013 }),
  ...rows(
    [
      'Whole book',
      'Spread',
      'New book',
      DESIGN,
      PHOTO,
      TEXT,
      'Masters',
      MASTER,
      'Cover',
      'Endpaper',
    ],
    [SIZE],
    {
      pr: 1014,
    },
  ),
  ...rows([PHOTO, TEXT], ['None Style › Save as a style…'], { pr: 1015 }),
]

/** Found by this walk on 2026-12-10 with no open PR: the backlog (the PR that added this spec lists file:line and
 *  the expected behaviour of each). Some change only their own widget (a switch, a slider, a swatch). */
const FOUND: Listed[] = [
  ...rows(['First run', 'Books'], ['More › Shortcuts?']),
  ...rows(['Whole book', 'Spread', 'New book'], ['Fill empty frames']),
  ...rows(['Whole book', 'Spread', 'New book', 'Cover', 'Endpaper'], FOLDER),
  ...rows(['Spread'], ['All layouts', 'Three and one', 'Four on a line']),
  ...rows([DESIGN], ['Edit master']),
  ...rows(
    [DESIGN],
    ['Cream', 'Light grey', 'Grey', 'Charcoal', 'Black'].map(
      (c) => `Background ${c}`,
    ),
  ),
  ...rows(
    [PHOTO],
    [
      'Straighten',
      'Rotate left',
      'Rotate right',
      'Flip horizontal',
      'Flip vertical',
    ],
  ),
  ...rows(['Cover', 'Endpaper'], ['Design']),
  ...rows([MASTER], ['Rulers', 'Same on all sides', 'Change in Book settings']),
]

/** Quiet by design: the press is right to change nothing on this screen at rest. */
const AT_REST: Listed[] = [
  ...rows([DESIGN, PHOTO, TEXT, MASTER], ['Snap'], {
    why: 'snapping shows only while a frame is dragged',
  }),
  ...rows([DESIGN, PHOTO, TEXT, MASTER], [ZOOM_FIT], {
    why: 'the spread is fitted already',
  }),
  ...rows(['Spread, the Layouts sheet'], ['Margin', 'Gap'], {
    why: 'they set the grid `Contact sheet` lays out next',
  }),
  ...rows(['Design, a photo frame’s Adjust'], ['Reset adjustments'], {
    why: 'the three are at 0',
  }),
  ...rows(['Endpaper'], ['Front endpaper, plain'], {
    why: 'a plain endpaper has no photo to select',
  }),
  ...rows(['Endpaper'], ['Same on back endpaper'], {
    why: 'the back follows a front photo; this one is plain',
  }),
  ...rows(
    ['Masters'],
    [
      'Master of pages 1–2: B Chapter opener › B Chapter opener',
      'Master of pages 3–4: A Default › A Default',
      'Master of pages 109–110: none › None',
    ],
    { why: 'the spread’s own master' },
  ),
]

const LISTED = [...KNOWN_PENDING, ...FOUND, ...AT_REST]

test.use({ viewport: { width: 1440, height: 900 } })
test.describe.configure({ mode: 'parallel' })

test.describe('#/demo: every control of every place does something', () => {
  for (const place of PLACES) {
    test(place.name, async ({ page }) => {
      test.setTimeout(240_000)
      const done = await walk(place, page)
      const { unlisted, stale, pending } = sortOut(place.name, done, LISTED)
      const notes = test.info().annotations
      notes.push({ type: 'pressed', description: String(done.length) })
      notes.push(
        ...pending.map((description) => ({ type: 'fixme', description })),
      )
      notes.push(
        ...stale.map((description) => ({ type: 'stale', description })),
      )
      expect(done.length).toBeGreaterThan(0)
      expect(
        unlisted,
        `controls in ${place.name} that change nothing or break the place`,
      ).toEqual([])
    })
  }
})
