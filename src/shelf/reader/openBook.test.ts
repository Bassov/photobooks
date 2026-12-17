import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../../site/sampleSite'
import type { ImageRef, SiteBookData } from '../../site/siteInput'
import type { Book, Face, PhotosById, Reading } from '../kit'
import { shelfDataOf } from '../model/bookOf'
import { placeId } from './bookData'
import {
  createOpener,
  decodeImage,
  DID_NOT_OPEN,
  READY_MS,
  type OpenerOptions,
} from './openBook'

// the product's faces are P46b's (their own test): here a stand-in says what it was asked
vi.mock('../faces/faceOf', () => ({
  faceOf: vi.fn((data: SiteBookData) => {
    return (_book: unknown, view: number, side: string, res: number) => {
      const el: Face = document.createElement('div')
      el.className = 'ps-face'
      el.dataset.ask = `${data.book.id} ${String(view)}${side} ${String(res)}`
      el.dispose = vi.fn()
      return el
    }
  }),
}))

function bookPage(id: string): SiteBookData {
  const input = sampleSiteInput(`?book=${id}`)
  if (input.kind !== 'book') throw new Error(`no ${id}`)
  return input
}

const IDS = ['lake', 'alps', 'sea']

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (e: Error) => void
}
function deferred<T>(): Deferred<T> {
  const out = {} as Deferred<T>
  out.promise = new Promise<T>((resolve, reject) => {
    out.resolve = resolve
    out.reject = reject
  })
  return out
}

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

function setup(over: Partial<OpenerOptions> = {}, ids = IDS) {
  const pages = ids.map(bookPage)
  const data = shelfDataOf(
    { title: 'Site' },
    pages.map((p) => p.entry),
    '',
  )
  const books = data.books as Book[]
  const photos: PhotosById = data.photosById
  const load = vi.fn((at: number) => Promise.resolve(need(pages[at])))
  const decode = vi.fn<(ref: ImageRef) => Promise<void>>(() =>
    Promise.resolve(),
  )
  const wait = vi.fn(() => new Promise<void>(() => undefined))
  const opener = createOpener({
    books,
    photos,
    load,
    author: 'A. Photographer',
    decode,
    wait,
    ...over,
  })
  const reading = {
    open: vi.fn(),
    close: vi.fn(),
    say: vi.fn(),
    destroy: vi.fn(),
  } satisfies Reading
  return {
    books,
    photos,
    pages,
    load,
    decode,
    wait,
    reading,
    face: opener.face,
    onOpen: opener.onOpen(reading),
  }
}

const settle = () => new Promise((done) => setTimeout(done, 0))

afterEach(() => {
  vi.clearAllMocks()
})

