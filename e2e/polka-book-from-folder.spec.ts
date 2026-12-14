import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { pixelsAt } from './fixtures/paintProbe'

// Start makes a book from a photo folder in the new tree (Designer Spec
// rd-prod-w1 §8 P07b, Musts M1–M7). Folders are OPFS folders behind the
// folder dialog's double; a drop is a DragEvent dispatched on Start's root
// with `getAsFileSystemHandle` answering the OPFS folder of the file's name.
// Kit references: `/uikit/#/full/<page>?scenario=<name>&still=1`, rects
// relative to the `.pk-start` root within 0.5 px.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
/** The kit's sample folder: the empty folder is named as the kit names it. */
const KIT_FOLDER = 'Thailand 2026'
const NOT_A_FOLDER = 'Drop a folder of photos. Single photos are not taken.'
const LIBRARY_FIRST =
  'Choose the library folder first: the book needs somewhere to be kept.'

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double: each call takes the next answer, an OPFS folder
 *  by name or `abort` (closed without a choice). */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined || answer === 'abort') {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
    // A dropped item is the OPFS folder named as its file.
    ;(
      DataTransferItem.prototype as DataTransferItem & {
        getAsFileSystemHandle: () => Promise<FileSystemHandle>
      }
    ).getAsFileSystemHandle = function (this: DataTransferItem) {
      const name = this.getAsFile()?.name ?? ''
      return navigator.storage
        .getDirectory()
        .then((root) => root.getDirectoryHandle(name))
    }
  }, answers)
}

type FileSpec = readonly [name: string, bytes: number[]]

/** An OPFS folder `name` holding `files`. */
async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

const bytesOf = (path: string) => [...readFileSync(path)]
const threeJpegs = (): FileSpec[] => [
  ['lake.jpg', bytesOf(photoFixturePaths.metaLake)],
  ['hill.jpg', bytesOf(photoFixturePaths.metaHill)],
  ['street.jpg', bytesOf(photoFixturePaths.sampleOrient1Landscape)],
]

const pickerCalls = (page: Page) => page.evaluate(() => window.__pickerCalls)
const root = (page: Page) => page.locator('.pk-start')
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const photoButton = (page: Page) =>
  page.getByRole('button', { name: 'Choose a photo folder…' })

/** `?ui=polka`, the library folder `Polka` chosen (A02). */
async function libraryChosen(page: Page, answers: string[]) {
  await stubPicker(page, ['Polka', ...answers])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The part of the session's test API (projectSession.ts) these checks read;
 *  e2e's Window type names only part of it. */
interface Api {
  getSnapshot: () => { surface: string }
  getBookStoreSnapshot: () => {
    book: {
      title: string
      settings: { trim: { widthMm: number; heightMm: number } }
      gallery: string[]
    }
    importRunning: boolean
  }
  getPhotoRootSessionSnapshot: () => { photoFolderLabel: string | null }
  listLibraryBooks: () => Promise<
    { ok: true; value: { title: string }[] } | { ok: false; code: string }
  >
}

/** The session after a making: surface, the open book, its photo folder. */
const made = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    const { book, importRunning } = api.getBookStoreSnapshot()
    return {
      surface: api.getSnapshot().surface,
      title: book.title,
      trim: book.settings.trim,
      photos: book.gallery.length,
      importRunning,
      folder: api.getPhotoRootSessionSnapshot().photoFolderLabel,
    }
  })

const titles = (page: Page) =>
  page.evaluate(async () => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    const listed = await api.listLibraryBooks()
    if (!listed.ok) throw new Error(listed.code)
    return listed.value.map((book) => book.title).sort()
  })

/** Every row of every IndexedDB store, counted. */
const idbRows = (page: Page) =>
  page.evaluate(async () => {
    const rows: Record<string, number> = {}
    for (const { name } of await indexedDB.databases()) {
      if (name === undefined) continue
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onsuccess = () => {
          resolve(open.result)
        }
        open.onerror = () => {
          reject(open.error ?? new Error('open'))
        }
      })
      for (const store of db.objectStoreNames) {
        const count = db.transaction(store).objectStore(store).count()
        rows[`${name}/${store}`] = await new Promise<number>((resolve) => {
          count.onsuccess = () => {
            resolve(count.result)
          }
        })
      }
      db.close()
    }
    return rows
  })

