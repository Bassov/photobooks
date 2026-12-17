import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// L4 demo-wait-toast: a picture that did not arrive (Designer Spec rd-demo-book-1 4, 7 and 8 check 7; hand-off
// 4.6, `77`). Every place keeps its photo's colour as while it waited; nothing of the book changes; one toast says it
// with `Try again`. 1440 × 900 with the fade on; positions ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const TONE_05 = 'rgb(181, 158, 128)'
const TONE_03 = 'rgb(69, 66, 50)'
const TONE_90 = 'rgb(73, 76, 52)'
/** Picture 91's tone, the cover's photograph. */
const TONE_91 = 'rgb(30, 37, 38)'
const KEY = 'photos-not-loaded'
const TEXTS = [
  'Photos did not load',
  'Each place keeps its photo’s colour until the photo arrives. Nothing in the book has changed.',
  'Try again',
]

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function box(loc: Locator) {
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

const rgb = (s: string) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number)

/** The frame on `spread` that holds picture `id` (by its alt). */
const slotOf = (spread: Locator, id: string) =>
  spread.locator('.pk-slot').filter({
    has: spread.page().locator(`img[alt="${photoOf(id).alt}"]`),
  })
const picOf = (place: Locator) => place.locator('.pk-pic:not(.pk-pic-under)')
const cell78 = (page: Page) =>
  page.getByRole('group', { name: 'Pages 7–8' }).first()
const table = (page: Page) =>
  page.locator('.pk-ontable-paper').getByRole('group', { name: 'Pages 7–8' })
const tile = (page: Page, id: string) =>
  page.locator(`.pk-tile[data-photo="${id}"]`)
/** The trouble toast standing (a leaving row is `data-exiting`). */
const toast = (page: Page) =>
  page.locator(`.pk-toasts [data-key="${KEY}"]:not([data-exiting])`)
const tryAgain = (page: Page) =>
  toast(page).getByRole('button', { name: 'Try again' })

/** The RGB at the middle of `loc`, from one clipped screenshot. */
async function middle(loc: Locator) {
  const b = await box(loc)
  const [px] = await pixelsAt(loc, [{ x: b.width / 2, y: b.height / 2 }])
  return (px ?? []).slice(0, 3)
}

/** A place whose picture did not arrive: its tone, flat, the picture `failed` at opacity 0. */
async function expectKept(place: Locator, tone: string) {
  await expect(picOf(place)).toHaveAttribute('data-pic', 'failed')
  expect(await css(picOf(place), 'opacity')).toBe('0')
  expect(await css(place, 'background-color')).toBe(tone)
  expect(await css(place, 'background-image')).toBe('none')
}

/** The marks drawn on frames and cells (the cells' own icons included). */
const marks = (page: Page) =>
  page.locator('.pk-slot svg, .pk-fp-cell svg').count()

/** Nothing on a frame or a cell says the picture failed: no missing kind, no note. */
async function expectNoMark(page: Page) {
  await expect(page.locator('[data-kind="missing"]')).toHaveCount(0)
  await expect(
    page.getByRole('listitem', { name: /, \d+ (empty|missing)/ }),
  ).toHaveCount(0)
}

/** No triangle on a frame or a cell: the frames and cells draw the same marks as while the pictures were on their
 *  way (the page's `arriving` scenario, opened last). */
async function expectSameMarks(page: Page, slug: string, arriving: string) {
  const failed = await marks(page)
  await open(page, slug, arriving)
  expect(await marks(page)).toBe(failed)
}

/** Exactly one trouble toast with its three texts, painted on top at its middle. */
async function expectOneToast(page: Page) {
  await expect(toast(page)).toHaveCount(1)
  await expect(page.locator(`[data-key="${KEY}"]`)).toHaveCount(1)
  for (const t of TEXTS) await expect(toast(page)).toContainText(t)
  const onTop = await toast(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementsFromPoint(
      r.x + r.width / 2,
      r.y + r.height / 2,
    )[0]
    return hit !== undefined && el.contains(hit)
  })
  expect(onTop, 'the toast is painted on top at its middle').toBe(true)
}

const pause = (page: Page, ms: number) =>
  page.evaluate((t) => new Promise((done) => setTimeout(done, t)), ms)

