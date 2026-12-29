import type { Locator, Page, Route } from '@playwright/test'
import { routeCloudflare, TOKEN, type Cf } from './fixtures/cloudflareRelay'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { PERF_BUDGETS } from './perf/budgets'
import {
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
} from './perf/perfFixture'

// Settings › Hosting, the setup way in the new tree (Designer Spec rd-prod-w7 §7 P45c, HS01–HS12, Musts H7–H15)
// on the setup machine, compared with `/uikit/#/full/settings-hosting-setup?scenario=<name>&still=1` (rects relative
// to the bar's corner within 0.5 px, type and words). Cloudflare is the publish tests' fake (`cloudflareRelay`):
// nothing leaves the page. Known differences: the fake account's name and id, the product's token template link,
// and the address the product types where the kit's sample has its own.

declare global {
  interface Window {
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

/** The hosting seam's setup hooks (`__photobooksHosting`, typed for its check hooks in `polka-hosting.spec.ts`). */
interface SetupSeam {
  holdSetupAt: (row: number) => void
  releaseSetup: () => void
  failSetupRow: (row: number, code: string) => void
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const ACCOUNT = '0123456789abcdef0123456789abcdef'
const SITE = 'photos.example.com'
const BUCKET = 'pb-photos-example-com'

test.use({ viewport: { width: 1440, height: 900 } })

/** `/` on Start with the library folder `Polka` (OPFS) chosen, Cloudflare and R2 faked. */
async function library(page: Page, query = ''): Promise<Cf> {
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
  const cf = await routeCloudflare(page)
  cf.zones = [
    { id: 'z1', name: 'example.com', status: 'active' },
    { id: 'z2', name: 'mybooks.org', status: 'active' },
  ]
  await page.goto(`/${query.replace(/^&/, '?')}`)
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  return cf
}

const settings = (page: Page) => page.locator('.po-settings')
const tokenField = (page: Page) =>
  settings(page).getByLabel('Setup token', { exact: true })
const continueButton = (page: Page) =>
  settings(page).getByRole('button', { name: /^(Continue|Checking…)$/ })
const step = (page: Page, n: number) =>
  settings(page)
    .locator('.pk-set-step')
    .nth(n - 1)
const runRow = (page: Page, n: number) =>
  settings(page)
    .locator('.pk-set-run > li')
    .nth(n - 1)
const first = (page: Page) =>
  settings(page).getByRole('textbox', { name: 'First part of the address' })

/** Opens Settings on Hosting through its test API: with no key, the setup way. */
async function openHosting(page: Page) {
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  await expect(settings(page).locator('.pk-set-title')).toHaveText('Hosting')
  await expect(settings(page).locator('.pk-set-steps')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** A token of the right shape, `Continue`: step 2 opens. */
async function toAddress(page: Page) {
  await tokenField(page).fill(TOKEN)
  await continueButton(page).click()
  await expect(step(page, 2)).toHaveAttribute('aria-current', 'step')
}

/** Step 2 with the kit's address: `photos` on `example.com`. */
async function photos(page: Page) {
  await toAddress(page)
  await first(page).fill('photos')
  await first(page).press('Tab')
}

/** One of the seam's setup hooks with its arguments (dev and test-fixture builds only). */
const seamCall = (
  page: Page,
  hook: keyof SetupSeam,
  args: readonly (number | string)[] = [],
) =>
  page.evaluate(
    ([name, rest]) => {
      const api = (window as unknown as { __photobooksHosting?: SetupSeam })
        .__photobooksHosting
      if (!api) throw new Error('no hosting seam')
      ;(api[name] as (...a: readonly (number | string)[]) => void)(...rest)
    },
    [hook, args] as const,
  )

const seam = (page: Page) => ({
  holdAt: (row: number) => seamCall(page, 'holdSetupAt', [row]),
  release: () => seamCall(page, 'releaseSetup'),
  fail: (row: number, code: string) =>
    seamCall(page, 'failSetupRow', [row, code]),
})

type Part = Record<string, number | string>
type Parts = Record<string, Part[]>

const PARTS = {
  page: '.pk-set',
  title: '.pk-set-title',
  lead: '.pk-set-lead',
  steps: '.pk-set-step',
  stepN: '.pk-set-step-n',
  stepT: '.pk-set-step-t',
  stepR: '.pk-set-step-r',
  change: '.pk-set-step-change',
  body: '.pk-set-step-b > p',
  cmds: '.pk-set-step-cmds > *',
  labels: '.pk-set-col .pk-label',
  inputs: '.pk-set-col .pk-fld',
  hints: '.pk-set-col .pk-hint',
  msgs: '.pk-set-col .pk-msg',
  fail: '.pk-set-col .pk-fail',
  lines: '.pk-set-addr-wf p, .pk-set-addr-wf li',
  foot: '.pk-set-foot',
  footButtons: '.pk-set-foot button',
  run: '.pk-set-run > li',
  why: '.pk-set-run-why',
  swap: '.pk-set-swap',
  state: '.pk-set-state',
  note: '.pk-set-state-note',
  values: '.pk-set-value',
  keptCmds: '.pk-set-cmds button',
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
    `/uikit/#/full/settings-hosting-setup?scenario=${encodeURIComponent(scenario)}&still=1`,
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

/** The product's own everywhere: the page's height (the kit's window is taller by its bar) and its words (the
 *  parts below compare theirs one by one). */
const OWN: Partial<Record<string, readonly string[]>> = { page: ['h', 'text'] }
/** The fake account's name after step 1 (`Aleksandr Basov’s account` for the kit's `Nora Vale’s`). */
const ACCOUNT_NAME = { stepR: ['text', 'w', 'x'], steps: ['text'] } as const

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

/** The box is painted (ink in it) and on top at its middle: nothing covers it. */
async function expectPainted(box: Locator) {
  expect(await inkAlong(box)).toBeGreaterThan(20)
  const onTop = await box.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && (el === hit || el.contains(hit))
  })
  expect(onTop).toBe(true)
}

/** Where the token could leak: the markup, a `value` attribute, `aria-`/`title`, storage, the URL, the test APIs. */
const leaksOf = (page: Page) =>
  page.evaluate((s) => {
    const attrs = [...document.querySelectorAll('*')].flatMap((el) =>
      [...el.attributes]
        .filter((a) => a.name.startsWith('aria-') || a.name === 'title')
        .map((a) => a.value),
    )
    const apis = [window.__polkaSettings, window.__photobooksHosting].map(
      (api) =>
        JSON.stringify(api, (_k, v: unknown) =>
          typeof v === 'function' ? String(v) : v,
        ),
    )
    return {
      markup: document.documentElement.outerHTML.includes(s),
      valueAttr: [...document.querySelectorAll('input')].some(
        (el) => el.getAttribute('value')?.includes(s) === true,
      ),
      inputs: [...document.querySelectorAll('input')].some((el) =>
        el.value.includes(s),
      ),
      attrs: attrs.some((v) => v.includes(s)),
      local: JSON.stringify(Object.entries(localStorage)).includes(s),
      session: JSON.stringify(Object.entries(sessionStorage)).includes(s),
      url: location.href.includes(s),
      apis: apis.some((v) => v.includes(s)),
    }
  }, TOKEN)
const NO_LEAK = {
  markup: false,
  valueAttr: false,
  inputs: false,
  attrs: false,
  local: false,
  session: false,
  url: false,
  apis: false,
}

test('HS01: step 1: the product’s token link in a new tab, sign up, Continue off; the kit’s rects and type (H7)', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  const create = settings(page).getByRole('link', {
    name: 'Create a setup token',
  })
  const href = await create.getAttribute('href')
  expect(href).toContain('https://dash.cloudflare.com/profile/api-tokens?')
  expect(href).toContain('name=Polka%20setup')
  expect(await create.getAttribute('target')).toBe('_blank')
  await expect(
    settings(page).getByRole('link', {
      name: 'No Cloudflare account? Sign up',
    }),
  ).toHaveAttribute('href', 'https://dash.cloudflare.com/sign-up')
  await expect(continueButton(page)).toBeDisabled()
  // the kit's 40 letters are not the rule: a 39-letter token is wrong, a 40-letter one with `_` right
  await tokenField(page).fill('a'.repeat(39))
  await expect(continueButton(page)).toBeDisabled()
  await tokenField(page).fill(`${'a'.repeat(38)}_-`)
  await expect(continueButton(page)).toBeEnabled()
  await tokenField(page).fill('')
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Not connected'), {})
})

test('HS02, H8: Continue: the field is empty in the same frame, Checking…; the token is nowhere but the machine', async ({
  page,
}) => {
  const cf = await library(page)
  await openHosting(page)
  cf.hold = true
  await tokenField(page).fill(TOKEN)
  expect(await leaksOf(page)).toEqual({ ...NO_LEAK, inputs: true })
  // the press and the read in one task: no frame between them
  const left = await page.evaluate(() => {
    const field = document.querySelector<HTMLInputElement>(
      '.po-settings input[type="password"]',
    )
    const go = [...document.querySelectorAll('.po-settings button')].find(
      (b) => b.textContent === 'Continue',
    ) as HTMLButtonElement | undefined
    if (!field || !go) throw new Error('no token field or Continue')
    go.click()
    return field.value
  })
  expect(left).toBe('')
  await expect(continueButton(page)).toHaveText('Checking…')
  await expect(tokenField(page)).toHaveAttribute('readonly', '')
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  const product = await measure(page)
  cf.release()
  await expect(step(page, 2)).toHaveAttribute('aria-current', 'step')
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  // Change on step 1 opens an empty field
  await step(page, 1).getByText('Change').click()
  await expect(tokenField(page)).toHaveValue('')
  await expect(tokenField(page)).toBeFocused()
  expectParity(product, await measureKit(page, 'Checking the token'), {})
})

test('HS03: a wrong shape is said when the field is left, in the kit’s words, and painted', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await tokenField(page).fill('my token from cloudflare')
  await expect(settings(page).locator('.pk-msg')).toHaveCount(0)
  await tokenField(page).press('Tab')
  const msg = settings(page).locator('.pk-set-col .pk-msg')
  await expect(msg).toHaveText(
    'This does not look like a Cloudflare API token.',
  )
  await expect(continueButton(page)).toBeDisabled()
  await expectPainted(msg)
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Wrong token'), {})
})

test('HS04, HS05: refused (the kit’s block), any other failure (the product’s words); R2 off with the account’s link and Check again (H9)', async ({
  page,
}) => {
  const cf = await library(page)
  await openHosting(page)
  // a token that cannot read permission groups: missing API Tokens · Edit, the kit's block
  const groups = '**/api/cf/user/tokens/permission_groups'
  await page.route(groups, (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, errors: [], result: [] }),
    }),
  )
  await tokenField(page).fill(TOKEN)
  await continueButton(page).click()
  const fail = settings(page).locator('.pk-set-col .pk-fail')
  await expect(fail).toContainText('The token cannot do what setting up needs')
  await expect(tokenField(page)).toHaveValue('')
  await expect(tokenField(page)).toBeFocused()
  const refused = await measure(page)
  await page.unroute(groups)
  // Cloudflare down: the same block with the product's sentence
  const verify = '**/api/cf/user/tokens/verify'
  await page.route(verify, (route: Route) =>
    route.fulfill({ status: 503, body: 'down' }),
  )
  await tokenField(page).fill(TOKEN)
  await continueButton(page).click()
  await expect(fail).toBeVisible()
  await expect(fail).not.toContainText('The token cannot do what')
  expect((await fail.textContent())?.trim()).not.toBe('')
  // a failure that says nothing about the token: it is back in its field
  await expect(tokenField(page)).toHaveValue(TOKEN)
  await page.unroute(verify)
  // R2 off: the account's own link and Check again with the client kept
  cf.r2Off = true
  await tokenField(page).fill(TOKEN)
  await continueButton(page).click()
  await expect(fail).toContainText('R2 is off in this account')
  await expect(
    settings(page).getByRole('link', { name: 'Turn on R2' }),
  ).toHaveAttribute(
    'href',
    `https://dash.cloudflare.com/${ACCOUNT}/r2/overview`,
  )
  await expect(
    settings(page).getByRole('link', { name: 'Turn on R2' }),
  ).toBeFocused()
  const r2off = await measure(page)
  cf.r2Off = false
  const verifies = cf.calls.filter((c) => c.endsWith('/verify')).length
  await settings(page).getByRole('button', { name: 'Check again' }).click()
  await expect(step(page, 2)).toHaveAttribute('aria-current', 'step')
  expect(cf.calls.filter((c) => c.endsWith('/verify')).length).toBe(
    verifies + 1,
  )
  // the kit's scenario keeps its token in the field (Continue on); the product empties it at the press (off)
  expectParity(refused, await measureKit(page, 'Token refused'), {
    footButtons: ['color', 'outline'],
  })
  expectParity(r2off, await measureKit(page, 'R2 is off'))
})

