import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// rd-book B16 (Designer spec rd-book §3 `TrayNotice`, §4.10, §6 B16; hand-off 4.10, Studio `02j`): the tray and
// Finish while Chrome withholds the book's photo folder, TP05–TP07 on #/full/tray-photos. Sizes ≤ 0.5 px, colours
// exact, a real pointer and the installed clock.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
/** --yellow-off: --yellow 36 % in --surface (#fafbf8), as painted. */
const YELLOW_OFF = [252, 237, 159]
const FOLDER = 'Thailand 2026'
const ASK = [
  `Chrome asks again before Polka can read ${FOLDER}.`,
  'The pages are shown from saved previews.',
] as const
const GONE = [
  `Polka cannot find the folder ${FOLDER}.`,
  'If it is on a drive that is not plugged in, connect the drive.',
] as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  await page.goto(
    `${NEXT}#/full/tray-photos?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-tray')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const tray = (page: Page) => page.locator('.pk-tray')
const notice = (page: Page) => page.locator('.pk-traynotice')
const go = (page: Page) => page.locator('.pk-traynotice-go')
const folderBtn = (page: Page) => page.locator('.pk-tray-folder')
const finish = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-finish')
const tip = (page: Page) => page.getByRole('tooltip')
const unplaced = (page: Page) => page.getByRole('switch', { name: 'Unplaced' })
const sort = (page: Page) => tray(page).getByRole('button', { name: /^Sort:/ })
const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('not visible')
  return b
}

const near = (got: number, want: number) => {
  expect(
    Math.abs(got - want),
    `${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The pixel matches the colour within 2 per channel (the screenshot's rounding). */
const paints = (px: number[] | undefined, rgb: readonly number[]) => {
  expect(
    rgb.every((v, k) => Math.abs((px?.[k] ?? -99) - v) <= 2),
    `${String(px)} ≈ ${String(rgb)}`,
  ).toBe(true)
}

/** The line's parts: the triangle, the first sentence and the second. */
const parts = (page: Page) => ({
  tri: notice(page).locator('svg'),
  lead: notice(page).locator('b'),
  more: notice(page).locator('> span'),
})

/** Is the element shown inside the line's one visible line (not wrapped to the clipped second line)? */
async function onLine(page: Page, loc: Locator) {
  const p = await box(notice(page))
  const b = await box(loc)
  return b.y < p.y + p.height && b.x + b.width <= p.x + p.width + 0.5
}

async function hoverTip(page: Page, loc: Locator) {
  const b = await box(loc)
  // React Aria shows a tooltip only after it has seen the pointer move
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  await page.clock.runFor(400)
  await expect(tip(page)).toBeVisible()
}

test('TP05 Chrome asks again: the line and its three parts, the one yellow button, filter and sort off, Finish off', async ({
  page,
}) => {
  await open(page, 'Chrome asks again')

  // the line stands in the strip's place: no strip, no tile
  await expect(notice(page)).toBeVisible()
  await expect(tray(page).locator('.pk-tray-strip, .pk-tile')).toHaveCount(0)
  await expect(tray(page).locator('.pk-tray-fill')).toHaveCount(0)
  const { tri, lead, more } = parts(page)
  await expect(lead).toHaveText(ASK[0])
  await expect(more).toHaveText(ASK[1])
  await expect(notice(page)).toHaveAttribute('title', `${ASK[0]} ${ASK[1]}`)
  expect(await css(notice(page), 'font-size')).toBe('13px')
  expect(await css(lead, 'font-weight')).toBe('600')
  expect(await css(lead, 'color')).toBe(INK)
  expect(await css(more, 'color')).toBe(INK_2)
  expect(await css(more, 'font-weight')).toBe('400')
  const t = await box(tri)
  near(t.width, 14)
  near(t.height, 14)
  const l = await box(lead)
  const m = await box(more)
  // gap 8; the triangle keeps a −1 px margin (kit.css `.k-traynone.is-warn svg`)
  near(l.x - (t.x + t.width), 7)
  near(m.x - (l.x + l.width), 8)
  // at 1440 both sentences stand whole
  expect(await onLine(page, more)).toBe(true)
  expect(await lead.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )

  // the button: main, 34 tall, 247 wide with this name, the 13 px folder mark, 16 px before the folder button
  await expect(go(page)).toHaveAccessibleName(`Allow access to ${FOLDER}`)
  expect(await css(go(page), 'background-color')).toBe(YELLOW)
  const g = await box(go(page))
  near(g.height, 34)
  near(g.width, 248)
  const mark = await box(go(page).locator('svg'))
  near(mark.width, 13)
  near(mark.height, 13)
  const f = await box(folderBtn(page))
  near(f.x - (g.x + g.width), 16)
  // the screen's one yellow: no other main button is yellow
  const yellow = await page
    .locator('.pk-btn[data-form="main"]')
    .evaluateAll(
      (els) =>
        els.filter(
          (e) => getComputedStyle(e).backgroundColor === 'rgb(255, 212, 0)',
        ).length,
    )
  expect(yellow).toBe(1)

  // the filter and the sort are off, the counts stay
  await expect(unplaced(page)).toBeDisabled()
  await expect(sort(page)).toBeDisabled()
  await expect(
    tray(page).locator('.pk-tray-l1 > span.pk-tray-mono'),
  ).toHaveText('88 of 91 placed')
  await expect(
    tray(page).getByRole('button', { name: '1 low-res' }),
  ).toBeVisible()
  // the tray keeps its height without the strip: 98 with the footer's hairline
  near((await box(page.locator('.pk-frame-tray'))).height, 98)

  // Finish: off in --yellow-off, still a Tab stop, its tooltip under it; a press does nothing
  await expect(finish(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(finish(page)).not.toHaveAttribute('disabled')
  const fb = await box(finish(page))
  const [ground] = await pixelsAt(finish(page), [{ x: 3, y: fb.height / 2 }])
  paints(ground, YELLOW_OFF)
  await hoverTip(page, finish(page))
  await expect(tip(page)).toHaveText(
    `Finish needs the photos. Allow access to ${FOLDER} first`,
  )
  const tb = await box(tip(page))
  near(tb.y - (fb.y + fb.height), 12)
  near(tb.x + tb.width, fb.x + fb.width)
  await finish(page).focus()
  await expect(finish(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('TP05 paint: the notice shows and no tile is painted in the strip’s place', async ({
  page,
}) => {
  await open(page, 'Chrome asks again')
  const p = await box(notice(page))
  const t = await box(parts(page).tri)
  const g = await box(go(page))
  // the triangle's foot (left of its mark), the line's own padding, and the free end before the button
  const [foot, pad] = await pixelsAt(notice(page), [
    { x: t.x - p.x + 3.5, y: t.y - p.y + 11 },
    { x: 1, y: p.height / 2 },
  ])
  const [free] = await pixelsAt(tray(page), [
    {
      x: g.x - (await box(tray(page))).x - 20,
      y: p.y - (await box(tray(page))).y + p.height / 2,
    },
  ])
  paints(foot, [18, 19, 17])
  // no tile: the free end of the strip's place is the tray's own ground
  paints(free, pad ?? [])
  // and nothing of a tile is hit there
  const hit = await page.evaluate(
    ({ x, y }) =>
      document
        .elementsFromPoint(x, y)
        .some((e) => e.closest('.pk-tile, .pk-tray-strip')),
    { x: g.x - 20, y: p.y + p.height / 2 },
  )
  expect(hit).toBe(false)
})

test('TP06 Folder not found: the other words, Try again, Finish’s other tooltip', async ({
  page,
}) => {
  await open(page, 'Folder not found')
  const { lead, more } = parts(page)
  await expect(lead).toHaveText(GONE[0])
  await expect(more).toHaveText(GONE[1])
  await expect(go(page)).toHaveText('Try again')
  await expect(go(page).locator('svg')).toHaveCount(0)
  expect(await css(go(page), 'background-color')).toBe(YELLOW)
  near((await box(go(page))).height, 34)
  near(
    (await box(folderBtn(page))).x -
      ((await box(go(page))).x + (await box(go(page))).width),
    16,
  )
  await expect(unplaced(page)).toBeDisabled()
  await expect(finish(page)).toHaveAttribute('aria-disabled', 'true')
  await hoverTip(page, finish(page))
  await expect(tip(page)).toHaveText(
    `Finish needs the photos. Polka cannot find ${FOLDER}`,
  )

  // Try again: the folder answers after 600 ms, as Allow
  await go(page).click()
  await page.clock.runFor(600)
  await expect(tray(page).getByText('Checking photos')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
})

test('TP05 → TP07 Allow: 600 ms, then Checking photos, then the strip; Finish back at rest', async ({
  page,
}) => {
  await open(page, 'Chrome asks again')
  await go(page).click()
  await page.clock.runFor(590)
  await expect(notice(page)).toBeVisible()
  await page.clock.runFor(10)
  await expect(tray(page).getByText('Checking photos')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
  await expect(go(page)).toHaveCount(0)
  await expect(finish(page)).not.toHaveAttribute('aria-disabled', 'true')
  await expect(finish(page)).toBeEnabled()
  expect(await css(finish(page), 'background-color')).toBe(YELLOW)
  await page.clock.runFor(2000)
  await expect(tray(page).getByText('Checking photos')).toHaveCount(0)
  await expect(
    tray(page).locator('.pk-tray-strip .pk-tile').first(),
  ).toBeVisible()
  await expect(tray(page).locator('.pk-tray-fill')).toBeVisible()
  await expect(unplaced(page)).toBeEnabled()
})

test('TP07 After Allow: the check under way, then the strip', async ({
  page,
}) => {
  await open(page, 'After Allow')
  await expect(tray(page).getByText('Checking photos')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
  await expect(finish(page)).toBeEnabled()
  await page.clock.runFor(2000)
  await expect(
    tray(page).locator('.pk-tray-strip .pk-tile').first(),
  ).toBeVisible()
})

test('TP05 the cut order: at 1280 the second sentence leaves first; at 1024 the first ends in an ellipsis', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, 'Chrome asks again')
  const { lead, more } = parts(page)
  expect(await onLine(page, more)).toBe(false)
  expect(await onLine(page, lead)).toBe(true)
  expect(await lead.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  near((await box(go(page))).width, 248)

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(() => onLine(page, more)).toBe(false)
  expect(await onLine(page, lead)).toBe(true)
  expect(await css(lead, 'text-overflow')).toBe('ellipsis')
  expect(await lead.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  )
  // the triangle stays, the button keeps its words
  await expect(parts(page).tri).toBeVisible()
  near((await box(go(page))).width, 248)
  await expect(notice(page)).toHaveAttribute('title', `${ASK[0]} ${ASK[1]}`)
})
