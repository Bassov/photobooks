import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({
  libraryOpen: false,
  list: (): Promise<
    { ok: true; value: { id: string }[] } | { ok: false; code: string }
  > => Promise.resolve({ ok: true, value: [] }),
}))
vi.mock('../../editor/projectSession', () => ({
  getProjectSessionSnapshot: () => ({ libraryOpen: session.libraryOpen }),
  listLibraryBooks: () => session.list(),
}))

const { PDF_OPTIONS_KEY } = await import('../../editor/finish/pdfOptions')
const { usePdfOptions } = await import('./usePdfOptions')

const kept = (): unknown =>
  JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) ?? 'null')

const FOUR = { open: true, booklet: '4 pages a side', bleed: false } as const

afterEach(() => {
  session.libraryOpen = false
  session.list = () => Promise.resolve({ ok: true, value: [] })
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
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({ b2: { layout: '2up', bleed: true, open: true } }),
    )
    const other = renderHook(() => usePdfOptions('b2'))
    expect(other.result.current[0]).toEqual({
      open: true,
      booklet: '2 pages a side',
      bleed: true,
    })
  })

  it('writes each change, the open row included; other books keep theirs', () => {
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({ b2: { layout: '2up', bleed: true, open: false } }),
    )
    const { result } = renderHook(() => usePdfOptions('b1'))
    act(() => {
      result.current[1](FOUR)
    })
    expect(result.current[0]).toEqual(FOUR)
    expect(kept()).toEqual({
      b1: { layout: '4up', bleed: false, open: true },
      b2: { layout: '2up', bleed: true, open: false },
    })
    act(() => {
      result.current[1]({ ...FOUR, open: false })
    })
    expect(kept()).toMatchObject({ b1: { open: false } })
  })

  it('follows a change of book', () => {
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({ b2: { layout: '2up', bleed: true, open: false } }),
    )
    const { result, rerender } = renderHook(({ id }) => usePdfOptions(id), {
      initialProps: { id: 'b1' },
    })
    act(() => {
      result.current[1](FOUR)
    })
    rerender({ id: 'b2' })
    expect(result.current[0].booklet).toBe('2 pages a side')
  })

  it('drops books no longer in the open library at the next write', async () => {
    session.libraryOpen = true
    session.list = () =>
      Promise.resolve({ ok: true, value: [{ id: 'b1' }, { id: 'b3' }] })
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({
        gone: { layout: '2up', bleed: true, open: false },
        b3: { layout: '4up', bleed: true, open: false },
      }),
    )
    const { result } = renderHook(() => usePdfOptions('b1'))
    await waitFor(() => {
      act(() => {
        result.current[1](FOUR)
      })
      expect(Object.keys(kept() as object).sort()).toEqual(['b1', 'b3'])
    })
  })

  it('keeps every entry while the library is not read (a failed listing, broken JSON)', async () => {
    session.libraryOpen = true
    session.list = () => Promise.resolve({ ok: false, code: 'not-found' })
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({ b2: { layout: '2up', bleed: true, open: false } }),
    )
    const { result } = renderHook(() => usePdfOptions('b1'))
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      result.current[1](FOUR)
    })
    expect(Object.keys(kept() as object).sort()).toEqual(['b1', 'b2'])
    localStorage.setItem(PDF_OPTIONS_KEY, '{broken')
    act(() => {
      result.current[1](FOUR)
    })
    expect(Object.keys(kept() as object)).toEqual(['b1'])
  })

  it('a listing that throws keeps every entry', async () => {
    session.libraryOpen = true
    session.list = () => Promise.reject(new Error('gone'))
    localStorage.setItem(
      PDF_OPTIONS_KEY,
      JSON.stringify({ b2: { layout: '2up', bleed: true, open: false } }),
    )
    const { result } = renderHook(() => usePdfOptions('b1'))
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      result.current[1](FOUR)
    })
    expect(Object.keys(kept() as object).sort()).toEqual(['b1', 'b2'])
  })
})