/** The book made from `Trip` (M1): the editor, 148 × 210, three photos. */
async function expectTrip(page: Page, title: string) {
  await expect
    .poll(() => made(page), { timeout: 30_000 })
    .toEqual({
      surface: 'editor',
      title,
      trim: { widthMm: 148, heightMm: 210 },
      photos: 3,
      importRunning: false,
      folder: 'Trip',
    })
}

/** A drag over Start's root carrying one file `name` of `type` (a folder is
 *  a file with no type, as `droppedFolder` reads it). */
async function drag(
  page: Page,
  kind: 'dragenter' | 'drop',
  name: string,
  type = '',
) {
  await root(page).evaluate(
    (el, { kind, name, type }) => {
      const data = new DataTransfer()
      data.items.add(new File([], name, { type }))
      for (const event of kind === 'drop'
        ? ['dragenter', 'dragover', 'drop']
        : ['dragenter', 'dragover']) {
        el.dispatchEvent(
          new DragEvent(event, {
            dataTransfer: data,
            bubbles: true,
            cancelable: true,
          }),
        )
      }
    },
    { kind, name, type },
  )
}

/** Transitions run out (the kit's page is `still`). */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished)),
  )

type Part = Record<string, number | string>

const PARTS: Record<string, string> = {
  root: '.pk-start',
  bar: '.pk-startbar',
  h1: '.pk-arrive h1',
  line: '.pk-arrive-sub',
  steps: '.pk-stp',
  numbers: '.pk-stp-n',
  titles: '.pk-stp-t',
  texts: '.pk-stp-text:not(.pk-stp-line)',
  button: '.pk-btn[data-form="main"]',
  links: '.pk-arrive-do a, .pk-arrive-do [role="link"]',
  facts: '.pk-arrive-facts',
  book: '.pk-ebook-blank',
  frame: '.pk-dropframe',
  label: '.pk-dropframe > span',
}

/** Rects relative to the root, opacity and words of Start's parts. */
function measure(page: Page): Promise<Record<string, Part[]>> {
  return page.evaluate((parts) => {
    const start = document.querySelector('.pk-start')
    if (!start) throw new Error('no .pk-start')
    const o = start.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return Object.fromEntries(
      Object.entries(parts).map(([name, sel]) => [
        name,
        [
          ...start.querySelectorAll(sel),
          ...(start.matches(sel) ? [start] : []),
        ].map((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            x: round(r.x - o.x),
            y: round(r.y - o.y),
            w: round(r.width),
            h: round(r.height),
            opacity: cs.opacity,
            size: cs.fontSize,
            weight: cs.fontWeight,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
          }
        }),
      ]),
    )
  }, PARTS)
}

/** The kit's scenario at the same root size as the product's window. */
async function measureKit(page: Page, path: string, scenario: string) {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await page.goto(
    `/uikit/#/full/${path}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(root(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // `#/full` stands a scenario bar above the root: the window grows by it.
  const top = await root(page).evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ width: size.width, height: size.height + top })
  await page.evaluate(() => {
    // The sample line is P08b's; the product prints a name, not a path (§2).
    for (const el of document.querySelectorAll(
      '.pk-sample:not([data-flush])',
    )) {
      el.remove()
    }
    for (const el of document.querySelectorAll('.pk-stp-line > span')) {
      el.textContent = el.textContent.split(' / ').at(-1) ?? ''
    }
  })
  const kit = await measure(page)
  const paint = await framePaint(page)
  await page.setViewportSize(size)
  return { kit, paint }
}