/** Whether any IndexedDB store of the page holds the token. */
const idbHolds = (page: Page) =>
  page.evaluate(async (s) => {
    const all = await indexedDB.databases()
    const found = await Promise.all(
      all.map(
        ({ name }) =>
          new Promise<boolean>((resolve) => {
            if (name === undefined) {
              resolve(false)
              return
            }
            const open = indexedDB.open(name)
            open.onerror = () => {
              resolve(false)
            }
            open.onsuccess = () => {
              const db = open.result
              const names = [...db.objectStoreNames]
              if (names.length === 0) {
                db.close()
                resolve(false)
                return
              }
              const tx = db.transaction(names, 'readonly')
              const reads = names.map((n) => tx.objectStore(n).getAll())
              tx.oncomplete = () => {
                db.close()
                resolve(
                  reads.some((r) => {
                    try {
                      return JSON.stringify(r.result).includes(s)
                    } catch {
                      return false
                    }
                  }),
                )
              }
              tx.onerror = () => {
                db.close()
                resolve(false)
              }
            }
          }),
      ),
    )
    return found.some(Boolean)
  }, TOKEN)

/** No connection: `navigator.onLine` false, and the relay (served by a route, which offline does not stop) fails. */
const RELAY = '**/api/cf/**'
const cut = (route: Route) => route.abort('internetdisconnected')
async function offline(page: Page, off: boolean) {
  await page.context().setOffline(off)
  // only this handler: the relay's own fake stays
  if (off) await page.route(RELAY, cut)
  else await page.unroute(RELAY, cut)
}

