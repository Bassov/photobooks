import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Hosting section, the keys typed by hand and not connected (redesign stage rd-settings, item T6):
// Designer spec `rd-settings` 3 (page commands, `OutLink`, `FormFoot`, the fail block, `HelpCard`, `CopyBlock`),
// 4.4 and its T6 check line. Numbers are the Studio's `14d` and board `50` (figs 3, 5) in
// `shared/design/rd-settings/out/measure.json`, the card 392 wide (spec 0); sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const WRONG = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'
const READ = 'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px inset'
const SECRET =
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
const CORS = `[{
  "AllowedOrigins": ["https://polka.example"],
  "AllowedMethods": ["GET", "HEAD", "PUT", "DELETE"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}]`
const LABELS = [
  'Account ID',
  'Bucket',
  'Access key ID',
  'Secret access key',
  'Site address',
] as const
type Label = (typeof LABELS)[number]

test.use({ viewport: { width: 1440, height: 900 } })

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

/** The clock's stopped time; the page loads on it. */
const START = new Date('2026-01-05T10:00:00Z').getTime()

/** Installs the page's clock stopped, before the page loads: a scenario's timers start at the stopped time, so a
 *  slow load moves nothing and only `runFor` moves them, exactly (a moment that stands 3 s is due at 3000). */
async function stopClock(page: Page) {
  await page.clock.install({ time: START })
  await page.clock.pauseAt(START + 1000)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const field = (page: Page, label: Label) =>
  page.getByRole('textbox', { name: label, exact: true })
/** The field's box (the outline is on the group around the input). */
const fld = (page: Page, label: Label) =>
  page
    .locator('.pk-set-row')
    .filter({ has: field(page, label) })
    .locator('.pk-fld')
const row = (page: Page, label: Label) =>
  page.locator('.pk-set-row').filter({ has: field(page, label) })
const connect = (page: Page) => page.locator('.pk-set-foot .pk-btn')
const card = (page: Page) =>
  page.getByRole('region', { name: 'How to get the keys' })
const failHead = (page: Page) => page.locator('.pk-fail-h')

/** Which of the five fields wear the wrong outline. */
async function outlined(page: Page) {
  const out: Label[] = []
  // the state, not the paint: a field in hand wears the same 1.5 px ink, and the outline eases in (HK05 reads
  // the colour once at rest)
  for (const l of LABELS)
    if ((await fld(page, l).getAttribute('data-invalid')) !== null) out.push(l)
  return out
}

/** The rows of `14d` (no message): tops and heights. */
async function expectRows(page: Page) {
  const rows: [Label, number, number][] = [
    ['Account ID', 183.13, 66.59],
    ['Bucket', 259.72, 28],
    ['Access key ID', 297.72, 28],
    ['Secret access key', 335.72, 66.59],
    ['Site address', 412.31, 49.8],
  ]
  for (const [l, y, height] of rows)
    await expectBox(row(page, l), { x: 388, y, width: 420, height })
}

/** The card and its block to copy at 1440 (spec 0, `14d`). */
async function expectCard(page: Page) {
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 488.44 })
  await expectBox(page.locator('.pk-set-copy'), {
    x: 868,
    y: 310.94,
    width: 352,
    height: 155.38,
  })
}

