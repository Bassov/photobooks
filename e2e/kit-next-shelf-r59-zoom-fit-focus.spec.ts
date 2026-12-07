import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Item rd-shelf-r59-zoom-fit-focus (M195, spec rd-shelf 4.5): a control that goes away holding focus hands it to the
// reader, so its keys keep working. Fit pressed with the pointer hides the zoom bar it sits on; a turn back hides the
// end card; a press on the page gives focus back. The site's reader (`site-lightbox`) and the same reader in
// Preview (`site-preview-mode`, Esc by layers: zoom, the book, the Preview). Moves are settled by the reader's own
// classes and the counter, never by the wall clock.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const front = (site: Locator) => site.locator('.ps-reader-front')
const num = (site: Locator) => front(site).locator('.ps-rd-num')
const zbar = (site: Locator) => front(site).locator('.ps-zoombar')

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
}
async function revealed(site: Locator) {
  await expect(front(site)).toHaveClass(/\bis-revealed\b/)
  await expect(front(site)).toHaveClass(/\bis-on\b/)
}
/** Where the focus is: inside the reader, and which element. */
const focusIn = (site: Locator) =>
  front(site).evaluate((f) => [
    f.contains(document.activeElement),
    document.activeElement?.tagName,
  ])
/** `+`, then Fit pressed with the pointer: the zoom bar goes away with the focus it held. */
async function zoomThenFit(site: Locator) {
  const page = site.page()
  await page.keyboard.press('+')
  await expect(front(site)).toHaveClass(/\bis-zoomed\b/)
  await expect(zbar(site).locator('.ps-zoom-n')).toHaveText('150 %')
  await zbar(site).getByRole('button', { name: 'Fit' }).click()
  await expect(front(site)).not.toHaveClass(/\bis-zoomed\b/)
  await expect(zbar(site)).toBeHidden()
  expect(await focusIn(site), 'focus after Fit').toEqual([true, 'DIV'])
}

test('M195 site reader: Fit pressed with the pointer keeps the keys: → turns the page, Esc closes the book', async ({
  page,
}) => {
  await open(page, 'site-lightbox', 'Spread')
  const site = page.locator('.pk-site')
  await revealed(site)
  await zoomThenFit(site)
  const before = await num(site).innerText()
  await page.keyboard.press('ArrowRight')
  await expect(num(site)).not.toHaveText(before)
  await page.keyboard.press('Escape')
  await expect(front(site)).not.toHaveClass(/\bis-revealed\b/)
})

test('M195 site reader: from `Zoomed 2×`, Fit with the pointer, then → and Esc', async ({
  page,
}) => {
  await open(page, 'site-lightbox', 'Zoomed 2×')
  const site = page.locator('.pk-site')
  await revealed(site)
  await expect(front(site)).toHaveClass(/\bis-zoomed\b/)
  await zbar(site).getByRole('button', { name: 'Fit' }).click()
  await expect(zbar(site)).toBeHidden()
  expect(await focusIn(site)).toEqual([true, 'DIV'])
  const before = await num(site).innerText()
  await page.keyboard.press('ArrowRight')
  await expect(num(site)).not.toHaveText(before)
  await page.keyboard.press('Escape')
  await expect(front(site)).not.toHaveClass(/\bis-revealed\b/)
})

test('M195 site reader: a press on the page gives the focus back to the reader', async ({
  page,
}) => {
  await open(page, 'site-lightbox', 'Spread')
  const site = page.locator('.pk-site')
  await revealed(site)
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  )
  expect(await focusIn(site)).toEqual([false, 'BODY'])
  const before = await num(site).innerText()
  // the right page: a press there turns forward
  await page.mouse.click(1100, 430)
  await expect(num(site)).not.toHaveText(before)
  expect(await focusIn(site), 'focus after a press on the page').toEqual([
    true,
    'DIV',
  ])
  await page.keyboard.press('Escape')
  await expect(front(site)).not.toHaveClass(/\bis-revealed\b/)
})

test('M195 site reader: a turn back from the end card hands its focus to the reader', async ({
  page,
}) => {
  await open(page, 'site-lightbox', 'End card')
  const site = page.locator('.pk-site')
  await revealed(site)
  await expect(num(site)).toHaveText('End')
  const close = front(site).locator('.ps-rd-end-close')
  await close.focus()
  await expect(close).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(num(site)).not.toHaveText('End')
  await expect(front(site).locator('.ps-rd-end')).toBeHidden()
  expect(await focusIn(site), 'focus after the end card went away').toEqual([
    true,
    'DIV',
  ])
  const back = await num(site).innerText()
  await page.keyboard.press('ArrowLeft')
  await expect(num(site)).not.toHaveText(back)
})

test('M195 Preview reader: Fit pressed with the pointer keeps the keys: → turns, Esc closes the book, then the Preview', async ({
  page,
}) => {
  await open(page, 'site-preview-mode', 'Spread 2')
  const layer = page.locator('.pk-preview')
  const site = layer.locator('.pk-site.ps-pv')
  await expect(site).toHaveAttribute('data-state', 'reading')
  await revealed(site)
  await zoomThenFit(site)
  const before = await num(site).innerText()
  await page.keyboard.press('ArrowRight')
  await expect(num(site)).not.toHaveText(before)
  // Esc by layers: the book first (back to the hand), then the Preview itself
  await page.keyboard.press('Escape')
  await expect(site).toHaveAttribute('data-state', 'hand')
  await expect(layer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(layer).toHaveCount(0)
})
