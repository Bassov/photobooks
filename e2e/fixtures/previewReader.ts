import type { Locator, Page } from '@playwright/test'
import { expect } from './coverage'

/** The Preview layer of the new kit's frame (rd-frame `Preview`). */
export const previewLayer = (page: Page) =>
  page.getByRole('dialog', { name: 'Preview' })
/** Preview's book: rd-shelf's site root in the Preview layer (`data-state` hand / reading). */
export const previewSite = (page: Page) =>
  previewLayer(page).locator('.pk-site.ps-pv')

/** Preview's `Open the book`, then the reader at view `v` (view 0 is the title; view 4 is pages 7–8), landed: a tab
 *  `v` views away is a hop (reader.ts `jump`) that marks the tab at once and turns the leaf once the pictures are
 *  in, so the reader has landed when both open pages draw that spread and no leaf is in the air. Returns the
 *  spread the left page draws (each open page is a clipped copy of the whole spread). */
export async function readerAt(page: Page, v: number): Promise<Locator> {
  const site = previewSite(page)
  await expect(site).toHaveAttribute('data-state', 'hand')
  await previewLayer(page)
    .getByRole('button', { name: 'Open the book' })
    .click()
  await expect(site).toHaveAttribute('data-state', 'reading')
  await expect(site.locator('.ps-reader-front')).toHaveClass(/\bis-on\b/)
  const tab = site.locator(`.ps-rd-tab[data-v="${String(v)}"]`)
  const id =
    (await tab.locator('.ps-pb-spread').getAttribute('data-spread')) ?? ''
  expect(id).not.toBe('')
  await tab.click()
  await expect
    .poll(() =>
      site.evaluate(
        (root, [want, view]) => {
          const on = root.querySelector<HTMLElement>('.ps-rd-tab.on')?.dataset.v
          const leaf = root.querySelector<HTMLElement>('.ps-rd-leaf')
          const open = [
            ...root.querySelectorAll<HTMLElement>('.ps-rd-half .ps-pb-spread'),
          ].map((sp) => sp.dataset.spread)
          return (
            on === view &&
            leaf?.hidden === true &&
            open.length === 2 &&
            open.every((s) => s === want)
          )
        },
        [id, String(v)] as const,
      ),
    )
    .toBe(true)
  return site.locator(`.ps-rd-half .ps-pb-spread[data-spread="${id}"]`).first()
}

/** The reader's `Close the book`: the book back in the hand, the Preview still open. */
export async function closeReader(page: Page) {
  await previewSite(page)
    .getByRole('button', { name: 'Close the book' })
    .first()
    .click()
  await expect(previewSite(page)).toHaveAttribute('data-state', 'hand')
}
