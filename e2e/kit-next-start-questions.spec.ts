import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The two questions on Start in the new kit (redesign stage rd-start, item S6): spec `rd-start` 3
// (`RemoveBookDialog`, `ChangeFolderDialog`: 400 wide, padding 22 22 18, radius 12, on the scrim over the whole
// screen), 4.2 ("Remove", "The folder's name"), 5 (B04, B10, B11, B14) and its S6 check line; rd-foundation 3
// (no field: the focus on Cancel; `alertdialog` for a loss). Boxes are the Designer's measure of the Studio's
// 01c and 01e at 1440 × 900 (`out/measure.txt`), ≤ 0.5 px; colours exact. D8: one interface size.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(243, 244, 242)'
const YELLOW = 'rgb(255, 212, 0)'
const COMMAND = 'rgba(18, 19, 17, 0.07)'
const SURFACE = 'rgb(250, 251, 248)'
const SCRIM = 'rgba(232, 234, 230, 0.86)'
const B01 = 'full/recents-home?scenario=Books&still=1'
const B04 = 'full/recents-home?scenario=Remove&still=1'
const B04_LIVE = 'full/recents-home?scenario=Remove'
const B10 = 'full/recents-home?scenario=Change%20folder&still=1'
const B10_LIVE = 'full/recents-home?scenario=Change%20folder'
const B11 = 'full/recents-home?scenario=Folder%20changed&still=1'
const B14 = 'full/recents-home?scenario=One%20book&still=1'
const A02 = 'full/open-save-project?scenario=Library%20chosen&still=1'
const REMOVE_TEXT =
  'The book leaves your library folder. The photographs stay where they are.'
const CHANGE_TEXT =
  'Polka shows the books of one folder at a time. Your 9 books stay in Pictures / Polka, and nothing is moved or deleted. A folder with no books in it starts a new library.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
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

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

