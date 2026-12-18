import type { Locator, Page, Route } from '@playwright/test'
import { routeCloudflare, TOKEN } from './fixtures/cloudflareRelay'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer parity rd-prod-w7 p1, M297 and M298. M297: while no library folder is chosen (a fresh profile) Start's
// "…" `Settings` is the kit's off row: it opens nothing and raises no `Could not open that recent library.`; with a
// folder chosen it opens Settings. M298: Hosting keeps the keyboard's place as the kit's `demo/hosting.ts` does:
// `Replace key…` → `Cancel` → `Check again`; `Forget key…` → `Forget key` → the first field of the form that opens.

declare global {
  interface Window {
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const R2 = 'https://*.r2.cloudflarestorage.com/**'
const ACCOUNT = '0f3a9c51e2b74d0a8c66f1e9d3b241c2'

test.use({ viewport: { width: 1440, height: 900 } })

const startMore = (page: Page) =>
  page.locator('header.pk-startbar').getByRole('button', { name: 'More' })
const row = (page: Page, name: RegExp) => page.getByRole('menuitem', { name })
const settings = (page: Page) => page.locator('.po-settings')
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const field = (page: Page, label: string) =>
  settings(page).getByRole('textbox', { name: label, exact: true })
const button = (page: Page, name: string) =>
  settings(page).getByRole('button', { name, exact: true })

/** Every request to R2 passes with open CORS: a check of a right key passes. */
async function routeR2(page: Page) {
  await page.route(R2, (route: Route) =>
    route.fulfill({
      status: route.request().method() === 'OPTIONS' ? 204 : 200,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, HEAD, PUT, DELETE',
        'access-control-allow-headers': '*',
        'access-control-expose-headers': 'ETag',
      },
      body: '',
    }),
  )
}

/** `?ui=polka` on Start; with `folder`, the library folder `Polka` (OPFS) chosen. Cloudflare and R2 faked. */
async function start(page: Page, folder: boolean) {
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
  const cf = await routeCloudflare(page)
  cf.zones = [{ id: 'z1', name: 'example.com', status: 'active' }]
  await page.goto('/?ui=polka')
  await expect(startMore(page)).toBeVisible()
  if (!folder) return
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
}

/** The darkest ink in a menu row (sum of R, G, B), from its clipped screenshot. */
async function darkest(box: Locator): Promise<number> {
  const b = await box.boundingBox()
  if (b === null) throw new Error('row not visible')
  const points = Array.from(
    { length: Math.floor(b.width) * Math.floor(b.height) },
    (_, i) => ({
      x: i % Math.floor(b.width),
      y: Math.floor(i / Math.floor(b.width)),
    }),
  )
  const rgba = await pixelsAt(box, points)
  return Math.min(...rgba.map(([r = 0, g = 0, bl = 0]) => r + g + bl))
}

test('M297: no library folder: Start’s “…” Settings is the kit’s off row; it opens nothing and raises no toast', async ({
  page,
}) => {
  await start(page, false)
  await startMore(page).click()
  const settingsRow = row(page, /^Settings/)
  await expect(settingsRow).toHaveAttribute('aria-disabled', 'true')
  await expect(row(page, /^Shortcuts/)).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  // the off look is painted: the off row's ink is lighter than the on row's
  expect(await darkest(settingsRow)).toBeGreaterThan(
    (await darkest(row(page, /^Shortcuts/))) + 60,
  )

  await settingsRow.click({ force: true })
  await expect(settings(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  // a toast raised by a recalled library would stand by now
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        let left = 30
        const tick = () => {
          left -= 1
          if (left === 0) done()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  await expect(toasts(page)).toHaveCount(0)
  await expect(settings(page)).toHaveCount(0)
})

test('M297: with the library folder chosen, Start’s “…” Settings opens Settings on the folder', async ({
  page,
}) => {
  await start(page, true)
  await startMore(page).click()
  await expect(row(page, /^Settings/)).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await row(page, /^Settings/).click()
  await expect(settings(page)).toBeVisible()
  await expect(settings(page)).toContainText('Polka')
  await expect(toasts(page)).toHaveCount(0)
})

test('M298: Replace key… → Cancel puts the focus on Check again', async ({
  page,
}) => {
  await start(page, true)
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  await settings(page)
    .getByRole('link', {
      name: 'Already have a bucket? Enter its keys yourself',
    })
    .click()
  await field(page, 'Account ID').fill(ACCOUNT)
  await field(page, 'Bucket').fill('thailand-books')
  await field(page, 'Access key ID').fill('a'.repeat(28) + '9f2c')
  await settings(page).getByLabel('Secret access key').fill('b'.repeat(64))
  await field(page, 'Site address').fill('https://photos.example.com')
  await field(page, 'Site address').press('Tab')
  await button(page, 'Connect').click()
  await expect(button(page, 'Check again')).toBeFocused()

  await button(page, 'Replace key…').click()
  await expect(field(page, 'Access key ID')).toBeFocused()
  await button(page, 'Cancel').click()
  await expect(button(page, 'Check again')).toBeFocused()
})

test('M298: Forget key… → Forget key on a key the setup made puts the focus in the setup token field', async ({
  page,
}) => {
  await start(page, true)
  await page.evaluate(() => {
    window.__polkaSettings?.open('Hosting', 'books')
  })
  const token = settings(page).getByLabel('Setup token', { exact: true })
  await token.fill(TOKEN)
  await settings(page)
    .getByRole('button', { name: /^(Continue|Checking…)$/ })
    .click()
  const first = settings(page).getByRole('textbox', {
    name: 'First part of the address',
  })
  await first.fill('photos')
  await first.press('Tab')
  await button(page, 'Set up hosting').click()
  await expect(button(page, 'Check again')).toBeFocused()

  await button(page, 'Forget key…').click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Forget key' })
    .click()
  await expect(token).toBeFocused()
})
