import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeMaster,
  getMasterEdit,
  holdSameOff,
  isSameOff,
  openMaster,
  rowOpener,
  showMaster,
  subscribeMasterEdit,
  tableSpreadId,
  tagOpener,
  unpick,
  useMasterEdit,
  useTableSpreadId,
} from './edit'

afterEach(() => {
  closeMaster()
  holdSameOff('parent-1', false)
})

describe('master edit store', () => {
  it('opens a master, neither picked nor opened from the whole book by default', () => {
    expect(getMasterEdit()).toBeNull()
    openMaster('parent-1')
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-1',
      picked: false,
      opener: null,
    })
  })

  it('keeps picked and the opener given', () => {
    openMaster('parent-2', { picked: true, opener: rowOpener('B') })
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-2',
      picked: true,
      opener: '.pk-mcell[data-key="B"]',
    })
  })

  it('names the tag of a spread by its pages', () => {
    expect(tagOpener('6–7')).toBe(
      '.pk-mtag[aria-label^="Master of pages 6–7:"]',
    )
  })

  it('the pager shows another master, keeping the opener, the name no longer picked', () => {
    openMaster('parent-1', { picked: true, opener: '#t' })
    showMaster('parent-2')
    expect(getMasterEdit()).toEqual({
      parentId: 'parent-2',
      picked: false,
      opener: '#t',
    })
  })

  it('the pager tells nobody for the master already shown, nor with none open', () => {
    const fn = vi.fn()
    const off = subscribeMasterEdit(fn)
    showMaster('parent-1')
    expect(getMasterEdit()).toBeNull()
    openMaster('parent-1', { picked: true })
    fn.mockClear()
    showMaster('parent-1')
    expect(fn).not.toHaveBeenCalled()
    expect(getMasterEdit()?.picked).toBe(true)
    off()
  })

  it('unpick lets the name go once; nothing for a name not picked', () => {
    const fn = vi.fn()
    const off = subscribeMasterEdit(fn)
    unpick()
    expect(fn).not.toHaveBeenCalled()
    openMaster('parent-1', { picked: true })
    unpick()
    expect(getMasterEdit()?.picked).toBe(false)
    fn.mockClear()
    unpick()
    expect(fn).not.toHaveBeenCalled()
    off()
  })

  it('closes once and tells its listeners; an unsubscribed one hears nothing', () => {
    const fn = vi.fn()
    const off = subscribeMasterEdit(fn)
    closeMaster()
    expect(fn).not.toHaveBeenCalled()
    openMaster('parent-1')
    closeMaster()
    expect(getMasterEdit()).toBeNull()
    expect(fn).toHaveBeenCalledTimes(2)
    off()
    openMaster('parent-1')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('useMasterEdit follows the store', () => {
    const { result } = renderHook(() => useMasterEdit())
    expect(result.current).toBeNull()
    act(() => {
      openMaster('parent-3')
    })
    expect(result.current?.parentId).toBe('parent-3')
  })

  it('holds Same on all sides off per master', () => {
    expect(isSameOff('parent-1')).toBe(false)
    holdSameOff('parent-1', true)
    expect(isSameOff('parent-1')).toBe(true)
    expect(isSameOff('parent-2')).toBe(false)
    holdSameOff('parent-1', false)
    expect(isSameOff('parent-1')).toBe(false)
  })

  it('puts the open master on the table, else the view’s spread', () => {
    const { result } = renderHook(() => useTableSpreadId('spread-4'))
    const none = renderHook(() => useTableSpreadId(null))
    expect(result.current).toBe('spread-4')
    expect(none.result.current).toBeNull()
    expect(tableSpreadId('spread-4')).toBe('spread-4')
    expect(tableSpreadId(null)).toBeNull()
    act(() => {
      openMaster('parent-2')
    })
    expect(tableSpreadId('spread-4')).toBe('parent-2')
    expect(tableSpreadId(null)).toBe('parent-2')
    expect(result.current).toBe('parent-2')
    expect(none.result.current).toBe('parent-2')
    act(() => {
      closeMaster()
    })
    expect(result.current).toBe('spread-4')
  })
})
