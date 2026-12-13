import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 90 (Designer parity rd-demo-book-1 p2, M273; hand-off 4.6, 4.7). The site's `A photo that did not load`
// fails its lost photograph's files by the scenario's rule (an address that cannot be decoded); Designer decision
// (M268): "a failure forced by a scenario is forgotten when that scenario leaves; a real failure stays by address
// (Spec 4)". So the kit's pages opened after it, in the same document, equal the same pages opened fresh.

const NEXT = '/uikit/'
const KEY = 'photos-not-loaded'
const SITE_LOST = full('site-lightbox', 'A photo that did not load')

test.use({ viewport: { width: 1440, height: 900 } })

function full(slug: string, scenario: string) {
  return `#/full/${slug}?scenario=${encodeURIComponent(scenario)}`
}

/** Opens `hash`; a goto of another hash keeps the document (no reload). */
async function open(page: Page, hash: string) {
  await page.goto(`${NEXT}${hash}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The trouble toast standing (a leaving row is `data-exiting`). */
const toast = (page: Page) =>
  page.locator(`.pk-toasts [data-key="${KEY}"]:not([data-exiting])`)

/** What a page shows of its pictures once every asked one has answered: counts by `data-pic`, and toasts. */
async function settled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLImageElement>('img.pk-pic[src]')]
          .filter((i) => !i.complete)
          .map((i) => i.src),
      ),
    )
    .toEqual([])
  return page.evaluate((key) => {
    const by: Record<string, number> = {}
    for (const i of document.querySelectorAll<HTMLElement>(
      'img.pk-pic:not(.pk-pic-under)',
    )) {
      const s = i.dataset.pic ?? ''
      by[s] = (by[s] ?? 0) + 1
    }
    return {
      pics: by,
      toasts: document.querySelectorAll(
        `[data-key="${key}"]:not([data-exiting])`,
      ).length,
    }
  }, KEY)
}

/** The site's lost photograph failed in the reader (the scenario's rule has been noted). */
async function siteLostFailed(page: Page) {
  await open(page, SITE_LOST)
  await expect(
    page
      .locator(
        '.pk-site .ps-rd-book .ps-pb-slot[data-photo="dublin-black-and-white/07"] img.ps-pic',
      )
      .first(),
  ).toHaveAttribute('data-pic', 'failed')
}

test.describe('M273: the site’s forced failure is forgotten when its scenario leaves', () => {
  const targets = [
    full('spread-list-panel', 'Book'),
    full('recents-home', 'Books'),
    full('pasteboard-workspace', 'Spread'),
    full('cover-editor', 'Cover'),
  ]

  for (const target of targets) {
    test(`${target} after site-lightbox / A photo that did not load equals it fresh`, async ({
      page,
      context,
    }) => {
      const freshPage = await context.newPage()
      await open(freshPage, target)
      const fresh = await settled(freshPage)
      await freshPage.close()
      expect(fresh.pics.failed ?? 0, 'fresh: no picture failed').toBe(0)
      expect(fresh.toasts, 'fresh: no toast').toBe(0)

      await siteLostFailed(page)
      await page.evaluate(() => {
        ;(window as { __r90Doc?: boolean }).__r90Doc = true
      })
      await open(page, target)
      expect(
        await page.evaluate(
          () => (window as { __r90Doc?: boolean }).__r90Doc === true,
        ),
        'the same document',
      ).toBe(true)
      await expect.poll(() => settled(page)).toEqual(fresh)
      await expect(toast(page)).toHaveCount(0)
    })
  }

  test('a real failure on the site stays by address after the site leaves', async ({
    page,
    photoNet,
  }) => {
    photoNet.fail()
    await open(page, full('site-lightbox', 'A spread made in Design'))
    await expect(
      page
        .locator(
          '.pk-site .ps-rd-book .ps-pb-slot[data-photo="thailand/06"] img.ps-pic:not(.ps-pic-under)',
        )
        .first(),
    ).toHaveAttribute('data-pic', 'failed')
    photoNet.ok()
    await open(page, full('spread-list-panel', 'Book'))
    await expect(toast(page)).toHaveCount(1)
  })
})