describe('opening a book (rd-prod-w8 §7 P48a)', () => {
  it('reads its data, fills its spreads, decodes the pictures about to show, then opens', async () => {
    const s = setup()
    const lake = need(s.books[0])
    expect(lake.spreads).toEqual([])
    s.onOpen(lake, 2)
    await settle()
    expect(s.load).toHaveBeenCalledWith(0)
    expect(lake.spreads).toHaveLength(5)
    expect(s.photos[placeId(lake.slug)]?.late).toBe(true)
    // view 2 shows spread 1, and spread 2 is the next: their pictures, each once
    const page = need(s.pages[0])
    const ids = page.book.spreads
      .slice(1, 3)
      .flatMap((sp) => sp.frames.flatMap((f) => (f.assetId ? [f.assetId] : [])))
    const expected = [...new Set(ids)].map((id) => need(page.images[id]))
    expect(expected.length).toBeGreaterThan(0)
    expect(s.decode.mock.calls.map(([ref]) => ref)).toEqual(expected)
    expect(s.reading.open).toHaveBeenCalledWith(lake, 2)
    expect(s.reading.say).not.toHaveBeenCalled()
  })

  it('a text frame and a picture the book does not carry are not decoded', async () => {
    const s = setup()
    const page = need(s.pages[0])
    const spread = need(page.book.spreads[1])
    const frame = need(spread.frames[0])
    const { assetId, ...text } = frame
    spread.frames = [{ ...frame, assetId: 'not-carried' }, text]
    expect(assetId).toBeDefined()
    s.onOpen(need(s.books[0]), 1)
    await settle()
    // view 1: spread 0 and spread 1; spread 1 now has nothing to decode
    const first = need(page.book.spreads[0]).frames.flatMap((f) =>
      f.assetId ? [need(page.images[f.assetId])] : [],
    )
    expect(s.decode.mock.calls.map(([ref]) => ref)).toEqual(first)
    expect(s.reading.open).toHaveBeenCalledTimes(1)
  })

  it('without a wait given, the cap is the browser’s clock', async () => {
    vi.useFakeTimers()
    try {
      const s = setup({ decode: () => new Promise(() => undefined) })
      const own = createOpener({
        books: s.books,
        photos: s.photos,
        load: s.load,
        author: '',
        decode: () => new Promise(() => undefined),
      }).onOpen(s.reading)
      own(need(s.books[0]), 1)
      await vi.advanceTimersByTimeAsync(READY_MS - 1)
      expect(s.reading.open).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(s.reading.open).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a failed read asked again while the retry is on its way is not dropped', async () => {
    const second = deferred<SiteBookData>()
    const load = vi
      .fn<(at: number) => Promise<SiteBookData>>()
      .mockRejectedValueOnce(new Error('404'))
      .mockReturnValueOnce(second.promise)
    const s = setup({ load })
    const lake = need(s.books[0])
    s.onOpen(lake, 0)
    await settle()
    // the retry is asked, then a page of the book asks too: one read
    s.onOpen(lake, 0)
    s.face(lake, 2, 'R', 1600)
    second.resolve(need(s.pages[0]))
    await settle()
    expect(load).toHaveBeenCalledTimes(2)
    expect(s.reading.open).toHaveBeenCalledTimes(1)
  })

  it('stays in hand while the pictures decode', async () => {
    const pictures = deferred<undefined>()
    const s = setup({ decode: () => pictures.promise })
    s.onOpen(need(s.books[0]), 1)
    await settle()
    expect(s.reading.open).not.toHaveBeenCalled()
    pictures.resolve(undefined)
    await settle()
    expect(s.reading.open).toHaveBeenCalledTimes(1)
  })

  it('opens after the kit’s cap when the pictures are slow', async () => {
    const cap = deferred<undefined>()
    const wait = vi.fn(() => cap.promise)
    const s = setup({ decode: () => new Promise(() => undefined), wait })
    s.onOpen(need(s.books[0]), 1)
    await settle()
    expect(wait).toHaveBeenCalledWith(READY_MS)
    expect(s.reading.open).not.toHaveBeenCalled()
    cap.resolve(undefined)
    await settle()
    expect(s.reading.open).toHaveBeenCalledTimes(1)
  })

  it('opens at the title with nothing to decode', async () => {
    const s = setup()
    s.onOpen(need(s.books[1]), 0)
    await settle()
    // view 0: spread 0 is about to show next
    expect(s.decode).toHaveBeenCalledTimes(1)
    expect(s.reading.open).toHaveBeenCalledWith(s.books[1], 0)
  })

  it('one opening at a time: a press while one is on its way does nothing', async () => {
    const data = deferred<SiteBookData>()
    const s = setup({ load: vi.fn(() => data.promise) })
    s.onOpen(need(s.books[0]), 0)
    s.onOpen(need(s.books[1]), 0)
    data.resolve(need(s.pages[0]))
    await settle()
    expect(s.reading.open.mock.calls).toEqual([[s.books[0], 0]])
    // the next press opens again
    s.onOpen(need(s.books[0]), 0)
    await settle()
    expect(s.reading.open).toHaveBeenCalledTimes(2)
  })

  it('a book’s data is read once', async () => {
    const s = setup()
    s.onOpen(need(s.books[0]), 0)
    await settle()
    s.onOpen(need(s.books[0]), 0)
    await settle()
    expect(s.load).toHaveBeenCalledTimes(1)
    expect(s.reading.open).toHaveBeenCalledTimes(2)
  })

  it('a book.json that does not come: closed, in hand, the site’s message; the next press asks again', async () => {
    const load = vi.fn(() => Promise.reject(new Error('book.json 404')))
    const s = setup({ load })
    s.onOpen(need(s.books[0]), 0)
    await settle()
    expect(s.reading.open).not.toHaveBeenCalled()
    expect(s.reading.say).toHaveBeenCalledWith(DID_NOT_OPEN)
    expect(DID_NOT_OPEN).toBe('This book did not open')
    expect(need(s.books[0]).spreads).toEqual([])
    s.onOpen(need(s.books[0]), 0)
    await settle()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('a book not on the shelf does not open', async () => {
    const s = setup()
    s.onOpen({ ...need(s.books[0]) }, 0)
    await settle()
    expect(s.load).not.toHaveBeenCalled()
    expect(s.reading.say).toHaveBeenCalledWith(DID_NOT_OPEN)
  })
})

describe('the reader’s face', () => {
  it('the title and the end are the kit’s own, the author the site’s', () => {
    const s = setup()
    const lake = need(s.books[0])
    const title = need(s.face(lake, 0, 'R', 1600))
    const paper = need(title.querySelector<HTMLElement>('.ps-b3d-paper-title'))
    expect(paper.style.position).toBe('absolute')
    expect(paper.style.inset).toMatch(/^0(px)?$/)
    expect(title.querySelector('.ps-a')?.textContent).toBe('A. Photographer')
    const end = need(s.face(lake, 6, 'L', 1600))
    expect(end.querySelector('.ps-b3d-paper-colophon')).not.toBeNull()
  })

  it('no author: no author line', () => {
    const s = setup({ author: '' })
    const title = need(s.face(need(s.books[0]), 0, 'R', 1600))
    expect(title.querySelector('.ps-a')).toBeNull()
  })

  it('an opened book’s pages are the product’s faces, at the three web sizes', async () => {
    const s = setup()
    const lake = need(s.books[0])
    s.onOpen(lake, 0)
    await settle()
    const ask = (res: 160 | 640 | 1600 | 3840) =>
      s.face(lake, 3, 'L', res)?.dataset.ask
    expect([ask(160), ask(640), ask(1600), ask(3840)]).toEqual([
      'lake 3L 480',
      'lake 3L 480',
      'lake 3L 1600',
      'lake 3L 3200',
    ])
  })

  it('a page of a book not read yet comes when its data does', async () => {
    const data = deferred<SiteBookData>()
    const s = setup({ load: vi.fn(() => data.promise) })
    const lake = need(s.books[0])
    const held = need(s.face(lake, 2, 'R', 1600))
    expect(held.childElementCount).toBe(0)
    data.resolve(need(s.pages[0]))
    await settle()
    const inner = need(held.querySelector<Face>('[data-ask]'))
    expect(inner.dataset.ask).toBe('lake 2R 1600')
    held.dispose?.()
    expect(inner.dispose).toHaveBeenCalledTimes(1)
  })

  it('a holder dropped before the data comes stays empty', async () => {
    const data = deferred<SiteBookData>()
    const s = setup({ load: vi.fn(() => data.promise) })
    const held = need(s.face(need(s.books[0]), 2, 'R', 1600))
    held.dispose?.()
    data.resolve(need(s.pages[0]))
    await settle()
    expect(held.childElementCount).toBe(0)
  })

  it('a holder whose data fails stays empty', async () => {
    const s = setup({ load: vi.fn(() => Promise.reject(new Error('404'))) })
    const held = need(s.face(need(s.books[0]), 2, 'R', 1600))
    await settle()
    expect(held.childElementCount).toBe(0)
  })

  it('the end drawn at reading size asks the next book’s data (the end card’s), a thumb of it does not', async () => {
    const s = setup()
    const lake = need(s.books[0])
    // lake on the shelf: 5 spreads by its page count, so the end is view 6
    s.face(lake, 6, 'R', 160)
    s.face(lake, 6, 'R', 640)
    // the title, the last page before the end: not the end
    s.face(lake, 0, 'R', 1600)
    s.face(lake, 5, 'R', 1600)
    expect(s.load).toHaveBeenCalledTimes(1)
    expect(s.load).toHaveBeenLastCalledWith(0)
    s.load.mockClear()
    s.face(lake, 6, 'R', 1600)
    await settle()
    expect(s.load.mock.calls).toEqual([[1]])
    expect(need(s.books[1]).spreads.length).toBeGreaterThan(0)
  })

  it('the last book’s next is the first; the only book has none', async () => {
    const s = setup()
    const sea = need(s.books[2])
    s.face(sea, sea.views ? sea.views - 1 : 0, 'R', 1600)
    await settle()
    expect(s.load.mock.calls).toEqual([[0]])
    const one = setup({}, ['lake'])
    one.face(need(one.books[0]), 6, 'R', 1600)
    await settle()
    expect(one.load).not.toHaveBeenCalled()
  })
})

describe('decodeImage', () => {
  let decode: ReturnType<typeof vi.fn<() => Promise<void>>>
  beforeEach(() => {
    decode = vi.fn<() => Promise<void>>(() => Promise.resolve())
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      value: decode,
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
  })

  it('asks the picture as a reader page asks it, its urls kept to this site', async () => {
    await decodeImage({
      src: '/a.webp',
      srcset: '/a-480.webp  480w, javascript:x 1600w',
      w: 1,
      h: 1,
    })
    const made = decode.mock.contexts[0] as HTMLImageElement | undefined
    expect(made?.getAttribute('sizes')).toBe('1600px')
    expect(made?.getAttribute('srcset')).toBe(
      '/a-480.webp 480w, javascriptx 1600w',
    )
    expect(made?.getAttribute('src')).toBe('/a.webp')
  })

  it('a picture that fails resolves too', async () => {
    decode.mockImplementation(() => Promise.reject(new Error('bad')))
    await expect(
      decodeImage({ src: '/a.webp', srcset: '', w: 1, h: 1 }),
    ).resolves.toBeUndefined()
  })
})