test('offline: the token back in its masked field, Continue checks it again; refused or read: the field empty', async ({
  page,
}) => {
  const said: string[] = []
  page.on('console', (m) => said.push(m.text()))
  const cf = await library(page)
  await openHosting(page)
  await tokenField(page).fill(TOKEN)
  await offline(page, true)
  await continueButton(page).click()
  const fail = settings(page).locator('.pk-set-col .pk-fail')
  await expect(fail).toContainText('offline')
  // the same masked field holds the token again, focus in it as before, Continue on
  await expect(tokenField(page)).toHaveAttribute('type', 'password')
  await expect(tokenField(page)).toHaveValue(TOKEN)
  await expect(tokenField(page)).toBeFocused()
  await expect(continueButton(page)).toBeEnabled()
  expect(await leaksOf(page)).toEqual({ ...NO_LEAK, inputs: true })
  expect(await idbHolds(page)).toBe(false)
  expect(said.some((m) => m.includes(TOKEN))).toBe(false)
  // connected again: the second press checks the same token and goes on
  await offline(page, false)
  const verifies = cf.calls.filter((c) => c.endsWith('/verify')).length
  await continueButton(page).click()
  await expect(step(page, 2)).toHaveAttribute('aria-current', 'step')
  expect(cf.calls.filter((c) => c.endsWith('/verify')).length).toBe(
    verifies + 1,
  )
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  // Change: an empty field; refused: it stays empty
  await step(page, 1).getByText('Change').click()
  await expect(tokenField(page)).toHaveValue('')
  const verify = '**/api/cf/user/tokens/verify'
  await page.route(verify, (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        errors: [{ code: 1000, message: 'Invalid API Token' }],
        result: null,
      }),
    }),
  )
  await tokenField(page).fill(TOKEN)
  await continueButton(page).click()
  await expect(fail).toBeVisible()
  await expect(fail).not.toContainText('offline')
  await expect(tokenField(page)).toHaveValue('')
  await expect(tokenField(page)).toBeFocused()
  await page.unroute(verify)
  // offline, the token back, then the panel closed and opened again: an empty field
  await tokenField(page).fill(TOKEN)
  await offline(page, true)
  await continueButton(page).click()
  await expect(fail).toContainText('offline')
  await expect(tokenField(page)).toHaveValue(TOKEN)
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await offline(page, false)
  await openHosting(page)
  await expect(tokenField(page)).toHaveValue('')
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  expect(await idbHolds(page)).toBe(false)
  expect(said.some((m) => m.includes(TOKEN))).toBe(false)
})

