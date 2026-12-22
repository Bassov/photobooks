import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct } from './fixtures/polkaBookSettings'

/* polka-open-tab: the two behaviours of an open tab the old interface has, in Polka. The tab names the open book
   (open, rename, back to Books); a lazy part that no longer loads after a deploy (the Preview's chunk answering
   404) saves the open book and reloads once, and a second failure in the same window offers a manual Reload. */

const bar = (page: Page) => page.locator('header.pk-topbar')
const titleButton = (page: Page) => bar(page).locator('.pk-title')
const field = (page: Page) =>
  bar(page).getByRole('textbox', { name: 'Book title' })
const preview = (page: Page) =>
  bar(page).getByRole('button', { name: 'Preview', exact: true })
const toast = (page: Page) =>
  page
    .locator('.pk-toast:not([data-exiting])')
    .filter({ hasText: 'Preview could not load' })

/** The Preview's lazy chunk is gone from the server, as after a deploy. */
const PREVIEW_CHUNK = /\/assets\/PreviewOpen-[^/]*\.js(\?.*)?$/

/** The topmost element at the locator's centre is the locator's own (what is painted there, not only the DOM). */
const paintedOnTop = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && el.contains(top)
  })

test('the tab title follows open, rename and back to Books', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openProduct(page)
  const title = (await titleButton(page).textContent()) ?? ''
  expect(title).not.toBe('')
  await expect(page).toHaveTitle(`${title}, Polka`)

  await titleButton(page).click()
  await field(page).fill('Thailand, all of it')
  await field(page).press('Enter')
  await expect(titleButton(page)).toHaveText('Thailand, all of it')
  await expect(page).toHaveTitle('Thailand, all of it, Polka')

  await bar(page).getByRole('button', { name: 'Books' }).click()
  await expect(page.locator('main.po-root')).not.toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page).toHaveTitle('Polka')

  await page
    .getByRole('button', { name: 'Open Thailand, all of it', exact: true })
    .click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page).toHaveTitle('Thailand, all of it, Polka')
})

test('a stale Preview chunk saves the edit and reloads once; a second failure offers Reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(PREVIEW_CHUNK, (route) =>
    route.fulfill({ status: 404, body: 'Not found' }),
  )
  let loads = 0
  page.on('load', () => {
    loads += 1
  })
  await openProduct(page)
  const before = loads

  // an edit not on disk yet, then the part that no longer loads
  await dispatch(page, { type: 'setTitle', title: 'Edited before deploy' })
  await expect(titleButton(page)).toHaveText('Edited before deploy')
  const reloaded = page.waitForEvent('load')
  await preview(page).click()
  await reloaded
  await expect(titleButton(page)).toHaveText('Edited before deploy')
  await expect(page).toHaveTitle('Edited before deploy, Polka')
  expect(loads - before).toBe(1)

  // the second failure: the guard declines (the toast stands only then), no reload, the editor stays, the toast
  // offers Reload painted on top
  await preview(page).click()
  await expect(toast(page)).toBeVisible()
  await expect(toast(page)).toContainText(
    'Polka may have been updated: reload to get the new version.',
  )
  await expect(page.getByRole('dialog', { name: 'Preview' })).toHaveCount(0)
  await expect(bar(page)).toBeVisible()
  expect(loads - before).toBe(1)
  const reload = toast(page).getByRole('button', { name: 'Reload' })
  await expect.poll(() => paintedOnTop(reload)).toBe(true)

  // the manual Reload saves and reloads, the edit kept
  const manual = page.waitForEvent('load')
  await reload.click()
  await manual
  expect(loads - before).toBe(2)
  await expect(titleButton(page)).toHaveText('Edited before deploy')
})
