import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import type { HostingSummary } from '../../publish/credentials'

const hosting = vi.hoisted(() => ({
  load: (): Promise<HostingSummary | null> => Promise.resolve(null),
}))
vi.mock('../../editor/finish/hosting', () => ({
  loadFinishHosting: () => hosting.load(),
}))

const { resetBookStore } = await import('../../editor/bookStore')
const { PDF_OPTIONS_KEY } = await import('../../editor/finish/pdfOptions')
const { checkSeam } = await import('./useCheck')
const { hostOf, layoutOf, makesOf, optionsOf, publishLineOf, useFinish } =
  await import('./useFinish')

const SUMMARY: HostingSummary = {
  accountId: 'a',
  bucket: 'b',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com/books',
  status: null,
}

const realRun = checkSeam.run

afterEach(() => {
  checkSeam.run = realRun
  hosting.load = () => Promise.resolve(null)
  localStorage.clear()
  resetBookStore()
})

describe('optionsOf / layoutOf', () => {
  it('maps the kept layout to the kit’s booklet and back', () => {
    expect(optionsOf({ layout: 'single', bleed: true, open: false })).toEqual({
      open: false,
      booklet: 'None',
      bleed: true,
    })
    expect(optionsOf({ layout: '2up', bleed: false, open: true })).toEqual({
      open: true,
      booklet: '2 pages a side',
      bleed: false,
    })
    expect(optionsOf({ layout: '4up', bleed: true, open: false }).booklet).toBe(
      '4 pages a side',
    )
    expect(layoutOf('None')).toBe('single')
    expect(layoutOf('2 pages a side')).toBe('2up')
    expect(layoutOf('4 pages a side')).toBe('4up')
  })
})

describe('makesOf', () => {
  const book = makeBook({
    spreads: Array.from({ length: 10 }, (_, i) =>
      makeSpread({ id: `s${String(i)}` }),
    ),
  })

  it('names the pages and the cover file with its spine', () => {
    expect(makesOf({ open: true, booklet: 'None', bleed: true }, book)).toMatch(
      /^18 pages in one file\. The cover in another, [\d.]+ × [\d.]+ cm with its spine\.$/,
    )
  })

  it('counts a booklet’s sheets', () => {
    expect(
      makesOf({ open: true, booklet: '2 pages a side', bleed: true }, book),
    ).toContain('18 pages on 5 sheets')
    expect(
      makesOf({ open: true, booklet: '4 pages a side', bleed: true }, book),
    ).toContain('18 pages on 3 sheets')
  })
})

describe('publishLineOf', () => {
  it('names the host, none without hosting', () => {
    expect(hostOf(SUMMARY.publicBaseUrl)).toBe('photos.example.com')
    expect(hostOf('not a url')).toBe('not a url')
    expect(publishLineOf('Ruby', SUMMARY)).toContain('photos.example.com')
    expect(publishLineOf('Ruby', SUMMARY)).toContain('Ruby')
    expect(publishLineOf('Ruby', null)).toBeNull()
  })
})

describe('useFinish', () => {
  it('feeds the sheet from the book, the kept options and the hosting', async () => {
    const book = makeBook({ title: 'Ruby' })
    resetBookStore({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({
        [book.id]: { layout: '2up', bleed: true, open: false },
      }),
    )
    hosting.load = () => Promise.resolve(SUMMARY)
    const run = vi.fn(() => Promise.resolve([]))
    checkSeam.run = run
    const { result } = renderHook(() => useFinish())
    expect(result.current.side.lede).toBe('Ruby')
    expect(result.current.options.booklet).toBe('2 pages a side')
    expect(result.current.bleedNote).toMatch(/^\d+ mm, from /)
    await waitFor(() => {
      expect(result.current.publishLine).toContain('photos.example.com')
    })
    expect(run).toHaveBeenCalledWith(expect.anything(), '2up')
    expect(result.current.check).not.toBe('checking')
  })

  it('opens and closes the options row, the booklet stays (P40)', () => {
    checkSeam.run = () => Promise.resolve([])
    const { result } = renderHook(() => useFinish())
    act(() => {
      result.current.onOptions({
        open: true,
        booklet: '4 pages a side',
        bleed: false,
      })
    })
    expect(result.current.options).toEqual({
      open: true,
      booklet: 'None',
      bleed: true,
    })
  })

  it('reads a hosting that fails as none', async () => {
    hosting.load = () => Promise.reject(new Error('idb'))
    checkSeam.run = () => Promise.resolve([])
    const { result } = renderHook(() => useFinish())
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.publishLine).toBeNull()
  })
})
