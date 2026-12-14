import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { BASE, PHOTOS } from '../uikit/src/sample/thailand.data'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w1 §9 P08a (item polka-sample-gate): the kit's sample
// trip opens as a book with no library, through the test hook, with the host
// stubbed. Engine level of P08b's S2 (the book), S3 (no library write),
// S4 (reload ends it) and S6 (the one remote origin). No UI yet.

const SAMPLE_ORIGIN = new URL(BASE).origin
const TITLE = 'Thailand, summer 2026'
const GATE_URL = `${BASE}01-160.webp`

/** The parts of the page's test APIs this spec reads (the e2e typings name fewer). */
interface SampleWindow {
  __photobooksSample?: {
    openSampleBook: () => Promise<{ ok: boolean; code?: string }>
  }
  __photobooksProject?: {
    leaveEditorForLibrary: () => Promise<void>
    listLibraryBooks: () => Promise<
      { ok: true; value: readonly unknown[] } | { ok: false }
    >
    getSnapshot: () => {
      surface: string
      bookId: string | null
      restorePending: boolean
    }
    getBookStoreSnapshot: () => {
      book: {
        title?: string
        settings: { trim: { widthMm: number; heightMm: number } }
        gallery: string[]
      }
    }
  }
}

/** The deploy's headers from public/_headers (Vite preview does not send them). */
const DEPLOY_HEADERS: Record<string, string> = Object.fromEntries(
  readFileSync('public/_headers', 'utf8')
    .split('\n')
    .slice(1)
    .map((line) => /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line))
    .filter((match) => match !== null)
    .map(([, name = '', value = '']) => [name.toLowerCase(), value.trim()]),
)

interface Traffic {
  /** Every request URL outside the page's origin, in order. */
  outside: string[]
  /** CSP violations the page reported. */
  violations: string[]
}

/** Serve the app with the deploy CSP; answer the sample host with a stand-in. */
async function serve(page: Page, sample: 'up' | 'down'): Promise<Traffic> {
  const traffic: Traffic = { outside: [], violations: [] }
  const { origin } = new URL(test.info().project.use.baseURL ?? '')
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.origin !== origin) {
      traffic.outside.push(request.url())
    }
  })
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) {
      traffic.violations.push(message.text())
    }
  })
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    await route.fulfill({
      status: sample === 'up' ? 200 : 503,
      headers: {
        'access-control-allow-origin': '*',
        'content-type': 'image/webp',
      },
      body: Buffer.from('RIFF'),
    })
  })
  await page.route(`${origin}/**`, async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...DEPLOY_HEADERS },
    })
  })
  return traffic
}

/** Start of the test library (its open book left); the number of its books. */
async function libraryStart(page: Page): Promise<number> {
  await page.goto('/?ui=polka&testLibrary=1')
  await page.waitForFunction(() => {
    const w = window as unknown as SampleWindow
    return (
      w.__photobooksSample !== undefined &&
      (w.__photobooksProject?.getSnapshot().bookId ?? null) !== null
    )
  })
  return page.evaluate(async () => {
    const api = (window as unknown as SampleWindow).__photobooksProject
    if (!api) throw new Error('missing api')
    await api.leaveEditorForLibrary()
    const listed = await api.listLibraryBooks()
    if (!listed.ok) throw new Error('no book list')
    return listed.value.length
  })
}

test('the sample opens with no library, writes nothing and ends on reload', async ({
  page,
}) => {
  const traffic = await serve(page, 'up')
  const books = await libraryStart(page)
  expect(books).toBeGreaterThan(0)

  const opened = await page.evaluate(async () => {
    const w = window as unknown as SampleWindow
    const sample = w.__photobooksSample
    const api = w.__photobooksProject
    if (!sample || !api) throw new Error('missing api')
    const result = await sample.openSampleBook()
    const { book } = api.getBookStoreSnapshot()
    const listed = await api.listLibraryBooks()
    return {
      result,
      surface: api.getSnapshot().surface,
      bookId: api.getSnapshot().bookId,
      title: book.title,
      trim: book.settings.trim,
      gallery: book.gallery,
      books: listed.ok ? listed.value.length : -1,
    }
  })

  expect(opened).toEqual({
    result: { ok: true },
    surface: 'editor',
    bookId: null,
    title: TITLE,
    trim: { widthMm: 280, heightMm: 210 },
    gallery: PHOTOS.map((photo) => `sample-${photo.id}`),
    books,
  })
  expect(opened.gallery).toHaveLength(91)
  // S6: the one request outside the origin went to the pinned origin
  expect(traffic.outside).toEqual([GATE_URL])
  expect(traffic.violations).toEqual([])

  // S4: reload → no sample
  await page.goto('/?ui=polka')
  await page.waitForFunction(() => {
    const snapshot = (
      window as unknown as SampleWindow
    ).__photobooksProject?.getSnapshot()
    return snapshot !== undefined && !snapshot.restorePending
  })
  const after = await page.evaluate(async () => {
    const api = (window as unknown as SampleWindow).__photobooksProject
    if (!api) throw new Error('missing api')
    const listed = await api.listLibraryBooks()
    const { book } = api.getBookStoreSnapshot()
    return {
      surface: api.getSnapshot().surface,
      title: book.title ?? '',
      samplePhotos: book.gallery.filter((id) => id.startsWith('sample-')),
      books: listed.ok ? listed.value.length : -1,
    }
  })
  expect(after.surface).not.toBe('editor')
  expect(after.title).not.toBe(TITLE)
  expect(after.samplePhotos).toEqual([])
  expect(after.books).toBe(books)
  expect(traffic.outside).toEqual([GATE_URL])
})

test('the host failing leaves Start as it was', async ({ page }) => {
  const traffic = await serve(page, 'down')
  await libraryStart(page)

  const failed = await page.evaluate(async () => {
    const w = window as unknown as SampleWindow
    const sample = w.__photobooksSample
    const api = w.__photobooksProject
    if (!sample || !api) throw new Error('missing api')
    const result = await sample.openSampleBook()
    return { result, surface: api.getSnapshot().surface }
  })

  expect(failed).toEqual({
    result: { ok: false, code: 'sample-missing' },
    surface: 'library',
  })
  expect(traffic.outside).toEqual([GATE_URL])
})
