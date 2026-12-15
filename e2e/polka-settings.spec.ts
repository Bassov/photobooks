import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Settings in the new tree (Designer Spec rd-prod-w7 §5 P43a, Musts L1–L7, L9): the Library section on the
// session's library, compared with `/uikit/#/full/site-settings?scenario=<name>&still=1` (rects relative to the
// bar's corner within 0.5 px, type and words). Known differences: the library's own values (the folder's name
// line has no place, the count, the cache's size), and the list holds the built sections only (Library).
// L8 is dropped by D8 (no interface size). LS03 (the folder not found) has no seam outside the session's lane:
// `libraryModel.test.ts` covers it. Until P43c the "…" rows are off: Settings opens through its test API.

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

/** Rects relative to the bar's corner, type and words of Settings' parts. */
function measure(page: Page): Promise<Record<string, Part[]>> {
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
  }, PARTS)
}

/** The kit's scenario at the product's window size (`#/full` stands a bar above the page: the window grows). */
async function measureKit(page: Page, scenario: string) {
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
  const kit = await measure(page)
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
  ).toHaveText(['Library'])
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
