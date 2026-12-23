import type { Locator, Page, TestInfo } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pop, settled, sizeButton } from './fixtures/polkaBookSettings'
import { polkaBookReady } from './fixtures/polkaHost'
import { openPolkaPrintFixture } from './fixtures/printJob'
import { PERF_BUDGETS } from './perf/budgets'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
} from './perf/perfFixture'

// e2e-print-polka: `printer-presets`' behaviours that no Polka spec held. A print shop of one's own, made in
// Settings › Print shops, drives the open book: K1 its page minimum warns in Book settings, the pick is one undo
// step (Undo puts Generic back and the warning goes, Redo brings both back); K2 its higher Warn under marks the
// photos low-res in the tray, Undo clears them; the frame-budget gate picks the shop and Generic back over the
// 40-spread painter book. The painter book (`&px=` records each photo's source width) adopted into a fresh OPFS
// library, so Print shops has a library to keep the shop in.

declare global {
  interface Window {
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

/** Each painter photo 4000 px wide: above Generic's 200 ppi in the painter book's frames, under 900. */
const PX = '&px=4000'
const WARN = '900'
/** The painter book's 40 spreads: a first and a last page alone, 38 pairs. */
const PAGES = 78
const COPY = 'Generic copy'

test.use({ viewport: { width: 1440, height: 900 } })

const settings = (page: Page): Locator => page.locator('.po-settings')
const card = (page: Page): Locator => settings(page).locator('.pk-set-card')
const field = (page: Page, label: string): Locator =>
  card(page).getByRole('textbox', { name: label, exact: true })
const shopSelect = (page: Page): Locator =>
  pop(page).getByRole('button', { name: /Print shop$/ })
const list = (page: Page): Locator => page.locator('.pk-select-pop .pk-list')
const undo = (page: Page): Locator => page.getByRole('button', { name: 'Undo' })
const redo = (page: Page): Locator => page.getByRole('button', { name: 'Redo' })
const lowRes = (page: Page): Locator =>
  page.locator('.pk-frame-tray > .pk-tray .pk-tray-qlink')

/** The warnings drawn, each as one line. */
const warnings = (page: Page) =>
  pop(page)
    .locator('.pk-bs-warn')
    .evaluateAll((els) =>
      els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    )

/** The book's shop id. */
const shopId = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: { printProfile?: { id: string } } }
    }
    return api.getBookStoreSnapshot().book.printProfile?.id ?? 'generic'
  })

/** A button's tooltip words (RAC shows it on a mouse hover). */
async function tipOf(page: Page, button: Locator) {
  await page.mouse.move(0, 400)
  await button.hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = (await tip.textContent()) ?? ''
  await page.mouse.move(0, 400)
  await expect(tip).toHaveCount(0)
  return words
}

async function typeAndTab(page: Page, label: string, value: string) {
  await field(page, label).fill(value)
  await field(page, label).press('Tab')
  await expect(field(page, label)).toHaveValue(value)
}

/** The painter book in `folder`; Settings › Print shops: Generic duplicated, its numbers typed; back to the book. */
async function bookWithOwnShop(
  page: Page,
  folder: string,
  numbers: Record<string, string>,
  query = '',
) {
  await openPolkaPrintFixture(page, folder, `${PX}${query}`)
  await page.evaluate(() => {
    window.__polkaSettings?.open('Print shops', 'book')
  })
  await expect(settings(page)).toBeVisible()
  await settings(page)
    .getByRole('grid', { name: 'Built-in print shops' })
    .getByRole('button', { name: 'Duplicate Generic' })
    .click()
  await expect(card(page).locator('.pk-shop-name')).toHaveText(COPY)
  for (const [label, value] of Object.entries(numbers))
    await typeAndTab(page, label, value)
  await settings(page).getByRole('button', { name: 'Back to the book' }).click()
  await expect(settings(page)).toHaveCount(0)
  await polkaBookReady(page)
}

async function openBookSettings(page: Page) {
  await sizeButton(page).click()
  await settled(pop(page))
}

/** Picks `name` in Book settings' Print shop select. */
async function pickShop(page: Page, name: string) {
  await shopSelect(page).click()
  await settled(page.locator('.pk-select-pop'))
  await list(page).getByRole('option', { name, exact: true }).click()
  await expect(list(page)).toHaveCount(0)
  await expect(shopSelect(page)).toContainText(name)
}

async function closeBookSettings(page: Page) {
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
}