test('HS06, HS07: the account’s name, its two domains, the lines by bucketNameFor; a wrong first part (H10)', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await toAddress(page)
  await expect(step(page, 1)).toContainText('Aleksandr Basov’s account')
  // the first part starts `books`, tidied as it is left
  await expect(first(page)).toHaveValue('books')
  await expect(first(page)).toBeFocused()
  await first(page).fill(' Photos ')
  await first(page).press('Tab')
  await expect(first(page)).toHaveValue('photos')
  const lines = settings(page).locator('.pk-set-addr-wf')
  await expect(lines).toContainText(`Your site: https://${SITE}.`)
  await expect(lines).toContainText(`Kept in a new R2 bucket, ${BUCKET}.`)
  const domain = settings(page).getByRole('button', { name: /example\.com/ })
  await domain.click()
  await expect(page.getByRole('option')).toHaveText([
    'example.com',
    'mybooks.org',
  ])
  await page.keyboard.press('Escape')
  const choose = await measure(page)
  await first(page).fill('My_Photos')
  await first(page).press('Tab')
  await expect(settings(page).locator('.pk-set-col .pk-msg')).toHaveText(
    'Use a–z, 0–9 and hyphens, like books.',
  )
  await expect(
    settings(page).getByRole('button', { name: 'Set up hosting' }),
  ).toBeDisabled()
  const wrong = await measure(page)
  expectParity(
    choose,
    await measureKit(page, 'Choose the address'),
    ACCOUNT_NAME,
  )
  expectParity(wrong, await measureKit(page, 'Wrong address'), ACCOUNT_NAME)
})

