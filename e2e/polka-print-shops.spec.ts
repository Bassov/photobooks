import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Print shops in the new tree (Designer Spec rd-prod-w7 §6 P44a, Musts S1, S2, S9, S11 and PS09): the section on the
// library's print profiles, compared with `/uikit/#/full/settings-print-shops?scenario=<name>&still=1` (rects
// relative to the bar's corner within 0.5 px, type and words). Known differences: the product brings one built-in
// shop for the kit's two (the kit's second row is taken out and what stands under it moves up a row), the card is
// P44b's (the list stands alone), the shops' own numbers, and the list of sections holds the built ones only.
// S3–S8 and S10 are P44b's; S12 is dropped by D8 (no interface size).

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
}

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
 *  what stands under it moves up a row. */
function oneBuiltIn(kit: Parts): Parts {
  const [first, second] = kit.rows ?? []
  if (first === undefined || second === undefined) {
    throw new Error('the kit has two built-in rows')
  }
  const from = second.y as number
  const pitch = from - (first.y as number)
  const to = from + pitch
  return Object.fromEntries(
    Object.entries(kit).map(([name, parts]) => [
      name,
      parts
        .filter(
          (p) => !((p.y as number) >= from - 0.5 && (p.y as number) < to - 0.5),
        )
        .map((p) => {
          const y = p.y as number
          const h = p.h as number
          if (y >= to - 0.5) return { ...p, y: y - pitch }
          if (y < from && y + h > from) return { ...p, h: h - pitch }
          return p
        }),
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
  ).toHaveText(['Library', 'Print shops', 'Site'])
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

test('S1 PS01: a shop of your own: the list’s rects, type and units equal the kit; no card until P44b', async ({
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
  await expect(settings(page).locator('.pk-set-card')).toHaveCount(0)
  const product = await measure(page)
  expect(product.page?.[0]?.form).toBe('full')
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
