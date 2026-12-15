import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const load = vi.fn(() => Promise.resolve())
const STATE = { loaded: false }
vi.mock('../../editor/hosting/keysMachine', () => ({
  createKeysMachine: vi.fn(() => ({
    getState: () => STATE,
    subscribe: () => () => undefined,
    load,
  })),
}))

const { createKeysMachine } = await import('../../editor/hosting/keysMachine')
const { keysMachine, resetKeysForTests, useKeys } = await import('./useKeys')

afterEach(() => {
  resetKeysForTests()
  vi.clearAllMocks()
})

describe('useKeys', () => {
  it('makes one machine per tab and reads the kept summary on mount', async () => {
    const { result } = renderHook(() => useKeys())
    expect(result.current.keys).toBe(keysMachine())
    expect(result.current.state).toEqual({ loaded: false })
    await waitFor(() => {
      expect(load).toHaveBeenCalledTimes(1)
    })
    expect(createKeysMachine).toHaveBeenCalledTimes(1)
  })

  it('makes a new machine after the reset', () => {
    const first = keysMachine()
    resetKeysForTests()
    expect(keysMachine()).not.toBe(first)
    expect(createKeysMachine).toHaveBeenCalledTimes(2)
  })
})