test('HS08: no active domain: the waiting one named, Add and Buy on the account’s pages, Check again (H9)', async ({
  page,
}) => {
  const cf = await library(page)
  cf.zones = [{ id: 'z2', name: 'mybooks.org', status: 'pending' }]
  await openHosting(page)
  await toAddress(page)
  const fail = settings(page).locator('.pk-set-col .pk-fail')
  await expect(fail).toContainText('This account has no active domain yet')
  await expect(fail).toContainText(
    'Waiting for nameservers: mybooks.org. It can take up to 24 hours.',
  )
  await expect(
    settings(page).getByRole('link', { name: 'Add a domain' }),
  ).toHaveAttribute('href', `https://dash.cloudflare.com/${ACCOUNT}/add-site`)
  await expect(
    settings(page).getByRole('link', { name: 'Buy a domain' }),
  ).toHaveAttribute(
    'href',
    `https://dash.cloudflare.com/${ACCOUNT}/domains/register`,
  )
  // with no domain to put the site on, setting up cannot start (hosting-setup)
  await expect(
    settings(page).getByRole('button', { name: 'Set up hosting' }),
  ).toHaveCount(0)
  const product = await measure(page)
  cf.zones = [{ id: 'z1', name: 'example.com', status: 'active' }]
  await settings(page).getByRole('button', { name: 'Check again' }).click()
  await expect(first(page)).toBeVisible()
  expectParity(product, await measureKit(page, 'No domain'), ACCOUNT_NAME)
})

