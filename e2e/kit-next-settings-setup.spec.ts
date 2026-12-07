import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Hosting section set up in steps, steps 1 and 2 with their stops (redesign stage rd-settings, item
// T8): Designer spec `rd-settings` 3 (`SetupSteps`, `AddressField`), 4.4 and its T8 check line (HS01–HS08).
// Numbers are the Studio's `14c` and board `51` (figs 1, 2, 4) in `shared/design/rd-settings/out/measure.json`,
// the board's piece placed at the page's column (x 388, the steps from y 183.13 under the two-line lead); sizes
// ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const YELLOW = 'rgb(255, 212, 0)'
const OFF_WORDS = 'rgba(18, 19, 17, 0.42)'
const WRONG = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'
const TOKEN = 'cfut_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
/** The steps' top and the column's left; the open step's body is 32 further in. */
const TOP = 183.13
const COL = 388
const BODY = COL + 32

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-hosting-setup?scenario=${encodeURIComponent(scenario)}`,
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

const list = (page: Page) =>
  page.getByRole('list', { name: 'Set up hosting', exact: true })
const steps = (page: Page) => list(page).locator(':scope > li')
const token = (page: Page) => page.getByLabel('Setup token', { exact: true })
const first = (page: Page) =>
  page.getByRole('textbox', { name: 'First part of the address' })
const fld = (loc: Locator) =>
  loc.locator('xpath=ancestor::*[contains(@class,"pk-fld")][1]')
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const out = (page: Page, words: string) =>
  page.getByRole('link', { name: `${words}, opens in a new tab`, exact: true })
const fail = (page: Page) => page.locator('.pk-set-step-b > .pk-fail')
const said = (page: Page, words: string) =>
  page.getByRole('status').filter({ hasText: words })

/** Each step's box: from the top, one under the other. */
async function expectSteps(page: Page, heights: readonly number[]) {
  await expect(steps(page)).toHaveCount(3)
  let y = TOP
  for (const [i, h] of heights.entries()) {
    await expectBox(steps(page).nth(i), { x: COL, y, width: 420, height: h })
    y += h
  }
}

test('HS01 Not connected: three steps, the first open, Continue off; its parts at their places', async ({
  page,
}) => {
  await open(page, 'Not connected')
  await expectSteps(page, [272.83, 46, 46])
  await expectBox(list(page), { height: 365.83 })
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
  for (const i of [1, 2])
    await expect(steps(page).nth(i)).not.toHaveAttribute('aria-current')

  // the number 13.5 / 600 ink, the title 14 / 600 / 20; steps to come in --ink-3, 500
  const n = steps(page).locator('.pk-set-step-n')
  const t = steps(page).locator('.pk-set-step-t')
  await expectBox(n.nth(0), { x: COL, y: 196.13, width: 22, height: 20 })
  await expectBox(t.nth(0), { x: BODY, y: 196.13, height: 20 })
  await expect(t).toHaveText([
    'Connect your Cloudflare account',
    'Choose the site address',
    'Set up',
  ])
  expect(await css(t.nth(0), 'font-weight')).toBe('600')
  expect(await css(t.nth(0), 'color')).toBe(INK)
  for (const i of [1, 2]) {
    expect(await css(n.nth(i), 'color')).toBe(INK_3)
    expect(await css(t.nth(i), 'color')).toBe(INK_3)
    expect(await css(t.nth(i), 'font-weight')).toBe('500')
  }

  // the body: the sentence, the two ways to Cloudflare, the token field, the foot
  const body = page.locator('.pk-set-step-b')
  await expectBox(body, { x: BODY, y: 216.13, width: 388 })
  await expectBox(body.locator('> p'), { y: 222.13, height: 56.53 })
  expect(await css(body.locator('> p'), 'color')).toBe(INK_2)
  await expectBox(out(page, 'Create a setup token'), {
    x: BODY,
    y: 290.66,
    width: 167,
    height: 28,
  })
  await expectBox(out(page, 'No Cloudflare account? Sign up'), { x: 601 })
  await expect(out(page, 'Create a setup token')).toHaveAttribute(
    'target',
    '_blank',
  )
  await expectBox(page.getByText('Setup token', { exact: true }), {
    x: BODY,
    y: 330.66,
    height: 17.5,
  })
  await expectBox(fld(token(page)), {
    x: BODY,
    y: 353.16,
    width: 388,
    height: 28,
  })
  await expect(token(page)).toHaveAttribute('type', 'password')
  await expect(token(page)).toHaveAttribute('placeholder', 'Paste the token')
  await expect(
    page.getByText(
      'It may edit R2 storage and API tokens, and read your domains.',
    ),
  ).toBeVisible()
  await expect(
    page.getByText('Sent to Cloudflare through Polka. Never kept.'),
  ).toBeVisible()
  const next = button(page, 'Continue')
  await expectBox(next, { x: 730, y: 414.95, width: 78, height: 28 })
  await expect(next).toBeDisabled()
  expect(await css(next, 'color')).toBe(OFF_WORDS)

  // a token of the right shape turns Continue on, at once
  await token(page).fill(TOKEN)
  await expect(next).toBeEnabled()
  // the colour eases over the button's own transition
  await expect(next).toHaveCSS('background-color', YELLOW)
  expect(await paintsOnTop(next)).toBe(true)
})

test('HS02 Checking the token: Continue busy, the field read only; then step 2 opens, focus on its field', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Checking the token')
  const next = button(page, 'Checking…')
  await expect(next).toBeVisible()
  await expectBox(next, { width: 105, height: 28 })
  await expect(token(page)).toHaveAttribute('readonly', '')
  await expect(said(page, 'Checking the token')).toHaveCount(1)
  // `50` fig 1 keeps the command at rest while the token is checked (M177)
  await expect(out(page, 'Create a setup token')).not.toHaveAttribute(
    'aria-disabled',
  )
  await page.clock.runFor(3000)
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(first(page)).toBeFocused()
  await expectSteps(page, [46, 207.48, 46])
})

test('HS03 Wrong token: the message in the line’s place, Continue off; a right token takes it away', async ({
  page,
}) => {
  await open(page, 'Wrong token')
  const message = page.getByText(
    'This does not look like a Cloudflare API token.',
  )
  await expect(message).toBeVisible()
  expect(await css(fld(token(page)), 'box-shadow')).toBe(WRONG)
  await expect(
    page.getByText(
      'It may edit R2 storage and API tokens, and read your domains.',
    ),
  ).toHaveCount(0)
  await expect(button(page, 'Continue')).toBeDisabled()
  await token(page).fill(TOKEN)
  await expect(message).toHaveCount(0)
  await expect(button(page, 'Continue')).toBeEnabled()
})

test('HS04 Token refused: the fail block over the foot; Continue goes on to step 2; Change empties the token', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Token refused')
  await expect(fail(page)).toHaveAttribute('role', 'alert')
  await expect(fail(page)).toContainText(
    'The token cannot do what setting up needs',
  )
  await expect(fail(page)).toContainText(
    'It is missing the permission API Tokens, edit. Create it again from the link above.',
  )
  // the foot's note gives way to the fail block; the block is 12 over the foot
  await expect(
    page.getByText('Sent to Cloudflare through Polka. Never kept.'),
  ).toHaveCount(0)
  const f = await box(fail(page))
  const foot = await box(page.locator('.pk-set-step-b .pk-set-foot'))
  expect(Math.abs(foot.y - (f.y + f.height) - 12)).toBeLessThanOrEqual(0.5)
  await expect(token(page)).toHaveValue(TOKEN)

  await button(page, 'Continue').click()
  await expect(fail(page)).toHaveCount(0)
  await page.clock.runFor(1500)
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')

  // step 1 is done: the short title, its result, Change 44 wide 12 px after it
  const one = steps(page).nth(0)
  await expect(one.locator('.pk-set-step-t')).toHaveText(
    'Done: Cloudflare account, ',
  )
  await expect(one.locator('.pk-set-step-n svg')).toBeVisible()
  const result = one.locator('.pk-set-step-r')
  await expect(result).toHaveText('Nora Vale’s account')
  expect(await css(result, 'color')).toBe(INK_2)
  const change = one.getByRole('link', { name: 'Change' })
  await expectBox(change, { x: 764, y: 198.13, width: 44 })
  await expectBox(result, { x: 640, width: 112 })
  expect(await paintsOnTop(change)).toBe(true)

  // Change: step 1 open again, its token field empty, focus in it; what step 2 holds stays
  await first(page).fill('books')
  await change.click()
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
  await expect(token(page)).toHaveValue('')
  await expect(token(page)).toBeFocused()
  await expect(button(page, 'Continue')).toBeDisabled()
  await expectSteps(page, [272.83, 46, 46])
  await token(page).fill(TOKEN)
  await button(page, 'Continue').click()
  await page.clock.runFor(1500)
  await expect(first(page)).toHaveValue('books')
})

test('HS05 R2 is off: the stop 57.25, Turn on R2 and Check again 10 under and 24 in; Check again goes on', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'R2 is off')
  await expectSteps(page, [159.25, 46, 46])
  await expectBox(fail(page), {
    x: BODY,
    y: TOP + 39,
    width: 388,
    height: 57.25,
  })
  await expect(fail(page)).toContainText('R2 is off in this account')
  await expect(fail(page)).toContainText(
    'Turn it on in Cloudflare. It asks for a card; the free tier holds about 25 books (10 GB).',
  )
  const turnOn = out(page, 'Turn on R2')
  const again = button(page, 'Check again')
  await expectBox(turnOn, {
    x: BODY + 24,
    y: TOP + 118.25,
    width: 106,
    height: 28,
  })
  await expectBox(again, {
    x: COL + 170,
    y: TOP + 118.25,
    width: 94,
    height: 28,
  })
  expect(await paintsOnTop(turnOn)).toBe(true)
  expect(await paintsOnTop(again)).toBe(true)
  await expect(token(page)).toHaveCount(0)

  await again.click()
  await expect(button(page, 'Checking…')).toBeVisible()
  await expect(turnOn).toHaveAttribute('aria-disabled', 'true')
  await expect(fail(page)).toBeVisible()
  await page.clock.runFor(1500)
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(first(page)).toBeFocused()
})

test('HS05 the stop from Continue: focus on its first command', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'Not connected')
  await token(page).fill(TOKEN)
  await page.evaluate(() => {
    ;(window as unknown as { pkSetupAnswer?: string }).pkSetupAnswer = 'r2off'
  })
  await button(page, 'Continue').click()
  await page.clock.runFor(1500)
  await expect(out(page, 'Turn on R2')).toBeFocused()
  await expectSteps(page, [159.25, 46, 46])
})

test('HS06 Choose the address: step 2 open 207.48, fields 132 and 236, the lines follow the typing', async ({
  page,
}) => {
  await open(page, 'Choose the address')
  await expectSteps(page, [46, 207.48, 46])
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(steps(page).nth(0)).not.toHaveAttribute('aria-current')
  const y = TOP + 107.5
  await expectBox(fld(first(page)), { x: BODY, y, width: 132, height: 28 })
  await expectBox(page.locator('.pk-set-addr-domain .pk-fld'), {
    x: BODY + 152,
    y,
    width: 236,
    height: 28,
  })
  await expectBox(page.getByText('Site address', { exact: true }), {
    x: BODY,
    y: TOP + 85,
    height: 17.5,
  })
  const dot = page.locator('.pk-set-addr-dot')
  await expectBox(dot, { x: BODY + 138 })
  expect(await css(dot, 'color')).toBe(INK_2)
  expect(await css(first(page), 'font-family')).toMatch(/Geist Mono/)
  await expect(first(page)).toHaveValue('photos')
  await expect(page.locator('.pk-set-addr-domain .pk-fld')).toHaveText(
    'example.com',
  )
  const hints = page.locator('.pk-set-hints > p')
  await expect(hints).toHaveText([
    'Your site: https://photos.example.com. Leave the first part empty to use example.com itself.',
    'Kept in a new R2 bucket, pb-photos-example-com.',
  ])
  await expectBox(hints.nth(0), { y: TOP + 140.5, height: 33.59 })
  await expectBox(hints.nth(1), { y: TOP + 178.09, height: 16.8 })
  const setUp = button(page, 'Set up hosting')
  await expectBox(setUp, { x: COL + 311, width: 109, height: 28 })
  expect(await css(setUp, 'background-color')).toBe(YELLOW)
  await expect(
    page.getByText(
      'Nothing changes in Cloudflare until you press Set up hosting.',
    ),
  ).toBeVisible()

  // an existing bucket; the domain alone; another domain
  await first(page).fill('books')
  await expect(hints.nth(1)).toHaveText(
    'Kept in the R2 bucket pb-books-example-com, which is there already.',
  )
  await first(page).fill('')
  await expect(hints.nth(0)).toHaveText(
    'Your site: https://example.com. Leave the first part empty to use example.com itself.',
  )
  await page.locator('.pk-set-addr-domain .pk-fld').click()
  await page.getByRole('option', { name: 'mybooks.org' }).click()
  await expect(hints).toHaveText([
    'Your site: https://mybooks.org. Leave the first part empty to use mybooks.org itself.',
    'Kept in a new R2 bucket, pb-mybooks-org.',
  ])
  expect(await paintsOnTop(fld(first(page)))).toBe(true)
})

test('HS07 Wrong address: the message in the lines’ place, Set up hosting off; a right part takes it away', async ({
  page,
}) => {
  await open(page, 'Wrong address')
  const message = page.getByText('Use a–z, 0–9 and hyphens, like books.')
  await expect(message).toBeVisible()
  await expect(page.locator('.pk-set-hints > p')).toHaveCount(0)
  expect(await css(fld(first(page)), 'box-shadow')).toBe(WRONG)
  await expect(button(page, 'Set up hosting')).toBeDisabled()
  await first(page).fill('my-photos')
  await expect(message).toHaveCount(0)
  await expect(page.locator('.pk-set-hints > p').nth(0)).toHaveText(
    'Your site: https://my-photos.example.com. Leave the first part empty to use example.com itself.',
  )
  await expect(button(page, 'Set up hosting')).toBeEnabled()
  // a wrong part is said when the field is left, not while typing
  await first(page).fill('My Photos')
  await expect(message).toHaveCount(0)
  await expect(button(page, 'Set up hosting')).toBeDisabled()
  await first(page).blur()
  await expect(message).toBeVisible()
})

test('HS08 No domain: the stop 93.5 and three commands 24 in; Check again opens the address', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, 'No domain')
  await expectSteps(page, [46, 195.5, 46])
  await expectBox(fail(page), {
    x: BODY,
    y: TOP + 85,
    width: 388,
    height: 93.5,
  })
  await expect(fail(page)).toContainText(
    'This account has no active domain yet',
  )
  await expect(fail(page)).toContainText(
    'Waiting for nameservers: mybooks.org. It can take up to 24 hours.',
  )
  const y = TOP + 200.5
  await expectBox(out(page, 'Add a domain'), { x: BODY + 24, y, width: 124 })
  await expectBox(out(page, 'Buy a domain'), { x: COL + 188, y, width: 122 })
  await expectBox(button(page, 'Check again'), { x: COL + 318, y, width: 94 })
  expect(await paintsOnTop(out(page, 'Buy a domain'))).toBe(true)
  // step 1 is done and can be changed
  await expect(
    steps(page).nth(0).getByRole('link', { name: 'Change' }),
  ).toBeVisible()

  await button(page, 'Check again').click()
  await expect(said(page, 'Checking the account’s domains')).toHaveCount(1)
  await expect(
    steps(page).nth(0).getByRole('link', { name: 'Change' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await page.clock.runFor(1500)
  await expect(fail(page)).toHaveCount(0)
  await expect(first(page)).toBeFocused()
  await expectSteps(page, [46, 207.48, 46])
})