test.describe('check 7: photos did not load', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the whole book: cells keep their colour, the counts stand, one toast 380 wide at (530, 674.81) that stays', async ({
    page,
  }) => {
    await open(page, 'spread-list-panel', 'Photos did not load')
    const slot = slotOf(cell78(page), '05')
    await expectBox(slot, { width: 133, height: 99.75 })
    await expectKept(slot, TONE_05)
    expect(await middle(slot)).toEqual(rgb(TONE_05))
    await expectNoMark(page)

    // the book's counts: no file is missing
    await expect(page.locator('.pk-tray-l1')).toContainText('88 of 91 placed')
    await expect(page.getByRole('region', { name: 'Photos' })).toContainText(
      '1 low-res',
    )
    await expect(
      page
        .locator('footer.pk-frame-tray')
        .getByRole('button', { name: 'Fill empty frames' }),
    ).toHaveAttribute('aria-disabled', 'true')

    // the kit's two-line trouble toast with one action, 26 px above the tray (`77`)
    await expectOneToast(page)
    await expectBox(toast(page), {
      x: 530,
      y: 674.81,
      width: 380,
      height: 101.19,
    })
    await expect(toast(page).locator('svg').first()).toBeVisible()
    await expectBox(toast(page).locator('svg').first(), {
      width: 14,
      height: 14,
    })
    expect(await css(toast(page), 'background-color')).toBe('rgb(18, 19, 17)')
    // it has an action: it does not leave by time
    await pause(page, 6000)
    await expectOneToast(page)
    await expectSameMarks(page, 'spread-list-panel', 'Photos arriving')
  })

  test('the tray: tiles keep their colour, one toast', async ({ page }) => {
    await open(page, 'tray-photos', 'Photos did not load')
    const t03 = tile(page, '03')
    await t03.scrollIntoViewIfNeeded()
    await expectKept(t03, TONE_03)
    expect(await css(t03, 'opacity')).toBe('0.38')
    const t90 = tile(page, '90')
    await t90.scrollIntoViewIfNeeded()
    await expectKept(t90, TONE_90)
    expect(await middle(t90)).toEqual(rgb(TONE_90))
    await expectNoMark(page)
    await expectOneToast(page)
    await expectSameMarks(page, 'tray-photos', 'Photos arriving')
  })

  test('the cover and the Books tile keep the photo’s tone, one toast', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Cover photo did not load')
    const front = page
      .getByRole('group', { name: 'Cover' })
      .locator('.pk-coverset-face[data-face="front"] .pk-cover')
    await expectBox(
      page
        .getByRole('group', { name: 'Cover' })
        .locator('.pk-coverset-face[data-face="front"]'),
      { width: 646.69, height: 485 },
    )
    await expectKept(front, TONE_91)
    await expect(front.locator('.pk-cover-title')).toHaveText(
      'Thailand, summer 2026',
    )
    await expectOneToast(page)

    await open(page, 'recents-home', 'Cover did not load')
    const books = page
      .getByRole('button', { name: 'Open Thailand, summer 2026' })
      .locator('.pk-cover')
    await expectKept(books, TONE_91)
    await expectOneToast(page)
  })

  test('Try again with the network still failing: the toast leaves and comes back', async ({
    page,
    photoNet,
  }) => {
    // the scenario fails each picture once without a request; the network is held so the toast's leaving is seen
    photoNet.hold()
    await open(page, 'pasteboard-workspace', 'Photos did not load')
    const slot = slotOf(table(page), '05')
    await expectBox(slot, { width: 692, height: 519 })
    await expectKept(slot, TONE_05)
    expect(await middle(slot)).toEqual(rgb(TONE_05))
    await expectNoMark(page)
    await expect(page.getByText('88 of 91 placed')).toBeVisible()
    await expectOneToast(page)

    await tryAgain(page).click()
    await expect(toast(page)).toHaveCount(0)
    // asked again: waiting in its colour while the request is on its way
    await expect(picOf(slot)).toHaveAttribute('data-pic', 'wait')
    expect(await css(slot, 'background-color')).toBe(TONE_05)
    photoNet.fail()
    await expectOneToast(page)
    await expectKept(slot, TONE_05)
    photoNet.ok()
    await expectSameMarks(page, 'pasteboard-workspace', 'A photo arriving')
  })

  test('Try again with the network back: the toast leaves and the pictures fade in', async ({
    page,
  }) => {
    await open(page, 'spread-list-panel', 'Photos did not load')
    await expectOneToast(page)
    const pic = picOf(slotOf(cell78(page), '05'))
    await expect(pic).toHaveAttribute('data-pic', 'failed')
    await tryAgain(page).click()
    await expect(pic).toHaveAttribute('data-pic', 'there')
    expect(await css(pic, 'transition-duration')).toBe('0.24s')
    await expect.poll(() => css(pic, 'opacity')).toBe('1')
    await expect(toast(page)).toHaveCount(0)
    await pause(page, 500)
    await expect(page.locator(`[data-key="${KEY}"]`)).toHaveCount(0)
  })

  test('online with the network back: the same with no press', async ({
    page,
  }) => {
    await open(page, 'spread-list-panel', 'Photos did not load')
    await expectOneToast(page)
    const pic = picOf(slotOf(cell78(page), '05'))
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(pic).toHaveAttribute('data-pic', 'there')
    await expect.poll(() => css(pic, 'opacity')).toBe('1')
    await expect(toast(page)).toHaveCount(0)
  })

  test('a selected frame of a failed picture has its ring, the whole photo bar, and its crop moves', async ({
    page,
    photoNet,
  }) => {
    photoNet.fail()
    await open(page, 'pasteboard-workspace', 'Photos did not load')
    const slot = slotOf(table(page), '05')
    await expectKept(slot, TONE_05)
    const s = await box(slot)
    await page.mouse.click(s.x + s.width / 2, s.y + s.height / 2)
    const ring = page.locator('.pk-pif')
    await expectBox(ring, s)
    const bar = page.getByRole('toolbar', { name: 'Photo' })
    await expect(bar.getByRole('button')).toHaveText([
      'Rotate',
      'Caption',
      'Replace',
      'Remove',
    ])
    const zoom = bar.getByRole('slider', { name: 'Zoom' })
    await zoom.focus()
    for (let v = Number(await zoom.inputValue()); v < 160; v += 5)
      await page.keyboard.press('ArrowRight')
    await expect(zoom).toHaveValue('160')
    const crop = slot.locator('.pk-slot-crop')
    const matrix = () =>
      crop.evaluate((el) => {
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
        return [m.a, m.e, m.f]
      })
    expect(await matrix()).toEqual([1.6, 0, 0])
    const c = { x: s.x + s.width / 2, y: s.y + s.height / 2 }
    await page.mouse.move(c.x, c.y)
    await page.mouse.down()
    await page.mouse.move(c.x + 20, c.y + 15, { steps: 4 })
    await page.mouse.move(c.x + 40, c.y + 30, { steps: 4 })
    await page.mouse.up()
    const [scale, tx, ty] = await matrix()
    expect(scale).toBeCloseTo(1.6, 5)
    expect(Math.abs((tx ?? 0) - 40)).toBeLessThanOrEqual(0.5)
    expect(Math.abs((ty ?? 0) - 30)).toBeLessThanOrEqual(0.5)
    await expectKept(slot, TONE_05)
    await expectOneToast(page)
  })

  test('two hosts on one screen show one toast', async ({ page, photoNet }) => {
    photoNet.fail()
    // Book settings over rd-book's frame: SettingsDemo and the BookDemo inside it both hold a queue and a region
    // (an empty region draws nothing, so one column on the screen is the stack's rule)
    await open(page, 'book-settings', 'Book settings')
    await expect(page.getByRole('region', { name: 'Whole book' })).toBeVisible()
    await expect(page.locator('.pk-toasts')).toHaveCount(1)
    await expect(toast(page)).toHaveCount(1)
    // the open popover (734 tall, `12b`) lies over the toasts' column: closed, both hosts stay mounted
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.pk-toasts')).toHaveCount(1)
    await expectOneToast(page)
    await pause(page, 500)
    await expectOneToast(page)
  })

  test('#/demo Whole book: Finish’s list is the same with and without the pictures', async ({
    page,
    photoNet,
  }) => {
    test.setTimeout(120_000)
    const sheet = page.getByRole('dialog', { name: 'Finish' })
    const finishList = async () => {
      await page.goto(`${NEXT}#/demo?scenario=Whole%20book&still=1`)
      await expect(
        page.locator('main[data-page="demo"] .pk-demo'),
      ).toHaveAttribute('data-place', 'Whole book')
      const part = page.locator(
        '.pk-demo-product > .pk-demo-part:not([data-leaving])',
      )
      await expect(part.locator('.pk-tray-l1')).toContainText('88 of 91 placed')
      await part
        .locator('header.pk-topbar')
        .getByRole('button', { name: 'Finish' })
        .click()
      await expect(sheet).toBeVisible()
      return sheet
        .locator('.pk-out')
        .nth(0)
        .getByRole('list', { name: 'Check' })
        .locator('li')
        .allInnerTexts()
    }
    const there = await finishList()
    photoNet.fail()
    await page.reload()
    const failed = await finishList()
    expect(failed).toEqual(there)
    await expect(page.locator(`[data-key="${KEY}"]`)).toHaveCount(1)
  })
})

test('the default fixture: no picture fails, no toast', async ({ page }) => {
  await open(page, 'spread-list-panel', 'Photos arriving')
  await expect(picOf(slotOf(cell78(page), '06'))).toHaveAttribute(
    'data-pic',
    'there',
  )
  await expect(page.locator(`[data-key="${KEY}"]`)).toHaveCount(0)
})
