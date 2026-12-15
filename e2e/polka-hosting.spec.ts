import type { Locator, Page, Route } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Settings › Hosting in the new tree (Designer Spec rd-prod-w7 §7 P45b, Musts HK01–HK12): the keys way on the keys
// machine, compared with `/uikit/#/full/settings-hosting?scenario=<name>&still=1` (rects relative to the bar's
// corner within 0.5 px, type and words). The product types the kit's sample values. Known differences: the
// product's own origin in the CORS policy, real check times, and no `Set up automatically instead` (P45c). Every
// request to R2 is answered here; a check's answer comes through the hosting seam (`__photobooksHosting`).

declare global {
  interface Window {
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
    __photobooksHosting?: {
      holdCheck: () => void
      answerCheck: (answer: string) => void
    }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const R2 = 'https://*.r2.cloudflarestorage.com/**'

/** The kit's sample (`demo/hosting.ts` `SAMPLE_KEYS`, `KEPT_KEYS`, `SAMPLE_SECRET`, `WRONG_KEYS`). */
const ACCOUNT = '0f3a9c51e2b74d0a8c66f1e9d3b241c2'
const BUCKET = 'thailand-books'
const KEY = 'a'.repeat(28) + '9f2c'
const SECRET = 'b'.repeat(64)
const SITE = 'https://photos.example.com'

test.use({ viewport: { width: 1440, height: 900 } })

/** R2 answers every request with open CORS: a check of a right key passes. */
async function routeR2(page: Page) {
  const reply = (route: Route) =>
    route.fulfill({
      status: route.request().method() === 'OPTIONS' ? 204 : 200,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, HEAD, PUT, DELETE',
        'access-control-allow-headers': '*',
        'access-control-expose-headers': 'ETag',
      },
      body: '',
    })
  await page.route(R2, reply)
}

/** `?ui=polka` on Start with the library folder `Polka` (OPFS) chosen. */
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
  await routeR2(page)
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
}

const settings = (page: Page) => page.locator('.po-settings')
const field = (page: Page, label: string) =>
  settings(page).getByRole('textbox', { name: label, exact: true })
const secret = (page: Page) => settings(page).getByLabel('Secret access key')
const connectButton = (page: Page) =>
  settings(page).getByRole('button', { name: /^(Connect|Checking…)$/ })
const card = (page: Page) => settings(page).locator('.pk-set-card')

/** Opens Settings on Hosting through its test API; with no key, the setup way opens first (P45c): its link opens
 *  the keys way, which then stands for the rest of the tab. */
async function openHosting(page: Page) {
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  await expect(settings(page).locator('.pk-set-title')).toHaveText('Hosting')
  const keysWay = settings(page).getByRole('link', {
    name: 'Already have a bucket? Enter its keys yourself',
  })
  await expect(
    settings(page).locator('.pk-set-col .pk-set-row').or(keysWay).first(),
  ).toBeVisible()
  if (await keysWay.isVisible()) await keysWay.click()
  await expect(
    settings(page).locator('.pk-set-col .pk-set-row').first(),
  ).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Types the five values, each field left with Tab. */
async function fill(
  page: Page,
  values: { account: string; bucket: string; key: string; site: string },
  typedSecret = SECRET,
) {
  await field(page, 'Account ID').fill(values.account)
  await field(page, 'Bucket').fill(values.bucket)
  await field(page, 'Access key ID').fill(values.key)
  await secret(page).fill(typedSecret)
  await field(page, 'Site address').fill(values.site)
  await field(page, 'Site address').press('Tab')
}

const RIGHT = { account: ACCOUNT, bucket: BUCKET, key: KEY, site: SITE }

/** The next check waits for `answer`. */
const holdCheck = (page: Page) =>
  page.evaluate(() => {
    const seam = window.__photobooksHosting
    if (!seam) throw new Error('no hosting seam')
    seam.holdCheck()
  })
const answerCheck = (page: Page, answer: string) =>
  page.evaluate((a) => {
    const seam = window.__photobooksHosting
    if (!seam) throw new Error('no hosting seam')
    seam.answerCheck(a)
  }, answer)

/** Five right values, `Connect`, the kept key's page. */
async function connected(page: Page) {
  await library(page)
  await openHosting(page)
  await fill(page, RIGHT)
  await connectButton(page).click()
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
}

type Part = Record<string, number | string>
type Parts = Record<string, Part[]>

const PARTS = {
  page: '.pk-set',
  col: '.pk-set-col',
  title: '.pk-set-title',
  lead: '.pk-set-lead',
  rows: '.pk-set-col .pk-set-row',
  labels: '.pk-set-col .pk-label',
  inputs: '.pk-set-col .pk-fld',
  hints: '.pk-set-col .pk-hint',
  msgs: '.pk-set-col .pk-msg',
  fail: '.pk-set-col .pk-fail',
  foot: '.pk-set-foot',
  footButtons: '.pk-set-foot button',
  card: '.pk-set-card',
  steps: '.pk-set-help li',
  marked: '.pk-set-help li[data-marked]',
  copy: '.pk-set-copy',
  state: '.pk-set-state',
  facts: '.pk-set-state .pk-finish-check-pages',
  readRows: '.pk-set-facts',
  note: '.pk-set-state-note',
  values: '.pk-set-value',
  cmds: '.pk-set-cmds button',
  modal: '.pk-modal',
}

/** Rects relative to the bar's corner, type and words of the section's parts, once every colour and rise has settled
 *  (the spinner's endless turn aside). */
async function measure(page: Page): Promise<Parts> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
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
            outline: cs.borderColor,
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
    `/uikit/#/full/settings-hosting?scenario=${encodeURIComponent(scenario)}&still=1`,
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
  return kit
}

