import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  connectPolkaHosting,
  FOREIGN,
  MANIFEST,
  routeFakeR2,
  type FakeR2,
} from './fixtures/polkaPublish'
import {
  closeFinishSheet,
  openFinishSheet,
  publishCard,
} from './fixtures/polkaHost'
import { openPolkaFixture } from './fixtures/siteExport'

// e2e-publish-polka, the old tree's `in-app-publish` on Polka's Finish › Publish online, against an in-memory
// bucket behind the R2 endpoint (nothing reaches Cloudflare): P1 a publish, then one spread changed: only that
// spread's pages go up again, the owner's own file stays; P2 a 503 ×3 on one asset fails with "x of y"; Try again
// sends only the rest. No hosting, a bad key and the run's steps are `polka-finish-site` N1–N5.

const DONE = 'Published. Anyone with the link can open the book.'

test.use({ viewport: { width: 1440, height: 900 } })

interface BookWindow {
  __photobooksProject?: {
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: { id: string }[] }[] }
    }
    dispatchBookOpForTests: (op: object) => void
  }
}

/** Finish › Publish online's Publish; the card's sentence once it ends (`want`), the sheet left open. */
async function publishTo(page: Page, want: string | RegExp): Promise<string> {
  await openFinishSheet(page)
  const card = publishCard(page)
  await card.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(card).toContainText(want, { timeout: 60_000 })
  return (await card.textContent()) ?? ''
}

/** Puts of the site's files (the manifest aside). */
const files = (r2: FakeR2) => r2.puts.filter((key) => key !== MANIFEST)

/** Every PUT of the first asset (in a folder, not JSON / HTML; the tab icons at the root are not assets) answers
 *  503 SlowDown; `key` names it once seen. */
function failFirstAsset(r2: FakeR2): { key: string } {
  const failing = { key: '' }
  r2.failKey = (key) => {
    if (failing.key === '' && key.includes('/') && !/\.(json|html)$/.test(key))
      failing.key = key
    return key === failing.key
  }
  return failing
}

/** Moves the first frame of the first spread that has one: the only spread the edit changes. */
async function moveOneFrame(page: Page): Promise<void> {
  await page.evaluate(() => {
    const api = (window as unknown as BookWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    const spread = api
      .getBookStoreSnapshot()
      .book.spreads.find((s) => s.frames.length > 0)
    const frame = spread?.frames[0]
    if (spread === undefined || frame === undefined) throw new Error('no frame')
    api.dispatchBookOpForTests({
      type: 'moveFrame',
      spreadId: spread.id,
      frameId: frame.id,
      dx: 3,
      dy: 2,
    })
  })
}

test('P1: a publish, then one spread changed: only its pages go up again; the owner’s file stays', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const r2 = await routeFakeR2(page)
  await openPolkaFixture(page)
  await connectPolkaHosting(page, r2)

  const firstText = await publishTo(page, DONE)
  const first = files(r2)
  expect(r2.puts).toContain(MANIFEST)
  expect(first.some((key) => key.endsWith('.html'))).toBe(true)
  expect(r2.deletes).toEqual([])
  expect(firstText).toContain(`${String(first.length)} changed files uploaded`)
  await closeFinishSheet(page)

  // one spread changes: only its keys go up again
  r2.reset()
  await moveOneFrame(page)
  const secondText = await publishTo(page, DONE)
  const second = files(r2)
  expect(second.length).toBeGreaterThan(0)
  expect(second.length).toBeLessThan(first.length)
  expect(second.every((key) => /\.(json|html)$/.test(key))).toBe(true)
  expect(secondText).toContain(`${String(second.length)} changed file`)
  for (const key of r2.deletes) expect(first).toContain(key)
  expect(r2.objects.get(FOREIGN)?.toString()).toBe('mine')
  const manifest = JSON.parse(
    r2.objects.get(MANIFEST)?.toString('utf8') ?? '{}',
  ) as { files?: Record<string, string> }
  expect(Object.keys(manifest.files ?? {})).toEqual(
    expect.arrayContaining(second),
  )
  expect(Object.keys(manifest.files ?? {})).not.toContain(FOREIGN)
})

test('P2: a 503 ×3 on one asset fails with "x of y"; Try again sends only the rest', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const r2 = await routeFakeR2(page)
  await openPolkaFixture(page)
  await connectPolkaHosting(page, r2)
  const failing = failFirstAsset(r2)

  const text = await publishTo(page, 'Publishing did not finish')
  const sent = files(r2)
  expect(failing.key).toMatch(/^.+\/.+\.\w+$/)
  expect(sent).not.toContain(failing.key)
  expect(text).toMatch(
    new RegExp(
      `Cloudflare answered 503 SlowDown\\. ${String(sent.length)} of \\d+ files went up; trying again sends the rest\\.`,
    ),
  )

  r2.failKey = () => false
  r2.reset()
  await publishCard(page).getByRole('button', { name: 'Try again' }).click()
  await expect(publishCard(page)).toContainText(DONE, { timeout: 60_000 })
  const rest = files(r2)
  expect(rest).toContain(failing.key)
  for (const key of rest) expect(sent).not.toContain(key)
})
