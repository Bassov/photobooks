import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

type Listed =
  { ok: true; value: { id: string }[] } | { ok: false; code: string }

const session = vi.hoisted(() => ({
  libraryOpen: false,
  list: vi.fn((): Promise<Listed> => Promise.resolve({ ok: true, value: [] })),
}))
vi.mock('../../editor/projectSession', () => ({
  getProjectSessionSnapshot: () => ({ libraryOpen: session.libraryOpen }),
  listLibraryBooks: () => session.list(),
}))

const { PDF_OPTIONS_KEY } = await import('../../editor/finish/pdfOptions')
const { usePdfOptions } = await import('./usePdfOptions')

const kept = (): unknown =>
  JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) ?? 'null')
const keptIds = () => Object.keys(kept() as object).sort()

const FOUR = { open: true, booklet: '4 pages a side', bleed: false } as const
const TWO_UP = { layout: '2up', bleed: true, open: false } as const

const keep = (entries: Record<string, object>) => {
  localStorage.setItem(PDF_OPTIONS_KEY, JSON.stringify(entries))
}

/** The listing's promise and the state it sets. */
const settle = () =>
  act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })

afterEach(() => {
  session.libraryOpen = false
  session.list.mockReset()
  session.list.mockImplementation(() =>
    Promise.resolve({ ok: true, value: [] }),
  )
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('usePdfOptions', () => {
  it('reads the default, then the book’s kept options', () => {
    const { result } = renderHook(() => usePdfOptions('b1'))
    expect(result.current[0]).toEqual({
      open: false,
      booklet: 'None',
      bleed: true,
    })
    keep({ b2: { ...TWO_UP, open: true } })
    const other = renderHook(() => usePdfOptions('b2'))
    expect(other.result.current[0]).toEqual({
      open: true,
      booklet: '2 pages a side',
      bleed: true,
    })
  })

  it('writes each change, the open row included; other books keep theirs', () => {
    keep({ b2: TWO_UP })
    const { result } = renderHook(() => usePdfOptions('b1'))
    act(() => {
      result.current[1](FOUR)
    })
    expect(result.current[0]).toEqual(FOUR)
    expect(kept()).toEqual({
      b1: { layout: '4up', bleed: false, open: true },
      b2: TWO_UP,
    })
    act(() => {
      result.current[1]({ ...FOUR, open: false })
    })
    expect(kept()).toMatchObject({ b1: { open: false } })
    // with no library open the library is not read
    expect(session.list).not.toHaveBeenCalled()
  })

  it('a store that keeps nothing: the choice stays with the card', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const { result, rerender } = renderHook(({ id }) => usePdfOptions(id), {
      initialProps: { id: 'b1' },
    })
    act(() => {
      result.current[1](FOUR)
    })
    expect(result.current[0]).toEqual(FOUR)
    // another book is read for itself
    rerender({ id: 'b2' })
    expect(result.current[0].booklet).toBe('None')
  })

  it('drops books no longer in the open library at the next write, the library read again per book', async () => {
    session.libraryOpen = true
    session.list.mockImplementation(() =>
      Promise.resolve({ ok: true, value: [{ id: 'b1' }, { id: 'b3' }] }),
    )
    keep({ gone: TWO_UP, b3: TWO_UP })
    const { result, rerender } = renderHook(({ id }) => usePdfOptions(id), {
      initialProps: { id: 'b1' },
    })
    await waitFor(() => {
      expect(session.list).toHaveBeenCalledTimes(1)
    })
    await settle()
    act(() => {
      result.current[1](FOUR)
    })
    expect(keptIds()).toEqual(['b1', 'b3'])
    rerender({ id: 'b3' })
    await waitFor(() => {
      expect(session.list).toHaveBeenCalledTimes(2)
    })
  })

  it('keeps every entry while the library is not read: a failed listing, one that throws', async () => {
    session.libraryOpen = true
    session.list.mockImplementation(() =>
      Promise.resolve({ ok: false, code: 'not-found' }),
    )
    keep({ b2: TWO_UP })
    const first = renderHook(() => usePdfOptions('b1'))
    await settle()
    act(() => {
      first.result.current[1](FOUR)
    })
    expect(keptIds()).toEqual(['b1', 'b2'])

    session.list.mockImplementation(() => Promise.reject(new Error('gone')))
    keep({ b2: TWO_UP })
    const second = renderHook(() => usePdfOptions('b1'))
    await settle()
    act(() => {
      second.result.current[1](FOUR)
    })
    expect(keptIds()).toEqual(['b1', 'b2'])
  })

  it('broken kept JSON: the book’s choice is kept alone', () => {
    localStorage.setItem(PDF_OPTIONS_KEY, '{broken')
    const { result } = renderHook(() => usePdfOptions('b1'))
    act(() => {
      result.current[1](FOUR)
    })
    expect(keptIds()).toEqual(['b1'])
  })
})
