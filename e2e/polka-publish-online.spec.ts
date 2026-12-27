import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  closeFinishSheet,
  expectPolkaSurface,
  openFinishSheet,
  polkaBookReady,
  publishCard,
} from './fixtures/polkaHost'
import { connectPolkaHosting, routeFakeR2 } from './fixtures/polkaPublish'
import {
  polkaExportToDone,
  polkaPublishToDone,
  useOpfsFolder,
} from './fixtures/siteExport'

// publish-card-knows-the-upload: Finish › Publish online says the book "is at" the hosting address only after an
// upload there ended (the `onlineAt` record of `library.json`), never after a save of the website to a folder;
// the record outlives a reload. Against the in-memory bucket behind the R2 endpoint (nothing reaches Cloudflare).

const HOST = 'books.example.com'
const GOES = new RegExp(`goes to ${HOST.replaceAll('.', '\\.')}`)
const IS_AT = new RegExp(`is at ${HOST.replaceAll('.', '\\.')}`)

test.use({ viewport: { width: 1440, height: 900 } })

/** `/?testLibrary`: the test library's book in the Polka editor, saved. */
async function openLibraryBook(page: Page): Promise<void> {
  await page.goto('/?testLibrary')
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
}

/** The Publish card's line at rest, read on a fresh Finish sheet. */
async function restLine(page: Page, want: RegExp): Promise<void> {
  await openFinishSheet(page)
  const line = publishCard(page).getByText(want)
  await expect(line).toBeVisible()
  await expect(publishCard(page)).not.toContainText(
    want === IS_AT ? GOES : IS_AT,
  )
  await closeFinishSheet(page)
}

test('a folder save is not online; a publish is, also after a reload', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const r2 = await routeFakeR2(page)
  await openLibraryBook(page)
  await connectPolkaHosting(page, r2)

  // never published
  await restLine(page, GOES)

  // only saved to a folder: still not online
  await useOpfsFolder(page, 'publish-online-folder')
  await polkaExportToDone(page, true)
  expect(r2.puts).toEqual([])
  await restLine(page, GOES)

  // published: online at the hosting address
  await polkaPublishToDone(page)
  expect(r2.puts.length).toBeGreaterThan(0)
  await restLine(page, IS_AT)

  // the record outlives a reload
  await page.reload()
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
  await restLine(page, IS_AT)
})
