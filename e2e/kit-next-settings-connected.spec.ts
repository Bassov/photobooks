import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Hosting section with a key that is kept (redesign stage rd-settings, item T7): Designer spec
// `rd-settings` 3 (`KeyState`, the read rows, page commands, the questions), 4.4 and its T7 check line (HK08–HK12).
// Numbers are the Studio's `14e`, `14f` and board `50` (figs 2, 4, 6) in `shared/design/rd-settings/out/measure.json`;
// sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const ON_INK = 'rgb(243, 244, 242)'
const READ_ROWS = [
  ['Site address', 'photos.example.com'],
  ['Bucket', 'thailand-books'],
  ['Account ID', '0f3a9c51e2b74d0a8c66f1e9d3b241c2'],
  ['Access key ID', '…9f2c'],
  ['Secret access key', 'Kept on this computer, never shown'],
] as const
const FORGET_WHY =
  'Polka deletes the key from this computer. The site you published stays online. To publish again, connect hosting again. The key still works in Cloudflare: delete it there if you no longer need it.'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-hosting?scenario=${encodeURIComponent(scenario)}`,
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

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** Paint: the topmost element at the box's centre is the box or inside it (nothing covers it). */
const paintsOnTop = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })

const stateRow = (page: Page) => page.locator('.pk-set-state .pk-finish-check')
const stateFail = (page: Page) => page.locator('.pk-set-state[data-failed]')
const facts = (page: Page) => page.locator('.pk-set-fact')
const cmds = (page: Page) => page.locator('.pk-set-cmds')
const cmd = (page: Page, name: string) =>
  cmds(page).getByRole('button', { name, exact: true })
const field = (page: Page, label: string) =>
  page.getByRole('textbox', { name: label, exact: true })
const card = (page: Page) =>
  page.getByRole('region', { name: 'How to get the keys' })
const said = (page: Page, words: string) =>
  page.getByRole('status').filter({ hasText: words })

/** The read rows of `14e` from `top`, every 30, 28 tall. */
async function expectFacts(page: Page, top: number) {
  await expect(facts(page)).toHaveCount(5)
  for (const [i, [label, value]] of READ_ROWS.entries()) {
    const r = facts(page).nth(i)
    await expect(r.locator('dt')).toHaveText(label)
    await expect(r.locator('dd')).toContainText(value)
    await expectBox(r, { x: 388, y: top + 30 * i, width: 420, height: 28 })
  }
}

/** The three commands at `top`: widths of spec 3, `Forget key…` at the column's right edge. */
async function expectCommands(page: Page, top: number) {
  await expectBox(cmds(page), { x: 388, y: top, width: 420, height: 28 })
  await expectBox(cmd(page, 'Check again'), {
    x: 388,
    y: top,
    width: 94,
    height: 28,
  })
  await expectBox(cmd(page, 'Replace key…'), { x: 490, width: 103, height: 28 })
  const f = await box(cmd(page, 'Forget key…'))
  expect(Math.abs(f.width - 94)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(f.x + f.width - 808)).toBeLessThanOrEqual(0.5)
}

test.describe('kit-next settings connected (T7)', () => {
  test('HK08: the row 183.13 / 40, read rows from 230.13 every 30, commands 394.13, no card', async ({
    page,
  }) => {
    await open(page, 'Connected')
    await expectBox(stateRow(page), {
      x: 388,
      y: 183.13,
      width: 420,
      height: 41,
    })
    const li = stateRow(page).locator('li')
    await expectBox(li, { y: 183.13, height: 40 })
    await expect(li).toContainText('Connected')
    await expect(li.locator('.pk-finish-check-pages')).toHaveText(
      'Checked today at 14:02',
    )
    const word = li.locator('.pk-finish-check-t')
    expect(await css(word, 'font-weight')).toBe('600')
    expect(await css(word, 'font-size')).toBe('13.5px')
    expect(await css(word, 'color')).toBe(INK)
    const at = li.locator('.pk-finish-check-pages')
    expect(await css(at, 'font-size')).toBe('11.5px')
    expect(await css(at, 'color')).toBe(INK_2)
    await expectBox(li.locator('svg'), { width: 14, height: 14 })
    await expectFacts(page, 230.13)
    // the address leaves Polka; the IDs in the code face; the secret's words quiet
    await expect(
      page.getByRole('link', {
        name: 'photos.example.com, opens in a new tab',
      }),
    ).toHaveAttribute('href', 'https://photos.example.com')
    expect(await css(facts(page).nth(2).locator('code'), 'font-size')).toBe(
      '12px',
    )
    expect(
      await css(facts(page).nth(4).locator('.pk-set-value'), 'color'),
    ).toBe(INK_2)
    await expectCommands(page, 394.13)
    for (const n of ['Check again', 'Replace key…', 'Forget key…']) {
      const b = cmd(page, n)
      await expect(b).toBeEnabled()
      expect(await css(b, 'background-color')).toBe('rgba(18, 19, 17, 0.07)')
      expect(await css(b, 'color')).toBe(INK)
      expect(await paintsOnTop(b)).toBe(true)
    }
    expect(await paintsOnTop(li.locator('.pk-finish-check-t'))).toBe(true)
    await expect(card(page)).toHaveCount(0)
    await expect(page.locator('input')).toHaveCount(0)
    await expect(said(page, 'Connected')).toHaveCount(1)
  })

  test('HK08: Check again is busy, the other two off, then connected with focus on it', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page, 'Connected')
    await cmd(page, 'Check again').click()
    const busy = cmds(page).locator('.pk-btn').first()
    await expect(busy).toHaveText('Checking…')
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expect(busy.locator('.pk-spinner')).toHaveCount(1)
    // the words ease to `--ink-2` (the button's colour transition runs on the real clock)
    await expect.poll(() => css(busy, 'color')).toBe(INK_2)
    for (const n of ['Replace key…', 'Forget key…'])
      await expect(cmd(page, n)).toBeDisabled()
    await expect(said(page, 'Checking the key')).toHaveCount(1)
    await page.clock.runFor(1500)
    await expect(cmd(page, 'Check again')).toBeFocused()
    await expect(stateRow(page)).toContainText('Connected')
    await expect(said(page, 'Connected')).toHaveCount(1)
  })

  test('HK09: Check again busy at the start; it stands 3 s, then runs on', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page, 'Checking a kept key')
    await expect(cmds(page).locator('.pk-btn').first()).toHaveText('Checking…')
    await expectBox(cmds(page), { y: 394.13 })
    for (const n of ['Replace key…', 'Forget key…']) {
      await expect(cmd(page, n)).toBeDisabled()
      expect(await css(cmd(page, n), 'color')).toBe('rgb(142, 146, 139)')
      expect(await css(cmd(page, n), 'background-color')).toBe(
        'rgba(18, 19, 17, 0.035)',
      )
    }
    await page.clock.runFor(3000)
    await expect(cmd(page, 'Check again')).toBeFocused()
    await expect(cmd(page, 'Forget key…')).toBeEnabled()
  })

  test('HK10: the 82.25 fail where Connected stood; Check again succeeds next', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page, 'Re-check failed')
    await expect(stateRow(page)).toHaveCount(0)
    const fail = stateFail(page)
    await expectBox(fail, { x: 388, y: 183.13, width: 420, height: 82.25 })
    expect(await css(fail, 'border-top-color')).toBe('rgba(18, 19, 17, 0.1)')
    await expect(fail.getByRole('alert')).toHaveCount(1)
    const head = fail.locator('.pk-fail-h')
    await expect(head).toHaveText('Cloudflare does not recognise the key')
    await expectBox(head, { x: 412, y: 183.13 + 12, width: 396 })
    await expect(fail.locator('.pk-fail-r')).toHaveText(
      'It may have been deleted or replaced. Replace the key to publish again. Checked a minute ago.',
    )
    expect(await paintsOnTop(head)).toBe(true)
    // the rows and the commands move down under it (`50` fig 4: commands 252.25 under the fail's top)
    await expectFacts(page, 271.38)
    await expectCommands(page, 435.38)
    await cmd(page, 'Check again').click()
    await page.clock.runFor(1500)
    await expect(stateFail(page)).toHaveCount(0)
    await expectBox(stateRow(page), { y: 183.13, height: 41 })
  })

  test('HK10: a kept key that fails puts focus on Replace key…, with the kept key’s sentence', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page, 'Connected')
    await page.evaluate(() => {
      ;(window as unknown as { pkHostingAnswer?: string }).pkHostingAnswer =
        'bucket'
    })
    await cmd(page, 'Check again').click()
    await page.clock.runFor(1500)
    await expect(stateFail(page).locator('.pk-fail-h')).toHaveText(
      'There is no bucket “thailand-books” in this account',
    )
    await expect(stateFail(page).locator('.pk-fail-r')).toHaveText(
      'It may have been deleted. Replace the key, or set hosting up again. Checked a minute ago.',
    )
    await expect(cmd(page, 'Replace key…')).toBeFocused()
  })

  test('HK11: Replace’s form, the caret in Access key ID, Cancel before Connect, the card', async ({
    page,
  }) => {
    await open(page, 'Replace key')
    await expect(field(page, 'Access key ID')).toBeFocused()
    await expect(field(page, 'Access key ID')).toHaveValue('')
    await expect(field(page, 'Secret access key')).toHaveValue('')
    await expect(field(page, 'Account ID')).toHaveValue(
      '0f3a9c51e2b74d0a8c66f1e9d3b241c2',
    )
    await expect(field(page, 'Bucket')).toHaveValue('thailand-books')
    await expect(field(page, 'Site address')).toHaveValue(
      'https://photos.example.com',
    )
    const foot = page.locator('.pk-set-foot .pk-btn')
    await expect(foot).toHaveText(['Cancel', 'Connect'])
    await expectBox(foot.nth(0), { width: 64, height: 28 })
    await expect(foot.nth(1)).toBeDisabled()
    await expect(
      page.getByRole('link', { name: 'Set up automatically instead' }),
    ).toHaveCount(0)
    await expectBox(card(page), { x: 848, y: 132, width: 392 })
    expect(await paintsOnTop(field(page, 'Access key ID'))).toBe(true)
    // Cancel: the kept key, unchanged
    await foot.nth(0).click()
    await expect(stateRow(page)).toContainText('Connected')
    await expect(facts(page).nth(3)).toContainText('…9f2c')
    await expect(cmd(page, 'Check again')).toBeFocused()
  })

  test('HK11: Replace from the page, a new key connected', async ({ page }) => {
    await page.clock.install()
    await open(page, 'Connected')
    await cmd(page, 'Replace key…').click()
    await expect(field(page, 'Access key ID')).toBeFocused()
    await page.keyboard.type('cccccccccccccccccccccccccccc7d1e')
    await field(page, 'Secret access key').fill('d'.repeat(64))
    const connect = page.locator('.pk-set-foot .pk-btn').last()
    await expect(connect).toBeEnabled()
    await connect.click()
    await page.clock.runFor(1500)
    await expect(stateRow(page)).toContainText('Connected')
    await expect(facts(page).nth(3)).toContainText('…7d1e')
    await expect(cmd(page, 'Check again')).toBeFocused()
    expect(await page.content()).not.toContain('d'.repeat(64))
  })

  test('HK12: the question 400 × 199.5; Forget returns to the way, the first field in hand', async ({
    page,
  }) => {
    await open(page, 'Forget key')
    const dlg = page.getByRole('alertdialog', {
      name: 'Forget the hosting key?',
    })
    await expect(dlg).toBeVisible()
    await expectBox(dlg, { x: 520, y: 350.25, width: 400, height: 199.5 })
    await expect(dlg.locator('p')).toHaveText(FORGET_WHY)
    const cancel = dlg.getByRole('button', { name: 'Cancel', exact: true })
    const forget = dlg.getByRole('button', { name: 'Forget key', exact: true })
    await expectBox(cancel, { x: 714, y: 497.75, width: 76, height: 34 })
    await expectBox(forget, { x: 798, y: 497.75, width: 100, height: 34 })
    expect(await css(forget, 'background-color')).toBe(INK)
    expect(await css(forget, 'color')).toBe(ON_INK)
    expect(await paintsOnTop(forget)).toBe(true)
    await forget.click()
    await expect(dlg).toHaveCount(0)
    // not connected, the keys way: the form empty, its card, the link to the other way
    await expect(stateRow(page)).toHaveCount(0)
    await expect(field(page, 'Account ID')).toBeFocused()
    for (const l of ['Account ID', 'Bucket', 'Access key ID', 'Site address'])
      await expect(field(page, l)).toHaveValue('')
    await expect(page.locator('.pk-set-foot .pk-btn')).toHaveText(['Connect'])
    await expect(card(page)).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Set up automatically instead' }),
    ).toBeVisible()
  })

  test('HK12: Forget key… asks; Cancel keeps the key', async ({ page }) => {
    await open(page, 'Connected')
    await cmd(page, 'Forget key…').click()
    const dlg = page.getByRole('alertdialog', {
      name: 'Forget the hosting key?',
    })
    await expect(dlg).toBeVisible()
    await dlg.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(dlg).toHaveCount(0)
    await expect(stateRow(page)).toContainText('Connected')
    await expect(cmd(page, 'Forget key…')).toBeFocused()
  })
})
