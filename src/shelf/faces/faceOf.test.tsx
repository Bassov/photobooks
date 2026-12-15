import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book, type Frame } from '../../core'
import { PageFace } from '../../site/SiteSlide'
import { bookInput } from '../../site/siteRoom.test-helpers'
import { faceOf, pageOf, type Face, type FaceData } from './faceOf'

// `alps`: 190 × 230 mm, 11 spreads (the first and the last one page): views 0 (title), 1–11, 12 (end).

/** An `IntersectionObserver` the test tells when its face is near the screen. */
class NearSpy {
  static all: NearSpy[] = []
  readonly options: IntersectionObserverInit | undefined
  readonly seen: Element[] = []
  connected = true
  constructor(
    private readonly cb: (entries: { isIntersecting: boolean }[]) => void,
    options?: IntersectionObserverInit,
  ) {
    this.options = options
    NearSpy.all.push(this)
  }
  observe(el: Element) {
    this.seen.push(el)
  }
  disconnect() {
    this.connected = false
  }
  near(...flags: boolean[]) {
    const seen = flags.length > 0 ? flags : [true]
    if (this.connected)
      this.cb(seen.map((isIntersecting) => ({ isIntersecting })))
  }
}

/** A `ResizeObserver` that reports at once. */
class SizeSpy {
  static all: SizeSpy[] = []
  connected = true
  constructor(private readonly cb: () => void) {
    SizeSpy.all.push(this)
  }
  observe() {
    this.cb()
  }
  disconnect() {
    this.connected = false
  }
}

