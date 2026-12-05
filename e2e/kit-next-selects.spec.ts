import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's selects that stand in for lists with no room (redesign stage rd-foundation, item
// F13): spec `rd-foundation-1` 1.1 (the bar under 720: the page button and its menu of three),
// 1.4 F13 (the components page's Section row under 1100, the card-in-view rule) and the section 5
// F13 check. Sizes ≤ 0.5 px, colours exact (computed); what must be seen is also hit-tested.

const NEXT = '/uikit/next/'

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** A CSS value as the browser computes it (so tokens compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(p, v)
      document.querySelector('.pk-kit')?.append(probe)
      const out = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return out
    },
    [prop, value] as const,
  )
}

/** Settled computed value (transitions are 120 ms). */
async function settled(loc: Locator, prop: string) {
  let last = ''
  await expect
    .poll(async () => {
      const now = await loc.evaluate(
        (el, p) => getComputedStyle(el).getPropertyValue(p),
        prop,
      )
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
  return last
}

/** Painted on top: the element hit at the box's point (default its centre) lies inside `loc`. */
async function onTop(loc: Locator, at?: { x: number; y: number }) {
  return loc.evaluate((el, p) => {
    const r = el.getBoundingClientRect()
    const x = r.x + (p ? p.x : r.width / 2)
    const y = r.y + (p ? p.y : r.height / 2)
    const inView = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight
    const hit = document.elementFromPoint(x, y)
    return inView && hit !== null && el.contains(hit)
  }, at ?? null)
}

/** The row the card-in-view rule asks for: the first card whose bottom edge lies below `top`; a
 *  card with no side row counts as the row before it. */
async function rowInView(page: Page, top: number) {
  return page.evaluate((edge) => {
    const rows = new Map(
      [
        ...document.querySelectorAll<HTMLAnchorElement>(
          'nav[aria-label="Components"] a',
        ),
      ].map((a) => [a.getAttribute('href')?.split('/').pop(), a.textContent]),
    )
    const ids = [...document.querySelectorAll('.pk-cmp-cards > .pk-card')].map(
      (c) => ({
        id: c.id.slice('card-'.length),
        bottom: c.getBoundingClientRect().bottom,
      }),
    )
    const at = ids.findIndex((c) => c.bottom > edge)
    const before = ids.slice(0, at + 1).reverse()
    return rows.get(before.find((c) => rows.has(c.id))?.id) ?? ''
  }, top)
}

/** The bar's three children: brand, page button, right slot. */
async function barKids(page: Page) {
  const bar = page.locator('header.pk-kitbar')
  const [brand, pickBox, right] = await Promise.all([
    box(bar.locator(':scope > .pk-kitbar-brand')),
    box(bar.locator(':scope > .pk-kitbar-pick')),
    box(bar.locator(':scope > .pk-kitbar-r')),
  ])
  return { brand, pickBox, right }
}

/** The side list's labels, group by group: what the Section list must hold. */
async function sideLabels(page: Page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'nav[aria-label="Components"] .pk-cmp-group, nav[aria-label="Components"] a',
      ),
    ].map((n) => n.textContent),
  )
}

