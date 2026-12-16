import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import type { HostingSummary } from '../../publish/credentials'

const hosting = vi.hoisted(() => ({
  load: (): Promise<HostingSummary | null> => Promise.resolve(null),
}))
vi.mock('../../editor/finish/hosting', () => ({
  loadFinishHosting: () => hosting.load(),
}))

const { resetBookStore } = await import('../../editor/bookStore')
const { useFinish } = await import('./useFinish')

const SUMMARY: HostingSummary = {
  accountId: 'a',
  bucket: 'b',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com/books',
  status: null,
}

afterEach(() => {
  hosting.load = () => Promise.resolve(null)
  resetBookStore()
})

describe('useFinish', () => {
  it('feeds the sheet from the book and the hosting', async () => {
    const book = makeBook({ title: 'Ruby' })
    resetBookStore({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    hosting.load = () => Promise.resolve(SUMMARY)
    const { result } = renderHook(() => useFinish())
    expect(result.current.side.lede).toBe('Ruby')
    expect(result.current.bookId).toBe(book.id)
    await waitFor(() => {
      expect(result.current.hosting).toEqual(SUMMARY)
    })
  })

  it('reads a hosting that fails as none', async () => {
    hosting.load = () => Promise.reject(new Error('idb'))
    const { result } = renderHook(() => useFinish())
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.hosting).toBeNull()
  })
})