beforeEach(() => {
  NearSpy.all = []
  SizeSpy.all = []
  vi.stubGlobal('IntersectionObserver', NearSpy)
  vi.stubGlobal('ResizeObserver', SizeSpy)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const withEndpapers = (data: FaceData, enabled: boolean): FaceData => ({
  ...data,
  book: {
    ...data.book,
    settings: {
      ...data.book.settings,
      endpapers: { ...data.book.settings.endpapers, enabled },
    },
  },
})

const TITLE: Frame = {
  id: 't-title',
  kind: 'text',
  rect: { x: 20, y: 20, width: 140, height: 24 },
  z: 9,
  styleId: 'title',
  content: { type: 'static', text: 'Morning on the lake' },
}

/** `alps` with spread 3 holding a turned, styled photo and a title in Lora, and page numbers on. */
function rich(): FaceData {
  const input = bookInput()
  const base = input.book
  const spreads = base.spreads.map((s, i) =>
    i !== 3
      ? s
      : {
          ...s,
          parentId: 'numbers',
          frames: [
            ...s.frames.map((f) =>
              f.assetId === undefined
                ? f
                : {
                    ...f,
                    rotationDeg: 12,
                    frameStyleId: 'mat',
                    crop: {
                      ...(f.crop ?? { zoom: 1, center: { x: 0.5, y: 0.5 } }),
                      quarterTurns: 1,
                    },
                  },
            ),
            TITLE,
          ],
        },
  )
  const book: Book = applyBookOp(
    {
      ...base,
      parents: [
        ...(base.parents ?? []),
        { id: 'numbers', name: 'Numbers', frames: [], guides: [] },
      ],
      frameStyles: {
        ...base.frameStyles,
        mat: {
          strokeMm: 1,
          strokeColor: '#223344',
          matMm: 3,
          matColor: '#EEE8DD',
          cornerRadiusMm: 2,
        },
      },
      spreads,
    },
    { type: 'setParentPageNumbers', parentId: 'numbers', position: 'outer' },
  )
  return { ...input, book }
}

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

/** The face `faceOf` makes for a product page (not yet near the screen). */
const pageFace = (
  data: FaceData,
  view: number,
  side: 'L' | 'R',
  res = 640,
): Face => need(faceOf(data)(null, view, side, res))

/** The face `faceOf` makes, near the screen and mounted. */
async function mounted(
  data: FaceData,
  view: number,
  side: 'L' | 'R',
  res = 640,
): Promise<Face> {
  const face = pageFace(data, view, side, res)
  document.body.append(face)
  NearSpy.all.at(-1)?.near()
  await vi.waitFor(() => {
    expect(face.querySelector('.ps-face-page')).not.toBeNull()
  })
  return face
}

describe('pageOf', () => {
  const data = bookInput()

  it('leaves the title and the end to the kit', () => {
    expect(pageOf(data, 0, 'L')).toBeNull()
    expect(pageOf(data, 0, 'R')).toBeNull()
    expect(pageOf(data, 12, 'L')).toBeNull()
    expect(pageOf(data, 12, 'R')).toBeNull()
    expect(pageOf(data, -1, 'R')).toBeNull()
  })

  it('reads view v as spread v − 1, side L / R its left / right page', () => {
    expect(pageOf(data, 4, 'L')).toStrictEqual({
      kind: 'page',
      spread: 3,
      side: 'left',
    })
    expect(pageOf(data, 4, 'R')).toStrictEqual({
      kind: 'page',
      spread: 3,
      side: 'right',
    })
    expect(pageOf(data, 1, 'R')).toStrictEqual({
      kind: 'page',
      spread: 0,
      side: 'right',
    })
    expect(pageOf(data, 11, 'L')).toStrictEqual({
      kind: 'page',
      spread: 10,
      side: 'left',
    })
  })

  it('shows the endpaper beside a single first or last page when the book has endpapers', () => {
    const on = withEndpapers(data, true)
    const endpaper = { kind: 'endpaper', colour: data.entry.endpaper }
    expect(pageOf(on, 1, 'L')).toStrictEqual(endpaper)
    expect(pageOf(on, 11, 'R')).toStrictEqual(endpaper)
  })

  it('leaves the paper beside a single page when the book has no endpapers', () => {
    const off = withEndpapers(data, false)
    expect(pageOf(off, 1, 'L')).toBeNull()
    expect(pageOf(off, 11, 'R')).toBeNull()
  })
})

describe('faceOf', () => {
  it('makes no face for the title, the end or a paper side', () => {
    const face = faceOf(withEndpapers(bookInput(), false))
    expect(face(null, 0, 'L', 640)).toBeNull()
    expect(face(null, 12, 'R', 640)).toBeNull()
    expect(face(null, 1, 'L', 640)).toBeNull()
  })

  it('fills the endpaper side with the endpaper colour', () => {
    const data = withEndpapers(bookInput(), true)
    const face = faceOf(data)(null, 11, 'R', 640)
    expect(face?.className).toBe('ps-face')
    expect(face?.style.background).toBe(data.entry.endpaper)
    expect(face?.style.position).toBe('absolute')
    expect(face?.childElementCount).toBe(0)
    expect(NearSpy.all).toHaveLength(0)
  })

  it('F1: a face draws the page as SiteSlide’s PageFace does', async () => {
    const data = rich()
    const face = await mounted(data, 4, 'R', 640)
    const { container } = render(
      <PageFace
        book={data.book}
        images={data.images}
        spread={3}
        side="right"
        pw={640}
      />,
    )
    // the reference holds what the case is about
    const text = container.querySelector<HTMLElement>('.spread-frame-text')
    expect(text?.textContent).toBe('Morning on the lake')
    expect(text?.style.fontFamily).toContain('Lora Variable')
    expect(
      container.querySelector('[data-testid="page-number"]')?.textContent,
    ).toMatch(/\d/)
    expect(container.querySelector('.spread-frame-layer')).not.toBeNull()
    expect(container.innerHTML).toContain('rotate(12deg)')
    // what `arrive` does to the reference: the place holds the paper colour until its picture comes
    for (const img of container.querySelectorAll('img')) {
      need(img.parentElement).style.backgroundColor = data.entry.paper
    }
    const page = need(face.querySelector('.ps-face-page'))
    const drawn = page.cloneNode(true) as HTMLElement
    for (const img of drawn.querySelectorAll('img')) {
      img.classList.remove('ps-pic')
      img.removeAttribute('data-pic')
      img.removeAttribute('data-still')
    }
    expect(drawn.innerHTML).toBe(container.innerHTML)
  })

  it('F3: every picture of a face waits in the kit’s arrival until it loads', async () => {
    const data = rich()
    const face = await mounted(data, 4, 'R', 1600)
    const imgs = [...face.querySelectorAll('img')]
    expect(imgs.length).toBeGreaterThan(0)
    for (const img of imgs) {
      expect(img.classList.contains('ps-pic')).toBe(true)
      expect(img.dataset.pic).toBe('wait')
      expect(img.parentElement?.style.backgroundColor).not.toBe('')
    }
    // a failed file leaves the place in its colour, the picture not drawn (RD17)
    const other = (await mounted(rich(), 4, 'R', 1600)).querySelector('img')
    other?.dispatchEvent(new Event('error'))
    expect(other?.dataset.pic).toBe('failed')
    expect(other?.isConnected).toBe(true)
    expect(other?.parentElement?.style.backgroundColor).not.toBe('')
    const [first] = imgs
    first?.dispatchEvent(new Event('load'))
    expect(first?.dataset.pic).toBe('there')
  })

  it('draws the page res px wide, scaled to the paper', async () => {
    const data = bookInput()
    const face = pageFace(data, 4, 'L')
    Object.defineProperty(face, 'clientWidth', { value: 320 })
    NearSpy.all[0]?.near()
    await vi.waitFor(() => {
      expect(face.querySelector('.ps-face-page')).not.toBeNull()
    })
    const page = face.querySelector<HTMLElement>('.ps-face-page')
    const { widthMm, heightMm } = data.book.settings.trim
    expect(page?.style.width).toBe('640px')
    expect(parseFloat(page?.style.height ?? '')).toBeCloseTo(
      (640 * heightMm) / widthMm,
      4,
    )
    expect(page?.style.transform).toBe('scale(0.5)')
    expect(page?.style.transformOrigin).toBe('0 0')
  })

  it('mounts a face only once it is near the screen, about a row around', async () => {
    const face = pageFace(bookInput(), 4, 'L', 160)
    const io = NearSpy.all[0]
    expect(io?.seen).toStrictEqual([face])
    expect(io?.options).toStrictEqual({
      rootMargin: '50% 0px',
      scrollMargin: '50% 0px',
    })
    io?.near(false)
    await import('./PageFace')
    await Promise.resolve()
    expect(face.childElementCount).toBe(0)
    expect(io?.connected).toBe(true)
    // one entry in sight among several is enough
    io?.near(false, true)
    expect(io?.connected).toBe(false)
    await vi.waitFor(() => {
      expect(face.querySelector('.ps-face-page img')).not.toBeNull()
    })
  })

  it('mounts at once where nothing tells it what is in sight', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    vi.stubGlobal('ResizeObserver', undefined)
    const face = pageFace(bookInput(), 4, 'L')
    await vi.waitFor(() => {
      expect(face.querySelector('.ps-face-page img')).not.toBeNull()
    })
    expect(
      face.querySelector<HTMLElement>('.ps-face-page')?.style.transform,
    ).toBe('')
    face.dispose?.()
    expect(face.childElementCount).toBe(0)
  })

  it('dispose unmounts the face’s root', async () => {
    const face = await mounted(bookInput(), 4, 'L')
    const page = need(face.querySelector('.ps-face-page'))
    expect(page.querySelector('.spread-view')).not.toBeNull()
    face.dispose?.()
    // the root let go of its tree, and its box left the face
    expect(page.childElementCount).toBe(0)
    expect(face.childElementCount).toBe(0)
    expect(SizeSpy.all.every((s) => !s.connected)).toBe(true)
    face.dispose?.()
    expect(face.childElementCount).toBe(0)
  })

  it('a face dropped before it mounts never mounts', async () => {
    const face = pageFace(bookInput(), 4, 'L')
    const io = NearSpy.all[0]
    face.dispose?.()
    expect(io?.connected).toBe(false)
    io?.near()
    // dropped while its chunk loads
    const late = pageFace(bookInput(), 5, 'L')
    NearSpy.all[1]?.near()
    late.dispose?.()
    await import('./PageFace')
    await new Promise((r) => setTimeout(r, 0))
    expect(face.childElementCount).toBe(0)
    expect(late.childElementCount).toBe(0)
  })
})