test('K1 a shop of one’s own drives Book settings: its page minimum warns; the pick is one undo step', async ({
  page,
}, testInfo) => {
  await bookWithOwnShop(
    page,
    `polka-shop-pick-${String(testInfo.workerIndex)}`,
    { Most: '240', Fewest: '100' },
  )
  await openBookSettings(page)
  await expect(shopSelect(page)).toContainText('Generic')
  await expect.poll(() => warnings(page)).toEqual([])
  await pickShop(page, COPY)
  await expect
    .poll(() => warnings(page))
    .toEqual([
      `${COPY} prints 100 pages or more. This book has ${String(PAGES)} and will print as 100.`,
    ])
  await closeBookSettings(page)
  const copyId = await shopId(page)
  expect(copyId).not.toBe('generic')

  // one step: Undo puts Generic back and the warning goes
  await expect.poll(() => tipOf(page, undo(page))).toContain('Undo Print shop')
  await undo(page).click()
  await expect.poll(() => shopId(page)).toBe('generic')
  await openBookSettings(page)
  await expect(shopSelect(page)).toContainText('Generic')
  await expect(shopSelect(page)).not.toContainText(COPY)
  await expect.poll(() => warnings(page)).toEqual([])
  await closeBookSettings(page)

  // Redo brings both back
  await expect.poll(() => tipOf(page, redo(page))).toContain('Redo Print shop')
  await redo(page).click()
  await expect.poll(() => shopId(page)).toBe(copyId)
  await openBookSettings(page)
  await expect(shopSelect(page)).toContainText(COPY)
  await expect.poll(() => warnings(page)).toHaveLength(1)
})

test('K2 a shop that warns under 900 ppi marks the photos low-res in the tray; Undo clears them', async ({
  page,
}, testInfo) => {
  await bookWithOwnShop(
    page,
    `polka-shop-lowres-${String(testInfo.workerIndex)}`,
    { 'Warn under': WARN },
  )
  await expect(page.locator('.pk-frame-tray > .pk-tray')).toBeVisible()
  await expect(lowRes(page)).toHaveCount(0)

  await openBookSettings(page)
  await pickShop(page, COPY)
  await closeBookSettings(page)
  await expect(lowRes(page)).toHaveText(/^[1-9]\d* low-res$/)

  await undo(page).click()
  await expect.poll(() => shopId(page)).toBe('generic')
  await expect(lowRes(page)).toHaveCount(0)
})

/** Two settled frames after the edit's own work. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

/** Run `edit` in a fresh LoAF window; assert zero LoAF and the INP budget. */
async function gateWindow(
  page: Page,
  label: string,
  edit: () => Promise<void>,
): Promise<void> {
  await clearPerfScenario(page)
  await page.evaluate(browserStartLoafScripts)
  await page.evaluate(browserBeginLoafScenarioWindow)
  await edit()
  await settle(page)
  const rows = await page.evaluate(browserTakeLoafScripts)
  const longest = Math.max(0, ...rows.map((row) => row.blocking))
  const inpMs = await page.evaluate(() => {
    const perf = window.__photobooksPerf
    perf?.flushEventTimingEntries()
    return perf?.getInpMs() ?? null
  })
  console.log(
    `polka print-shop-switch ${label}: ${String(rows.length)} LoAF, longest blocking ${String(longest)} ms, INP ${String(inpMs)} ms ${JSON.stringify(rows)}`,
  )
  await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
  await page.evaluate((budgetMs) => {
    window.__photobooksPerf?.assertInpWithinBudget(budgetMs)
  }, PERF_BUDGETS.inpMs * PERF_BUDGETS.cpuThrottleRate)
}

/** The open select's option `name` picked by the keyboard: a real input for INP. */
async function keyPick(page: Page, name: string) {
  await shopSelect(page).focus()
  await page.keyboard.press('Enter')
  await settled(page.locator('.pk-select-pop'))
  const options = list(page).getByRole('option')
  const names = await options.allTextContents()
  const want = names.indexOf(name)
  expect(want, `${name} in ${names.join(', ')}`).toBeGreaterThanOrEqual(0)
  await expect(options.nth(want)).toBeVisible()
  return want
}

async function printShopSwitchGate(page: Page, testInfo: TestInfo) {
  test.setTimeout(150_000)
  await bookWithOwnShop(
    page,
    `polka-shop-gate-${String(testInfo.workerIndex)}`,
    { 'Warn under': WARN },
    '&perf=1',
  )
  await page.waitForFunction(() => window.__photobooksPerf !== undefined)
  // the whole book: the 40 spreads' cells, their papers drawn as they come in view
  await expect(
    page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]'),
  ).toHaveCount(40)
  await openBookSettings(page)
  await applyCpuThrottling(page)

  await keyPick(page, COPY)
  await gateWindow(page, 'pick 900 ppi', async () => {
    await list(page).getByRole('option', { name: COPY, exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(list(page)).toHaveCount(0)
    await expect(lowRes(page)).toHaveText(/^[1-9]\d* low-res$/)
  })
  await keyPick(page, 'Generic')
  await gateWindow(page, 'pick Generic', async () => {
    await list(page)
      .getByRole('option', { name: 'Generic', exact: true })
      .focus()
    await page.keyboard.press('Enter')
    await expect(list(page)).toHaveCount(0)
    await expect(lowRes(page)).toHaveCount(0)
  })
}

test.describe('frame-budget gates', () => {
  test('polka print-shop-switch: picking a print shop over 40 spreads stays within budget', async ({
    page,
  }, testInfo) => {
    await printShopSwitchGate(page, testInfo)
  })
})