test.describe('the bar under 720', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('one page button reads the entry and opens the three pages', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/`)
    const bar = page.locator('header.pk-kitbar')
    await expect(bar.getByRole('navigation', { name: 'Kit' })).toBeHidden()
    const pick = bar.getByRole('button', { name: 'Kit pages, Screens' })
    await expect(pick).toBeVisible()
    expect(await onTop(pick)).toBe(true)
    const b = await box(pick)
    expect(Math.abs(b.x - 130.83)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.width - 93)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.height - 32)).toBeLessThanOrEqual(0.5)
    expect(await pick.textContent()).toBe('Screens')
    const look = await pick.evaluate((el) => {
      const s = getComputedStyle(el)
      return {
        padding: s.padding,
        radius: s.borderRadius,
        font: `${s.fontSize} ${s.fontWeight}`,
        color: s.color,
        gap: s.columnGap,
      }
    })
    expect(look).toEqual({
      padding: '0px 9px 0px 12px',
      radius: await resolved(page, 'border-radius', 'var(--r-ctl)'),
      font: '13.5px 600',
      color: await resolved(page, 'color', 'var(--ink)'),
      gap: '7px',
    })
    const caret = pick.locator('svg')
    expect(await box(caret)).toMatchObject({ width: 11, height: 11 })
    expect(await caret.evaluate((el) => getComputedStyle(el).color)).toBe(
      await resolved(page, 'color', 'var(--ink-2)'),
    )
    expect(await settled(pick, 'box-shadow')).toBe(
      await resolved(page, 'box-shadow', 'inset 0 0 0 1px var(--edge)'),
    )

    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    expect(await settled(pick, 'box-shadow')).toBe(
      await resolved(page, 'box-shadow', 'inset 0 0 0 1px var(--edge-hover)'),
    )

    await pick.click()
    const menu = page.locator('.pk-menu-pop').getByRole('menu')
    await expect(menu).toBeVisible()
    await expect(pick).toHaveAttribute('aria-expanded', 'true')
    expect(await settled(pick, 'box-shadow')).toBe(
      await resolved(page, 'box-shadow', 'inset 0 0 0 1.5px var(--ink)'),
    )
    expect(await settled(pick, 'background-color')).toBe(
      await resolved(page, 'background-color', 'var(--surface)'),
    )
    const m = await box(menu)
    expect(Math.abs(m.width - 248)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.x - b.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.y - (b.y + b.height + 4))).toBeLessThanOrEqual(0.5)
    const items = menu.getByRole('menuitem')
    await expect(items).toHaveText(['Screens', 'Components', 'Archive'])
    await expect(items.nth(0).locator('.pk-mi-tick')).toBeVisible()
    await expect(menu.locator('.pk-mi-tick')).toHaveCount(1)
    expect(await onTop(items.nth(0))).toBe(true)
    await expect(items.nth(2)).toHaveAttribute('href', '../index.html#/')
    await expect(items.nth(1)).toHaveAttribute('href', '#/components')

    await items.nth(1).click()
    await expect(page).toHaveURL(/#\/components$/)
    const now = bar.getByRole('button', { name: 'Kit pages, Components' })
    await expect(now).toBeVisible()
    await expect(menu).toHaveCount(0)
    await now.click()
    await expect(
      menu.getByRole('menuitem', { name: 'Components' }).locator('.pk-mi-tick'),
    ).toBeVisible()
    await expect(menu.locator('.pk-mi-tick')).toHaveCount(1)
  })

  test('at 720 the nav stands as drawn and no page button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 800 })
    await page.goto(`${NEXT}#/`)
    await expect(page.getByRole('navigation', { name: 'Kit' })).toBeVisible()
    await expect(page.locator('.pk-kitbar-pick')).toBeHidden()
    await page.setViewportSize({ width: 719, height: 800 })
    await expect(page.getByRole('navigation', { name: 'Kit' })).toBeHidden()
    await expect(page.locator('.pk-kitbar-pick')).toBeVisible()
  })

  for (const width of [320, 359]) {
    test(`at ${String(width)} with a pager nothing overlaps; the button ends in an ellipsis`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 })
      await page.goto(`${NEXT}#/components`)
      // The pager comes with F11; a block of its width (‹ 2 / 22 ›, 92 px) stands in for it.
      await page.locator('.pk-kitbar-r').evaluate((el) => {
        el.append(
          Object.assign(document.createElement('span'), {
            style: 'display:block;width:92px;height:32px',
          }),
        )
      })
      const { brand, pickBox, right } = await barKids(page)
      expect(pickBox.x).toBeGreaterThanOrEqual(brand.x + brand.width - 0.01)
      expect(right.x).toBeGreaterThanOrEqual(pickBox.x + pickBox.width - 0.01)
      expect(right.x + right.width).toBeLessThanOrEqual(width - 12 + 0.01)
      expect(Math.abs(right.width - 92)).toBeLessThanOrEqual(0.5)
      // the bar's own (the components page shows two specimens of it in a card)
      const pick = page.locator('.pk-kitbar .pk-kitbar-pick')
      expect(await onTop(pick, { x: 4, y: 16 })).toBe(true)
      const word = pick.locator('.pk-kitbar-pick-t')
      const cut = await word.evaluate((el) => ({
        overflow: getComputedStyle(el).textOverflow,
        cut: el.scrollWidth > el.clientWidth,
      }))
      expect(cut).toEqual({ overflow: 'ellipsis', cut: true })
      // the button takes what is left: padding 12 + 12, brand + its margin 12, two gaps of 4, the pager
      expect(
        Math.abs(pickBox.width - (width - 24 - brand.width - 12 - 8 - 92)),
      ).toBeLessThanOrEqual(0.5)
    })
  }
})

