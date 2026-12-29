import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setThumbViewportProvider } from '../../../editor/thumbCache'
import { setTrayViewAssetIds } from '../../../photo/assetPool'
import { BESIDE_VIEW, watchStripView } from './stripScroll'

vi.mock('../../../photo/assetPool', () => ({
  setTrayViewAssetIds: vi.fn(),
}))
const offProvider = vi.fn()
vi.mock('../../../editor/thumbCache', () => ({
  noteFilmstripScroll: vi.fn(),
  setThumbViewportProvider: vi.fn(() => offProvider),
}))
vi.mock('../../../editor/thumbBackgroundWarm', () => ({
  installThumbBackgroundWarm: vi.fn(() => () => undefined),
}))

/** One fake per strip: the test says which tiles cross the strip's view (with its margin). */
class FakeSeen {
  static all: FakeSeen[] = []
  readonly watched = new Set<Element>()
  disconnected = false
  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit,
  ) {
    FakeSeen.all.push(this)
  }
  observe(target: Element) {
    this.watched.add(target)
  }
  unobserve(target: Element) {
    this.watched.delete(target)
  }
  disconnect() {
    this.disconnected = true
    this.watched.clear()
  }
  takeRecords() {
    return []
  }
  /** The tiles named come into view (`true`) or leave it (`false`). */
  cross(strip: Element, seen: Record<string, boolean>) {
    const entries = Object.entries(seen).map(([id, isIntersecting]) => ({
      target: strip.querySelector(`[data-photo="${id}"]`),
      isIntersecting,
    }))
    this.callback(
      entries as unknown as IntersectionObserverEntry[],
      this as unknown as IntersectionObserver,
    )
  }
}

function last(): FakeSeen {
  const seen = FakeSeen.all.at(-1)
  if (seen === undefined) throw new Error('no observer')
  return seen
}

function tile(id: string): HTMLElement {
  const el = document.createElement('div')
  el.setAttribute('data-photo', id)
  return el
}

function tileIn(root: Element, id: string): Element {
  const found = root.querySelector(`[data-photo="${id}"]`)
  if (found === null) throw new Error(`no tile ${id}`)
  return found
}

function trayWith(ids: readonly string[]) {
  const tray = document.createElement('div')
  const strip = document.createElement('div')
  strip.className = 'pk-tray-strip'
  const part = document.createElement('section')
  for (const id of ids) part.append(tile(id))
  strip.append(part)
  tray.append(strip)
  document.body.append(tray)
  return { tray, strip, part }
}

/** The last view the pool heard of. */
function published(): readonly string[] {
  return vi.mocked(setTrayViewAssetIds).mock.calls.at(-1)?.[0] ?? []
}

