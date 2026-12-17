import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// demo-finish-site (Owner 2026-12-10): in `#/demo` Save PDF and Publish run and end as done, the strip says so
// (nothing written or uploaded); the site is reached from `Open site` and the select, and used (shelf, reader,
// turning, the way back). The table presses each control of the sheet and the site once: it shows a change, or is off.

const NEXT = '/uikit/'
/** The PDF's run inside the demo (finish/demo/run.ts `DEMO_PDF_MS`), and Publish's (`PUBLISH_MS`). */
const PDF_RUN = 8_000
const PUBLISH_RUN = 10_000

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const line = (page: Page) => strip(page).getByRole('status')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const button = (scope: Locator, name: string) =>
  scope.getByRole('button', { name, exact: true })
const site = (page: Page) => page.locator('.pk-demo-part .pk-site')
const reader = (page: Page) => site(page).locator('.ps-pb-spread').first()
const tab = (page: Page, name: string) =>
  site(page)
    .getByRole('tablist', { name: 'Spreads' })
    .getByRole('tab', { name, exact: true })

/** `#/demo` at a place of the select, on a clock the test moves (a fresh page each time: the hash is the start). */
async function open(page: Page, place: string) {
  await page.goto('about:blank')
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

const expectAt = (page: Page, place: string) =>
  expect(demo(page)).toHaveAttribute('data-place', place)

/** The run of `name` from its press to its end: the progress shows, then the result's button within `ms`. */
async function run(page: Page, name: string, ms: number, done: string) {
  await button(sheet(page), name).click()
  await page.clock.runFor(1000)
  await expect(sheet(page).getByRole('progressbar')).toBeVisible()
  await page.clock.runFor(ms)
  await expect(button(sheet(page), done)).toBeVisible()
}

/** The shelf stands whole and its book in the hand is painted: the cover is not one flat colour. */
async function shelfPainted(page: Page) {
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  const hit = site(page).locator('.ps-hit.is-facing')
  const box = await hit.boundingBox()
  if (!box) throw new Error('the book in the hand is not laid out')
  // a 5 % grid: the sample's picture is a flat stand-in in specs (fixtures/samplePhotos), so what is not one
  // colour is the cover's title, drawn at 85 % of its height
  const points = []
  for (let y = 0.2; y < 0.9; y += 0.05)
    for (let x = 0.2; x < 0.9; x += 0.05)
      points.push({ x: box.width * x, y: box.height * y })
  const lum = (await pixelsAt(hit, points)).map(
    ([r = 0, g = 0, b = 0]) => 0.2126 * r + 0.7152 * g + 0.0722 * b,
  )
  expect(Math.max(...lum) - Math.min(...lum)).toBeGreaterThan(40)
}

/** The shelf's `Open`: the book in the hand, in the reader. */
async function openBook(page: Page) {
  await site(page).locator('.ps-open').click()
  await page.clock.runFor(1500)
  await expect(reader(page)).toBeVisible()
}

/** Opens the book in the hand, turns one page, back to the shelf by the reader's `Shelf`. */
async function readAndTurn(page: Page) {
  await openBook(page)
  await expect(tab(page, 'Title')).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(tab(page, '1–2')).toHaveAttribute('aria-selected', 'true')
  await expect(reader(page)).toBeVisible()
  await button(site(page), 'Shelf').click()
  await page.clock.runFor(1500)
  await expect(
    site(page).getByRole('tablist', { name: 'Spreads' }),
  ).toBeHidden()
  await expect(site(page).locator('.ps-open')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.clock.install()
})

test.describe('demo-finish-site: Finish runs as if done, the site is reachable and usable', () => {
  test('1 Arrange › Finish › Save PDF: progress, done within 10 s, the strip says saved', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await bar(page)
      .getByRole('button', { name: /^Finish/ })
      .click()
    await page.clock.runFor(1500)
    await expect(sheet(page)).toBeVisible()
    await run(page, 'Save PDF', PDF_RUN, 'Open pages')
    await expect(line(page)).toHaveAttribute('data-key', 'saved')
    await expect(line(page)).toContainText('The demo wrote no PDF.')
  })

  test('2–3 Publish: progress, published, Open site; the shelf painted, a book read and turned; Back to Polka', async ({
    page,
  }) => {
    await open(page, 'Finish')
    await run(page, 'Publish', PUBLISH_RUN, 'Open site')
    await expect(line(page)).toHaveAttribute('data-key', 'published')
    await button(sheet(page), 'Open site').click()
    await expectAt(page, 'Published site')
    await expect(line(page)).toHaveAttribute('data-key', 'site')
    await shelfPainted(page)
    await readAndTurn(page)
    await line(page).getByRole('link', { name: 'Back to Polka' }).click()
    await expectAt(page, 'Finish')
    await expect(button(sheet(page), 'Open site')).toBeVisible()
  })

  test('4 the select’s Published site: the same site, read and turned; Back to Polka is Books', async ({
    page,
  }) => {
    await open(page, 'Whole book')
    await strip(page)
      .getByRole('button', { name: /Whole book/ })
      .click()
    await page.getByRole('option', { name: 'Published site' }).click()
    await expectAt(page, 'Published site')
    await shelfPainted(page)
    await readAndTurn(page)
    await line(page).getByRole('link', { name: 'Back to Polka' }).click()
    await expectAt(page, 'Books')
  })
})

