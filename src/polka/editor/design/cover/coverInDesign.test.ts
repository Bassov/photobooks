import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../../editor/bookStore'
import { getView, open, resetView } from '../../state/view'
import { useDesignPager } from './coverInDesign'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: ['s0', 's1', 's2'].map((id) => makeSpread({ id })),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  resetView()
  resetBookStore()
})

const pagerOn = (spreadId: string) => {
  act(() => {
    open(spreadId)
  })
  return renderHook(() => useDesignPager(spreadId))
}

describe('useDesignPager (P29 N2)', () => {
  it('a middle spread: both arrows on, each turns one spread', () => {
    const { result } = pagerOn('s1')
    expect(result.current).toMatchObject({ isFirst: false, isLast: false })
    act(() => {
      result.current.onNext()
    })
    expect(getView().spreadId).toBe('s2')
    act(() => {
      result.current.onPrevious()
    })
    expect(getView().spreadId).toBe('s1')
  })

  it('the first spread: Previous opens the front endpaper', () => {
    const { result } = pagerOn('s0')
    expect(result.current.isFirst).toBe(false)
    act(() => {
      result.current.onPrevious()
    })
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
  })

  it('the last spread: Next opens the back endpaper', () => {
    const { result } = pagerOn('s2')
    expect(result.current.isLast).toBe(false)
    act(() => {
      result.current.onNext()
    })
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
  })

  it('without endpapers: Previous on the first spread opens the Cover, Next is off on the last', () => {
    act(() => {
      dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    })
    const last = pagerOn('s2')
    expect(last.result.current.isLast).toBe(true)
    last.unmount()
    const first = pagerOn('s0')
    expect(first.result.current.isFirst).toBe(false)
    act(() => {
      first.result.current.onPrevious()
    })
    expect(getView().view).toBe('cover')
  })

  it('follows the endpapers switch while shown', () => {
    const { result } = pagerOn('s2')
    expect(result.current.isLast).toBe(false)
    act(() => {
      dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    })
    expect(result.current.isLast).toBe(true)
  })
})