/** Every number within 0.5 px, every word the same, except `skip`. */
function expectParity(
  product: Record<string, Part[]>,
  kit: Record<string, Part[]>,
  skip: Partial<Record<string, readonly string[]>> = {},
) {
  for (const [name, kitParts] of Object.entries(kit)) {
    const ours = product[name] ?? []
    expect(ours.length, `${name} count`).toBe(kitParts.length)
    kitParts.forEach((k, i) => {
      for (const [key, want] of Object.entries(k)) {
        // the root's words hold the toasts
        if (skip[name]?.includes(key) || (name === 'root' && key === 'text'))
          continue
        const got = ours[i]?.[key]
        if (typeof want === 'number') {
          expect(
            Math.abs((got as number) - want),
            `${name}[${String(i)}].${key}: ${String(got)} vs ${String(want)}`,
          ).toBeLessThanOrEqual(0.5)
        } else {
          expect(got, `${name}[${String(i)}].${key}`).toBe(want)
        }
      }
    })
  }
}

/** Paint along the frame's left side, at a third of its height: its dashed
 *  edge (x 0–2) and its yellow tint inside (x 12). The label is not probed:
 *  the kit's page stands its prints' toast over it. */
async function framePaint(page: Page): Promise<number[][]> {
  const frame: Locator = page.locator('.pk-dropframe')
  const box = await frame.boundingBox()
  const y = Math.round((box?.height ?? 0) / 3)
  return pixelsAt(frame, [
    { x: 0, y },
    { x: 1, y },
    { x: 12, y },
  ])
}

test.beforeAll(() => {
  ensurePhotoFixtures()
})

test('M1 M2 a folder of 3 JPEGs makes `Trip`, then `Trip (2)` from New book…', async ({
  page,
}) => {
  await libraryChosen(page, ['Trip', 'Trip'])
  await folder(page, 'Trip', threeJpegs())

  await photoButton(page).click()
  await expectTrip(page, 'Trip')
  expect(await titles(page)).toEqual(['Trip'])

  await page.evaluate(async () => {
    await window.__photobooksProject?.leaveEditorForLibrary()
  })
  await page.getByRole('button', { name: 'New book…' }).click()
  await expectTrip(page, 'Trip (2)')
  expect(await titles(page)).toEqual(['Trip', 'Trip (2)'])
  expect(await pickerCalls(page)).toBe(3)
})

