import { describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../../site/sampleSite'
import type { SitePageInput } from '../../site/siteInput'
import type { Book, Reading, Shelf } from '../kit'
import { shelfDataOf } from '../model/bookOf'
import { sampleShelf } from '../model/sampleShelf'
import {
  createAddress,
  opened,
  READY_CAP_MS,
  shelfReady,
  type AddressWindow,
} from './address'

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

const HOME = 'https://me.test/site/'

/** A browser's history of one tab: entries, the current one, `popstate` on a move. */
function browser(start = HOME) {
  const entries: { state: unknown; url: string }[] = [
    { state: null, url: start },
  ]
  let i = 0
  const pops = new Set<(e: PopStateEvent) => void>()
  const now = () => need(entries[i])
  const url = () => new URL(now().url)
  const go = (by: number) => {
    i += by
    const state = now().state
    for (const fn of pops) fn({ state } as PopStateEvent)
  }
  const win = {
    history: {
      get state() {
        return now().state
      },
      pushState: vi.fn(
        (state: unknown, _: string, to?: string | URL | null) => {
          entries.splice(i + 1)
          entries.push({ state, url: new URL(String(to), now().url).href })
          i++
        },
      ),
      replaceState: vi.fn(
        (state: unknown, _: string, to?: string | URL | null) => {
          entries[i] = { state, url: new URL(String(to), now().url).href }
        },
      ),
      back: vi.fn(() => {
        go(-1)
      }),
    },
    location: {
      get href() {
        return now().url
      },
      get hash() {
        return url().hash
      },
      get pathname() {
        return url().pathname
      },
      get search() {
        return url().search
      },
      assign: vi.fn(),
    },
    addEventListener: (_: 'popstate', fn: (e: PopStateEvent) => void) => {
      pops.add(fn)
    },
    removeEventListener: (_: 'popstate', fn: (e: PopStateEvent) => void) => {
      pops.delete(fn)
    },
  } satisfies AddressWindow
  return { win, go, entries, at: () => i, url: () => now().url }
}

/** A published catalog of three sample books (`books/k<i>/`). */
function catalog(href = (i: number) => `books/k${String(i)}/`) {
  const base = sampleShelf(3, '')
  if (base.kind !== 'catalog') throw new Error('not a catalog')
  const input: SitePageInput = {
    ...base,
    books: base.books.map((b, i) => ({ ...b, href: href(i) })),
  }
  const books = shelfDataOf(input.site, input.books, '').books as Book[]
  return { input, books }
}

/** The kit's reading as the address sees it: `onAt` told on open and close. */
function mounted(address: ReturnType<typeof createAddress>) {
  const reading = {
    open: vi.fn((book: Book, view: number) => {
      address.onAt(book, view)
    }),
    close: vi.fn(() => {
      address.onAt(null, 0)
    }),
    say: vi.fn(),
    destroy: vi.fn(),
  } satisfies Reading
  const shelf = { sel: 0, select: vi.fn(), destroy: vi.fn() } satisfies Shelf
  return { reading, shelf }
}

function onCatalog(href?: (i: number) => string) {
  const tab = browser()
  const { input, books } = catalog(href)
  const address = createAddress({
    input,
    books,
    win: tab.win,
    ready: () => Promise.resolve(),
  })
  const { reading, shelf } = mounted(address)
  const detach = address.attach({ shelf, reading })
  const b = (i: number) => need(books[i])
  return { tab, address, reading, shelf, detach, b }
}

describe('the address on the home (rd-prod-w8 §7 P48b)', () => {
  it('a book that opens is pushed as its page; a turn replaces the view’s hash', () => {
    const { tab, address, b } = onCatalog()
    address.onAt(b(0), 0)
    expect(tab.win.history.pushState).toHaveBeenCalledWith(
      { siteBook: 'books/k0/' },
      '',
      `${HOME}books/k0/`,
    )
    address.onAt(b(0), 2)
    address.onAt(b(0), 1)
    expect(tab.url()).toBe(`${HOME}books/k0/#p1`)
    expect(tab.entries).toHaveLength(2)
    expect(tab.win.history.replaceState).toHaveBeenLastCalledWith(
      { siteBook: 'books/k0/' },
      '',
      `${HOME}books/k0/#p1`,
    )
  })

  it('the view after the last spread (the end) has no hash', () => {
    const { tab, address, b } = onCatalog()
    address.onAt(b(0), 2)
    expect(tab.url()).toBe(`${HOME}books/k0/#p2`)
    address.onAt(b(0), 999)
    expect(tab.url()).toBe(`${HOME}books/k0/`)
  })

  it('a book only taken in hand writes nothing', () => {
    const { tab } = onCatalog()
    expect(tab.win.history.pushState).not.toHaveBeenCalled()
    expect(tab.win.history.replaceState).not.toHaveBeenCalled()
  })

  it('closing goes back to the home’s entry, once', () => {
    const { tab, address, reading, b } = onCatalog()
    address.onAt(b(1), 0)
    reading.close()
    expect(tab.win.history.back).toHaveBeenCalledTimes(1)
    expect(tab.url()).toBe(HOME)
    expect(reading.close).toHaveBeenCalledTimes(1)
  })

  it('Back closes the open book without a second step back; Forward opens it at the hash’s view', () => {
    const { tab, address, reading, shelf, b } = onCatalog()
    address.onAt(b(1), 0)
    address.onAt(b(1), 2)
    tab.go(-1)
    expect(reading.close).toHaveBeenCalledTimes(1)
    expect(tab.win.history.back).not.toHaveBeenCalled()
    expect(tab.at()).toBe(0)
    tab.go(1)
    expect(shelf.select).toHaveBeenCalledWith(1, { instant: true })
    expect(reading.open).toHaveBeenCalledWith(b(1), 2)
    // the opening it caused replaces its own entry
    expect(tab.entries).toHaveLength(2)
    expect(tab.url()).toBe(`${HOME}books/k1/#p2`)
  })

  it('opens through the site’s opener when the reader slot registered one', () => {
    const tab = browser()
    const { input, books } = catalog()
    const address = createAddress({
      input,
      books,
      win: tab.win,
      ready: () => Promise.resolve(),
    })
    const { reading, shelf } = mounted(address)
    const through = vi.fn()
    expect(opened(reading, through)).toBe(through)
    const none: ((book: Book, view: number) => void) | undefined = [through].at(
      1,
    )
    expect(opened(reading, none)).toBeUndefined()
    address.attach({ shelf, reading })
    tab.win.history.pushState({ siteBook: 'books/k2/' }, '', 'books/k2/#p1')
    tab.go(-1)
    tab.go(1)
    expect(through).toHaveBeenCalledWith(need(books[2]), 1)
    expect(reading.open).not.toHaveBeenCalled()
  })

  it('a popstate to the book already open does nothing; to another closes and opens', () => {
    const { tab, address, reading, b } = onCatalog()
    tab.win.history.pushState({ siteBook: 'books/k0/' }, '', 'books/k0/')
    tab.win.history.pushState({ siteBook: 'books/k1/' }, '', 'books/k1/')
    address.onAt(b(1), 0)
    tab.go(0)
    expect(reading.close).not.toHaveBeenCalled()
    tab.go(-1)
    expect(reading.close).toHaveBeenCalledTimes(1)
    expect(tab.win.history.back).not.toHaveBeenCalled()
    expect(reading.open).toHaveBeenCalledWith(b(0), 0)
  })

  it('an entry naming no book of the shelf closes and opens nothing', () => {
    const { tab, address, reading, b } = onCatalog()
    tab.win.history.pushState({ siteBook: 'elsewhere/' }, '', 'elsewhere/')
    tab.win.history.pushState({ siteBook: 'books/k0/' }, '', 'books/k0/')
    address.onAt(b(0), 0)
    tab.go(-1)
    expect(reading.close).toHaveBeenCalledTimes(1)
    expect(reading.open).not.toHaveBeenCalled()
  })

  it('the end card’s next book replaces the entry it was read in', () => {
    const { tab, address, b } = onCatalog()
    address.onAt(b(0), 0)
    address.onAt(b(1), 0)
    expect(tab.entries).toHaveLength(2)
    expect(tab.entries[1]?.state).toEqual({ siteBook: 'books/k1/' })
    expect(tab.url()).toBe(`${HOME}books/k1/`)
  })

  it('a sample book (#<slug>) has no page and writes nothing; one the catalog lacks neither', () => {
    const { tab, address, b, reading } = onCatalog((i) => `#s${String(i)}`)
    address.onAt(b(0), 0)
    address.onAt({ ...b(0), slug: 'none' }, 0)
    reading.close()
    expect(tab.entries).toHaveLength(1)
    expect(tab.win.history.back).not.toHaveBeenCalled()
  })

  it('stops hearing the browser once detached', () => {
    const { tab, reading, detach } = onCatalog()
    tab.win.history.pushState({ siteBook: 'books/k0/' }, '', 'books/k0/')
    tab.go(-1)
    detach()
    tab.go(1)
    expect(reading.open).not.toHaveBeenCalled()
  })
})

describe('the address on a book’s own page', () => {
  function onBookPage(hash: string, ready = () => Promise.resolve()) {
    const input = sampleSiteInput('?book=lake')
    if (input.kind !== 'book') throw new Error('not a book')
    const page = { ...input, catalogHref: '../../' }
    const tab = browser(`${HOME}books/k0/?x=1${hash}`)
    const books = shelfDataOf(page.site, [page.entry], '').books as Book[]
    const address = createAddress({ input: page, books, win: tab.win, ready })
    const { reading, shelf } = mounted(address)
    const book = need(books[0])
    return { tab, address, reading, shelf, book }
  }

  it('opens its book at the hash’s view once the shelf is ready; turns replace the hash', async () => {
    const { tab, address, reading, shelf, book } = onBookPage('#p2')
    address.attach({ shelf, reading })
    expect(reading.open).not.toHaveBeenCalled()
    await vi.waitFor(() => {
      expect(reading.open).toHaveBeenCalledWith(book, 2)
    })
    expect(shelf.select).toHaveBeenCalledWith(0, { instant: true })
    address.onAt(book, 1)
    expect(tab.url()).toBe(`${HOME}books/k0/?x=1#p1`)
    address.onAt(book, 0)
    expect(tab.url()).toBe(`${HOME}books/k0/?x=1`)
    expect(tab.entries).toHaveLength(1)
    expect(tab.win.history.pushState).not.toHaveBeenCalled()
  })

  it('an unknown hash opens the title', async () => {
    const { address, reading, shelf, book } = onBookPage('#nowhere')
    address.attach({ shelf, reading })
    await vi.waitFor(() => {
      expect(reading.open).toHaveBeenCalledWith(book, 0)
    })
  })

  it('closing goes to the home’s address', () => {
    const { tab, address } = onBookPage('')
    address.onAt(null, 0)
    expect(tab.win.location.assign).toHaveBeenCalledWith('./../../')
  })

  it('detached before the shelf is ready, opens nothing', async () => {
    let start: () => void = () => undefined
    const ready = () =>
      new Promise<void>((done) => {
        start = done
      })
    const { address, reading, shelf } = onBookPage('', ready)
    address.attach({ shelf, reading })()
    start()
    await Promise.resolve()
    await Promise.resolve()
    expect(reading.open).not.toHaveBeenCalled()
  })
})

describe('shelfReady', () => {
  it('resolves when the shelf is ready, looking each frame until then', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<div class="ps-app"></div>'
    const frames: (() => void)[] = []
    const got = vi.fn()
    void shelfReady(
      host,
      (fn) => frames.push(fn),
      () => 0,
    ).then(got)
    expect(frames).toHaveLength(1)
    frames.shift()?.()
    expect(frames).toHaveLength(1)
    need(host.querySelector('.ps-app')).classList.add('is-ready')
    frames.shift()?.()
    await vi.waitFor(() => {
      expect(got).toHaveBeenCalled()
    })
    expect(frames).toHaveLength(0)
  })

  it('resolves after the cap with no ready shelf', async () => {
    const host = document.createElement('div')
    const frames: (() => void)[] = []
    let t = 0
    const got = vi.fn()
    void shelfReady(
      host,
      (fn) => frames.push(fn),
      () => t,
    ).then(got)
    t = READY_CAP_MS - 1
    frames.shift()?.()
    expect(frames).toHaveLength(1)
    t = READY_CAP_MS
    frames.shift()?.()
    await vi.waitFor(() => {
      expect(got).toHaveBeenCalled()
    })
  })

  it('looks by animation frame by default', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<div class="ps-app is-ready"></div>'
    await expect(shelfReady(host)).resolves.toBeUndefined()
    const late = document.createElement('div')
    const frame = vi.spyOn(globalThis, 'requestAnimationFrame')
    const done = shelfReady(late)
    late.innerHTML = '<div class="ps-app is-ready"></div>'
    await done
    expect(frame).toHaveBeenCalled()
    frame.mockRestore()
  })
})