/** What the page shows: the demo's markup (numbers aside, so a clock's tick is no change; react-aria's hover, focus
 *  and press marks aside, so a click alone is no change), the place, full screen. */
const shown = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main[data-page="demo"]')
    const html = (main?.innerHTML ?? '')
      .replace(
        / data-(hovered|focused|focus-visible|focus-within|pressed)="[^"]*"/g,
        '',
      )
      .replace(/\d+(\.\d+)?/g, '')
    return `${String(document.fullscreenElement !== null)}|${html}`
  })

/** A state (`at`), the way to it from a fresh `#/demo` (`go`) and where its controls are (`scope`). */
interface Row {
  at: string
  go: (page: Page) => Promise<void>
  scope: (page: Page) => Locator
}

const ROWS: Row[] = [
  {
    at: 'the sheet at rest, Options open',
    go: async (page) => {
      await open(page, 'Finish')
      await sheet(page)
        .getByRole('button', { name: /^Options/ })
        .click()
    },
    scope: sheet,
  },
  {
    at: 'the sheet, the PDF saved and the book published',
    go: async (page) => {
      await open(page, 'Finish')
      await run(page, 'Save PDF', PDF_RUN, 'Open pages')
      await run(page, 'Publish', PUBLISH_RUN, 'Open site')
    },
    scope: sheet,
  },
  {
    at: 'the site, the shelf',
    go: async (page) => {
      await open(page, 'Published site')
      await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
    },
    scope: site,
  },
  {
    at: 'the site, a book open in the reader',
    go: async (page) => {
      await open(page, 'Published site')
      await openBook(page)
    },
    scope: site,
  },
]

/** The controls a person can press in a state: on top at their centre (a switch's hidden box: its label); `off`:
 *  disabled, or the current one (the reader's tab of the open spread). */
const controlsOf = (scope: Locator) =>
  scope.evaluate((root) =>
    [
      ...root.querySelectorAll(
        'button, a[href], [role="button"], [role="radio"], [role="switch"]',
      ),
    ].flatMap((e) => {
      const r = e.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      const hit = document.elementFromPoint(x, y)
      const reached =
        hit !== null && (e.contains(hit) || !!hit.closest('label')?.contains(e))
      const name =
        e.getAttribute('aria-label') ??
        (e.closest('label') ?? e).textContent.trim()
      const off =
        e.getAttribute('aria-disabled') === 'true' ||
        (e as HTMLButtonElement).disabled ||
        e.getAttribute('aria-selected') === 'true'
      return r.width > 0 && reached ? [{ name, off, x, y }] : []
    }),
  )

/** Each control pressed once from a fresh state (polled: full screen lands past the clock): the dead ones' names. */
async function deadIn(page: Page, row: Row): Promise<string[]> {
  await row.go(page)
  const all = await controlsOf(row.scope(page))
  expect(all.length).toBeGreaterThan(2)
  const dead: string[] = []
  for (const c of all.filter((x) => !x.off)) {
    await row.go(page)
    await page.mouse.move(c.x, c.y)
    await page.clock.runFor(500)
    const before = await shown(page)
    await page.mouse.click(c.x, c.y)
    await page.clock.runFor(500)
    const changed = await expect
      .poll(() => shown(page), { timeout: 2000 })
      .not.toBe(before)
      .then(
        () => true,
        () => false,
      )
    if (!changed) dead.push(c.name)
  }
  return dead
}

for (const row of ROWS) {
  test(`5 no dead control: ${row.at}`, async ({ page }) => {
    test.setTimeout(300_000)
    expect(await deadIn(page, row)).toEqual([])
  })
}
