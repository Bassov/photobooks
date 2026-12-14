import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OpenSampleBookResult } from '../sample/openSampleBook'

const sample = vi.hoisted(() => ({
  openSampleBook: vi.fn<() => Promise<OpenSampleBookResult>>(),
}))
vi.mock('../sample/openSampleBook', () => sample)

const { useSample, SAMPLE_FACTS, SAMPLE_FAILED } = await import('./useSample')
const { ToastQueue } = await import('../kit')

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function hook() {
  const toasts = new ToastQueue()
  const add = vi.spyOn(toasts, 'add')
  const { result } = renderHook(() => useSample(toasts))
  return { result, add }
}

/** A promise and the hand that settles it. */
function later<T>() {
  let settle!: (value: T) => void
  const promise = new Promise<T>((resolve) => {
    settle = resolve
  })
  return { promise, settle }
}

describe('useSample', () => {
  it('says the kit count: 91 photos, nothing is saved', () => {
    expect(SAMPLE_FACTS).toBe('91 photos, nothing is saved')
  })

  it('opens the sample once at a time, off while reading, no toast when it opens', async () => {
    const opened = later<OpenSampleBookResult>()
    sample.openSampleBook.mockReturnValue(opened.promise)
    const { result, add } = hook()
    expect(result.current.opening).toBe(false)

    act(() => {
      result.current.open()
    })
    expect(result.current.opening).toBe(true)
    act(() => {
      result.current.open()
    })
    expect(sample.openSampleBook).toHaveBeenCalledOnce()

    await act(async () => {
      opened.settle({ ok: true })
      await opened.promise
    })
    await waitFor(() => {
      expect(result.current.opening).toBe(false)
    })
    expect(add).not.toHaveBeenCalled()

    sample.openSampleBook.mockResolvedValue({ ok: true })
    act(() => {
      result.current.open()
    })
    expect(sample.openSampleBook).toHaveBeenCalledTimes(2)
  })

  it.each([
    'sample-offline',
    'sample-missing',
    'sample-timeout',
    'book-open',
  ] as const)('%s says the sample toast and Start stays', async (code) => {
    sample.openSampleBook.mockResolvedValue({ ok: false, code })
    const { result, add } = hook()

    act(() => {
      result.current.open()
    })
    await waitFor(() => {
      expect(result.current.opening).toBe(false)
    })
    expect(add).toHaveBeenCalledExactlyOnceWith({
      key: 'start-error',
      text: SAMPLE_FAILED,
    })
  })

  it('a throw says the same toast and frees the link', async () => {
    sample.openSampleBook.mockRejectedValue(new Error('network'))
    const { result, add } = hook()

    act(() => {
      result.current.open()
    })
    await waitFor(() => {
      expect(result.current.opening).toBe(false)
    })
    expect(add).toHaveBeenCalledExactlyOnceWith({
      key: 'start-error',
      text: SAMPLE_FAILED,
    })
    expect(SAMPLE_FAILED).toBe(
      'The sample trip did not load. Check the connection and try again.',
    )
  })
})
