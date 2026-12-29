import type { BrowserContext, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { editorOpen, expectSaved, topBar } from './fixtures/polkaSaving'

/* polka-shelf-fresh-on-return (T-84): a tab with the shelf, shown again, reads the books again, quietly. Another tab
   of the same library renames, makes and removes books; the first one, hidden meanwhile, shows them on its return.
   No loading state; a name field open there keeps its text and its focus; with no change the tiles stay put. */

const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const openButton = (page: Page, title: string) =>
  grid(page).getByRole('button', { name: `Open ${title}`, exact: true })
const tile = (page: Page, title: string) =>
  grid(page)
    .getByRole('listitem')
    .filter({
      has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
    })
const field = (page: Page) => page.locator('.pk-book-title.is-edit input')

async function menu(page: Page, title: string, item: string) {
  await tile(page, title).getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

async function rename(page: Page, title: string, next: string) {
  await menu(page, title, 'Rename')
  await field(page).fill(next)
  await field(page).press('Enter')
  await expect(openButton(page, next)).toBeVisible()
}

/** The tab is hidden (another tab in front), then shown again. */
async function hideAndShow(page: Page) {
  await page.evaluate(() => {
    const be = (state: DocumentVisibilityState) => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => state,
      })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    be('hidden')
    be('visible')
  })
}

/** The text of `title`'s tile is what paints at its centre: no layer over it. */
async function paintsOnTop(loc: Locator) {
  await expect
    .poll(() =>
      loc.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        )
        return hit !== null && el.contains(hit)
      }),
    )
    .toBe(true)
}

/**
 * Tab one opens the test library's book and goes to Books; tab two forgets the shared "last open book" (else it
 * would open the same book and meet its lock) and opens on Books. Returns both and the book's title.
 */
async function twoShelves(
  context: BrowserContext,
): Promise<[Page, Page, string]> {
  const one = await context.newPage()
  await one.setViewportSize({ width: 1440, height: 900 })
  await one.goto('/?testLibrary')
  await editorOpen(one)
  await expectSaved(one)
  const title = (await topBar(one).locator('.pk-title').textContent()) ?? ''
  await topBar(one).getByRole('button', { name: 'Books' }).click()
  await expect(openButton(one, title)).toBeVisible({ timeout: 20_000 })

  const two = await context.newPage()
  await two.setViewportSize({ width: 1440, height: 900 })
  await two.addInitScript(() => {
    window.localStorage.removeItem('photobooks.activeBookId')
  })
  await two.goto('/')
  await expect(openButton(two, title)).toBeVisible({ timeout: 20_000 })
  return [one, two, title]
}

test('a rename, a new book and a removed one show when the tab is shown again', async ({
  context,
}) => {
  const [one, two, title] = await twoShelves(context)

  await rename(two, title, 'Renamed elsewhere')
  await menu(two, 'Renamed elsewhere', 'Duplicate')
  await expect(openButton(two, 'Renamed elsewhere (copy)')).toBeVisible()
  // tab one has not been shown again yet: its shelf is as it was
  await expect(openButton(one, title)).toBeVisible()

  // every busy grid and every tile taken out while the tab comes back
  await one.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { __returnSeen: string[] }).__returnSeen = seen
    new MutationObserver((records) => {
      for (const r of records) {
        if (
          r.type === 'attributes' &&
          (r.target as Element).getAttribute('aria-busy') === 'true'
        )
          seen.push('busy')
        for (const n of r.removedNodes)
          if (n instanceof Element && n.matches('li, .pk-booktile'))
            seen.push('tile out')
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-busy'],
    })
  })
  await hideAndShow(one)
  await expect(openButton(one, 'Renamed elsewhere')).toBeVisible()
  await expect(openButton(one, 'Renamed elsewhere (copy)')).toBeVisible()
  await expect(openButton(one, title)).toHaveCount(0)
  // a quiet read: the grid was never busy, no tile left and came back
  expect(
    await one.evaluate(
      () => (window as unknown as { __returnSeen: string[] }).__returnSeen,
    ),
  ).toEqual([])
  await paintsOnTop(
    tile(one, 'Renamed elsewhere').locator('.pk-book-title').first(),
  )

  await menu(two, 'Renamed elsewhere (copy)', 'Remove…')
  await two.getByRole('button', { name: 'Remove book' }).click()
  await expect(openButton(two, 'Renamed elsewhere (copy)')).toHaveCount(0)

  await hideAndShow(one)
  await expect(openButton(one, 'Renamed elsewhere (copy)')).toHaveCount(0)
  await expect(openButton(one, 'Renamed elsewhere')).toBeVisible()
})

test('a name field open in the tab keeps its text and focus; no change moves nothing', async ({
  context,
}) => {
  const [one, two, title] = await twoShelves(context)
  await menu(one, title, 'Duplicate')
  const copy = `${title} (copy)`
  await expect(openButton(one, copy)).toBeVisible()
  await expect(openButton(two, title)).toBeVisible()

  // with no change the tiles stay: the same nodes, the same boxes
  const tiles = grid(one).getByRole('listitem')
  await tiles.evaluateAll((els) => {
    for (const el of els) el.setAttribute('data-was', '')
  })
  const count = await tiles.count()
  const box = () =>
    tile(one, title).evaluate(
      (el) => el.getBoundingClientRect().toJSON() as object,
    )
  const before = await box()
  await hideAndShow(one)
  // then a change in tab two, read on the next return: with one `latest` token the no-change read cannot land after it
  await hideAndShow(two)
  await rename(two, copy, 'Copy, renamed')
  await hideAndShow(one)
  await expect(openButton(one, 'Copy, renamed')).toBeVisible()
  await expect(grid(one).locator('[data-was]')).toHaveCount(count)
  expect(await box()).toEqual(before)

  // the copy renamed again in tab two while tab one types a name for the book
  await rename(two, 'Copy, renamed', 'Copy, renamed again')

  await menu(one, title, 'Rename')
  await field(one).fill('Typed here')
  await hideAndShow(one)
  await expect(openButton(one, 'Copy, renamed again')).toBeVisible()
  await expect(field(one)).toHaveValue('Typed here')
  await expect(field(one)).toBeFocused()
})
