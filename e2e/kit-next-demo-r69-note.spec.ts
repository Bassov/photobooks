import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Redesign stage rd-demo, round 69 (M227): a note stands 6 s once (hand-off rd-demo 4.4). Its end time is kept in
// the demo's session, so the strip mounted again (`Its page in the kit` → Back, `Full view` → Back) finds no note
// once it has gone, and a note still standing keeps only what is left of its 6 s.

const NEXT = '/uikit/next/'
const LIBRARY =
  'Chrome asks for a folder here. The demo took Pictures/Polka and writes nothing to it.'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
// a <header> inside <main> is no banner: found by its name
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const line = (page: Page) => strip(page).getByRole('status')
const words = (page: Page) => line(page).locator('.pk-demo-words')

async function open(page: Page) {
  await page.clock.install()
  await page.goto(`${NEXT}#/demo`)
  await expect(demo(page)).toBeVisible()
  await expect(demo(page)).toHaveAttribute('data-place', 'First run')
  await page.evaluate(() => document.fonts.ready)
  // time moves only by runFor: the navigations between steps add nothing to a note's 6 s
  await page.clock.pauseAt(new Date('2030-01-01T00:00:00Z'))
}

/** Pixels painted in ink across the line's left 400 px at its middle: the note's words, or none. */
async function inkInLine(page: Page): Promise<number> {
  const box = await line(page).boundingBox()
  if (box === null) throw new Error('no line')
  const y = Math.floor(box.height / 2)
  const points = Array.from({ length: 200 }, (_, i) => ({ x: 1 + i * 2, y }))
  const px = await pixelsAt(line(page), points)
  return px.filter((rgba) => Math.max(...rgba.slice(0, 3)) < 140).length
}

async function expectNoNote(page: Page) {
  await expect(words(page)).toHaveCount(0)
  await expect(line(page)).not.toHaveAttribute('data-key', /./)
  expect(await inkInLine(page)).toBe(0)
}

async function kitPageAndBack(page: Page) {
  await strip(page).getByRole('link', { name: 'Its page in the kit' }).click()
  await expect(page).not.toHaveURL(/#\/demo/)
  await expect(page.locator('.pk-demo-strip')).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/#\/demo$/)
  await expect(demo(page)).toBeVisible()
}

async function fullViewAndBack(page: Page) {
  await strip(page).getByRole('button', { name: 'Full view' }).click()
  await expect(page).toHaveURL(/#\/full\/demo$/)
  await expect(page.locator('.pk-demo-strip')).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/#\/demo$/)
  await expect(demo(page)).toBeVisible()
}

test.describe('kit-next demo: a note stands 6 s once (r69, M227)', () => {
  test('the note library, gone after 6 s, does not come back after a kit page or Full view and Back', async ({
    page,
  }) => {
    await open(page)
    await page
      .getByRole('button', { name: 'Choose the library folder…' })
      .click()
    await expect(line(page)).toHaveAttribute('data-key', 'library')
    await expect(line(page)).toHaveText(LIBRARY)
    expect(await inkInLine(page)).toBeGreaterThan(0)
    // a note shown for the first time lasts 6 s (± 150 ms)
    await page.clock.runFor(5850)
    await expect(line(page)).toHaveAttribute('data-key', 'library')
    await page.clock.runFor(300)
    await expectNoNote(page)

    await kitPageAndBack(page)
    await expectNoNote(page)
    await page.clock.runFor(1000)
    await expectNoNote(page)

    await fullViewAndBack(page)
    await expectNoNote(page)
    await page.clock.runFor(1000)
    await expectNoNote(page)
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
  })

  test('a note still standing at Back keeps only what is left of its 6 s', async ({
    page,
  }) => {
    await open(page)
    await strip(page).getByRole('button', { name: 'Start over' }).click()
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    await page.clock.runFor(3000)
    await kitPageAndBack(page)
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    await page.clock.runFor(1000)
    await fullViewAndBack(page)
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    // 4 s gone before the two Backs: 2 s left, not a fresh 6 s
    await page.clock.runFor(1850)
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    await page.clock.runFor(300)
    await expectNoNote(page)
  })
})