test('M3 an empty folder is "No photos: empty folder"; nothing is written', async ({
  page,
}) => {
  await libraryChosen(page, [KIT_FOLDER, 'abort'])
  await folder(page, KIT_FOLDER, [])
  const before = await idbRows(page)

  await photoButton(page).click()
  const h1 = page.getByRole('heading', { name: `No photos in ${KIT_FOLDER}.` })
  await expect(h1).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Choose a folder…' }),
  ).toBeFocused()
  await expect(toasts(page)).toHaveCount(0)
  expect(await titles(page)).toEqual([])
  expect(await idbRows(page)).toEqual(before)
  expect(await made(page)).toMatchObject({ surface: 'library' })
  await settled(page)
  const product = await measure(page)

  // `Choose a folder…` asks again; closed, the screen stands
  await page.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect.poll(() => pickerCalls(page)).toBe(3)
  await expect(h1).toBeVisible()
  // `Back to your books`: with no books, A02 (§2)
  await page.getByRole('link', { name: 'Back to your books' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()

  const { kit } = await measureKit(
    page,
    'book-making',
    'No photos: empty folder',
  )
  expectParity(product, kit)
})

test('M4 5 files, 3 HEIC: "No photos" with the count and the HEIC sentence', async ({
  page,
}) => {
  await libraryChosen(page, [KIT_FOLDER])
  const heic = [0, 0, 0, 24, 102, 116, 121, 112, 104, 101, 105, 99]
  await folder(page, KIT_FOLDER, [
    ['a.heic', heic],
    ['b.HEIC', heic],
    ['c.heif', heic],
    ['notes.txt', [104, 105]],
    ['list.txt', [104, 105]],
  ])
  const before = await idbRows(page)

  await photoButton(page).click()
  await expect(
    page.getByRole('heading', { name: `No photos in ${KIT_FOLDER}.` }),
  ).toBeVisible()
  await expect(page.locator('.pk-arrive-sub')).toHaveText(
    'Polka found 5 files in the folder, and none of them is a photo it can open.',
  )
  await expect(page.locator('.pk-stp-text')).toHaveText(
    'A book is made from JPEG, PNG and WebP photos. 3 of the files here are HEIC, which Chrome cannot open: saved as JPEG, they will come in.',
  )
  expect(await titles(page)).toEqual([])
  expect(await idbRows(page)).toEqual(before)
  await settled(page)
  const product = await measure(page)

  const { kit } = await measureKit(page, 'book-making', 'No photos')
  // the kit's folder holds 14 files, 12 HEIC: the counts' words differ, the
  // lines and places do not
  expectParity(product, kit, {
    steps: ['text'],
    line: ['text', 'w'],
    texts: ['text', 'w'],
  })
})

test('M5 a dropped folder makes the book; a photo and a drop before a library are refused', async ({
  page,
}) => {
  await stubPicker(page, ['Polka'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // no library: the kit's refusal, no frame
  await drag(page, 'dragenter', 'Trip')
  await expect(page.locator('.pk-dropframe')).not.toHaveAttribute('data-over')
  await drag(page, 'drop', 'Trip')
  await expect(toasts(page)).toHaveText(LIBRARY_FIRST)

  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', threeJpegs())

  await drag(page, 'drop', 'lake.jpg', 'image/jpeg')
  await expect(toasts(page).filter({ hasText: NOT_A_FOLDER })).toHaveCount(1)
  expect(await titles(page)).toEqual([])

  await drag(page, 'drop', 'Trip')
  await expectTrip(page, 'Trip')
  expect(await titles(page)).toEqual(['Trip'])
  expect(await pickerCalls(page)).toBe(1)
})

test('M6 A05: the frame and the lifted book equal the kit; Esc takes the frame away', async ({
  page,
}) => {
  await libraryChosen(page, [])

  await drag(page, 'dragenter', 'Trip')
  await expect(page.locator('.pk-dropframe')).toHaveAttribute('data-over')
  await expect(page.locator('.pk-ebook')).toHaveAttribute('data-lifted')
  await settled(page)
  const product = await measure(page)
  const over = await framePaint(page)

  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-dropframe')).not.toHaveAttribute('data-over')
  await expect(page.locator('.pk-ebook')).not.toHaveAttribute('data-lifted')
  await settled(page)
  // Esc: the frame's paint is gone
  expect(await framePaint(page)).not.toEqual(over)

  const { kit, paint } = await measureKit(
    page,
    'open-save-project',
    'Drop a folder',
  )
  expectParity(product, kit)
  expect(over).toEqual(paint)
})

test('M6 B12: the frame over the books equals the kit; Esc takes it away', async ({
  page,
}) => {
  await libraryChosen(page, [])
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const book = await api.createBookInLibrary('Ruby', {
      trim: { widthMm: 148, heightMm: 210 },
    })
    if (!book.ok) throw new Error(book.code)
    await api.leaveEditorForLibrary()
  })
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()

  await drag(page, 'dragenter', 'Trip')
  await expect(page.locator('.pk-dropframe')).toHaveAttribute('data-over')
  await settled(page)
  const frame = await measure(page)
  const over = await framePaint(page)

  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-dropframe')).not.toHaveAttribute('data-over')
  await settled(page)
  expect(await framePaint(page)).not.toEqual(over)

  const { kit, paint } = await measureKit(page, 'recents-home', 'Drop a folder')
  // the frame stands over Start's root whatever the books are
  const only = (parts: Record<string, Part[]>) => ({
    root: parts.root ?? [],
    bar: parts.bar ?? [],
    frame: parts.frame ?? [],
    label: parts.label ?? [],
  })
  expectParity(only(frame), only(kit))
  expect(over).toEqual(paint)
})

test('M7 a dialog closed without a choice changes nothing', async ({
  page,
}) => {
  await libraryChosen(page, ['abort'])
  const before = await idbRows(page)

  await photoButton(page).click()
  await expect.poll(() => pickerCalls(page)).toBe(2)
  await expect(photoButton(page)).toBeEnabled()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await expect(toasts(page)).toHaveCount(0)
  expect(await titles(page)).toEqual([])
  expect(await idbRows(page)).toEqual(before)
  expect(await made(page)).toMatchObject({ surface: 'library' })
})
