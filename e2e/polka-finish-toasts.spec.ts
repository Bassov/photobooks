import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w6 §8 P42b (polka-finish-toasts), Musts R1–R8: the Finish button's number and triangle and
// the toasts of a run that ends with the sheet closed, against the kit's `finish-sheet` FS07–FS10. Runs are held
// and ended through the runs' seam (`__photobooksFinish.dispatch`, P42a); clocks with `page.clock`. At 1440 × 900
// the button stands at x 1355, y 11, 69 × 34 (the kit's FS07); sizes ≤ 0.5 px. "Leaving the book" is not built in
// this wave (§10).

const HALF = 0.5
/** The kit sample's library: the failed toast's reason names it (FS10). */
const LIBRARY = 'Polka'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

interface ToastsWindow {
  __photobooksProject?: { getSnapshot: () => unknown }
  __photobooksFinish?: {
    dispatch: Record<'pdf' | 'publish' | 'site', (event: object) => boolean>
  }
  __polkaFinish?: {
    rows: (rows: readonly object[] | null | undefined) => void
    hosting: (summary: object | null | undefined) => void
  }
}

const finish = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-finish')
const pct = (page: Page) => finish(page).locator('.pk-topbar-finish-pct')
const tip = (page: Page) => page.getByRole('tooltip')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const pdfCard = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const files = (page: Page) =>
  pdfCard(page).getByRole('list', { name: 'Files' }).locator('li')
const toasts = (page: Page) =>
  page.locator('.pk-toasts .pk-toast:not([data-exiting])')

const box = async (loc: Locator) => {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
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
      `${loc.toString()} ${k} = ${String(got)}, want ${String(v)}`,
    ).toBeLessThanOrEqual(HALF)
  }
}

/** A toast's place: its left edge and its distance to the window's lower edge, and its size. */
async function toastAt(page: Page) {
  const b = await box(toasts(page))
  return { x: b.x, above: 900 - (b.y + b.height), w: b.width, h: b.height }
}