/** The product's own: the column's and the page's height (no swap link until P45c), the CORS policy's origin. */
const OWN: Partial<Record<string, readonly string[]>> = {
  page: ['h', 'text'],
  col: ['h', 'text'],
  card: ['text'],
  steps: ['text'],
  copy: ['text'],
  marked: ['text'],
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

/** The kept key's own: the time it was checked (the kit's `today at 14:02`). */
const KEPT_TIME = { facts: ['text', 'w', 'x'], state: ['text'] } as const

/** RGBA of a field's frame: the middle of its left edge. */
async function edgeOf(box: Locator): Promise<number[]> {
  const b = await box.boundingBox()
  if (b === null) throw new Error('not visible')
  const [rgba = []] = await pixelsAt(box, [{ x: 0.5, y: b.height / 2 }])
  return rgba
}

/** Ink (dark or coloured) pixels in `box`, on a grid of every pixel across and every 2 down. */
async function inkAlong(box: Locator): Promise<number> {
  const b = await box.boundingBox()
  if (b === null) throw new Error('not visible')
  const points = Array.from({ length: Math.floor(b.height / 2) }, (_, row) =>
    Array.from({ length: Math.floor(b.width) }, (_, x) => ({
      x,
      y: row * 2,
    })),
  ).flat()
  const px = await pixelsAt(box, points)
  return px.filter(([r = 255, g = 255, bl = 255]) => r + g + bl < 3 * 200)
    .length
}

/** The fields' frames, product then kit, for the outline paint check. */
async function edges(page: Page): Promise<number[][]> {
  const boxes = settings(page).locator('.pk-set-col .pk-fld')
  const out: number[][] = []
  for (let i = 0; i < 5; i++) out.push(await edgeOf(boxes.nth(i)))
  return out
}

async function kitEdges(page: Page, scenario: string): Promise<number[][]> {
  await page.goto(
    `/uikit/#/full/settings-hosting?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  const boxes = page.locator('.pk-set-col .pk-fld')
  await expect(boxes).toHaveCount(5)
  const out: number[][] = []
  for (let i = 0; i < 5; i++) out.push(await edgeOf(boxes.nth(i)))
  return out
}

/** Which of the five fields have a frame unlike the first unmarked one. */
const outlinedOf = (frames: number[][], plain: number[]) =>
  frames.map((f) => f.some((v, k) => Math.abs(v - (plain[k] ?? 0)) > 8))

test('HK01: no key: the five fields, the help card with this origin’s CORS policy; Copy copies it, Copied 2 s', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await library(page)
  await openHosting(page)
  await expect(
    settings(page)
      .getByRole('navigation', { name: 'Settings' })
      .getByRole('link'),
  ).toHaveText(['Library', 'Hosting', 'Print shops', 'Site'])
  await expect(settings(page).locator('.pk-set-col .pk-set-row')).toHaveCount(5)
  await expect(connectButton(page)).toBeDisabled()
  // the link to the setup way (P45c)
  await expect(settings(page).locator('.pk-set-swap')).toHaveText(
    'Set up automatically instead',
  )
  const origin = await page.evaluate(() => location.origin)
  await expect(card(page).locator('.pk-set-copy')).toContainText(
    `"AllowedOrigins": ["${origin}"]`,
  )
  const word = card(page).locator('.pk-set-copy-link [data-on]')
  await expect(word).toHaveText('Copy')
  await card(page).locator('.pk-set-copy-link').click()
  const copiedAt = Date.now()
  await expect(word).toHaveText('Copied')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(`"AllowedOrigins": ["${origin}"]`)
  expect(copied).toContain('"MaxAgeSeconds": 3600')
  await expect(word).toHaveText('Copy', { timeout: 4000 })
  expect(Date.now() - copiedAt).toBeGreaterThanOrEqual(1500)

  const product = await measure(page)
  expect(product.page?.[0]?.w).toBeGreaterThan(0)
  expectParity(product, await measureKit(page, 'Not connected, the keys'))
})

test('HK02: five right shapes turn Connect on; equals the kit', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await fill(page, RIGHT)
  await expect(connectButton(page)).toBeEnabled()
  // the address is tidied on leaving it
  await field(page, 'Site address').fill('Photos.Example.com')
  await field(page, 'Site address').press('Tab')
  await expect(field(page, 'Site address')).toHaveValue(SITE)
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Five right values'))
})

test('HK03: a wrong shape, when its field is left: the kit’s sentence, painted; the product’s own for http', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await fill(page, {
    account: '0f3a9c51e2b74d0a8c66f1e9d3b',
    bucket: 'Thailand_Books',
    key: KEY.replace('9f2c', 'aaaa'),
    site: 'https://pub-41c2a0.r2.dev',
  })
  const msgs = settings(page).locator('.pk-set-col .pk-msg')
  await expect(msgs).toHaveText([
    'The account ID is 32 characters, 0–9 and a–f.',
    'A bucket’s name is 3 to 63 characters: a–z, 0–9 and hyphens.',
    'Use the custom domain. The r2.dev address is for testing only.',
  ])
  await expect(connectButton(page)).toBeDisabled()
  // the sentence is painted, not only in the tree
  expect(await inkAlong(msgs.first().locator('span'))).toBeGreaterThan(10)
  const product = await measure(page)

  // a code the kit has no sentence for: the product's own (`hostingWords`)
  await field(page, 'Site address').fill('http://books.example.com')
  await field(page, 'Site address').press('Tab')
  await expect(msgs.last()).toHaveText('Use https://.')

  expectParity(product, await measureKit(page, 'Wrong shapes'))
})

test('HK04: Connect: Checking…, the fields read-only; equals the kit', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await fill(page, RIGHT)
  await holdCheck(page)
  await connectButton(page).click()
  await expect(connectButton(page)).toHaveText('Checking…')
  for (const label of ['Account ID', 'Bucket', 'Access key ID', 'Site address'])
    await expect(field(page, label)).toHaveAttribute('readonly', '')
  await expect(secret(page)).toHaveAttribute('readonly', '')
  await expect(settings(page).locator('.pk-set-said')).toHaveText(
    'Checking the key',
  )
  const product = await measure(page)
  await answerCheck(page, 'key')
  expectParity(product, await measureKit(page, 'Checking'))
})

for (const { code, scenario, outlined, marked } of [
  {
    code: 'key',
    scenario: 'Check failed',
    outlined: [false, false, true, true, false],
    marked: 0,
  },
  {
    code: 'cors',
    scenario: 'Check failed, uploads blocked',
    outlined: [false, false, false, false, false],
    marked: 1,
  },
  {
    code: 'bucket',
    scenario: 'Check failed, no bucket',
    outlined: [true, true, false, false, false],
    marked: 0,
  },
]) {
  test(`HK05–HK07 ${code}: the kit’s block with the bucket typed, the outlines painted, the secret kept in its field`, async ({
    page,
  }) => {
    await library(page)
    await openHosting(page)
    await fill(page, RIGHT)
    await holdCheck(page)
    await connectButton(page).click()
    await answerCheck(page, code)
    await expect(settings(page).locator('.pk-fail')).toBeVisible()
    await expect(
      settings(page).locator('.pk-set-help li[data-marked]'),
    ).toHaveCount(marked)
    // a failed check leaves the secret in its field, so another field can be corrected
    await expect(secret(page)).toHaveValue(SECRET)
    await expect(connectButton(page)).toBeEnabled()
    const product = await measure(page)
    const frames = await edges(page)
    const plainAt = outlined.indexOf(false)
    expect(outlinedOf(frames, frames[plainAt] ?? [])).toEqual(outlined)

    const kit = await measureKit(page, scenario)
    expectParity(product, kit)
    // the same frames as the kit's
    const kitFrames = await kitEdges(page, scenario)
    expect(outlinedOf(kitFrames, kitFrames[plainAt] ?? [])).toEqual(outlined)
    frames.forEach((f, i) => {
      f.forEach((v, k) => {
        expect(Math.abs(v - (kitFrames[i]?.[k] ?? 0))).toBeLessThanOrEqual(8)
      })
    })
  })
}

test('HK05 other: the product’s sentence in the block, nothing outlined, focus on Connect', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await fill(page, RIGHT)
  await holdCheck(page)
  await connectButton(page).click()
  await answerCheck(page, 'other')
  await expect(settings(page).locator('.pk-fail-h')).toHaveText(
    'Something went wrong. Try again.',
  )
  await expect(connectButton(page)).toBeFocused()
  await expect(settings(page).locator('[data-invalid]')).toHaveCount(0)
})

test('HK08: connected: the summary rows, Checked today, painted; equals the kit', async ({
  page,
}) => {
  await connected(page)
  const values = settings(page).locator('.pk-set-value')
  await expect(values).toHaveText([
    'photos.example.com',
    BUCKET,
    ACCOUNT,
    '…9f2c',
    'Kept on this computer, never shown',
  ])
  await expect(
    settings(page).locator('.pk-set-state .pk-finish-check-pages'),
  ).toHaveText(/^Checked today at \d\d:\d\d$/)
  await expect(
    settings(page).getByRole('button', { name: 'Check again' }),
  ).toBeFocused()
  await expect(settings(page).locator('.pk-set-card')).toHaveCount(0)
  expect(
    await inkAlong(settings(page).locator('.pk-set-state')),
  ).toBeGreaterThan(10)
  expect(await inkAlong(values.nth(1))).toBeGreaterThan(10)
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Connected'), KEPT_TIME)
})

test('HK09, HK10: Check again: busy; a failed re-check: the third sentence and Checked <when>., the key kept', async ({
  page,
}) => {
  await connected(page)
  await holdCheck(page)
  await settings(page).getByRole('button', { name: 'Check again' }).click()
  await expect(
    settings(page).getByRole('button', { name: 'Checking…' }),
  ).toBeVisible()
  await expect(
    settings(page).getByRole('button', { name: 'Replace key…' }),
  ).toBeDisabled()
  // the kit's still scenario has no pointer over the button; busy reads in --ink-2 once the colour settles
  await page.mouse.move(0, 0)
  await expect(
    settings(page).getByRole('button', { name: 'Checking…' }),
  ).toHaveCSS('color', 'rgb(91, 95, 89)')
  const checking = await measure(page)
  await answerCheck(page, 'key')
  await expect(settings(page).locator('.pk-fail-r')).toHaveText(
    /^It may have been deleted or replaced\. Replace the key to publish again\. Checked today at \d\d:\d\d\.$/,
  )
  await expect(
    settings(page).getByRole('button', { name: 'Replace key…' }),
  ).toBeFocused()
  await expect(settings(page).locator('.pk-set-value').nth(3)).toHaveText(
    '…9f2c',
  )
  const failed = await measure(page)
  expectParity(
    checking,
    await measureKit(page, 'Checking a kept key'),
    KEPT_TIME,
  )
  expectParity(failed, await measureKit(page, 'Re-check failed'), {
    ...KEPT_TIME,
    fail: ['text', 'w'],
  })
})

test('HK11: Replace key…: the kept account, bucket and address, the key fields empty; Cancel returns; a right check replaces', async ({
  page,
}) => {
  await connected(page)
  await settings(page).getByRole('button', { name: 'Replace key…' }).click()
  await expect(field(page, 'Account ID')).toHaveValue(ACCOUNT)
  await expect(field(page, 'Bucket')).toHaveValue(BUCKET)
  await expect(field(page, 'Site address')).toHaveValue(SITE)
  await expect(field(page, 'Access key ID')).toHaveValue('')
  await expect(secret(page)).toHaveValue('')
  await expect(field(page, 'Access key ID')).toBeFocused()
  const product = await measure(page)
  await settings(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(settings(page).locator('.pk-set-value').nth(3)).toHaveText(
    '…9f2c',
  )

  await settings(page).getByRole('button', { name: 'Replace key…' }).click()
  await field(page, 'Access key ID').fill('c'.repeat(28) + '7d1e')
  await secret(page).fill('d'.repeat(64))
  await secret(page).press('Tab')
  await connectButton(page).click()
  await expect(settings(page).locator('.pk-set-value').nth(3)).toHaveText(
    '…7d1e',
  )
  expectParity(product, await measureKit(page, 'Replace key'))
})

test('HK12: Forget key…: the kit’s question; Forget key → the keys way, empty, focus on Account ID', async ({
  page,
}) => {
  await connected(page)
  await settings(page).getByRole('button', { name: 'Forget key…' }).click()
  const dialog = page.getByRole('alertdialog', {
    name: 'Forget the hosting key?',
  })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('The site you published stays online.')
  // the question rises in (420 ms): measure where it stands, as the kit's still scenario does
  await expect(page.locator('.pk-modal[data-entering]')).toHaveCount(0)
  const product = await measure(page)
  await dialog.getByRole('button', { name: 'Forget key' }).click()
  await expect(field(page, 'Account ID')).toHaveValue('')
  await expect(field(page, 'Account ID')).toBeFocused()
  await expect(card(page)).toBeVisible()
  // gone from this computer: Hosting opened again reads no key
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await openHosting(page)
  await expect(field(page, 'Account ID')).toHaveValue('')
  // the question stands in the middle of the window, and the kit's window is taller by its `#/full` bar
  expectParity(product, await measureKit(page, 'Forget key'), {
    ...KEPT_TIME,
    modal: ['y'],
  })
})

test('the secret: in its field only, never in the page’s markup, storage, the address, an aria- text or a title', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await fill(page, RIGHT)
  await holdCheck(page)
  await connectButton(page).click()
  const leaks = () =>
    page.evaluate((s) => {
      const attrs = [...document.querySelectorAll('*')].flatMap((el) =>
        [...el.attributes]
          .filter((a) => a.name.startsWith('aria-') || a.name === 'title')
          .map((a) => a.value),
      )
      return {
        markup: document.documentElement.outerHTML.includes(s),
        // React writes a controlled input's value as its attribute: the field must be uncontrolled
        valueAttr: [...document.querySelectorAll('input')].some(
          (el) => el.getAttribute('value')?.includes(s) === true,
        ),
        attrs: attrs.some((v) => v.includes(s)),
        local: JSON.stringify(Object.entries(localStorage)).includes(s),
        session: JSON.stringify(Object.entries(sessionStorage)).includes(s),
        url: location.href.includes(s),
      }
    }, SECRET)
  const none = {
    markup: false,
    valueAttr: false,
    attrs: false,
    local: false,
    session: false,
    url: false,
  }
  expect(await leaks()).toEqual(none)
  await answerCheck(page, 'key')
  await expect(settings(page).locator('.pk-fail')).toBeVisible()
  expect(await leaks()).toEqual(none)
  // leaving Settings empties the field: it opens empty again
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  await expect(secret(page)).toHaveValue('')
})
