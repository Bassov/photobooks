import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Print shops in the new tree (Designer Spec rd-prod-w7 §6 P44a, P44b; Musts S1–S9, S11, PS08 and PS09): the
// section on the library's print profiles, compared with `/uikit/#/full/settings-print-shops?scenario=<name>&still=1`
// (rects relative to the bar's corner within 0.5 px, type and words). Known differences: the product brings one
// built-in shop for the kit's two (the kit's second row is taken out and what stands under it in the column moves up
// a row), the shops' own numbers, and the list of sections holds the built ones only. S10 waits on P37c
// (polka-book-settings-print); S12 is dropped by D8 (no interface size).

declare global {
  interface Window {
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

/** `?ui=polka` on Start with the library folder `Polka` (OPFS) chosen and one book made. */
async function library(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle('Polka', { create: true })
      },
    })
  })
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const made = await api.createBookInLibrary('Ruby')
    if (!made.ok) throw new Error(made.code)
    await api.leaveEditorForLibrary()
  })
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
}

const settings = (page: Page) => page.locator('.po-settings')

/** Opens Settings on Print shops through its test API. */
async function openShops(page: Page) {
  await page.evaluate(() => {
    window.__polkaSettings?.open('Print shops', 'books')
  })
  await expect(settings(page)).toBeVisible()
  await expect(settings(page).locator('.pk-set-title')).toHaveText(
    'Print shops',
  )
  await page.evaluate(() => document.fonts.ready)
}

type Part = Record<string, number | string>
type Parts = Record<string, Part[]>

const PARTS = {
  page: '.pk-set',
  col: '.pk-set-col',
  title: '.pk-set-title',
  lead: '.pk-set-lead',
  pick: '.pk-set-pick',
  forNew: '.pk-shops > .pk-set-row',
  heads: '.pk-shops-head',
  lists: '.pk-shops-list',
  rows: '.pk-shops-list .pk-li',
  names: '.pk-shops-list .pk-li-name',
  facts: '.pk-shops-list .pk-li-facts',
  ends: '.pk-shops-list .pk-li-end',
  none: '.pk-shops-none > p',
  create: '.pk-shops > button',
  card: '.pk-set-card',
  cardHead: '.pk-shop-head',
  cardName: '.pk-shop-name',
  groups: '.pk-shop-group',
  groupHeads: '.pk-shop-group-head',
  rowsOfCard: '.pk-set-card .pk-numberfield',
  fields: '.pk-set-card .pk-fld',
  units: '.pk-set-card .pk-fld-unit',
}

/** The card's parts: beside the column, they do not move with its rows. */
const CARD = new Set([
  'card',
  'cardHead',
  'cardName',
  'groups',
  'groupHeads',
  'rowsOfCard',
  'fields',
  'units',
])