test.describe('kit-next settings keys (T6)', () => {
  test('HK01: five placeholders, Connect off, the foot, the link and the card', async ({
    page,
  }) => {
    await open(page, 'Not connected, the keys')
    await expectRows(page)
    const placeholders = [
      '32 characters',
      'my-books',
      '32 characters',
      '64 characters',
      'https://books.example.com',
    ]
    for (const [i, l] of LABELS.entries()) {
      await expect(field(page, l)).toHaveValue('')
      await expect(field(page, l)).toHaveAttribute(
        'placeholder',
        placeholders[i] ?? '',
      )
    }
    await expect(field(page, 'Secret access key')).toHaveAttribute(
      'type',
      'password',
    )
    await expect(field(page, 'Secret access key')).toHaveAttribute(
      'autocomplete',
      'off',
    )
    // the foot 14 under the rows, the link 16 under the foot
    await expectBox(page.locator('.pk-set-foot'), {
      x: 388,
      y: 476.11,
      width: 420,
      height: 28,
    })
    await expect(page.locator('.pk-set-foot > p')).toHaveText(
      'Kept on this computer. Sent only to Cloudflare.',
    )
    await expectBox(page.locator('.pk-set-swap'), { y: 520.11 })
    await expect(page.locator('.pk-set-swap')).toHaveText(
      'Set up automatically instead',
    )
    // Connect off: --yellow-off, the words at 0.42
    const c = connect(page)
    await expect(c).toHaveText('Connect')
    await expect(c).toBeDisabled()
    await expectBox(c, { width: 74, height: 28 })
    expect(await css(c, 'background-color')).toBe(
      'color(srgb 0.987451 0.929255 0.622431)',
    )
    expect(await css(c, 'color')).toBe('rgba(18, 19, 17, 0.42)')
    expect(await css(c, 'font-size')).toBe('12.5px')
    expect(await css(c, 'font-weight')).toBe('600')
    await expect(page.locator('.pk-fail')).toHaveCount(0)
    await expectCard(page)
    // the card: title, five steps, the out link
    await expect(card(page).locator('h3')).toHaveText('How to get the keys')
    await expect(card(page).locator('li')).toHaveCount(5)
    const tops = [177.19, 222.44, 267.69, 475.31, 538.69]
    for (const [i, y] of tops.entries())
      await expectBox(card(page).locator('li').nth(i), { y, width: 352 })
    const out = card(page).getByRole('link', {
      name: 'Cloudflare’s page about R2 tokens, opens in a new tab',
    })
    await expect(out).toHaveAttribute('target', '_blank')
    await expect(out).toHaveAttribute('rel', 'noreferrer')
    expect(await css(out.locator('svg'), 'width')).toBe('11px')
    expect(await css(out.locator('svg'), 'color')).toBe(INK_2)
    // the code face for what is copied letter for letter, the interface face for the address
    expect(await css(fld(page, 'Account ID'), 'font-family')).toContain(
      'Geist Mono',
    )
    expect(await css(fld(page, 'Site address'), 'font-family')).not.toContain(
      'Geist Mono',
    )
  })

  test('HK01: typing five right values turns Connect on; a shape is checked when its field is left', async ({
    page,
  }) => {
    await open(page, 'Not connected, the keys')
    // an endpoint's address gives its ID when left
    await field(page, 'Account ID').fill(
      'https://0f3a9c51e2b74d0a8c66f1e9d3b241c2.r2.cloudflarestorage.com',
    )
    await field(page, 'Bucket').focus()
    await expect(field(page, 'Account ID')).toHaveValue(
      '0f3a9c51e2b74d0a8c66f1e9d3b241c2',
    )
    await field(page, 'Bucket').fill('thailand-books')
    await field(page, 'Access key ID').fill('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
    await field(page, 'Secret access key').fill(SECRET)
    await expect(connect(page)).toBeDisabled()
    await field(page, 'Site address').fill('photos.example.com')
    // the button follows the shapes on every change, before the field is left
    await expect(connect(page)).toBeEnabled()
    await field(page, 'Site address').press('Tab')
    await expect(field(page, 'Site address')).toHaveValue(
      'https://photos.example.com',
    )
    // a path is wrong once the field is left, with its own sentence
    await field(page, 'Site address').fill('photos.example.com/books')
    await expect(page.locator('.pk-msg')).toHaveCount(0)
    await field(page, 'Site address').blur()
    await expect(row(page, 'Site address').locator('.pk-msg')).toHaveText(
      'Use the domain alone, without a path.',
    )
    await expect(connect(page)).toBeDisabled()
  })

  test('HK02: Connect on, then busy; the secret is gone from the page', async ({
    page,
  }) => {
    await stopClock(page)
    await open(page, 'Five right values')
    const c = connect(page)
    await expect(c).toBeEnabled()
    expect(await css(c, 'background-color')).toBe(YELLOW)
    expect(await css(c, 'color')).toBe(INK)
    await expect(field(page, 'Secret access key')).toHaveValue(SECRET)
    await c.click()
    // busy: the ring, `Checking…` 105 wide, the yellow kept; the five fields read only
    await expect(c).toHaveText('Checking…')
    await expect(c).toHaveAttribute('data-pending', 'true')
    await expect(c.locator('.pk-spinner')).toHaveCount(1)
    await expectBox(c, { width: 105, height: 28 })
    expect(await css(c, 'background-color')).toBe(YELLOW)
    expect(await css(c, 'color')).toBe(INK)
    for (const l of LABELS)
      await expect(field(page, l)).toHaveAttribute('readonly', '')
    await expect(
      page.getByRole('status').filter({ hasText: 'Checking the key' }),
    ).toHaveCount(1)
    // while checking the field shows its dots, read only (`50` fig 3)
    await expect(field(page, 'Secret access key')).toHaveValue(SECRET)
    await page.clock.runFor(1500)
    await expect(
      page.getByRole('status').filter({ hasText: 'Connected' }),
    ).toHaveCount(1)
    await expect(card(page)).toHaveCount(0)
    // connected: the secret is in no field, attribute or text of the page, and nothing holds it in the DOM
    await expect(field(page, 'Secret access key')).toHaveCount(0)
    expect(await page.content()).not.toContain(SECRET)
    expect(
      await page.evaluate(
        (s) =>
          [...document.querySelectorAll('input')].some((i) => i.value === s),
        SECRET,
      ),
    ).toBe(false)
  })

  test('HK03: three values of the wrong shape, each with its message', async ({
    page,
  }) => {
    await open(page, 'Wrong shapes')
    await expect(row(page, 'Account ID').locator('.pk-msg')).toHaveText(
      'The account ID is 32 characters, 0–9 and a–f.',
    )
    await expect(row(page, 'Bucket').locator('.pk-msg')).toHaveText(
      'A bucket’s name is 3 to 63 characters: a–z, 0–9 and hyphens.',
    )
    await expect(row(page, 'Site address').locator('.pk-msg')).toHaveText(
      'Use the custom domain. The r2.dev address is for testing only.',
    )
    await expect(page.locator('.pk-msg')).toHaveCount(3)
    // `50` fig 5: the rows with their messages
    const rows: [Label, number, number][] = [
      ['Account ID', 183.13, 65.38],
      ['Bucket', 258.51, 65.38],
      ['Access key ID', 333.89, 28],
      ['Secret access key', 371.89, 66.59],
      ['Site address', 448.48, 65.38],
    ]
    for (const [l, y, height] of rows)
      await expectBox(row(page, l), { y, height })
    expect(await outlined(page)).toEqual([
      'Account ID',
      'Bucket',
      'Site address',
    ])
    await expect(connect(page)).toBeDisabled()
    // while wrong, checked on every change: the message goes as soon as the value is right
    await field(page, 'Account ID').fill('0f3a9c51e2b74d0a8c66f1e9d3b241c2')
    await expect(row(page, 'Account ID').locator('.pk-msg')).toHaveCount(0)
    await expect(row(page, 'Account ID').locator('.pk-hint')).toHaveText(
      'In Cloudflare: R2 › Overview › Account details. The S3 endpoint’s address works too.',
    )
  })

  test('HK04: Connect busy, five fields read only; it stands 3 s, then runs on', async ({
    page,
  }) => {
    await stopClock(page)
    await open(page, 'Checking')
    const c = connect(page)
    await expect(c).toHaveText('Checking…')
    await expectBox(c, { width: 105 })
    for (const l of LABELS) {
      await expect(field(page, l)).toHaveAttribute('readonly', '')
      expect(await css(fld(page, l), 'box-shadow')).toBe(READ)
      expect(await css(fld(page, l), 'color')).toBe(INK_2)
    }
    // `50` fig 3 keeps the link at rest while the keys are checked (M177)
    await expect(
      page.getByRole('link', { name: 'Set up automatically instead' }),
    ).not.toHaveAttribute('aria-disabled')
    await page.clock.runFor(3000)
    await expect(
      page.getByRole('status').filter({ hasText: 'Connected' }),
    ).toHaveCount(1)
  })

  test('HK05: the key’s reason, two fields outlined, fail, foot, link, card; Connect succeeds next', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await stopClock(page)
    await open(page, 'Check failed')
    await expectRows(page)
    await expect(failHead(page)).toHaveText(
      'Cloudflare does not recognise the key',
    )
    await expect(page.locator('.pk-fail-r')).toHaveText(
      'Check the access key ID and the secret.',
    )
    await expect(page.locator('.pk-fail')).toHaveAttribute('role', 'alert')
    await expectBox(page.locator('.pk-fail'), {
      x: 388,
      y: 478.11,
      width: 420,
      height: 39.13,
    })
    await expectBox(page.locator('.pk-set-foot'), { y: 529.23, height: 28 })
    await expect(page.locator('.pk-set-foot > p')).toHaveText('')
    await expectBox(page.locator('.pk-set-swap'), { y: 573.23 })
    await expectCard(page)
    expect(await outlined(page)).toEqual(['Access key ID', 'Secret access key'])
    expect(await css(fld(page, 'Access key ID'), 'box-shadow')).toBe(WRONG)
    expect(await css(fld(page, 'Secret access key'), 'box-shadow')).toBe(WRONG)
    await expect(
      fld(page, 'Access key ID').locator('.pk-fld-wrong'),
    ).toBeVisible()
    await expect(row(page, 'Access key ID').locator('.pk-msg')).toHaveCount(0)
    // painted once: the fail block, the card's block to copy and Connect are what the pointer would hit
    for (const loc of [
      failHead(page),
      page.locator('.pk-set-copy > pre'),
      connect(page),
    ]) {
      const b = await box(loc)
      const hit = await page.evaluate(
        ([x, y]) =>
          document
            .elementFromPoint(x ?? 0, y ?? 0)
            ?.closest('.pk-fail-h, .pk-set-copy, .pk-btn')?.className ?? '',
        [b.x + b.width / 2, b.y + b.height / 2],
      )
      expect(hit, loc.toString()).not.toBe('')
    }
    // `Copy` reads `Copied` for 2000 ms; the box does not move; the text copied is the unbroken policy
    const copy = page.locator('.pk-set-copy-link')
    const before = await box(copy)
    await expect(copy).toHaveAccessibleName('Copy')
    expect(await css(copy, 'font-size')).toBe('12px')
    await copy.click()
    await expect(copy).toHaveAccessibleName('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CORS)
    expect(await box(copy)).toEqual(before)
    await page.clock.runFor(1999)
    await expect(copy).toHaveAccessibleName('Copied')
    await page.clock.runFor(1)
    await expect(copy).toHaveAccessibleName('Copy')
    expect(await box(copy)).toEqual(before)
    // an outline goes when its field changes
    await field(page, 'Access key ID').fill('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab')
    expect(await outlined(page)).toEqual(['Secret access key'])
    // it failed once: the next Connect succeeds
    await connect(page).click()
    await page.clock.runFor(1500)
    await expect(
      page.getByRole('status').filter({ hasText: 'Connected' }),
    ).toHaveCount(1)
  })

  test('HK06: the CORS reason marks step 3 of the card, no field outlined', async ({
    page,
  }) => {
    await open(page, 'Check failed, uploads blocked')
    await expect(failHead(page)).toHaveText(
      'Cloudflare blocked the upload from this page',
    )
    await expect(page.locator('.pk-fail-r')).toHaveText(
      'Add the CORS policy of step 3, then connect again.',
    )
    expect(await outlined(page)).toEqual([])
    const steps = card(page).locator('li')
    await expect(steps.nth(2)).toHaveAttribute('data-marked', 'true')
    expect(await css(steps.nth(2), 'background-color')).toBe(FILL)
    for (const i of [0, 1, 3, 4])
      await expect(steps.nth(i)).not.toHaveAttribute('data-marked')
  })

  test('HK07: no bucket outlines the account and the bucket', async ({
    page,
  }) => {
    await open(page, 'Check failed, no bucket')
    await expect(failHead(page)).toHaveText(
      'There is no bucket “thailand-books” in this account',
    )
    await expect(page.locator('.pk-fail-r')).toHaveText(
      'Check the account ID and the bucket’s name.',
    )
    expect(await outlined(page)).toEqual(['Account ID', 'Bucket'])
    await expect(card(page).locator('li[data-marked]')).toHaveCount(0)
  })

  test('outlines per reason, six; focus on the first outlined field or on Connect', async ({
    page,
  }) => {
    const cases: [string, string, Label[]][] = [
      [
        'key',
        'Cloudflare does not recognise the key',
        ['Access key ID', 'Secret access key'],
      ],
      [
        'denied',
        'The key cannot write to “thailand-books”',
        ['Access key ID', 'Secret access key'],
      ],
      [
        'bucket',
        'There is no bucket “thailand-books” in this account',
        ['Account ID', 'Bucket'],
      ],
      ['cors', 'Cloudflare blocked the upload from this page', []],
      ['offline', 'This computer is offline', []],
      ['timeout', 'Cloudflare did not answer in 15 seconds', []],
    ]
    await stopClock(page)
    for (const [why, head, fields] of cases) {
      // the same address again: leave first, so the demo starts afresh
      await page.goto('about:blank')
      await open(page, 'Five right values')
      await page.evaluate((w) => {
        ;(window as unknown as { pkHostingAnswer?: string }).pkHostingAnswer = w
      }, why)
      await connect(page).click()
      await page.clock.runFor(1500)
      await expect(failHead(page), why).toHaveText(head)
      expect(await outlined(page), why).toEqual(fields)
      const first = fields[0]
      await expect(
        first ? field(page, first) : connect(page),
        why,
      ).toBeFocused()
      await expect(card(page).locator('li[data-marked]'), why).toHaveCount(
        why === 'cors' ? 1 : 0,
      )
    }
  })
})

test.describe('kit-next settings keys (T6), window 900', () => {
  test.use({ viewport: { width: 900, height: 1400 } })

  test('900 with the keys: the card under the column', async ({ page }) => {
    await open(page, 'Check failed')
    await expect(page.locator('.pk-set')).toHaveAttribute('data-form', 'under')
    await expectBox(card(page), {
      x: 204,
      y: 616.83,
      width: 420,
      height: 470.31,
    })
  })
})
