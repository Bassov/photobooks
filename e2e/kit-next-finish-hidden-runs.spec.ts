import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's hidden runs (redesign stage rd-finish, cfix rd-finish-hidden-runs; Designer parity 2026-12-07
// M161–M163): every run reaches the top bar's Finish button, not only the PDF's (Studio hand-off `rd-finish` 4.5),
// and a result reached while the sheet is closed waits in its card until the sheet has shown it (4.4). At
// 1440 × 900 the button stands at x 1355, y 11, 69 × 34; the cards at x 636 from y 248.81. Sizes ≤ 0.5 px, texts
// exact; clocks with `page.clock`.

const NEXT = '/uikit/next/'
const X = 636
const TOP = 248.81

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

test.beforeEach(async ({ page }) => {
  const t0 = new Date('2026-12-06T10:00:00Z')
  await page.clock.install({ time: t0 })
  await page.clock.pauseAt(new Date(t0.getTime() + 1000))
})

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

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
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const finish = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-finish')
const pct = (page: Page) => finish(page).locator('.pk-topbar-finish-pct')
const ring = (page: Page) => finish(page).locator('.pk-spinner')
const tip = (page: Page) => page.getByRole('tooltip')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const card = (page: Page, i: number) => sheet(page).locator('.pk-out').nth(i)
const toasts = (page: Page) => page.locator('.pk-toasts .pk-toast')
const bar = (c: Locator, name: string) => c.getByRole('progressbar', { name })
/** A row card's button at the right. */
const action = (c: Locator) => c.locator(':scope > .pk-btn')

async function hover(page: Page, loc: Locator) {
  const b = await box(loc)
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  await page.clock.runFor(400)
}

/** A toast that leaves fades out on the page's clock: move it until none stands. */
async function expectNoToast(page: Page) {
  await expect
    .poll(async () => {
      await page.clock.runFor(50)
      return toasts(page).count()
    })
    .toBe(0)
}

/** The button running: the ring and the number, 69 × 34 in its place, its name and tooltip the run's sentence; the
 *  number painted in ink. */
/** `tipSays`: the tooltip's words once the hover has moved the clock on (110 pages: a page every 94 ms). */
async function expectRunning(
  page: Page,
  label: string,
  says: string,
  tipSays = says,
) {
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
  await expect(pct(page)).toHaveText(label)
  await expect(ring(page)).toHaveCount(1)
  await expectBox(finish(page), { x: 1355, y: 11, width: 69, height: 34 })
  await expect(finish(page)).toHaveAccessibleName(`Finish. ${says}`)
  const [b, p] = await Promise.all([box(finish(page)), box(pct(page))])
  const pts = Array.from({ length: 40 }, (_, i) => ({
    x: p.x - b.x + ((i % 20) + 0.5) * (p.width / 20),
    y: p.y - b.y + (Math.floor(i / 20) + 1) * (p.height / 3),
  }))
  const px = await pixelsAt(finish(page), pts)
  expect(
    px.filter(([r = 255, g = 255, bl = 255]) => r + g + bl < 200).length,
  ).toBeGreaterThan(3)
  await hover(page, finish(page))
  await expect(tip(page)).toHaveText(tipSays)
  const t = await box(tip(page))
  expect(Math.abs(t.x + t.width - 1424)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(t.y - 57)).toBeLessThanOrEqual(0.5)
  await page.mouse.move(700, 600)
}

/** The done toast: the tick, the words, `Show`, 8 s. */
async function expectDoneToast(page: Page, text: string) {
  const toast = toasts(page)
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveAttribute('role', 'status')
  await expect(toast.locator(':scope > span')).toHaveText(text)
  await expect(toast.getByRole('button', { name: 'Show' })).toBeVisible()
  return toast
}