function expectSame(
  got: Record<string, number>,
  want: Record<string, number>,
  what: string,
) {
  for (const [k, v] of Object.entries(want)) {
    expect(
      Math.abs((got[k] ?? NaN) - v),
      `${what} ${k} = ${String(got[k])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(HALF)
  }
}

async function sessionReady(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window as unknown as ToastsWindow
        ).__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, the page's clock installed. */
async function openProduct(page: Page) {
  await page.clock.install()
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await sessionReady(page)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as ToastsWindow
        return (
          w.__polkaFinish !== undefined && w.__photobooksFinish !== undefined
        )
      }),
    )
    .toBe(true)
  await page.evaluate(() => {
    const api = (window as unknown as ToastsWindow).__polkaFinish
    api?.rows([])
    api?.hosting(null)
  })
  await page.evaluate(() => document.fonts.ready)
}

/** The kit's scenario on its own page (`finish-sheet` FSnn). */
async function openKit(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/finish-sheet?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** A run's store driven through the runs' seam. */
async function drive(
  page: Page,
  run: 'pdf' | 'publish' | 'site',
  events: readonly object[],
) {
  await page.evaluate(
    ({ id, list }) => {
      const api = (window as unknown as ToastsWindow).__photobooksFinish
      if (!api) throw new Error('no runs seam')
      for (const event of list) api.dispatch[id](event)
    },
    { id: run, list: events },
  )
}

/** The PDF held at page 14 of 26: 46 % (the store's own percent). */
const pdfAt46 = (page: Page) =>
  drive(page, 'pdf', [
    { type: 'start', sheets: 26 },
    { type: 'progress', painted: 13 },
  ])

/** The PDF done: pages and cover, as the real print writes them. */
const pdfDone = (page: Page) =>
  drive(page, 'pdf', [
    { type: 'start', sheets: 26 },
    {
      type: 'done',
      file: 'thailand-summer-2026.pdf',
      layout: 'single',
      sheets: 26,
      bytes: 49_900_000,
      skipped: { count: 0, pages: [], cover: false },
      handle: {},
      cover: {
        file: 'thailand-summer-2026-cover.pdf',
        bytes: 2_400_000,
        handle: {},
      },
      library: LIBRARY,
    },
  ])

const pdfFailed = (page: Page) =>
  drive(page, 'pdf', [
    { type: 'start', sheets: 26 },
    { type: 'failed', code: 'access', library: LIBRARY },
  ])

async function hover(page: Page, loc: Locator) {
  const b = await box(loc)
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
}

/** The button running: ring and number in the kit's place, its name and tooltip the runs' sentences. */
async function expectRunning(page: Page, label: string, says: string) {
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
  await expect(pct(page)).toHaveText(label)
  await expect(finish(page).locator('.pk-spinner')).toHaveCount(1)
  await expectBox(finish(page), { x: 1355, y: 11, width: 69, height: 34 })
  await expect(finish(page)).toHaveAccessibleName(`Finish. ${says}`)
  await hover(page, finish(page))
  await expect(tip(page)).toHaveText(says)
  const t = await box(tip(page))
  expect(Math.abs(t.x + t.width - 1424)).toBeLessThanOrEqual(HALF)
  expect(Math.abs(t.y - 57)).toBeLessThanOrEqual(HALF)
  await page.mouse.move(700, 600)
}

test.describe('polka-finish-toasts (rd-prod-w6 §8 P42b)', () => {
  test('R1 a PDF held at 46 % with the sheet closed: 69 × 34, `46 %`, its sentence (FS07)', async ({
    page,
  }) => {
    await openProduct(page)
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
    await expect(finish(page)).toHaveText('Finish')
    await pdfAt46(page)
    await expectRunning(page, '46 %', 'Saving the PDF, page 14 of 26')
    // a press opens the sheet with the card running; behind it the button is the word
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expect(
      pdfCard(page).getByRole('progressbar', { name: 'Print-ready PDF' }),
    ).toHaveAttribute('aria-valuetext', 'Page 14 of 26, 46 %')
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
  })

  test('R2 with Publish at 64 %: the lower number, both sentences (FS08)', async ({
    page,
  }) => {
    await openProduct(page)
    await pdfAt46(page)
    await drive(page, 'publish', [
      { type: 'start' },
      {
        type: 'progress',
        percent: 64,
        step: { phase: 'upload', done: 32, total: 50 },
      },
    ])
    await expectRunning(
      page,
      '46 %',
      'Saving the PDF, page 14 of 26. Publishing, uploading changed files',
    )
  })

  test('R3 the PDF done hidden: the tick toast 36 tall as and where the kit’s stands; Show opens on the files', async ({
    page,
  }) => {
    await openKit(page, 'Done while hidden')
    await expect(toasts(page)).toHaveCount(1)
    const kit = await toastAt(page)

    await openProduct(page)
    await pdfAt46(page)
    await pdfDone(page)
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
    const toast = toasts(page)
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveAttribute('role', 'status')
    await expect(toast.locator(':scope > span')).toHaveText('The PDF is ready')
    await expect(toast.locator(':scope > svg')).toHaveCount(1)
    const at = await toastAt(page)
    // the Spec's 221 is rd-finish's Studio figure; the kit's own FS09 toast is the reference here
    expectSame(at, { h: 36 }, 'toast')
    expectSame(at, kit, 'toast against the kit')
    await toast.getByRole('button', { name: 'Show' }).click()
    await expect(sheet(page)).toBeVisible()
    await expect(toasts(page)).toHaveCount(0)
    await expect(files(page)).toHaveCount(2)
    await expect(files(page).nth(0)).toContainText('thailand-summer-2026.pdf')
    await expect(files(page).nth(1)).toContainText(
      'thailand-summer-2026-cover.pdf',
    )
    await expect(
      pdfCard(page).getByRole('button', { name: 'Open pages' }),
    ).toBeFocused()
  })

  test('R3 without Show the toast leaves after 8 s; the result still waits in the sheet', async ({
    page,
  }) => {
    await openProduct(page)
    await pdfDone(page)
    await expect(toasts(page)).toHaveCount(1)
    await page.clock.fastForward(7000)
    await expect(toasts(page)).toHaveCount(1)
    await page.clock.fastForward(1500)
    await expect(toasts(page)).toHaveCount(0)
    await finish(page).click()
    await expect(files(page)).toHaveCount(2)
    await expect(
      pdfCard(page).getByRole('button', { name: 'Open pages' }),
    ).toBeFocused()
  })

  test('R4 a failure hidden: the two-line toast as the kit’s, the triangle in the button, both until the sheet opens (FS10)', async ({
    page,
  }) => {
    await openKit(page, 'Failed while hidden')
    await expect(toasts(page)).toHaveCount(1)
    const kit = await toastAt(page)

    await openProduct(page)
    await pdfFailed(page)
    const toast = toasts(page)
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveAttribute('role', 'alert')
    await expect(toast.locator('.pk-toast-words b')).toHaveText(
      'The PDF was not saved',
    )
    await expect(toast.locator('.pk-toast-words span')).toContainText(LIBRARY)
    const at = await toastAt(page)
    // the Spec's 286 is rd-finish's Studio figure; the kit's own FS10 toast (its reason, its width) is the
    // reference here. Two lines: the reason stands under what did not happen.
    expectSame(at, kit, 'toast against the kit')
    const [head, reason] = await Promise.all([
      box(toast.locator('.pk-toast-words b')),
      box(toast.locator('.pk-toast-words span')),
    ])
    expect(reason.y).toBeGreaterThanOrEqual(head.y + head.height - HALF)
    await expect(finish(page)).toHaveAttribute('data-state', 'warn')
    await expectBox(finish(page), { x: 1424 - 89, width: 89, height: 34 })
    await expect(finish(page)).toHaveAccessibleName(
      'Finish. The PDF was not saved. Open Finish to see why',
    )
    // it stays
    await page.clock.fastForward(20_000)
    await expect(toasts(page)).toHaveCount(1)
    await expect(finish(page)).toHaveAttribute('data-state', 'warn')
    // the opening takes both, the failed card in view with Try again focused
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expect(toasts(page)).toHaveCount(0)
    await expect(
      pdfCard(page).getByRole('button', { name: 'Try again' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeHidden()
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
  })

  test('R5 open, close, open: the card is at rest', async ({ page }) => {
    await openProduct(page)
    await pdfFailed(page)
    await finish(page).click()
    await expect(
      pdfCard(page).getByRole('button', { name: 'Try again' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeHidden()
    await finish(page).click()
    await expect(
      pdfCard(page).getByRole('button', { name: 'Save PDF' }),
    ).toBeVisible()
    await expect(
      pdfCard(page).getByRole('button', { name: 'Try again' }),
    ).toHaveCount(0)
  })

  test('R6 a run that ends with the sheet open brings no toast', async ({
    page,
  }) => {
    await openProduct(page)
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await pdfDone(page)
    await expect(files(page)).toHaveCount(2)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeHidden()
    await page.clock.fastForward(500)
    await expect(toasts(page)).toHaveCount(0)
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
  })

  test('R7 the status line and the saving word say nothing about runs', async ({
    page,
  }) => {
    await openProduct(page)
    const left = page.locator('header.pk-topbar .pk-topbar-l')
    const before = (await left.textContent()) ?? ''
    // the status line may be absent: none of its words (if any) are a run's
    const status = async () =>
      (await page.locator('.pk-table-status').allTextContents()).join(' ')
    await pdfAt46(page)
    await expect(pct(page)).toHaveText('46 %')
    await expect(left).toHaveText(before)
    expect(await status()).not.toMatch(/PDF|Saving|Publish|website/)
    await pdfFailed(page)
    await expect(finish(page)).toHaveAttribute('data-state', 'warn')
    await expect(left).toHaveText(before)
    expect(await status()).not.toMatch(/PDF|Saving|Publish|website/)
  })

  test('R8 past the old stores’ 4 s: Show still opens on the result', async ({
    page,
  }) => {
    await openProduct(page)
    await pdfDone(page)
    await expect(toasts(page)).toHaveCount(1)
    await page.clock.fastForward(5000)
    await expect(toasts(page)).toHaveCount(1)
    await toasts(page).getByRole('button', { name: 'Show' }).click()
    await expect(sheet(page)).toBeVisible()
    await expect(files(page)).toHaveCount(2)
  })
})
