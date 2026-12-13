import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 91 (Designer parity rd-demo-book-1 p3, M274; hand-off 4.6, 4.7). Leaving the site's `A photo that did not
// load` within ~100 ms of opening it: the lost pictures' `error` arrives after the site has left. Designer decision
// (M268): "a failure forced by a scenario is forgotten when that scenario leaves; a real failure stays by address
// (Spec 4)". So the page left to equals itself opened fresh, whatever the delay.

const NEXT = '/uikit/'
const KEY = 'photos-not-loaded'
const SITE_LOST = full('site-lightbox', 'A photo that did not load')
const DELAYS = [0, 10, 25, 40, 60, 80, 100]
const PASSES = 4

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

async function freshOf(page: Page, target: string) {
  const fresh = await page.context().newPage()
  await open(fresh, target)
  const seen = await settled(fresh)
  await fresh.close()
  return seen
}

interface Race {
  drawn: number
  heard: number
  out: number
}

/** In the page: opens the scenario, leaves it to `target` `d` ms later, and counts the site's lost pictures drawn
 *  (the scenario's undecodable address) and the `error`s heard from them, and how many of those came after leaving. */
async function race(page: Page, target: string, d: number) {
  await page.evaluate(
    ([a, b, ms]) => {
      const r: Race = { drawn: 0, heard: 0, out: 0 }
      ;(window as { __r91?: Race }).__r91 = r
      const seen = new WeakSet<Element>()
      const watch = (i: HTMLImageElement) => {
        seen.add(i)
        r.drawn += 1
        i.addEventListener('error', () => {
          r.heard += 1
          r.out += i.isConnected ? 0 : 1
        })
      }
      const mo = new MutationObserver((list) => {
        for (const m of list)
          for (const n of m.addedNodes)
            for (const i of n instanceof Element
              ? [n, ...n.querySelectorAll('img.ps-pic')]
              : [])
              if (
                i instanceof HTMLImageElement &&
                i.classList.contains('ps-pic') &&
                !seen.has(i) &&
                (i.getAttribute('src') ?? '').startsWith('data:')
              )
                watch(i)
      })
      mo.observe(document.body, { subtree: true, childList: true })
      location.hash = a
      setTimeout(() => {
        location.hash = b
        // drawn after the leave would not be the scenario's
        setTimeout(() => {
          mo.disconnect()
        }, 0)
      }, ms)
    },
    [SITE_LOST, target, d] as const,
  )
  await expect(page.locator('.pk-site')).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const r = (window as { __r91?: Race }).__r91
        return r ? r.drawn - r.heard : -1
      }),
    )
    .toBe(0)
  return page.evaluate(() => (window as { __r91?: Race }).__r91)
}

const TARGETS = [
  full('cover-editor', 'Cover'),
  full('spread-list-panel', 'Book'),
]

test.describe('M274: a late failure from the site’s scenario does not outlive it', () => {
  for (const target of TARGETS) {
    for (const d of DELAYS) {
      test(`${target}: left to ${String(d)} ms after opening the scenario, ${String(PASSES)} passes, equals it fresh`, async ({
        page,
      }) => {
        const fresh = await freshOf(page, target)
        expect(fresh.pics.failed ?? 0, 'fresh: no picture failed').toBe(0)
        expect(fresh.toasts, 'fresh: no toast').toBe(0)

        await open(page, target)
        await page.evaluate(() => {
          ;(window as { __r91Doc?: boolean }).__r91Doc = true
        })
        const races: (Race | undefined)[] = []
        for (let pass = 1; pass <= PASSES; pass++) {
          races.push(await race(page, target, d))
          await expect
            .poll(
              () => settled(page),
              `pass ${String(pass)} at ${String(d)} ms`,
            )
            .toEqual(fresh)
          await expect(toast(page)).toHaveCount(0)
        }
        expect(
          await page.evaluate(
            () => (window as { __r91Doc?: boolean }).__r91Doc === true,
          ),
          'one document',
        ).toBe(true)
        test.info().annotations.push({
          type: 'race',
          description: JSON.stringify(races),
        })
      })
    }
  }

  test('a real failure on the site stays by address after the site leaves, until Try again', async ({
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
    await open(page, full('cover-editor', 'Cover'))
    await expect(toast(page)).toHaveCount(1)
    await toast(page).getByRole('button', { name: 'Try again' }).click()
    await expect(toast(page)).toHaveCount(0)
    const fresh = await freshOf(page, full('cover-editor', 'Cover'))
    await expect.poll(() => settled(page)).toEqual(fresh)
  })
})
