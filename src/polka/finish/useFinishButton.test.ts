import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const project = vi.hoisted(() => {
  let snapshot = { libraryOpen: true }
  const listeners = new Set<() => void>()
  return {
    set(libraryOpen: boolean) {
      snapshot = { libraryOpen }
      for (const fn of listeners) fn()
    },
    getProjectSessionSnapshot: () => snapshot,
    subscribeProjectSession: (fn: () => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
})
vi.mock('../../editor/projectSession', () => project)

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { finishButtonOf, openFinish, useFinishButton } =
  await import('./useFinishButton')

afterEach(() => {
  finishRuns.sheetClosed()
  project.set(true)
})

describe('finishButtonOf', () => {
  it('is at rest and opens the sheet with a library', () => {
    expect(finishButtonOf(true)).toEqual({
      state: 'rest',
      onPress: openFinish,
    })
  })

  it('is off on the sample trip', () => {
    expect(finishButtonOf(false)).toEqual({ state: 'off' })
  })
})

describe('openFinish', () => {
  it('opens the sheet once', () => {
    const opened = vi.spyOn(finishRuns, 'sheetOpened')
    openFinish()
    openFinish()
    expect(finishRuns.getSnapshot().open).toBe(true)
    expect(opened).toHaveBeenCalledTimes(1)
    opened.mockRestore()
  })
})

describe('useFinishButton', () => {
  it('follows the session', () => {
    const { result } = renderHook(() => useFinishButton())
    expect(result.current.state).toBe('rest')
    act(() => {
      project.set(false)
    })
    expect(result.current.state).toBe('off')
  })
})