/** The ids the thumb cache's provider reads now. */
function provided(): readonly string[] {
  const provider = vi.mocked(setThumbViewportProvider).mock.calls.at(-1)?.[0]
  return provider?.() ?? []
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('watchStripView: the tray strip registers its view with both thumb queues', () => {
  beforeEach(() => {
    FakeSeen.all = []
    vi.stubGlobal('IntersectionObserver', FakeSeen)
  })
  afterEach(() => {
    document.body.replaceChildren()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('watches every tile against the strip, with the margin beside its view', () => {
    const { tray, strip } = trayWith(['a', 'b', 'c'])
    const off = watchStripView(tray)
    expect(last().options).toEqual({ root: strip, rootMargin: BESIDE_VIEW })
    expect(
      [...last().watched].map((t) => t.getAttribute('data-photo')),
    ).toEqual(['a', 'b', 'c'])
    off()
  })

  it('registers the tiles in view, once per batch, and drops the ones that leave it', async () => {
    const { tray, strip } = trayWith(['a', 'b', 'c', 'd'])
    const off = watchStripView(tray)
    vi.mocked(setTrayViewAssetIds).mockClear()
    last().cross(strip, { a: true, b: true })
    last().cross(strip, { c: true })
    await settle()
    expect(setTrayViewAssetIds).toHaveBeenCalledTimes(1)
    expect(published()).toEqual(['a', 'b', 'c'])
    expect(provided()).toEqual(['a', 'b', 'c'])
    // the strip moves on: a leaves, d comes in
    last().cross(strip, { a: false, d: true })
    await settle()
    expect(published()).toEqual(['b', 'c', 'd'])
    expect(provided()).toEqual(['b', 'c', 'd'])
    off()
  })

  it('watches a tile that mounts later; a tile unmounted leaves the view', async () => {
    const { tray, strip, part } = trayWith(['a'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    part.append(tile('late'))
    await settle()
    expect(
      [...last().watched].map((t) => t.getAttribute('data-photo')),
    ).toContain('late')
    last().cross(strip, { late: true })
    await settle()
    expect(published()).toEqual(['a', 'late'])
    tileIn(part, 'a').remove()
    await settle()
    expect(published()).toEqual(['late'])
    expect(
      [...last().watched].map((t) => t.getAttribute('data-photo')),
    ).toEqual(['late'])
    off()
  })

  it('a text node that mounts or unmounts in the tray is no tile: nothing watched, the view kept', async () => {
    const { tray, strip, part } = trayWith(['a'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    await settle()
    const caption = document.createTextNode('3 photos')
    part.append(caption)
    await settle()
    caption.remove()
    await settle()
    expect(
      [...last().watched].map((t) => t.getAttribute('data-photo')),
    ).toEqual(['a'])
    expect(published()).toEqual(['a'])
    off()
  })

  it('a tile moved to the strip’s other part stays watched and in view', async () => {
    const { tray, strip, part } = trayWith(['a', 'b'])
    const other = document.createElement('section')
    strip.append(other)
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    await settle()
    const a = tileIn(part, 'a')
    other.append(a)
    await settle()
    expect(last().watched.has(a)).toBe(true)
    expect(published()).toEqual(['a'])
    off()
  })

  it('a row the virtualized strip reuses for another photo: the photo it drew leaves the view, the row is watched afresh', async () => {
    const { tray, strip, part } = trayWith(['a', 'b'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true, b: true })
    await settle()
    expect(published()).toEqual(['a', 'b'])
    const row = tileIn(part, 'a')
    const observe = vi.spyOn(last(), 'observe')
    row.setAttribute('data-photo', 'z')
    await settle()
    expect(published()).toEqual(['b'])
    expect(observe).toHaveBeenCalledWith(row)
    // its first entry names the photo it draws now
    last().cross(strip, { z: true })
    await settle()
    expect(published()).toEqual(['b', 'z'])
    off()
  })

  it('a row reused for another photo and taken out in the same batch: the photo it drew leaves the view, the row is not watched', async () => {
    const { tray, strip, part } = trayWith(['a', 'b'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true, b: true })
    await settle()
    const row = tileIn(part, 'a')
    row.setAttribute('data-photo', 'z')
    row.remove()
    await settle()
    expect(published()).toEqual(['b'])
    expect(provided()).toEqual(['b'])
    expect(last().watched.has(row)).toBe(false)
    off()
  })

  it('a row whose photo mark is taken off is no tile any more: no longer watched', async () => {
    const { tray, strip, part } = trayWith(['a'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    await settle()
    const row = tileIn(part, 'a')
    row.removeAttribute('data-photo')
    await settle()
    expect(last().watched.has(row)).toBe(false)
    expect(published()).toEqual([])
    off()
  })

  it('a strip drawn again is watched afresh', async () => {
    const { tray, strip } = trayWith(['a'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    await settle()
    const first = last()
    const fresh = document.createElement('div')
    fresh.className = 'pk-tray-strip'
    fresh.append(tile('b'))
    strip.replaceWith(fresh)
    await settle()
    expect(first.disconnected).toBe(true)
    expect(last()).not.toBe(first)
    expect(last().options.root).toBe(fresh)
    expect(published()).toEqual([])
    off()
  })

  it('the remover forgets the view in both queues', async () => {
    const { tray, strip } = trayWith(['a'])
    const off = watchStripView(tray)
    last().cross(strip, { a: true })
    await settle()
    off()
    expect(last().disconnected).toBe(true)
    expect(offProvider).toHaveBeenCalledTimes(1)
    expect(published()).toEqual([])
    expect(provided()).toEqual([])
  })

  it('without IntersectionObserver the queues keep their own order', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const { tray } = trayWith(['a'])
    const off = watchStripView(tray)
    off()
    expect(setTrayViewAssetIds).not.toHaveBeenCalled()
    expect(setThumbViewportProvider).not.toHaveBeenCalled()
  })
})
