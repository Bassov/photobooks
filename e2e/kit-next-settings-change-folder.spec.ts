import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Settings page, Change folder on Library (redesign stage rd-settings, item T3): Designer spec
// `rd-settings` 4.3 (`Change folder…` opens rd-start's `ChangeFolderDialog`; `Choose a folder…` puts rd-start's
// `Albums` in the row and brings rd-start's toast with `Switch back`), 5 (ST05) and its T3 check line. The question
// is rd-start's (its S6 numbers: the Studio's `01e` at 1440 × 900, `kit-next-start-questions.spec.ts` B10); the
// toast is rd-start's B11 toast, measured on Start in the same run. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const YELLOW = 'rgb(255, 212, 0)'
const SURFACE = 'rgb(250, 251, 248)'
const SCRIM = 'rgba(232, 234, 230, 0.86)'
const ST05 = 'Change folder'
const CHANGE_TEXT =
  'Polka shows the books of one folder at a time. Your 9 books stay in Pictures / Polka, and nothing is moved or deleted. A folder with no books in it starts a new library.'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function ready(page: Page) {
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/site-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await ready(page)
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

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((x) => [x, getComputedStyle(el).getPropertyValue(x)]),
      ),
    props,
  )

/** A pixel against an `rgb(…)` colour, each channel within 3. */
function expectPixel(px: readonly number[] | undefined, rgb: string) {
  const want = (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  const got = (px ?? []).slice(0, 3)
  expect(
    got.every((v, i) => Math.abs(v - (want[i] ?? -99)) <= 3),
    `pixel ${got.join(',')} vs ${rgb}`,
  ).toBe(true)
}

const question = (page: Page) =>
  page.getByRole('dialog', { name: 'Change the library folder?' })
const change = (page: Page) =>
  page.getByRole('button', { name: 'Change folder…' })
const folderWord = (page: Page) => page.locator('.pk-set-folder-word')
const folderPlace = (page: Page) => page.locator('.pk-set-folder-place')
const books = (page: Page) =>
  page.locator('.pk-set-fact').nth(0).locator('.pk-set-value').first()
const toast = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const hovered = (page: Page) =>
  page.evaluate(() => document.querySelector('.pk-toast:hover') !== null)

async function expectPolka(page: Page) {
  await expect(folderWord(page)).toHaveText('Polka')
  await expect(folderPlace(page)).toHaveText('Pictures / Polka')
  await expect(books(page)).toHaveText('9')
}

test('ST05 Change folder: rd-start’s question on the scrim over the Settings frame, its words, buttons and focus', async ({
  page,
}) => {
  await open(page, ST05)
  const dlg = question(page)
  await expect(dlg).toBeVisible()
  await expectBox(dlg, { x: 520, y: 360.03, width: 400, height: 179.94 })
  await expect(dlg.locator('.pk-dlg-mid')).toHaveText(CHANGE_TEXT)
  const cancel = dlg.getByRole('button', { name: 'Cancel' })
  const choose = dlg.getByRole('button', { name: 'Choose a folder…' })
  await expect(cancel).toBeFocused()
  await expectBox(cancel, { x: 673, width: 76 })
  await expectBox(choose, { x: 757, width: 141 })
  await expect
    .poll(() => css(choose, ['background-color', 'color']))
    .toEqual({ 'background-color': YELLOW, color: INK })
  // the scrim covers the whole Settings frame, the bar too
  const scrim = page.locator('.pk-set-ask > .pk-scrim')
  await expectBox(scrim, { x: 0, y: 0, width: 1440, height: 900 })
  await expect
    .poll(() => css(scrim, ['background-color']))
    .toEqual({ 'background-color': SCRIM })
  await expect
    .poll(() =>
      page.evaluate(
        () => document.elementFromPoint(100, 20)?.closest('.pk-scrim') != null,
      ),
    )
    .toBe(true)
  // painted: the dialog's ground and its yellow button
  const [ground, main] = await pixelsAt(dlg, [
    { x: 6, y: 6 },
    { x: 757 - 520 + 4, y: 487.97 - 360.03 + 4 },
  ])
  expectPixel(ground, SURFACE)
  expectPixel(main, YELLOW)
})

test('Cancel and Esc keep Polka; the focus goes back to Change folder…', async ({
  page,
}) => {
  await open(page, ST05)
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(question(page)).toHaveCount(0)
  await expect(change(page)).toBeFocused()
  await expectPolka(page)

  await change(page).click()
  await expect(
    question(page).getByRole('button', { name: 'Cancel' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(change(page)).toBeFocused()
  await expectPolka(page)
  await expect(toast(page)).toHaveCount(0)
})

test('Choose a folder…: Albums in the row, rd-start’s toast at the bottom centre; Switch back returns Polka', async ({
  page,
}) => {
  // rd-start's own toast on Start (B11), the one Settings brings
  await page.goto(
    `${NEXT}#/full/recents-home?scenario=Folder%20changed&still=1`,
  )
  await ready(page)
  await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
  const startToast = await box(toast(page))

  await open(page, ST05)
  await question(page).getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(question(page)).toHaveCount(0)
  await expect(change(page)).toBeFocused()
  await expect(folderWord(page)).toHaveText('Albums')
  await expect(folderPlace(page)).toHaveText('Pictures / Albums')
  await expect(books(page)).toHaveText('3')
  // the row keeps its place and size
  await expectBox(page.locator('.pk-set-folder-row'), {
    x: 388,
    y: 164.56,
    width: 420,
    height: 54,
  })

  await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
  await expect(toast(page)).toHaveAttribute('role', 'status')
  await expect(
    page.getByRole('region', { name: 'Notifications' }),
  ).toBeVisible()
  await expectBox(toast(page), {
    x: 720 - startToast.width / 2,
    y: 900 - 26 - startToast.height,
    width: startToast.width,
    height: startToast.height,
  })
  // painted once: the toast's ink ground at its left end, on top
  const t = await box(toast(page))
  const [ink] = await pixelsAt(toast(page), [{ x: 4, y: t.height / 2 }])
  expectPixel(ink, INK)

  // the folder stays when another section is picked and back
  const nav = page.getByRole('navigation', { name: 'Settings' })
  await nav.getByRole('link', { name: 'Site' }).click()
  await nav.getByRole('link', { name: 'Library' }).click()
  await expect(folderWord(page)).toHaveText('Albums')

  await toast(page).getByRole('button', { name: 'Switch back' }).click()
  await expectPolka(page)
  await expect(toast(page)).toHaveCount(0)

  // asked again from Polka: the words name Polka's nine books; from Albums: its three
  await change(page).click()
  await expect(question(page).locator('.pk-dlg-mid')).toHaveText(CHANGE_TEXT)
  await question(page).getByRole('button', { name: 'Choose a folder…' }).click()
  await change(page).click()
  await expect(question(page).locator('.pk-dlg-mid')).toContainText(
    'Your 3 books stay in Pictures / Albums',
  )
})

test('the toast stands 10 s, not while the pointer is on it', async ({
  page,
}) => {
  await page.clock.install()
  await open(page, ST05)
  await page.clock.pauseAt(Date.now() + 60_000)
  await question(page).getByRole('button', { name: 'Choose a folder…' }).focus()
  await page.keyboard.press('Enter')
  await page.mouse.move(0, 0)
  await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
  await page.clock.runFor(9_000)
  await expect(toast(page)).toHaveCount(1)
  const t = await box(toast(page))
  await page.mouse.move(t.x + 10, t.y + t.height / 2)
  await expect.poll(() => hovered(page)).toBe(true)
  await page.clock.runFor(5_000)
  await expect(toast(page)).toHaveCount(1)
  await page.mouse.move(0, 0)
  await expect.poll(() => hovered(page)).toBe(false)
  await page.clock.runFor(800)
  await expect(toast(page)).toHaveCount(1)
  await page.clock.runFor(600)
  await expect(toast(page)).toHaveCount(0)
  await expect(folderWord(page)).toHaveText('Albums')
})