/** A pixel against an `rgb(…)` colour, each channel within 3. */
function expectPixel(px: readonly number[] | undefined, rgb: string) {
  const want = (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  const got = (px ?? []).slice(0, 3)
  expect(
    got.every((v, i) => Math.abs(v - (want[i] ?? -99)) <= 3),
    `pixel ${got.join(',')} vs ${rgb}`,
  ).toBe(true)
}

/** ms from the first to the last of sampled frames. */
const span = (frames: readonly { t: number }[]) =>
  (frames.at(-1)?.t ?? NaN) - (frames.at(0)?.t ?? NaN)

const start = (page: Page) => page.locator('.pk-start')
const tiles = (page: Page) => page.locator('.pk-bookgrid').getByRole('listitem')
const tile = (page: Page, title: string) =>
  tiles(page).filter({
    has: page.locator('.pk-book-title', { hasText: title }),
  })
const moreOf = (page: Page, title: string) =>
  tile(page, title).getByRole('button', { name: 'More', exact: true })
const toast = (page: Page) =>
  start(page).locator('.pk-toast:not([data-exiting])')
const folderName = (page: Page) => page.locator('.pk-foldername')
const hovered = (page: Page) =>
  page.evaluate(() => document.querySelector('.pk-toast:hover') !== null)

/** The tile's menu, then `Remove…`. */
async function askRemove(page: Page, title: string) {
  await moreOf(page, title).click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
}

/** The dialog's title, words and two buttons, in order, with their boxes and forms (spec 3, 01c / 01e). */
async function expectQuestion(
  dlg: Locator,
  want: {
    title: string
    text: string
    box: { x: number; y: number; height: number }
    buttons: readonly [string, number, number][]
    main: { bg: string; color: string; form: string }
  },
) {
  await expect(dlg.locator('.pk-dlg-title')).toHaveText(want.title)
  await expect(dlg.locator('.pk-dlg-mid')).toHaveText(want.text)
  await expectBox(dlg, { ...want.box, width: 400 })
  expect(
    await css(dlg, ['padding', 'border-radius', 'background-color']),
  ).toEqual({
    padding: '22px 22px 18px',
    'border-radius': '12px',
    'background-color': SURFACE,
  })
  const buttons = dlg.locator('.pk-dlg-foot button')
  await expect(buttons).toHaveText(want.buttons.map(([t]) => t))
  const y = want.box.y + want.box.height - 18 - 34
  for (const [i, [, x, width]] of want.buttons.entries())
    await expectBox(buttons.nth(i), { x, y, width, height: 34 })
  expect(
    await css(buttons.first(), ['background-color', 'color', 'border-radius']),
  ).toEqual({
    'background-color': COMMAND,
    color: INK,
    'border-radius': '10px',
  })
  expect(await css(buttons.last(), ['background-color', 'color'])).toEqual({
    'background-color': want.main.bg,
    color: want.main.color,
  })
  await expect(buttons.last()).toHaveAttribute('data-form', want.main.form)
  // no field: the focus starts on Cancel (rd-foundation 3)
  await expect(buttons.first()).toBeFocused()
}

/** The scrim over the whole screen, absolute in Start's root (spec 2, 3). */
async function expectScrim(page: Page) {
  const scrim = start(page).locator(':scope > .pk-scrim')
  await expect(scrim).toHaveCount(1)
  await expectBox(scrim, { x: 0, y: 0, width: 1440, height: 900 })
  expect(await css(scrim, ['position', 'background-color'])).toEqual({
    position: 'absolute',
    'background-color': SCRIM,
  })
}

test.describe('Remove', () => {
  test.use({ reducedMotion: 'no-preference' })
  test('B04: the alertdialog of 01c, its words, buttons and focus, painted on the scrim', async ({
    page,
  }) => {
    await open(page, B04)
    const dlg = page.getByRole('alertdialog', {
      name: 'Remove “Tyrol, March”?',
    })
    await expect(dlg).toBeVisible()
    await expectQuestion(dlg, {
      title: 'Remove “Tyrol, March”?',
      text: REMOVE_TEXT,
      box: { x: 520, y: 369.81, height: 160.38 },
      buttons: [
        ['Cancel', 696, 76],
        ['Remove book', 780, 118],
      ],
      main: { bg: INK, color: ON_INK, form: 'loss' },
    })
    await expectScrim(page)
    // paint: the dialog's ground, Cancel's and `Remove book`'s grounds (4 px inside each), the scrim beside it
    const [ground, cancel, remove] = await pixelsAt(dlg, [
      { x: 6, y: 6 },
      { x: 696 - 520 + 4, y: 478.19 - 369.81 + 4 },
      { x: 780 - 520 + 4, y: 478.19 - 369.81 + 4 },
    ])
    expectPixel(ground, SURFACE)
    expectPixel(cancel, 'rgb(234, 235, 232)')
    expectPixel(remove, INK)
    const [scrim] = await pixelsAt(start(page), [{ x: 40, y: 880 }])
    expect((scrim ?? [])[0]).toBeGreaterThan(220)
  })

  test('Esc and Cancel close it and give the focus back to the tile’s “…”', async ({
    page,
  }) => {
    await open(page, B04)
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(moreOf(page, 'Tyrol, March')).toBeFocused()
    await expect(tiles(page)).toHaveCount(9)

    await askRemove(page, 'Ruby')
    const dlg = page.getByRole('alertdialog', { name: 'Remove “Ruby”?' })
    await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await dlg.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(moreOf(page, 'Ruby')).toBeFocused()
    await expect(tiles(page)).toHaveCount(9)
    await expect(toast(page)).toHaveCount(0)
  })

  test('Remove book: the tile fades out, the others close up over 240 ms; the toast; the focus on the cover that took its place', async ({
    page,
  }) => {
    await open(page, B04_LIVE)
    const dlg = page.getByRole('alertdialog')
    await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused()
    const iceland = await box(tile(page, 'Iceland, ring road'))
    const tyrol = await box(tile(page, 'Tyrol, March'))
    // sample every animation frame: Iceland's tile and the leaving copy of Tyrol's
    await page.evaluate(() => {
      const w = window as unknown as {
        frames: { t: number; x: number; y: number; ghost: number | null }[]
      }
      w.frames = []
      const t0 = performance.now()
      const step = () => {
        const t = performance.now() - t0
        const el = [
          ...document.querySelectorAll('.pk-bookgrid > .pk-booktile'),
        ].find((e) => e.textContent.includes('Iceland, ring road'))
        const ghost = document.querySelector(
          '.pk-books > .pk-booktile.is-leaving',
        )
        const r = el?.getBoundingClientRect()
        w.frames.push({
          t,
          x: r?.x ?? NaN,
          y: r?.y ?? NaN,
          ghost: ghost ? Number(getComputedStyle(ghost).opacity) : null,
        })
        if (t < 900) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
    await dlg.getByRole('button', { name: 'Remove book' }).click()
    await expect(toast(page)).toHaveText('“Tyrol, March” removed')
    await expect(toast(page)).toHaveAttribute('role', 'status')
    await expect(tiles(page)).toHaveCount(8)
    await expect(tile(page, 'Tyrol, March')).toHaveCount(0)
    await expect(page.locator('.pk-booktile.is-leaving')).toHaveCount(0)
    const frames = await page.waitForFunction(
      () => {
        const f = (window as unknown as { frames: { t: number }[] }).frames
        return (f.at(-1)?.t ?? 0) >= 900 ? f : null
      },
      undefined,
      { polling: 100 },
    )
    const all = (await frames.jsonValue()) as {
      t: number
      x: number
      y: number
      ghost: number | null
    }[]
    // Iceland ends in Tyrol's place: the fifth column of the first row
    const endX = all.at(-1)?.x ?? NaN
    expect(Math.abs(endX - tyrol.x)).toBeLessThanOrEqual(0.5)
    const moving = all.filter(
      (f) => Math.abs(f.x - iceland.x) > 0.5 && Math.abs(f.x - endX) > 0.5,
    )
    // at least three frames between its old and its new place, over --t-move (240 ms)
    expect(moving.length).toBeGreaterThanOrEqual(3)
    expect(span(moving)).toBeGreaterThan(150)
    expect(span(moving)).toBeLessThanOrEqual(260)
    // the removed tile fades out in --t-state (120 ms) where it stood
    const fading = all.filter(
      (f) => f.ghost !== null && f.ghost > 0 && f.ghost < 1,
    )
    expect(fading.length).toBeGreaterThanOrEqual(1)
    expect(span(all.filter((f) => f.ghost !== null))).toBeLessThanOrEqual(200)
    // the focus: the cover that took its place
    await expect(
      page.getByRole('button', { name: 'Open Iceland, ring road' }),
    ).toBeFocused()
    // paint: the toast is drawn, ink, centred in the root
    const t = await box(toast(page))
    expect(Math.abs(t.x + t.width / 2 - 720)).toBeLessThanOrEqual(0.5)
    const [ink] = await pixelsAt(toast(page), [{ x: 4, y: t.height / 2 }])
    expectPixel(ink, INK)
  })

  test('the last tile removed: the focus on the cover that is now last', async ({
    page,
  }) => {
    await open(page, B01)
    await askRemove(page, 'Dublin, on foot')
    await page.getByRole('button', { name: 'Remove book' }).click()
    await expect(tiles(page)).toHaveCount(8)
    await expect(
      page.getByRole('button', { name: 'Open October' }),
    ).toBeFocused()
  })

  test('B14: the last book removed leads to A02’s screen, the focus on its yellow button', async ({
    page,
  }) => {
    await open(page, A02)
    const want = {
      h1: await box(start(page).getByRole('heading', { level: 1 })),
      main: await box(start(page).locator('.pk-btn[data-form="main"]')),
    }
    await open(page, B14)
    await expect(tiles(page)).toHaveCount(1)
    await askRemove(page, 'Ruby')
    await page.getByRole('button', { name: 'Remove book' }).click()
    await expect(page.locator('.pk-bookgrid')).toHaveCount(0)
    await expect(
      start(page).getByText('Books are kept in Albums'),
    ).toBeVisible()
    const main = start(page).locator('.pk-btn[data-form="main"]')
    await expect(main).toHaveText('Choose a photo folder…')
    await expect(main).toBeFocused()
    await expectBox(start(page).getByRole('heading', { level: 1 }), want.h1)
    await expectBox(main, want.main)
    await expect(toast(page)).toHaveText('“Ruby” removed')
  })
})

test.describe('Change folder', () => {
  test('B10: the dialog of 01e, its words, buttons and focus, painted on the scrim', async ({
    page,
  }) => {
    await open(page, B10)
    const dlg = page.getByRole('dialog', { name: 'Change the library folder?' })
    await expect(dlg).toBeVisible()
    await expectQuestion(dlg, {
      title: 'Change the library folder?',
      text: CHANGE_TEXT,
      box: { x: 520, y: 360.03, height: 179.94 },
      buttons: [
        ['Cancel', 673, 76],
        ['Choose a folder…', 757, 141],
      ],
      main: { bg: YELLOW, color: INK, form: 'main' },
    })
    await expectScrim(page)
    const [ground, choose] = await pixelsAt(dlg, [
      { x: 6, y: 6 },
      { x: 757 - 520 + 4, y: 487.97 - 360.03 + 4 },
    ])
    expectPixel(ground, SURFACE)
    expectPixel(choose, YELLOW)
  })

  test('the folder’s name asks; Esc and Cancel give the focus back to it; one book: “Your book stays”', async ({
    page,
  }) => {
    await open(page, B01)
    await folderName(page).click()
    const dlg = page.getByRole('dialog', { name: 'Change the library folder?' })
    await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dlg).toHaveCount(0)
    await expect(folderName(page)).toBeFocused()
    await folderName(page).click()
    await dlg.getByRole('button', { name: 'Cancel' }).click()
    await expect(dlg).toHaveCount(0)
    await expect(folderName(page)).toBeFocused()
    await expect(folderName(page)).toHaveText('Polka')

    await open(page, B14)
    await folderName(page).click()
    await expect(page.locator('.pk-dlg-mid')).toHaveText(
      'Polka shows the books of one folder at a time. Your book stays in Pictures / Albums, and nothing is moved or deleted. A folder with no books in it starts a new library.',
    )
  })

  test('Choose a folder…: Albums with its three books and the toast; Switch back returns to Polka', async ({
    page,
  }) => {
    await open(page, B10)
    await page.getByRole('button', { name: 'Choose a folder…' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(folderName(page)).toHaveText('Albums')
    await expect(tiles(page).locator('.pk-book-title')).toHaveText([
      'Ruby',
      'The garden year',
      'October',
    ])
    await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
    const back = toast(page).getByRole('button', { name: 'Switch back' })
    await expect(back).toBeVisible()
    await back.click()
    await expect(folderName(page)).toHaveText('Polka')
    await expect(tiles(page)).toHaveCount(9)
    await expect(toast(page)).toHaveCount(0)
  })
})

test('B11: Albums, three books, the toast with Switch back', async ({
  page,
}) => {
  await open(page, B11)
  await expect(folderName(page)).toHaveText('Albums')
  await expect(tiles(page)).toHaveCount(3)
  await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
  await expect(
    toast(page).getByRole('button', { name: 'Switch back' }),
  ).toBeVisible()
})

test.describe('the toasts’ clocks', () => {
  test.beforeEach(async ({ page }) => {
    // the toast clocks move only with runFor
    await page.clock.install()
  })

  test('“<title>” removed leaves after 4 s', async ({ page }) => {
    await open(page, B04)
    await page.clock.pauseAt(Date.now() + 60_000)
    // Enter, not a click: under the paused clock (feedback spec)
    await page.getByRole('button', { name: 'Remove book' }).focus()
    await page.keyboard.press('Enter')
    await page.mouse.move(0, 0)
    await expect(toast(page)).toHaveText('“Tyrol, March” removed')
    await page.clock.runFor(3_800)
    await expect(toast(page)).toHaveCount(1)
    await page.clock.runFor(400)
    await expect(toast(page)).toHaveCount(0)
  })

  test('Books are now kept in Albums stays 10 s, not while the pointer is on it', async ({
    page,
  }) => {
    // live: `&still=1` keeps the toast's clock from starting
    await open(page, B10_LIVE)
    await page.clock.pauseAt(Date.now() + 60_000)
    await page.getByRole('button', { name: 'Choose a folder…' }).focus()
    await page.keyboard.press('Enter')
    await page.mouse.move(0, 0)
    await expect(toast(page)).toHaveText(/^Books are now kept in Albums/)
    await page.clock.runFor(9_000)
    await expect(toast(page)).toHaveCount(1)
    // under the pointer the clock stops
    const t = await box(toast(page))
    await page.mouse.move(t.x + 10, t.y + t.height / 2)
    // the pointer events come with the next frame, after the move resolves
    await expect.poll(() => hovered(page)).toBe(true)
    await page.clock.runFor(5_000)
    await expect(toast(page)).toHaveCount(1)
    // away again: what was left (about 1 s)
    await page.mouse.move(0, 0)
    await expect.poll(() => hovered(page)).toBe(false)
    await page.clock.runFor(800)
    await expect(toast(page)).toHaveCount(1)
    await page.clock.runFor(600)
    await expect(toast(page)).toHaveCount(0)
  })
})
