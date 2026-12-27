import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PDF_OPTIONS_KEY } from '../../editor/finish/pdfOptions'
import { usePdfOptions } from './usePdfOptions'

const kept = (): unknown =>
  JSON.parse(localStorage.getItem(PDF_OPTIONS_KEY) ?? 'null')
const keptIds = () => Object.keys(kept() as object).sort()

const FOUR = { open: true, booklet: '4 pages a side', bleed: false } as const
const TWO_UP = { layout: '2up', bleed: true, open: false } as const

const keep = (entries: Record<string, object>) => {
  localStorage.setItem(PDF_OPTIONS_KEY, JSON.stringify(entries))
}

afterEach(() => {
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

  it('a change in this library keeps the options of books in another library', () => {
    // `x` was chosen while another library was open
    keep({ x: { layout: '4up', bleed: false, open: false } })
    const { result } = renderHook(() => usePdfOptions('y'))
    act(() => {
      result.current[1](FOUR)
    })
    expect(kept()).toEqual({
      x: { layout: '4up', bleed: false, open: false },
      y: { layout: '4up', bleed: false, open: true },
    })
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
