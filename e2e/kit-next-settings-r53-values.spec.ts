import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Settings, Designer parity round 53 (redesign stage rd-settings, item rd-settings-r53-values):
// Musts M179, M180 and M181 of `shared/design/rd-settings-parity.md`. Numbers are the Studio's `14c`, `14e`, `14f`
// and boards `50` (figs 2, 4, 6) and `52` (fig 7) as `shared/design/rd-settings/p/static.txt` reads them.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, route: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${route}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

/** The top of a text's glyph box, as the Designer's walk reads a text's `y`: a Range over its first text node. */
const textTop = (loc: Locator) =>
  loc.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const node = walker.nextNode()
    if (node === null) throw new Error('no text')
    const range = document.createRange()
    range.selectNodeContents(node)
    return range.getBoundingClientRect().top
  })

/** Each code value's top less its label's top, by label. */
async function codeOffsets(page: Page) {
  const rows = page
    .locator('.pk-set-fact')
    .filter({ has: page.locator('code') })
  await expect(rows.first()).toBeVisible()
  const out: Record<string, { top: number; offset: number }> = {}
  for (const row of await rows.all()) {
    const label = (await row.locator('dt').textContent()) ?? ''
    const top = await textTop(row.locator('code'))
    out[label] = { top, offset: top - (await textTop(row.locator('dt'))) }
  }
  return out
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} ${String(got)} ≈ ${String(want)}`,
  ).toBeLessThanOrEqual(0.2)
}

test('M179: code values in read rows stand where 14e has them, centred on the label (HK08–HK10, HK12, HS11, HS12)', async ({
  page,
}) => {
  // HK08 (`14e`): bucket, account ID and the key's tail at 266.13 / 296.13 / 326.13
  await open(page, 'settings-hosting', 'Connected')
  const at = await codeOffsets(page)
  expect(Object.keys(at)).toEqual(['Bucket', 'Account ID', 'Access key ID'])
  near(at.Bucket?.top ?? 0, 266.13, 'Bucket')
  near(at['Account ID']?.top ?? 0, 296.13, 'Account ID')
  near(at['Access key ID']?.top ?? 0, 326.13, 'Access key ID')
  // the other states keep each value where it stands against its label in 14e
  for (const [route, scenario] of [
    ['settings-hosting', 'Forget key'],
    ['settings-hosting', 'Checking a kept key'],
    ['settings-hosting', 'Re-check failed'],
    ['settings-hosting-setup', 'Set up'],
    ['settings-hosting-setup', 'Set up, token left'],
  ] as const) {
    await open(page, route, scenario)
    const there = await codeOffsets(page)
    expect(Object.keys(there), scenario).toEqual(Object.keys(at))
    for (const [label, { offset }] of Object.entries(there))
      near(offset, at[label]?.offset ?? 0, `${scenario}: ${label}`)
  }
  // HK12 (`14f`): the question over the page leaves the values where 14e has them
  await open(page, 'settings-hosting', 'Forget key')
  near((await codeOffsets(page)).Bucket?.top ?? 0, 266.13, 'HK12 Bucket')
})

const placeholderFont = (input: Locator) =>
  input.evaluate((el) => {
    const own = getComputedStyle(el)
    const ph = getComputedStyle(el, '::placeholder')
    return {
      shown: el.matches(':placeholder-shown'),
      own: own.fontSize,
      placeholder: ph.fontSize,
      family: own.fontFamily === ph.fontFamily,
    }
  })

test('M180: a secret field’s placeholder is 12.5 (14c Paste the token, 50 fig 6 64 characters)', async ({
  page,
}) => {
  await open(page, 'settings-hosting-setup', 'Not connected')
  const token = page.getByPlaceholder('Paste the token', { exact: true })
  expect(await placeholderFont(token)).toEqual({
    shown: true,
    own: '12.5px',
    placeholder: '12.5px',
    family: true,
  })
  await open(page, 'settings-hosting', 'Replace key')
  const secret = page.getByPlaceholder('64 characters', { exact: true })
  expect(await placeholderFont(secret)).toEqual({
    shown: true,
    own: '12.5px',
    placeholder: '12.5px',
    family: true,
  })
  // typed, the secret is back to its own 13
  await secret.fill('0'.repeat(8))
  expect(await secret.evaluate((el) => getComputedStyle(el).fontSize)).toBe(
    '13px',
  )
})

test('M181: the card’s name field types at −0.01em (−0.16 px), Rename and New print shop (52 fig 7)', async ({
  page,
}) => {
  for (const scenario of ['Rename', 'New print shop']) {
    await open(page, 'settings-print-shops', scenario)
    const input = page.locator('.pk-shop-namefld input')
    await expect(input).toBeFocused()
    expect(
      await input.evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.fontSize, s.fontWeight, s.letterSpacing]
      }),
      scenario,
    ).toEqual(['16px', '600', '-0.16px'])
  }
})
