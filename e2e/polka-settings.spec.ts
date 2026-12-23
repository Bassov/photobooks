import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { OPFS_MID_WRITE, readOpfsText } from './fixtures/opfsText'
import { pixelsAt } from './fixtures/paintProbe'
import {
  expectPolkaSurface,
  polkaBookReady,
  polkaUrl,
} from './fixtures/polkaHost'
import { polkaExportToDone, useOpfsFolder } from './fixtures/siteExport'

// Settings in the new tree (Designer Spec rd-prod-w7 §5 P43a, Musts L1–L7, L9): the Library section on the
// session's library, compared with `/uikit/#/full/site-settings?scenario=<name>&still=1` (rects relative to the
// bar's corner within 0.5 px, type and words). Known differences: the library's own values (the folder's name
// line has no place, the count, the cache's size), and the list holds the built sections only (Library, Print shops, Site).
// L8 is dropped by D8 (no interface size). LS03 (the folder not found) has no seam outside the session's lane:
// `libraryModel.test.ts` covers it. Until P43c the "…" rows are off: Settings opens through its test API.
// P43b, Musts I1–I6: the Site section on the library's site settings (LS06–LS08, the limits).

declare global {
  interface Window {
    __pickerCalls?: number
    __releaseReads?: (() => void) | undefined
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const BOOKS = ['Ruby', 'October', 'The garden year'] as const

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double: each call takes the next OPFS folder by name. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = given[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** `?ui=polka`, the library folder `Polka` chosen with three books; `stay`: in the last one made (the editor),
 *  else back on Start. */
async function libraryWith(page: Page, stay: 'editor' | 'start') {
  await stubPicker(page, ['Polka', 'Albums'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(
    async ({ titles, leave }) => {
      const api = window.__photobooksProject
      if (!api) throw new Error('no test api')
      for (const title of titles) {
        const made = await api.createBookInLibrary(title)
        if (!made.ok) throw new Error(made.code)
      }
      if (leave) await api.leaveEditorForLibrary()
    },
    { titles: BOOKS, leave: stay === 'start' },
  )
  if (stay === 'start') {
    await expect(
      page.getByRole('heading', { name: 'Your books' }),
    ).toBeVisible()
  } else {
    await expect(page.locator('header.pk-topbar')).toBeVisible()
  }
}

const settings = (page: Page) => page.locator('.po-settings')

/** Opens Settings through its test API. */
async function openSettings(page: Page, back: 'book' | 'books') {
  await page.evaluate((to) => {
    window.__polkaSettings?.open(undefined, to)
  }, back)
  await expect(settings(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

type Part = Record<string, number | string>

const PARTS = {
  bar: '.pk-set-bar',
  back: '.pk-set-bar .pk-back',
  barTitle: '.pk-set-bar-title',
  page: '.pk-set',
  nav: '.pk-set-nav',
  navNow: '.pk-set-nav-row[aria-current="page"]',
  pick: '.pk-set-pick',
  col: '.pk-set-col',
  title: '.pk-set-title',
  lead: '.pk-set-lead',
  folder: '.pk-set-folder-row',
  folderWord: '.pk-set-folder-word',
  change: '.pk-set-folder-row button',
  facts: '.pk-set-fact',
  labels: '.pk-set-fact dt',
  values: '.pk-set-value',
  said: '.pk-set-said',
  lines: '.pk-set-fact-line',
  cmds: '.pk-set-cmds button',
}

/** Site's column (LS06–LS08). */
const SITE_PARTS = {
  navNow: '.pk-set-nav-row[aria-current="page"]',
  col: '.pk-set-col',
  title: '.pk-set-title',
  lead: '.pk-set-lead',
  rows: '.pk-set-row',
  fields: '.pk-set-row input, .pk-set-row textarea',
  hints: '.pk-set-hint-words',
  count: '.pk-set-count',
}

/** Rects relative to the bar's corner, type and words of Settings' parts. */
function measure(
  page: Page,
  parts: Record<string, string> = PARTS,
): Promise<Record<string, Part[]>> {
  return page.evaluate((parts) => {
    const bar = document.querySelector('.pk-set-bar')
    if (!bar) throw new Error('no .pk-set-bar')
    const o = bar.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return Object.fromEntries(
      Object.entries(parts).map(([name, sel]) => [
        name,
        [...document.querySelectorAll<HTMLElement>(sel)].map((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            x: round(r.x - o.x),
            y: round(r.y - o.y),
            w: round(r.width),
            h: round(r.height),
            font: cs.fontFamily,
            size: cs.fontSize,
            weight: cs.fontWeight,
            lh: cs.lineHeight,
            color: cs.color,
            form: el.dataset.form ?? '',
            text: el.textContent.replace(/\s+/g, ' ').trim(),
          }
        }),
      ]),
    )
  }, parts)
}

/** The kit's scenario at the product's window size (`#/full` stands a bar above the page: the window grows). */
async function measureKit(
  page: Page,
  scenario: string,
  parts: Record<string, string> = PARTS,
) {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await page.goto(
    `/uikit/#/full/site-settings?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  const host = page.locator('.pk-set-host')
  await expect(host).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const framed = await page.locator('.pk-set-win').count()
  if (framed === 0) {
    const top = await host.evaluate((el) => el.getBoundingClientRect().y)
    await page.setViewportSize({
      width: size.width,
      height: size.height + top,
    })
  }
  const kit = await measure(page, parts)
  await page.setViewportSize(size)
  return kit
}

/** The library's own: its values, its name line (no place), the list's other rows. */
const OWN: Partial<Record<string, readonly string[]>> = {
  nav: ['h', 'text'],
  page: ['text'],
  col: ['text'],
  values: ['text', 'w'],
  facts: ['text'],
  folder: ['text'],
  folderWord: ['y', 'h', 'w', 'text'],
}

/** Every number within 0.5 px, every word the same; `skip` adds a case's own differences. */
function expectParity(
  product: Record<string, Part[]>,
  kit: Record<string, Part[]>,
  skip: Partial<Record<string, readonly string[]>> = {},
) {
  for (const [name, kitParts] of Object.entries(kit)) {
    if (skip[name]?.includes('*')) continue
    const ours = product[name] ?? []
    expect(ours.length, `${name} count`).toBe(kitParts.length)
    kitParts.forEach((k, i) => {
      for (const [key, want] of Object.entries(k)) {
        if (OWN[name]?.includes(key) || skip[name]?.includes(key)) continue
        const got = ours[i]?.[key]
        if (typeof want === 'number') {
          expect(
            Math.abs((got as number) - want),
            `${name}[${String(i)}].${key}: ${String(got)} vs ${String(want)}`,
          ).toBeLessThanOrEqual(0.5)
        } else {
          expect(got, `${name}[${String(i)}].${key}`).toBe(want)
        }
      }
    })
  }
}

/** The centre of a part, in the window. */
async function centreOf(part: Locator): Promise<[number, number]> {
  const box = await part.boundingBox()
  if (box === null) throw new Error('not drawn')
  return [box.x + box.width / 2, box.y + box.height / 2]
}

const values = (page: Page) => settings(page).locator('.pk-set-value')
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const more = (page: Page) =>
  page.locator('.po-settings-under header button[aria-label="More"]')

test('L1 LS01: bar, list, title, lead and the four rows equal the kit; the library’s values', async ({
  page,
}) => {
  await libraryWith(page, 'editor')
  await openSettings(page, 'book')
  await expect(values(page).first()).toHaveText('3')
  await expect(values(page).nth(1)).toContainText(
    'Allowed, to read and to write',
  )
  await expect(values(page).nth(2)).toHaveText(/^\d+(\.\d)? (KB|MB|GB)$/)
  await expect(settings(page).locator('.pk-set-folder-word')).toHaveText(
    'Polka',
  )
  await expect(settings(page).locator('.pk-set-folder-place')).toHaveCount(0)
  // the list holds the built sections only
  await expect(
    settings(page)
      .getByRole('navigation', { name: 'Settings' })
      .getByRole('link'),
  ).toHaveText(['Library', 'Hosting', 'Print shops', 'Site'])
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Library'))
})

test('L2 LS04: the count and the cache held: the kit’s marks, then the values with no shift of the rows', async ({
  page,
}) => {
  await libraryWith(page, 'editor')
  await page.evaluate(() => {
    window.__releaseReads = window.__polkaSettings?.holdReads()
  })
  await openSettings(page, 'book')
  const pending = settings(page).locator('.pk-set-value[aria-busy="true"]')
  await expect(pending).toHaveCount(2)
  const held = await measure(page)
  await page.evaluate(() => {
    window.__releaseReads?.()
  })
  await expect(pending).toHaveCount(0)
  await expect(values(page).first()).toHaveText('3')
  const read = await measure(page)
  // no row moves: a value that arrives may grow its own row below its top, never shift one
  for (const name of ['facts', 'labels', 'folder', 'title'] as const) {
    expectParity(read, { [name]: held[name] ?? [] }, { facts: ['text', 'h'] })
  }
  expectParity(held, await measureKit(page, 'Library, being read'))
})

test('L3 LS02: Chrome asks again equals the kit; Allow access turns the row fine', async ({
  page,
}) => {
  await libraryWith(page, 'editor')
  await openSettings(page, 'book')
  await page.evaluate(() => {
    window.__photobooksProject?.setAccessPhaseForTests('permission-required')
  })
  const allow = settings(page).getByRole('button', { name: 'Allow access' })
  await expect(allow).toBeVisible()
  await expect(values(page).first()).toHaveText('Not counted')
  const product = await measure(page)

  await allow.click()
  await expect(allow).toHaveCount(0)
  await expect(values(page).nth(1)).toContainText(
    'Allowed, to read and to write',
  )
  await expect(values(page).first()).toHaveText('3')

  expectParity(product, await measureKit(page, 'Library, Chrome asks again'))
})

test('L4 LS05: Change folder asks, another library comes with the toast; Switch back brings the first', async ({
  page,
}) => {
  await libraryWith(page, 'start')
  await openSettings(page, 'books')
  const change = settings(page).getByRole('button', { name: 'Change folder…' })
  await change.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    'Your 3 books stay in Polka, and nothing is moved or deleted.',
  )
  await dialog.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(change).toBeFocused()

  await expect(settings(page).locator('.pk-set-folder-word')).toHaveText(
    'Albums',
  )
  await expect(values(page).first()).toHaveText('0')
  const toast = toasts(page)
  await expect(toast).toContainText('Books are now kept in Albums')
  await expect(settings(page)).toBeVisible()

  await toast.getByRole('button', { name: 'Switch back' }).click()
  await expect(settings(page).locator('.pk-set-folder-word')).toHaveText(
    'Polka',
  )
  await expect(values(page).first()).toHaveText('3')
})

test('L5 Back and Esc close; the screen under is as left; the focus is on its "…"', async ({
  page,
}) => {
  await libraryWith(page, 'editor')
  // the editor's bar is the same element after Settings (still mounted)
  await page.locator('header.pk-topbar').evaluate((el) => {
    el.dataset.left = 'yes'
  })
  await openSettings(page, 'book')
  await expect(settings(page).locator('.pk-set-bar .pk-back')).toHaveText(
    'Back to the book',
  )
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await expect(page.locator('header.pk-topbar[data-left="yes"]')).toBeVisible()
  await expect(more(page)).toBeFocused()

  await openSettings(page, 'book')
  await page.keyboard.press('Escape')
  await expect(settings(page)).toHaveCount(0)
  await expect(page.locator('header.pk-topbar[data-left="yes"]')).toBeVisible()
  await expect(more(page)).toBeFocused()
})

test('L5 LS09: from Start Back reads Books and equals the kit; Start’s scroll is as left', async ({
  page,
}) => {
  // one tile a row: Start's list scrolls
  await page.setViewportSize({ width: 400, height: 420 })
  await libraryWith(page, 'start')
  const scroller = page.locator('.po-books-scroll')
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollHeight - el.clientHeight), {
      message: 'Start scrolls at this size',
    })
    .toBeGreaterThan(40)
  await scroller.evaluate((el) => {
    el.scrollTop = 40
  })
  const left = await scroller.evaluate((el) => el.scrollTop)
  expect(left).toBe(40)

  await openSettings(page, 'books')
  const product = await measure(page)
  await page.keyboard.press('Escape')
  await expect(settings(page)).toHaveCount(0)
  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(left)
  await expect(more(page)).toBeFocused()

  expectParity(
    { bar: product.bar ?? [], back: product.back ?? [] },
    await measureKit(page, 'From Start'),
    Object.fromEntries(
      Object.keys(PARTS)
        .filter((name) => name !== 'bar' && name !== 'back')
        .map((name) => [name, ['*']]),
    ),
  )
})

test('L6 with Settings open nothing of the screen under takes Tab or a pointer', async ({
  page,
}) => {
  await libraryWith(page, 'start')
  const box = await centreOf(more(page))
  await openSettings(page, 'books')
  await expect(page.locator('.po-settings-under')).toHaveAttribute('inert')
  await expect(page.locator('.po-settings-under')).toHaveCSS(
    'visibility',
    'hidden',
  )
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab')
    const inside = await page.evaluate(
      () =>
        document.activeElement === document.body ||
        document.activeElement?.closest('.po-settings') !== null,
    )
    expect(inside, `Tab ${String(i + 1)}`).toBe(true)
  }
  const [cx, cy] = box
  const top = await page.evaluate(
    ({ x, y }) =>
      document
        .elementsFromPoint(x, y)
        .map((el) => el.closest('.po-settings') !== null)[0],
    { x: cx, y: cy },
  )
  expect(top, 'Settings is on top under the "…"').toBe(true)
  await page.mouse.click(cx, cy)
  await expect(page.locator('.pk-menu-pop')).toHaveCount(0)
})

for (const [scenario, width, height] of [
  ['Window 1024', 1024, 768],
  ['Window 900', 900, 768],
  ['Window 480', 480, 800],
] as const) {
  test(`L7 ${scenario}: the kit's form, no sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await libraryWith(page, 'editor')
    await openSettings(page, 'book')
    const product = await measure(page)
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
            document.documentElement.clientWidth &&
          (document.querySelector('.pk-set-scroll')?.scrollWidth ?? 0) <=
            (document.querySelector('.pk-set-scroll')?.clientWidth ?? 0),
      ),
    ).toBe(true)
    // the page's frame: the kit's scenario shows another section
    const kit = await measureKit(page, scenario)
    const frame = ['bar', 'back', 'barTitle', 'page', 'nav', 'pick', 'title']
    expectParity(
      Object.fromEntries(frame.map((name) => [name, product[name] ?? []])),
      Object.fromEntries(frame.map((name) => [name, kit[name] ?? []])),
      {
        nav: ['h', 'text'],
        pick: ['text'],
        title: ['text', 'h'],
        page: ['h', 'text'],
      },
    )
  })
}

test('L9 no Interface anywhere; nothing of the old Settings in the new tree', async ({
  page,
}) => {
  await libraryWith(page, 'editor')
  await openSettings(page, 'book')
  await expect(page.getByText('Interface')).toHaveCount(0)
  await expect(
    page.locator(
      '[data-testid^="settings-"], [data-testid^="editor-settings"], .settings-screen',
    ),
  ).toHaveCount(0)
})

// ── P43b: Site ──────────────────────────────────────────────────────────────

const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
/** The kit's `Site` scenario's values (`uikit/src/settings/demo/words.ts` `SITE_VALUES`). */
const KIT_SITE = {
  title: 'Books by Nora Vale',
  author: 'Nora Vale',
  intro: 'Trips, a dog and the odd city, printed so they get looked at.',
}

const field = (page: Page, name: string) =>
  settings(page).getByRole('textbox', { name })
const count = (page: Page) => settings(page).locator('.pk-set-count')

/** The OPFS test library's book in the editor, Settings open on Site. */
async function openSite(page: Page) {
  await page.goto('/?ui=polka&testLibrary=1')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await openSettings(page, 'book')
  await settings(page)
    .getByRole('navigation', { name: 'Settings' })
    .getByRole('link', { name: 'Site' })
    .click()
  await expect(field(page, 'Site title')).toBeVisible()
  // the pointer leaves the list: the picked row is drawn at rest, as the kit's still
  await page.mouse.move(1, 899)
  await expect(
    settings(page).locator('.pk-set-nav-row[aria-current="page"]'),
  ).toHaveCSS('color', INK)
}

/** `library.json` `site` of the OPFS test library (`OPFS_MID_WRITE` mid-save). */
async function storedSite(page: Page): Promise<unknown> {
  const text = await readOpfsText(page, [
    'photobooks-e2e-library',
    'library.json',
  ])
  if (text === OPFS_MID_WRITE) return OPFS_MID_WRITE
  try {
    return (JSON.parse(text) as { site?: unknown }).site ?? null
  } catch {
    // a file still being written reads empty or cut: poll again
    return OPFS_MID_WRITE
  }
}

const typeStyle = (loc: Locator) =>
  loc.evaluate((el) => {
    const cs = getComputedStyle(el)
    return { color: cs.color, weight: cs.fontWeight }
  })

test('I1 LS06: the Site column’s rects and type equal the kit’s', async ({
  page,
}) => {
  await openSite(page)
  for (const [name, value] of [
    ['Site title', KIT_SITE.title],
    ['Author', KIT_SITE.author],
    ['Intro', KIT_SITE.intro],
  ] as const) {
    await field(page, name).fill(value)
    await field(page, name).press('Enter')
  }
  await field(page, 'Intro').blur()
  await expect
    .poll(() => storedSite(page))
    .toEqual({
      title: KIT_SITE.title,
      author: KIT_SITE.author,
      intro: KIT_SITE.intro,
    })
  const product = await measure(page, SITE_PARTS)
  expect(product.rows).toHaveLength(3)
  expectParity(product, await measureKit(page, 'Site', SITE_PARTS), {
    // the list holds the built sections only: Site is its third row, the kit's fourth
    navNow: ['y', 'h'],
  })
})

test('I2 LS06: kept on Tab and Enter, trimmed and collapsed, through a reload; Esc puts back and keeps focus', async ({
  page,
}) => {
  await openSite(page)
  const title = field(page, 'Site title')
  await title.fill('  Alps   and Sea ')
  await title.press('Tab')
  await expect(field(page, 'Author')).toBeFocused()
  await expect(title).toHaveValue('Alps and Sea')
  await field(page, 'Author').fill('Ann Lee')
  await field(page, 'Author').press('Enter')
  await expect
    .poll(() => storedSite(page))
    .toEqual({ title: 'Alps and Sea', author: 'Ann Lee' })

  await page.reload()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await openSettings(page, 'book')
  await settings(page)
    .getByRole('navigation', { name: 'Settings' })
    .getByRole('link', { name: 'Site' })
    .click()
  await expect(field(page, 'Site title')).toHaveValue('Alps and Sea')
  await expect(field(page, 'Author')).toHaveValue('Ann Lee')

  const author = field(page, 'Author')
  await author.fill('Not this one')
  await author.press('Escape')
  await expect(author).toHaveValue('Ann Lee')
  await expect(author).toBeFocused()
  await expect(settings(page)).toBeVisible()
  await expect
    .poll(() => storedSite(page))
    .toEqual({ title: 'Alps and Sea', author: 'Ann Lee' })
})

test('I3 LS07: empty fields show the fallbacks and equal the kit; the author changes the Intro’s at once', async ({
  page,
}) => {
  await openSite(page)
  await expect(field(page, 'Site title')).toHaveAttribute(
    'placeholder',
    'Polka',
  )
  await expect(field(page, 'Author')).toHaveAttribute(
    'placeholder',
    'Your name',
  )
  await expect(field(page, 'Intro')).toHaveAttribute(
    'placeholder',
    'A line or two about your books',
  )
  await expect(count(page)).toHaveText('0 / 160')
  const product = await measure(page, SITE_PARTS)
  expectParity(product, await measureKit(page, 'Site, no values', SITE_PARTS), {
    // the list holds the built sections only: Site is its third row, the kit's fourth
    navNow: ['y', 'h'],
  })

  await openSite(page)
  await field(page, 'Author').fill('Ann')
  await field(page, 'Author').press('Tab')
  await expect(field(page, 'Intro')).toHaveAttribute(
    'placeholder',
    'Books by Ann.',
  )
})

test('I4 LS08: the count’s words and weight at 149, 150 and 160; a pasted line break is a space; 80 in a title', async ({
  page,
}) => {
  await openSite(page)
  const intro = field(page, 'Intro')
  const left = settings(page).locator('.pk-set-rows [role=status]')
  await intro.fill('x'.repeat(149))
  await expect(count(page)).toHaveText('149 / 160')
  expect(await typeStyle(count(page))).toEqual({ color: INK_2, weight: '400' })
  await expect(left).toHaveText('')

  await page.keyboard.press('End')
  await page.keyboard.type('y')
  await expect(count(page)).toHaveText('150 / 160')
  await expect
    .poll(() => typeStyle(count(page)))
    .toEqual({ color: INK, weight: '600' })
  await expect(left).toHaveText('10 characters left')

  await page.keyboard.type('z'.repeat(12))
  await expect(count(page)).toHaveText('160 / 160')
  expect(await typeStyle(count(page))).toEqual({ color: INK, weight: '600' })
  await expect(intro).toHaveValue(`${'x'.repeat(149)}y${'z'.repeat(10)}`)
  // Enter keeps and adds nothing
  await intro.press('Enter')
  await expect(intro).toHaveValue(`${'x'.repeat(149)}y${'z'.repeat(10)}`)
  await expect
    .poll(() => storedSite(page))
    .toEqual({ intro: `${'x'.repeat(149)}y${'z'.repeat(10)}` })

  await intro.fill('')
  await page.keyboard.insertText('One line\nand another\r\nand a third')
  await expect(intro).toHaveValue('One line and another and a third')

  const title = field(page, 'Site title')
  await title.click()
  await page.keyboard.type('t'.repeat(81))
  await expect(title).toHaveValue('t'.repeat(80))
})

test('I5 a Cyrillic author is kept and drawn in the chrome face with the system fallback (D9)', async ({
  page,
}) => {
  await openSite(page)
  const author = field(page, 'Author')
  await author.fill('Анна Ли')
  await author.press('Tab')
  await expect.poll(() => storedSite(page)).toEqual({ author: 'Анна Ли' })
  await expect(author).toHaveValue('Анна Ли')
  await expect(field(page, 'Intro')).toHaveAttribute(
    'placeholder',
    'Books by Анна Ли.',
  )
  const face = await author.evaluate((el) => getComputedStyle(el).fontFamily)
  expect(face).not.toMatch(/Newsreader/)
  expect(face).toMatch(/sans-serif|system-ui/)
  // drawn: the line holds ink, not an empty field
  const height = await author.evaluate(
    (el) => el.getBoundingClientRect().height,
  )
  const line = Array.from({ length: 60 }, (_, i) => ({
    x: 12 + i,
    y: height / 2,
  }))
  const inked = (await pixelsAt(author, line)).filter(
    ([r = 255, g = 255, b = 255]) => r + g + b < 3 * 128,
  )
  expect(inked.length).toBeGreaterThan(3)

  const kit = await measureKit(page, 'Site', { fields: SITE_PARTS.fields })
  expect(face).toBe(kit.fields?.[1]?.font)
})

test('I6 the exported site takes the new title, author and lead', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const site = {
    title: 'Alps and Sea',
    author: 'Ann Lee',
    intro: 'Books from the mountains and the coast.',
  }
  await openSite(page)
  await field(page, 'Site title').fill(` ${site.title}  `)
  await field(page, 'Site title').press('Enter')
  await field(page, 'Author').fill(site.author)
  await field(page, 'Author').press('Tab')
  await field(page, 'Intro').fill(site.intro)
  await field(page, 'Intro').blur()
  await expect.poll(() => storedSite(page)).toEqual(site)

  // the same library reloaded, saved from Finish › Save website
  await page.goto(polkaUrl('&testLibrary=1'))
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
  await useOpfsFolder(page, 'polka-site-export')
  await polkaExportToDone(page, true)
  const html = await readOpfsText(page, [
    'polka-site-export',
    'dist',
    'index.html',
  ])
  expect(html).toContain(`<title>${site.title}</title>`)
  expect(html).toContain(site.author)
  expect(html).toContain(site.intro)
})
