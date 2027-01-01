import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  finishSheet,
  openFinishSheet,
  polkaBookReady,
  polkaRoot,
} from './fixtures/polkaHost'
import { atKitYear } from './fixtures/kitYear'
import { inArrange, inDesign, inWholeBook } from './fixtures/polkaAudit'
import { openShelfBook, openTestLibrary } from './fixtures/testLibrary'

// screen-pictures-in-ci: Polka's still screens compared with stored pictures (`toHaveScreenshot`, defaults in
// playwright.config.ts), so a shift that the product and the kit share, or a part no parity spec measures, turns
// CI red. The walk is the one of polka-a11y.spec.ts, on the test library `one` (scripts/test-library.mjs: one book
// of 24 seeded, generated photos, every one placed), fonts loaded, nothing animating. A picture changes only in
// the PR that means it: `--grep "still screens" --update-snapshots` on this spec, the before and after in the PR
// body (quality/review-checklist.md `pictures`).

const BOOK = 'Summer by the harbour'
const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const DESKTOP = { width: 1440, height: 900 }
/** The Books screen's narrow step (`@container start (max-width: 719.98px)`, BooksScreen.css). */
const PHONE = { width: 390, height: 844 }
/** Frames in a row with nothing animating before a picture is taken. */
const QUIET_FRAMES = 10

interface PicturesWindow {
  __polkaSettings?: { open: () => void; pick: (section: string) => void }
}

const topBar = (page: Page) => page.locator('header.pk-topbar')

/** Fonts loaded, every image decoded and QUIET_FRAMES frames with no running animation or transition. */
async function still(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => undefined)),
    )
  })
  await page.evaluate(async (quietFrames) => {
    const frame = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    for (let quiet = 0; quiet < quietFrames;) {
      const running = document
        .getAnimations()
        .filter((a) => a.playState === 'running')
      if (running.length === 0) {
        quiet += 1
        await frame()
      } else {
        quiet = 0
        await Promise.all(running.map((a) => a.finished.catch(() => undefined)))
      }
    }
  }, QUIET_FRAMES)
}

/** `mask`: a value that is not the same on every run (its box is still compared). */
async function picture(
  page: Page,
  name: string,
  mask: Locator[] = [],
): Promise<void> {
  // the editor's bar says "Saved" or "Unsaved changes": an open book is pictured once its save is over
  if ((await polkaRoot(page).getAttribute('data-surface')) === 'editor')
    await polkaBookReady(page, { saved: true })
  await still(page)
  await expect(page).toHaveScreenshot(`${name}.png`, { mask })
}

/** Settings > Library's preview cache size: the bytes the derived cache holds when it is read ("Not measured"
 *  before), which differs from run to run. */
const cacheSize = (page: Page) =>
  page
    .locator('.pk-set-fact')
    .filter({ has: page.locator('dt', { hasText: 'Preview cache' }) })
    .locator('.pk-set-value')

async function openSettings(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as PicturesWindow).__polkaSettings?.open()
  })
  await expect(page.getByRole('navigation', { name: 'Settings' })).toBeVisible()
}

/** The test library's shelf, `New book…` on (the folder read). */
async function toBooks(page: Page) {
  await openTestLibrary(page, 'one')
  await expect(page.getByRole('button', { name: 'New book…' })).toBeEnabled()
}

/** The library's one book open in the editor. */
async function openBook(page: Page) {
  await toBooks(page)
  await openShelfBook(page, BOOK)
}

test.describe('still screens', () => {
  test.use({ viewport: DESKTOP })

  test('Start: the first run and the books, desktop and phone width', async ({
    page,
  }) => {
    await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'Start' })).toBeVisible()
    await picture(page, 'start-first-run')

    await toBooks(page)
    await picture(page, 'start-books')
    await page.setViewportSize(PHONE)
    await picture(page, 'start-books-phone')
  })

  test('Plan, Arrange, Design and the cover', async ({ page }) => {
    await openBook(page)
    await inWholeBook(page)
    await expect(page.getByRole('region', { name: 'Whole book' })).toBeVisible()
    await picture(page, 'plan')

    await inArrange(page, 1)
    await picture(page, 'arrange')

    await inDesign(page, 1)
    await expect(
      page.getByRole('complementary', { name: 'Inspector' }),
    ).toBeVisible()
    await picture(page, 'design')

    await topBar(page)
      .getByRole('button', { name: 'Whole book', exact: true })
      .click()
    await inWholeBook(page)
    await page
      .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
      .click()
    await expect(page.locator('.pk-coverset')).toBeVisible()
    await picture(page, 'cover')
  })

  test('the Layouts sheet beside a spread', async ({ page }) => {
    await openBook(page)
    await inArrange(page, 1)
    await page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: 'All layouts' })
      .click()
    await expect(
      page.getByRole('complementary', { name: 'Layouts' }),
    ).toBeVisible()
    await picture(page, 'layouts-sheet')
  })

  test('Settings, each section', async ({ page }) => {
    await openBook(page)
    await openSettings(page)
    await page.evaluate(() => {
      ;(window as unknown as PicturesWindow).__polkaSettings?.pick('Library')
    })
    // the size read, not its skeleton; the bytes themselves are masked
    await expect(cacheSize(page)).toBeVisible()
    await picture(page, 'settings-library', [cacheSize(page)])
    for (const section of ['Hosting', 'Print shops', 'Site']) {
      await page.evaluate((s) => {
        ;(window as unknown as PicturesWindow).__polkaSettings?.pick(s)
      }, section)
      await expect(
        page
          .locator('.po-settings')
          .getByRole('heading', { name: section, exact: true }),
      ).toBeVisible()
      await picture(page, `settings-${section.toLowerCase().replace(' ', '-')}`)
    }
  })

  test('Finish and the Preview', async ({ page }) => {
    // the Preview prints the year it opens in (`Date.now()`); the stored pictures are of KIT_YEAR
    await atKitYear(page)
    await openBook(page)
    await openFinishSheet(page)
    await picture(page, 'finish')
    await finishSheet(page).getByRole('button', { name: 'Close' }).click()
    await expect(finishSheet(page)).toBeHidden()

    await topBar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    const site = page.locator('.pk-preview .pk-site.ps-pv')
    await expect(site).toHaveAttribute('data-state', 'hand')
    await picture(page, 'preview-closed')
    await page
      .locator('.pk-preview')
      .getByRole('button', { name: 'Open the book' })
      .click()
    await expect(site).toHaveAttribute('data-state', 'reading')
    await page.keyboard.press('ArrowRight')
    await picture(page, 'preview-reading')
  })
})

test.describe('the comparison sees', () => {
  test.use({ viewport: DESKTOP })

  for (const [what, breakIt] of [
    [
      'a 4 px shift of the toolbar',
      (bar: HTMLElement) => {
        bar.style.translate = '4px 0'
      },
    ],
    [
      'a missing toolbar icon',
      (bar: HTMLElement) => {
        const icon = bar.querySelector('svg')
        if (icon === null) throw new Error('no icon in the toolbar')
        icon.style.visibility = 'hidden'
      },
    ],
  ] as const) {
    test(what, async ({ page }) => {
      await openBook(page)
      await inWholeBook(page)
      // the screen as it is matches its picture: the difference below is the break alone
      await picture(page, 'plan')
      await topBar(page).evaluate(breakIt)
      await still(page)
      await expect(page).not.toHaveScreenshot('plan.png', { timeout: 2000 })
    })
  }
})