test.describe('rd-finish hidden runs (M161–M163)', () => {
  test('M161 a hidden Publish: the ring and number, its sentence, `The book is online` with Show', async ({
    page,
  }) => {
    await open(page, 'in-app-publish', 'At rest')
    await sheet(page)
      .getByRole('button', { name: 'Publish', exact: true })
      .click()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    // 100 ms a percent
    await page.clock.runFor(4500)
    await expectRunning(page, '45 %', 'Publishing, uploading changed files')

    await page.clock.runFor(6000)
    await expect(finish(page)).toHaveText('Finish')
    await expect(finish(page)).toHaveAttribute('data-state', 'rest')
    await expectBox(finish(page), { x: 1355, width: 69, height: 34 })
    const toast = await expectDoneToast(page, 'The book is online')
    await toast.getByRole('button', { name: 'Show' }).click()
    await expect(sheet(page)).toBeVisible()
    await expectNoToast(page)
    await expect(action(card(page, 1))).toHaveText('Open site')
    await expectBox(card(page, 1), { x: X, y: TOP + 205 + 10, height: 163 })

    // shown once: closed and opened again, Publish is at rest and says where the book is
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(toasts(page)).toHaveCount(0)
    await finish(page).click()
    await expect(action(card(page, 1))).toHaveText('Publish')
    await expect(card(page, 1)).toContainText(
      '“Thailand, summer 2026” is at photos.example.com.',
    )
  })

  test('M161 a hidden website run: `Saving the website, …`, `The website is in Sites/dist`; Finish opens the result', async ({
    page,
  }) => {
    await open(page, 'static-export', 'Folder chosen')
    await sheet(page).getByRole('button', { name: 'Save website' }).click()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    // 80 ms a percent
    await page.clock.runFor(4000)
    await expectRunning(page, '50 %', 'Saving the website, rendering pages')

    await page.clock.runFor(4000)
    await expect(finish(page)).toHaveText('Finish')
    await expectDoneToast(page, 'The website is in Sites/dist')
    // opened by its button, the result is there too
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expectNoToast(page)
    await expect(card(page, 2)).toContainText(
      '3 books, 214 files, 48.2 MB in Sites/dist',
    )
    await expect(
      card(page, 2).getByRole('link', { name: 'Copy' }),
    ).toBeVisible()
  })

  test('M161 a Publish beside the PDF while hidden: the lower number, both sentences', async ({
    page,
  }) => {
    await open(page, 'finish-sheet', 'At rest')
    await sheet(page)
      .getByRole('button', { name: 'Publish', exact: true })
      .click()
    await page.clock.runFor(2000)
    await sheet(page).getByRole('button', { name: 'Save PDF' }).click()
    await page.keyboard.press('Escape')
    // PDF 120 ms a percent, Publish 100 ms
    await page.clock.runFor(1200)
    await expectRunning(
      page,
      '10 %',
      'Saving the PDF, page 13 of 110. Publishing, uploading changed files',
      'Saving the PDF, page 17 of 110. Publishing, uploading changed files',
    )
  })

  test('M162 FS08 Hidden, two runs: a press on 46 % opens both runs as they are (as FS06)', async ({
    page,
  }) => {
    await open(page, 'finish-sheet', 'Hidden, two runs')
    await expect(pct(page)).toHaveText('46 %')
    await finish(page).click()
    await expect(sheet(page)).toBeVisible()
    await expectBox(card(page, 0), { x: X, y: TOP, height: 169.02 })
    const py = TOP + 169.02 + 10
    await expectBox(card(page, 1), { x: X, y: py, height: 136.14 })
    await expectBox(card(page, 2), { x: X, y: py + 136.14 + 10, height: 73.5 })
    await expect(bar(card(page, 0), 'Print-ready PDF')).toHaveAttribute(
      'aria-valuetext',
      'Page 59 of 110, 46 %',
    )
    await expect(bar(card(page, 1), 'Publish online')).toHaveAttribute(
      'aria-valuetext',
      'Uploading changed files, 64 %',
    )
    await expect(action(card(page, 1))).toHaveText('Publishing…')
    await expect(action(card(page, 2))).toHaveText('Choose folder…')
    await expect(action(card(page, 2))).toHaveAttribute('aria-disabled', 'true')
    // closed again, both still run
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(pct(page)).toHaveText('46 %')
    await expect(finish(page)).toHaveAccessibleName(
      'Finish. Saving the PDF, page 59 of 110. Publishing, uploading changed files',
    )
  })

  for (const [after, toast] of [
    [2000, 1],
    [10_000, 0],
  ] as const) {
    test(`M163 a PDF done while hidden, Finish pressed ${String(after)} ms after the toast: the done block, focus on Open pages`, async ({
      page,
    }) => {
      await open(page, 'finish-sheet', 'At rest')
      await sheet(page).getByRole('button', { name: 'Save PDF' }).click()
      await page.keyboard.press('Escape')
      await expect(sheet(page)).toHaveCount(0)
      // 120 ms a percent
      await page.clock.runFor(12_000)
      await expectDoneToast(page, 'The PDF is ready')
      await page.clock.runFor(after)
      await expect
        .poll(async () => {
          await page.clock.runFor(50)
          return toasts(page).count()
        })
        .toBe(toast)

      await finish(page).click()
      await expect(sheet(page)).toBeVisible()
      await expectNoToast(page)
      const pdf = card(page, 0)
      await expectBox(pdf, { x: X, y: TOP, height: 202.13 })
      await expect(
        pdf.getByRole('list', { name: 'Files' }).getByRole('listitem'),
      ).toHaveCount(2)
      await expect(pdf.getByRole('button')).toHaveText([
        'Open pages',
        'Open cover',
      ])
      await expect(
        pdf.getByRole('button', { name: 'Open pages' }),
      ).toBeFocused()

      // shown once: the next time the card is at rest
      await page.keyboard.press('Escape')
      await expect(sheet(page)).toHaveCount(0)
      await finish(page).click()
      await expectBox(card(page, 0), { height: 205 })
      await expect(
        card(page, 0).getByRole('button', { name: 'Save PDF' }),
      ).toBeVisible()
    })
  }
})
