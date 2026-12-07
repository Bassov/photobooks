import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Settings, Designer parity round 53 (redesign stage rd-settings, item rd-settings-r53-forms):
// Musts M176, M177 and M183 of `shared/design/rd-settings-parity.md`. Numbers are the Studio's `14`–`14h` (the bar)
// and boards `50` (figs 1–3) and `51` (fig 1) as `shared/design/rd-settings/p/static.txt` reads them; sizes ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const TINT = 'rgba(18, 19, 17, 0.07)'
const OFF = 'rgba(18, 19, 17, 0.035)'
const SURFACE = 'rgb(250, 251, 248)'
const RING = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, route: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${route}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

const near = async (loc: Locator, k: 'x' | 'width', want: number) => {
  const got = (await box(loc))[k]
  expect(
    Math.abs(got - want),
    `${loc.toString()} ${k} ${String(got)} ≈ ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const bar = (page: Page) => page.locator('.pk-set-bar')
const word = (page: Page) => page.locator('.pk-set-bar-title')
const create = (page: Page) =>
  page.getByRole('link', {
    name: 'Create a setup token, opens in a new tab',
    exact: true,
  })
const link = (page: Page, name: string) =>
  page.getByRole('link', { name, exact: true })
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })

test('M176: from the editor the bar reads Back to the book and Settings stands at 167; from Start, Books', async ({
  page,
}) => {
  for (const [route, scenario] of [
    ['site-settings', 'Library'],
    ['settings-hosting', 'Checking'],
    ['settings-hosting-setup', 'Choose the address'],
    ['settings-print-shops', 'A shop of your own'],
  ] as const) {
    await open(page, route, scenario)
    const back = bar(page).getByRole('button')
    await expect(back).toHaveText('Back to the book')
    await near(back, 'x', 16)
    await expect(word(page)).toHaveText('Settings')
    await near(word(page), 'x', 167)
  }
  await open(page, 'site-settings', 'From Start')
  await expect(bar(page).getByRole('button')).toHaveText('Books')
  await near(word(page), 'x', 100)
  // the editor's own way back is still `Whole book` (frame/TopBar passes no label)
  await expect(page.getByRole('button', { name: 'Whole book' })).toHaveCount(0)
})

test('M177: while a form is checked the way out and the link under it stay at rest', async ({
  page,
}) => {
  await page.clock.install()
  // HS02 (`50` fig 1): `Continue` busy; `Create a setup token` ink on .07, the link under the steps ink
  await open(page, 'settings-hosting-setup', 'Checking the token')
  await expect(button(page, 'Checking…')).toBeVisible()
  await expect(create(page)).not.toHaveAttribute('aria-disabled')
  expect(await css(create(page), ['color', 'background-color'])).toEqual({
    color: INK,
    'background-color': TINT,
  })
  const keysLink = link(page, 'Already have a bucket? Enter its keys yourself')
  await expect(keysLink).not.toHaveAttribute('aria-disabled')
  expect(await css(keysLink, ['color'])).toEqual({ color: INK })
  // the link still works while checking: the other way opens, the check is dropped
  await keysLink.click()
  await expect(button(page, 'Connect')).toBeVisible()
  await expect(page.getByLabel('Account ID', { exact: true })).toBeFocused()

  // HK04 (`50` fig 3): `Connect` busy; `Set up automatically instead` ink
  await open(page, 'settings-hosting', 'Checking')
  await expect(button(page, 'Checking…')).toBeVisible()
  const stepsLink = link(page, 'Set up automatically instead')
  await expect(stepsLink).not.toHaveAttribute('aria-disabled')
  expect(await css(stepsLink, ['color'])).toEqual({ color: INK })

  // HK09 (`50` fig 2): only the kept key's check turns the other two off
  await open(page, 'settings-hosting', 'Checking a kept key')
  await expect(button(page, 'Checking…')).toBeVisible()
  for (const name of ['Replace key…', 'Forget key…']) {
    await expect(button(page, name)).toBeDisabled()
    expect(
      await css(button(page, name), ['color', 'background-color']),
    ).toEqual({ color: INK_3, 'background-color': OFF })
  }
})

test('M183: HS06 opens with the first part in hand: focus, surface, the 1.5 px ink ring painted', async ({
  page,
}) => {
  await open(page, 'settings-hosting-setup', 'Choose the address')
  const first = page.getByRole('textbox', {
    name: 'First part of the address',
  })
  await expect(first).toBeFocused()
  const fld = first.locator('xpath=ancestor::*[contains(@class,"pk-fld")][1]')
  expect(await css(fld, ['box-shadow', 'background-color'])).toEqual({
    'box-shadow': RING,
    'background-color': SURFACE,
  })
  await near(fld, 'width', 132)
  // paint: the field's left edge (x 420, a whole px) and inside it, from a clipped screenshot. In hand the edge
  // pixel is the ring's ink (Chromium paints the 1.5 px inset as ≈134); at rest, after a blur, it is the 1 px .16
  // edge, much lighter (≈213)
  const probe = [
    { x: 0.5, y: 14 },
    { x: 3.5, y: 4 },
  ]
  const [edge, inside] = await pixelsAt(fld, probe)
  expect(inside?.slice(0, 3)).toEqual([250, 251, 248])
  await first.blur()
  await expect(first).not.toBeFocused()
  const [rest] = await pixelsAt(fld, probe)
  for (const [i, c] of (edge?.slice(0, 3) ?? [255, 255, 255]).entries()) {
    expect(c).toBeLessThan(160)
    expect(c).toBeLessThan((rest?.[i] ?? 0) - 50)
  }
})