test('HS09, H11: the run held at row 3: Now:, the link and Change off; failed at row 4: Try again goes on from row 4', async ({
  page,
}) => {
  const cf = await library(page)
  await openHosting(page)
  await photos(page)
  await seam(page).holdAt(3)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  const now = runRow(page, 3)
  await expect(now).toHaveAttribute('data-state', 'now')
  await expect(now).toContainText(`Now: Connect ${SITE}`)
  await expect(runRow(page, 1)).toContainText(
    `Done: Create the bucket ${BUCKET}`,
  )
  await expect(settings(page).locator('.pk-set-foot')).toContainText(
    'Keep this page open. It takes about a minute.',
  )
  // while it runs: no link to the keys way, no Change on the steps done, no button under the rows
  await expect(settings(page).locator('.pk-set-swap')).toHaveCount(0)
  await expect(settings(page).locator('.pk-set-step-change')).toHaveCount(0)
  await expect(settings(page).locator('.pk-set-foot button')).toHaveCount(0)
  await expectPainted(now.locator('.pk-set-run-row'))
  const running = await measure(page)
  // row 4 fails once row 3 is let go
  await seam(page).fail(4, 'cant-create-token')
  await seam(page).release()
  const failed = runRow(page, 4)
  await expect(failed).toHaveAttribute('data-state', 'failed')
  await expect(failed).toContainText(
    'Failed: Create a key for this bucket only',
  )
  await expect(failed.locator('.pk-set-run-why')).toHaveText(
    "This token can't create API tokens. Create it again from the link in step 1.",
  )
  for (const n of [1, 2, 3]) {
    await expect(runRow(page, n)).toHaveAttribute('data-state', 'done')
  }
  await expect(
    settings(page).getByRole('button', { name: 'Try again' }),
  ).toBeFocused()
  await expectPainted(failed.locator('.pk-set-run-row'))
  await expectPainted(failed.locator('.pk-set-run-why'))
  const madeBuckets = () =>
    cf.calls.filter((c) => c.startsWith('POST') && c.endsWith('/r2/buckets'))
      .length
  const buckets = madeBuckets()
  await settings(page).getByRole('button', { name: 'Try again' }).click()
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
  // row 1 did not run again
  expect(madeBuckets()).toBe(buckets)
  expectParity(running, await measureKit(page, 'Setting up'), ACCOUNT_NAME)
})

test('HS10: failed at row 3 in the kit’s place: Failed:, the reason under it, Cancel and Try again', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await photos(page)
  await seam(page).fail(3, 'dns-conflict')
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  const failed = runRow(page, 3)
  await expect(failed).toHaveAttribute('data-state', 'failed')
  await expect(failed).toContainText(`Failed: Connect ${SITE}`)
  await expect(failed.locator('.pk-set-run-why')).toHaveText(
    `${SITE} already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare.`,
  )
  await expect(
    settings(page).getByRole('button', { name: 'Try again' }),
  ).toBeFocused()
  await expectPainted(failed.locator('.pk-set-run-why'))
  const product = await measure(page)
  // Cancel: back to the address
  await settings(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(step(page, 2)).toHaveAttribute('aria-current', 'step')
  // the token is nowhere in the page after Cancel either (hosting-setup)
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  expectParity(product, await measureKit(page, 'Setup failed'), ACCOUNT_NAME)
})

