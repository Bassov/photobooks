import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  answerNext,
  bookOf,
  decodedTiles,
  leftOutLink,
  makeBook,
  placedIds,
  saveAndReload,
  settled,
  tray,
  type FolderFile,
} from './fixtures/polkaImport'

// filmstrip-appledouble-skip on Polka (e2e-import-polka): the files a Mac leaves in a folder (`._` AppleDouble,
// `.DS_Store`, hidden folders) never become tray tiles nor files `not added`; a broken JPEG is a file `not added`
// across reloads, its two neighbours decoded tiles.

test.use({ viewport: { width: 1440, height: 900 } })

/** macOS AppleDouble header (magic 0x00051607) padded like a real `._` file. */
function appleDouble(): number[] {
  const bytes = Buffer.alloc(4096)
  Buffer.from([0x00, 0x05, 0x16, 0x07, 0x00, 0x02, 0x00, 0x00]).copy(bytes)
  bytes.write('Mac OS X        ', 8, 'ascii')
  return [...bytes]
}

/** SOI + APP0 fragment: a JPEG by its name, fails decode. */
const BROKEN_JPEG = [
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]

const jpeg = (): number[] => [...readFileSync(photoFixturePaths.sampleOrient6)]

const REAL = ['DSCF0001.JPG', 'DSCF0002.JPG', 'DSCF0003.JPG']
/** Every name a `not added` list could hold here. */
const CANDIDATES = [
  'broken.jpg',
  '._DSCF0001.JPG',
  '._DSCF0002.JPG',
  '._DSCF0004.jpg',
  '.DS_Store',
  'DSCF0009.JPG',
]

/** The names of the files `N not added` lists (none without the link). */
async function notAdded(page: Page): Promise<string[]> {
  if ((await leftOutLink(page).count()) === 0) return []
  await leftOutLink(page).click()
  const list = page.getByRole('dialog', { name: 'Files not added' })
  await expect(list).toBeVisible()
  const text = (await list.textContent()) ?? ''
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  return CANDIDATES.filter((n) => text.includes(n))
}

/** `Change photo folder…` in the tray's folder menu, confirmed: the folder dialog answers next. */
async function changeFolder(page: Page) {
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Change photo folder…' }).click()
  await page
    .getByRole('dialog', { name: 'Change the photo folder?' })
    .getByRole('button', { name: 'Choose a folder…' })
    .click()
}

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

test('AppleDouble, .DS_Store and hidden-folder files never become tiles or files not added', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const photo = jpeg()
  const mac = appleDouble()
  const files: FolderFile[] = [
    ...REAL.map((n) => [n, photo] as const),
    ['._DSCF0001.JPG', mac],
    ['._DSCF0002.JPG', mac],
    ['trip/._DSCF0004.jpg', mac],
    ['.DS_Store', mac],
    ['.Trashes/DSCF0009.JPG', photo],
  ]
  await makeBook(page, files, ['Trip'])
  const expected = { names: REAL, gray: 0 }
  await expect.poll(() => decodedTiles(page)).toEqual(expected)
  expect(await notAdded(page)).toEqual([])

  for (let reload = 0; reload < 2; reload += 1) {
    await saveAndReload(page)
    await expect
      .poll(() => decodedTiles(page), { timeout: 30_000 })
      .toEqual(expected)
    expect(await notAdded(page)).toEqual([])
  }

  // the same folder chosen again: nothing new, nothing left out (the tiles' thumbs after a folder change are
  // a gap of their own, PR body `Gaps`: names only)
  await answerNext(page, ['Trip'])
  await changeFolder(page)
  await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(1)
  await settled(page)
  await expect
    .poll(async () => (await decodedTiles(page)).names, { timeout: 30_000 })
    .toEqual(REAL)
  expect(await notAdded(page)).toEqual([])
})

test('a broken JPEG stays a file not added after reloads; its neighbours decode', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const photo = jpeg()
  await makeBook(page, [
    ['DSCF0001.JPG', photo],
    ['DSCF0002.JPG', photo],
    ['broken.jpg', BROKEN_JPEG],
  ])
  // Start's making places every photo it reads, and a photo placed before its first decode stays in its frame
  // (`discardFailedImport`, #1083, "bad data never unplaces"): the broken file keeps its tile, undecoded, beside
  // the two decoded ones (the old filmstrip placed nothing, so it dropped the tile; PR body `Gaps`)
  const { names } = await bookOf(page)
  const broken = Object.keys(names).find((id) => names[id] === 'broken.jpg')
  const check = async () => {
    await expect
      .poll(() => decodedTiles(page), { timeout: 30_000 })
      .toEqual({
        names: ['DSCF0001.JPG', 'DSCF0002.JPG', 'broken.jpg'],
        gray: 1,
      })
    expect(await placedIds(page)).toContain(broken)
    await expect
      .poll(() => notAdded(page), { timeout: 30_000 })
      .toEqual(['broken.jpg'])
  }
  await check()
  for (let reload = 0; reload < 2; reload += 1) {
    await saveAndReload(page)
    await check()
  }
})
