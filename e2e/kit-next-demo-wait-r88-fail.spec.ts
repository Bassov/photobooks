import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 88 (Designer parity rd-demo-book-1 p1, M267 / M268). First run's loose prints that did not arrive get the
// book's one toast `Photos did not load` (hand-off 3, 4.6). A failure forced by a scenario (`PictureHold fail`) is
// forgotten when that scenario leaves; a real failure stays by address (Spec 4).

const NEXT = '/uikit/next/'
const KEY = 'photos-not-loaded'
const TEXTS = [
  'Photos did not load',
  'Each place keeps its photo’s colour until the photo arrives. Nothing in the book has changed.',
  'Try again',
]

test.use({ viewport: { width: 1440, height: 900 } })

const full = (slug: string, scenario: string) =>
  `#/full/${slug}?scenario=${encodeURIComponent(scenario)}`

/** Opens `hash`; a goto of another hash keeps the document (no reload). */
async function open(page: Page, hash: string) {
  await page.goto(`${NEXT}${hash}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The trouble toast standing (a leaving row is `data-exiting`). */
const toast = (page: Page) =>
  page.locator(`.pk-toasts [data-key="${KEY}"]:not([data-exiting])`)
const prints = (page: Page) => page.locator('.pk-print img.pk-pic')

/** One toast with its texts, painted on top at its middle. */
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
    return r.width > 0 && hit !== undefined && el.contains(hit)
  })
  expect(onTop, 'the toast is painted on top at its middle').toBe(true)
}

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

test.describe('M267: First run, the loose prints did not arrive', () => {
  test('one toast; Try again asks again and it comes back while the network fails', async ({
    page,
    photoNet,
  }) => {
    photoNet.fail()
    await open(page, '#/demo')
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'First run',
    )
    await expect(prints(page)).toHaveCount(3)
    for (const p of await prints(page).all())
      await expect(p).toHaveAttribute('data-pic', 'failed')
    await expectOneToast(page)

    await toast(page).getByRole('button', { name: 'Try again' }).click()
    for (const p of await prints(page).all())
      await expect(p).toHaveAttribute('data-pic', 'failed')
    await expectOneToast(page)
  })

  test('online with the network back: the prints arrive, the toast leaves with no press', async ({
    page,
    photoNet,
  }) => {
    photoNet.fail()
    await open(page, '#/demo')
    await expectOneToast(page)
    photoNet.ok()
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    for (const p of await prints(page).all())
      await expect(p).toHaveAttribute('data-pic', 'there')
    await expect(toast(page)).toHaveCount(0)
  })

  test('with the requests working: the prints are there, no toast', async ({
    page,
  }) => {
    await open(page, '#/demo')
    await expect(prints(page)).toHaveCount(3)
    for (const p of await prints(page).all())
      await expect(p).toHaveAttribute('data-pic', 'there')
    expect((await settled(page)).toasts).toBe(0)
  })
})

test.describe('M268: a failure forced by a scenario is forgotten when it leaves', () => {
  const targets = [
    '#/components/picture-wait',
    full('spread-list-panel', 'Book'),
    full('recents-home', 'Cover arriving'),
    full('tray-photos', 'Photos arriving'),
  ]

  for (const target of targets) {
    test(`${target} after spread-list-panel / Photos did not load equals it fresh`, async ({
      page,
      context,
    }) => {
      const freshPage = await context.newPage()
      await open(freshPage, target)
      const fresh = await settled(freshPage)
      await freshPage.close()
      expect(fresh.pics.failed ?? 0, 'fresh: no picture failed').toBe(0)

      await open(page, full('spread-list-panel', 'Photos did not load'))
      await page.evaluate(() => {
        ;(window as { __r88Doc?: boolean }).__r88Doc = true
      })
      await expectOneToast(page)
      await open(page, target)
      expect(
        await page.evaluate(
          () => (window as { __r88Doc?: boolean }).__r88Doc === true,
        ),
        'the same document',
      ).toBe(true)
      await expect.poll(() => settled(page)).toEqual(fresh)
    })
  }

  test('a real failure stays by address after leaving and returning to a scenario', async ({
    page,
    photoNet,
  }) => {
    photoNet.fail()
    await open(page, full('spread-list-panel', 'Book'))
    const failed = await settled(page)
    expect(failed.pics.failed ?? 0).toBeGreaterThan(0)
    await expectOneToast(page)

    photoNet.ok()
    await open(page, full('spread-list-panel', 'Photos did not load'))
    await expectOneToast(page)
    await open(page, full('spread-list-panel', 'Book'))
    await expect.poll(() => settled(page)).toEqual(failed)
    await expectOneToast(page)
  })
})