test('HS11, HS12: done: the kept key, Set up <when>, the new address; the token left: the note naming Polka setup (H12)', async ({
  page,
}) => {
  const cf = await library(page)
  await openHosting(page)
  await photos(page)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  const state = settings(page).locator('.pk-set-state')
  await expect(state).toBeVisible()
  await expect(state).toContainText('Set up')
  await expect(
    settings(page).getByText(
      'The address is new: it can take a few minutes to start working.',
    ),
  ).toBeVisible()
  await expect(
    settings(page).getByRole('button', { name: 'Check again' }),
  ).toBeFocused()
  await expect(
    settings(page).getByText('Polka setup', { exact: false }),
  ).toHaveCount(0)
  // the setup token was deleted in Cloudflare, and is nowhere in the page (hosting-setup)
  expect(cf.calls).toContain(`DELETE /user/tokens/${'f'.repeat(32)}`)
  expect(await leaksOf(page)).toEqual(NO_LEAK)
  const setUp = await measure(page)
  // forget and set up again with a token Cloudflare cannot delete
  await settings(page).getByRole('button', { name: 'Forget key…' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Forget key' })
    .click()
  // the key came from setting up: the setup way opens again, at step 1
  await expect(tokenField(page)).toHaveValue('')
  cf.deleteFails = true
  await photos(page)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  await expect(
    settings(page).getByText(
      'The setup token could not be deleted. Delete “Polka setup” in Cloudflare, under API Tokens.',
    ),
  ).toBeVisible()
  const left = await measure(page)
  const kept = {
    values: ['text', 'w'],
    state: ['text'],
    stepR: ['text', 'w'],
  } as const
  expectParity(setUp, await measureKit(page, 'Set up'), kept)
  expectParity(left, await measureKit(page, 'Set up, token left'), kept)
})

test('H13: the setup runs, Settings is left: it goes on; opened again, the same row or the next', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await photos(page)
  await seam(page).holdAt(3)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  await expect(runRow(page, 3)).toHaveAttribute('data-state', 'now')
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await openHosting(page)
  await expect(runRow(page, 3)).toHaveAttribute('data-state', 'now')
  await expect(settings(page).locator('.pk-set-swap')).toHaveCount(0)
  // let go while Settings is closed: it ends there and Hosting shows the kept key
  await settings(page).locator('.pk-set-bar .pk-back').click()
  await expect(settings(page)).toHaveCount(0)
  await seam(page).release()
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
  await expect(settings(page).locator('.pk-set-steps')).toHaveCount(0)
})

test('the swap links: the keys way and back; at 480 wide the setup way stands in the window (no page scroll)', async ({
  page,
}) => {
  await library(page)
  await openHosting(page)
  await settings(page)
    .getByRole('link', {
      name: 'Already have a bucket? Enter its keys yourself',
    })
    .click()
  await expect(settings(page).getByLabel('Account ID')).toBeVisible()
  await settings(page)
    .getByRole('link', { name: 'Set up automatically instead' })
    .click()
  await expect(tokenField(page)).toBeVisible()
  await page.setViewportSize({ width: 480, height: 900 })
  // the page lays out again for the narrow window: one column inside it, no page scroll
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('.pk-set-steps')?.getBoundingClientRect()
            .right ?? Infinity,
      ),
    )
    .toBeLessThanOrEqual(480)
  const pageScroll = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  expect(pageScroll).toBeLessThanOrEqual(0)
})

/* ── hosting-setup (old tree) on Polka: the run against the relay fake, not the seam ── */

test('the run, against the relay: the six rows with zero LoAF, then the kept key', async ({
  page,
}) => {
  await library(page, '&perf=1')
  await openHosting(page)
  await photos(page)
  await clearPerfScenario(page)
  await page.evaluate(browserStartLoafScripts)
  await page.evaluate(browserBeginLoafScenarioWindow)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
  const rows = await page.evaluate(browserTakeLoafScripts)
  console.log(
    `polka hosting setup: ${String(rows.length)} LoAF ${JSON.stringify(rows)}`,
  )
  await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
})

test('a DNS conflict from Cloudflare fails row 3, its reason painted in the error colour; Try again goes on from row 3', async ({
  page,
}) => {
  const cf = await library(page)
  cf.dnsTaken = true
  await openHosting(page)
  await photos(page)
  await settings(page).getByRole('button', { name: 'Set up hosting' }).click()
  const failed = runRow(page, 3)
  await expect(failed).toHaveAttribute('data-state', 'failed')
  for (const n of [1, 2])
    await expect(runRow(page, n)).toHaveAttribute('data-state', 'done')
  await expect(runRow(page, 4)).not.toHaveAttribute('data-state', /done|now/)
  const why = failed.locator('.pk-set-run-why')
  await expect(why).toHaveText(
    `${SITE} already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare.`,
  )
  // the failure is painted and set apart: the row's words in 600 (Polka's mark of a failed row), the reason under it
  await expect(failed.locator('.pk-set-run-t')).toHaveCSS('font-weight', '600')
  await expectPainted(failed.locator('.pk-set-run-row'))
  await expectPainted(why)

  cf.dnsTaken = false
  const before = cf.calls.length
  await settings(page).getByRole('button', { name: 'Try again' }).click()
  await expect(settings(page).locator('.pk-set-state')).toBeVisible()
  const again = cf.calls.slice(before)
  // rows 1–2 (the bucket, its CORS) are not called again; row 3 is
  expect(again.filter((c) => /^POST .*\/r2\/buckets$|\/cors$/.test(c))).toEqual(
    [],
  )
  expect(again.some((c) => c.endsWith('/domains/custom'))).toBe(true)
  expect(await leaksOf(page)).toEqual(NO_LEAK)
})