test.describe('the Section row under 1100', () => {
  test.use({ viewport: { width: 1024, height: 768 } })

  test('sticks under the bar, reads the card in view, choosing scrolls and sets the address', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/components`)
    const row = page.locator('.pk-cmp-pick')
    const select = row.getByRole('button', { name: /Section/ })
    await expect(select).toBeVisible()
    const r = await box(row)
    expect(r.y).toBe(56)
    expect(Math.abs(r.height - 58)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(r.width - 976)).toBeLessThanOrEqual(0.5)
    const style = await row.evaluate((el) => {
      const s = getComputedStyle(el)
      return { position: s.position, z: s.zIndex, bg: s.backgroundColor }
    })
    expect(style).toEqual({
      position: 'sticky',
      z: '4',
      bg: await resolved(page, 'background-color', 'var(--paper)'),
    })
    const label = row.getByText('Section', { exact: true })
    expect(
      await label.evaluate((el) => {
        const s = getComputedStyle(el)
        return `${s.fontSize} ${s.fontWeight} ${s.color}`
      }),
    ).toBe(`12.5px 400 ${await resolved(page, 'color', 'var(--ink-2)')}`)
    const s = await box(select)
    const l = await box(label)
    expect(Math.abs(s.x - (l.x + l.width + 12))).toBeLessThanOrEqual(0.5)
    expect(Math.abs(s.width - 240)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(s.height - 34)).toBeLessThanOrEqual(0.5)
    expect(
      await select.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(await resolved(page, 'background-color', 'var(--surface)'))
    await expect(select).toHaveText(await rowInView(page, r.y + r.height))

    // A manual scroll: the row stays painted under the bar over the cards and reads the card in view.
    await page.mouse.move(512, 500)
    await page.mouse.wheel(0, 2600)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(2000)
    expect((await box(row)).y).toBe(56)
    expect(await onTop(row, { x: 600, y: 29 })).toBe(true)
    expect(await onTop(select)).toBe(true)
    const inView = await rowInView(page, 114)
    expect(inView).not.toBe('Colour')
    await expect(select).toHaveText(inView)

    // The list: the side list's groups and rows, 240 wide, 4 px under, left edges in line, limits.
    await page.evaluate(() => {
      scrollTo(0, 0)
    })
    await select.click()
    const list = page.getByRole('listbox', { name: 'Section' })
    await expect(list).toBeVisible()
    const heads = await list
      .locator('.pk-list-head, [role="option"]')
      .allTextContents()
    expect(heads).toEqual(await sideLabels(page))
    expect(await list.locator('.pk-list-head').count()).toBe(5)
    const lb = await box(list)
    const sb = await box(select)
    expect(Math.abs(lb.width - 240)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(lb.x - sb.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(lb.y - 106)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(lb.height - 654)).toBeLessThanOrEqual(0.5)
    expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
      true,
    )

    await list.getByRole('option', { name: 'Choices' }).click()
    await expect(list).toBeHidden()
    await expect(page).toHaveURL(/#\/components\/choices$/)
    await expect(select).toHaveText('Choices')
    await expect
      .poll(async () => (await box(page.locator('#card-choices'))).y)
      .toBeCloseTo(56 + 58 + 12, 0)
    // The row asked for stays current while the scroll lands, until the reader scrolls by hand.
    await page.mouse.move(512, 500)
    await page.mouse.wheel(0, 1200)
    await expect
      .poll(
        async () =>
          (await select.textContent()) === (await rowInView(page, 114)),
      )
      .toBe(true)
  })

  test('at 390 the select fills the row', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${NEXT}#/components`)
    const row = page.locator('.pk-cmp-pick')
    const select = row.getByRole('button', { name: /Section/ })
    await expect(select).toBeVisible()
    const r = await box(row)
    const s = await box(select)
    const l = await box(row.getByText('Section', { exact: true }))
    expect(Math.abs(r.width - 358)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(s.x - (l.x + l.width + 12))).toBeLessThanOrEqual(0.5)
    expect(Math.abs(s.x + s.width - (r.x + r.width))).toBeLessThanOrEqual(0.5)
    expect(await onTop(select)).toBe(true)
  })
})

test.describe('at 1100 and wider', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('no Section row; the side list marks the card in view', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/components`)
    await expect(page.locator('.pk-cmp-pick')).toBeHidden()
    const side = page.getByRole('navigation', { name: 'Components' })
    await expect(side).toBeVisible()
    await page.mouse.move(800, 500)
    await page.mouse.wheel(0, 2400)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1800)
    const want = await rowInView(page, 56)
    expect(want).not.toBe('Colour')
    await expect(side.locator('a[aria-current="true"]')).toHaveText(want)
  })
})