/** Rects relative to the bar's corner, type and words of the section's parts. */
function measure(page: Page): Promise<Parts> {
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
async function measureKit(page: Page, scenario: string): Promise<Parts> {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await page.goto(
    `/uikit/#/full/settings-print-shops?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  const host = page.locator('.pk-set-host')
  await expect(host).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  if ((await page.locator('.pk-set-win').count()) === 0) {
    const top = await host.evaluate((el) => el.getBoundingClientRect().y)
    await page.setViewportSize({
      width: size.width,
      height: size.height + top,
    })
  }
  const kit = await measure(page)
  await page.setViewportSize(size)
  return oneBuiltIn(kit)
}

/** The kit's parts with its second built-in shop taken out: its row's parts go, what spans it is a row shorter,
 *  what stands under it moves up a row; the card's parts stay (under the column in the `under` and `one` forms,
 *  they move up a row too). */
function oneBuiltIn(kit: Parts): Parts {
  const [first, second] = kit.rows ?? []
  if (first === undefined || second === undefined) {
    throw new Error('the kit has two built-in rows')
  }
  const from = second.y as number
  const pitch = from - (first.y as number)
  const to = from + pitch
  const form = kit.page?.[0]?.form
  const beside = form === 'full' || form === 'fluid'
  const up = (p: Part): Part => ({ ...p, y: (p.y as number) - pitch })
  const column = (parts: Part[]) =>
    parts
      .filter(
        (p) => !((p.y as number) >= from - 0.5 && (p.y as number) < to - 0.5),
      )
      .map((p) => {
        const y = p.y as number
        const h = p.h as number
        if (y >= to - 0.5) return up(p)
        if (y < from && y + h > from) return { ...p, h: h - pitch }
        return p
      })
  const card = (parts: Part[]) => (beside ? parts : parts.map(up))
  return Object.fromEntries(
    Object.entries(kit).map(([name, parts]) => [
      name,
      CARD.has(name) ? card(parts) : column(parts),
    ]),
  )
}

/** The product's own: the page and the column (the kit's card), its shops' numbers, its sections list. */
const OWN: Partial<Record<string, readonly string[]>> = {
  page: ['text', 'h'],
  col: ['text', 'h'],
  forNew: ['text'],
  lists: ['text'],
  rows: ['text'],
  facts: ['text', 'w'],
  pick: ['text'],
}

/** Every number within 0.5 px, every word the same; `skip` adds a case's own differences. */
function expectParity(
  product: Parts,
  kit: Parts,
  skip: Partial<Record<string, readonly string[]>> = {},
) {
  for (const [name, kitParts] of Object.entries(kit)) {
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

const builtIn = (page: Page) =>
  settings(page).getByRole('grid', { name: 'Built-in print shops' })
const own = (page: Page) =>
  settings(page).getByRole('grid', { name: 'Your print shops' })
const forNew = (page: Page) =>
  settings(page).getByRole('button', { name: /For new books/ })
const card = (page: Page) => settings(page).locator('.pk-set-card')
const field = (page: Page, label: string) =>
  card(page).getByRole('textbox', { name: label, exact: true })
/** A row of the card: its field, its unit and its message. */
const row = (page: Page, label: string) =>
  card(page)
    .locator('.pk-numberfield')
    .filter({ has: page.getByRole('textbox', { name: label, exact: true }) })
const more = (page: Page) =>
  card(page).getByRole('button', { name: 'Rename, Duplicate, Delete…' })

/** Types into a field of the card and leaves it with Tab. */
async function typeAndTab(page: Page, label: string, value: string) {
  await field(page, label).fill(value)
  await field(page, label).press('Tab')
}

/** Reloads, opens Print shops again and waits for the card of the first shop of one's own. */
async function reopen(page: Page) {
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  await openShops(page)
  await expect(card(page)).toBeVisible()
}

/** Duplicates Generic once per name and waits for the names. */
async function duplicateGeneric(page: Page, names: readonly string[]) {
  const duplicate = builtIn(page).getByRole('button', {
    name: 'Duplicate Generic',
  })
  for (const [i, name] of names.entries()) {
    await duplicate.click()
    await expect(own(page).locator('.pk-li-name').nth(i)).toHaveText(name)
  }
}

test('S2 PS02: none of your own: Generic built in, the none line, New print shop; equals the kit', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await expect(
    settings(page)
      .getByRole('navigation', { name: 'Settings' })
      .getByRole('link'),
  ).toHaveText(['Library', 'Hosting', 'Print shops', 'Site'])
  await expect(builtIn(page).locator('.pk-li-name')).toHaveText(['Generic'])
  await expect(builtIn(page).locator('.pk-li-facts')).toHaveText([
    'Bleed 3 mm, safe 5 mm, 20–120 pages',
  ])
  await expect(settings(page).locator('.pk-shops-none')).toHaveText(
    'None yet. Duplicate a built-in shop, or start a new one.',
  )
  await expect(own(page)).toHaveCount(0)
  await expect(forNew(page)).toContainText('Generic')
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'None of your own'))
})

test('S1 PS01: a shop of your own: the list’s and the card’s rects, type and units equal the kit; the card 392 wide', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy'])
  // picked: the ink bar and the arrow
  await expect(own(page).getByRole('row')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Generic copy')
  const product = await measure(page)
  expect(product.page?.[0]?.form).toBe('full')
  expect(product.card?.[0]?.w).toBe(392)
  expect(product.units?.map((u) => u.text)).toEqual([
    ...Array<string>(4).fill('mm'),
    ...Array<string>(4).fill('mm'),
    'ppi',
    'ppi',
  ])
  expect(product.groupHeads?.map((g) => g.text)).toEqual([
    'Page',
    'Pages',
    'Cover',
    'Image quality',
  ])
  // every part is drawn: no selector stands empty on both sides
  expect(
    Object.fromEntries(
      Object.entries(product).map(([name, parts]) => [name, parts.length]),
    ),
  ).toEqual({
    page: 1,
    col: 1,
    title: 1,
    lead: 0,
    pick: 0,
    forNew: 1,
    heads: 2,
    lists: 2,
    rows: 2,
    names: 2,
    facts: 2,
    ends: 2,
    none: 0,
    create: 1,
    card: 1,
    cardHead: 1,
    cardName: 1,
    groups: 4,
    groupHeads: 4,
    rowsOfCard: 13,
    fields: 13,
    units: 10,
  })
  expectParity(product, await measureKit(page, 'A shop of your own'))
})

test('S9: Duplicate twice: Generic copy, Generic copy 2, saved at once, the last picked; kept through a reload', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy', 'Generic copy 2'])
  await expect(own(page).getByRole('row', { selected: true })).toHaveCount(1)
  await expect(
    own(page).getByRole('row', { selected: true }).locator('.pk-li-name'),
  ).toHaveText('Generic copy 2')

  await settings(page).getByRole('button', { name: 'New print shop' }).click()
  await expect(own(page).locator('.pk-li-name')).toHaveText([
    'Generic copy',
    'Generic copy 2',
    'New print shop',
  ])
  await expect(
    own(page).getByRole('row', { selected: true }).locator('.pk-li-name'),
  ).toHaveText('New print shop')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  await openShops(page)
  await expect(own(page).locator('.pk-li-name')).toHaveText([
    'Generic copy',
    'Generic copy 2',
    'New print shop',
  ])
})

test('PS09: For new books lists both groups; the pick is kept through a reload', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy'])
  await forNew(page).click()
  const box = page.getByRole('listbox')
  await expect(box.getByRole('group')).toHaveCount(2)
  await expect(box.getByRole('option')).toHaveText(['Generic', 'Generic copy'])
  await box.getByRole('option', { name: 'Generic copy' }).click()
  await expect(box).toHaveCount(0)
  await expect(forNew(page)).toContainText('Generic copy')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  await openShops(page)
  await expect(forNew(page)).toContainText('Generic copy')
})

for (const [width, form] of [
  [1024, 'fluid'],
  [900, 'under'],
  [480, 'one'],
] as const) {
  test(`S11 at ${String(width)}: the kit’s ${form} form, the list equal to the kit`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await library(page)
    await openShops(page)
    await duplicateGeneric(page, ['Generic copy'])
    const product = await measure(page)
    expect(product.page?.[0]?.form).toBe(form)
    expectParity(product, await measureKit(page, 'A shop of your own'))
  })
}

test('S3, S6: a 0 stays with its sentence, outlined, not kept; leaving the section puts the kept number back; 150 is kept at once, through a reload', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy'])
  const label = 'Smallest page side'
  const kept = await field(page, label).inputValue()
  await typeAndTab(page, label, '0')
  await expect(row(page, label).locator('.pk-msg')).toHaveText(
    'Enter a number above 0.',
  )
  await expect(row(page, label).locator('.pk-fld-wrong')).toHaveCount(1)
  await expect(field(page, label)).toHaveValue('0')

  // another section and back: the wrong 0 is gone, the kept number stands
  const nav = settings(page).getByRole('navigation', { name: 'Settings' })
  await nav.getByRole('link', { name: 'Library' }).click()
  await nav.getByRole('link', { name: 'Print shops' }).click()
  await expect(field(page, label)).toHaveValue(kept)
  await expect(row(page, label).locator('.pk-msg')).toHaveCount(0)

  // wrong again, then right: the kit's number field hands a value over on leave or Enter, where it is checked
  // again; the sentence goes and the value is kept
  await typeAndTab(page, label, '0')
  await expect(row(page, label).locator('.pk-msg')).toHaveCount(1)
  await field(page, label).fill('150')
  await field(page, label).press('Enter')
  await expect(row(page, label).locator('.pk-msg')).toHaveCount(0)
  await expect(field(page, label)).toBeFocused()

  // S6: no Save, Cancel or Done; kept through a reload
  await expect(
    settings(page).getByRole('button', { name: /^(Save|Cancel|Done)$/ }),
  ).toHaveCount(0)
  await reopen(page)
  await expect(field(page, label)).toHaveValue('150')
})

test('S4, S5: Most 41 by steps of 2 from 20, Minimum above Warn under, Spine per page 0: their sentences', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy'])
  await expect(field(page, 'Fewest')).toHaveValue('20')
  await expect(field(page, 'Step')).toHaveValue('2')
  await typeAndTab(page, 'Most', '41')
  await expect(row(page, 'Most').locator('.pk-msg')).toHaveText(
    '20 to 41 is not whole steps of 2. Try 40 or 42.',
  )
  const warn = Number(await field(page, 'Warn under').inputValue())
  await typeAndTab(page, 'Minimum', String(warn + 1))
  await expect(row(page, 'Minimum').locator('.pk-msg')).toHaveText(
    'Minimum cannot be above Warn under.',
  )
  await typeAndTab(page, 'Spine per page', '0')
  await expect(row(page, 'Spine per page').locator('.pk-msg')).toHaveText(
    'Enter a number above 0.',
  )
  // none of them kept
  await reopen(page)
  await expect(field(page, 'Most')).toHaveValue('120')
  await expect(card(page).locator('.pk-msg')).toHaveCount(0)
})

test('S7 PS05: Rename in place: the 61st letter is not taken; a long name is cut, its tooltip on the pointer', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy'])
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  const name = field(page, 'Name')
  await expect(name).toBeFocused()
  const long = `Printing house ${'x'.repeat(46)}`
  expect(long).toHaveLength(61)
  await name.fill(long)
  await expect(name).toHaveValue(long.slice(0, 60))
  await name.press('Enter')
  await expect(name).toHaveCount(0)
  await expect(own(page).locator('.pk-li-name')).toHaveText([long.slice(0, 60)])

  const shown = card(page).locator('.pk-shop-name-text')
  await expect(shown).toHaveText(long.slice(0, 60))
  expect(await shown.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  )
  await page.mouse.move(0, 0)
  await shown.hover()
  await expect(page.getByRole('tooltip')).toHaveText(long.slice(0, 60))

  await reopen(page)
  await expect(card(page).locator('.pk-shop-name-text')).toHaveText(
    long.slice(0, 60),
  )
})

test('S8 PS04, PS07: Delete… of the default: its sentence, the next shop picked, For new books reads Generic', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, ['Generic copy', 'Generic copy 2'])
  await own(page).getByRole('row').first().click()
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Generic copy')
  await forNew(page).click()
  await page.getByRole('option', { name: 'Generic copy', exact: true }).click()
  await expect(forNew(page)).toContainText('Generic copy')

  await more(page).click()
  await expect(page.getByRole('menuitem')).toHaveText([
    'Rename',
    'Duplicate',
    'Delete…',
  ])
  await page.getByRole('menuitem', { name: 'Delete…' }).click()
  const ask = page.getByRole('alertdialog')
  await expect(ask.getByRole('heading')).toHaveText('Delete “Generic copy”?')
  await expect(ask.locator('p')).toHaveText(
    'Books that use it keep its numbers. New books will start with Generic.',
  )
  await ask.getByRole('button', { name: 'Delete print shop' }).click()
  await expect(ask).toHaveCount(0)
  await expect(own(page).locator('.pk-li-name')).toHaveText(['Generic copy 2'])
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Generic copy 2')
  await expect(forNew(page)).toContainText('Generic')
  await expect(forNew(page)).not.toContainText('Generic copy')

  // the last one: the list alone
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Delete…' }).click()
  await expect(ask.locator('p')).toHaveText(
    'Books that use it keep its numbers.',
  )
  await ask.getByRole('button', { name: 'Delete print shop' }).click()
  await expect(card(page)).toHaveCount(0)
  await expect(settings(page).locator('.pk-shops-none')).toBeVisible()
})

test('PS06: New print shop: its card opens with the name in hand', async ({
  page,
}) => {
  await library(page)
  await openShops(page)
  await settings(page).getByRole('button', { name: 'New print shop' }).click()
  const name = field(page, 'Name')
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('New print shop')
  await page.keyboard.type('Lab')
  await page.keyboard.press('Enter')
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Lab')
  await expect(own(page).locator('.pk-li-name')).toHaveText(['Lab'])
})

test('PS08: three of your own in a window lower than the page: Settings scrolls under the bar, not the document', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await library(page)
  await openShops(page)
  await duplicateGeneric(page, [
    'Generic copy',
    'Generic copy 2',
    'Generic copy 3',
  ])
  await expect(card(page)).toBeVisible()
  const m = await settings(page)
    .locator('.pk-set-scroll')
    .evaluate((el) => ({
      over: el.scrollHeight - el.clientHeight,
      doc:
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight,
      wide:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    }))
  expect(m.over).toBeGreaterThan(0)
  expect(m.doc).toBeLessThanOrEqual(0)
  expect(m.wide).toBeLessThanOrEqual(0)
})
