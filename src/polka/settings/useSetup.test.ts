import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SetupMachineDeps } from '../../editor/hosting/setupMachine'

const made: SetupMachineDeps[] = []
const change = vi.fn()
const load = vi.fn(() => Promise.resolve())
const STATE = { step: 1 }
const unsubscribe = vi.fn()
vi.mock('../../editor/hosting/setupMachine', () => ({
  createSetupMachine: (deps: SetupMachineDeps) => {
    made.push(deps)
    return {
      getState: () => STATE,
      subscribe: () => unsubscribe,
      change,
    }
  },
}))
vi.mock('./useKeys', () => ({ keysMachine: () => ({ load }) }))
const { resetSetupForTests, setupMachine, useSetup } =
  await import('./useSetup')

afterEach(() => {
  resetSetupForTests()
  made.length = 0
  vi.clearAllMocks()
})

describe('useSetup', () => {
  it('one machine per tab, outside the screen: drawn again, the same machine and state', () => {
    const first = renderHook(() => useSetup())
    first.unmount()
    const again = renderHook(() => useSetup())
    expect(again.result.current.setup).toBe(setupMachine())
    expect(again.result.current.state).toEqual({ step: 1 })
    expect(made).toHaveLength(1)
    resetSetupForTests()
    setupMachine()
    expect(made).toHaveLength(2)
  })

  it('once the key is kept: the keys machine reads the summary, then the setup goes back to step 1', async () => {
    setupMachine()
    const order: string[] = []
    load.mockImplementationOnce(() => {
      order.push('load')
      return Promise.resolve()
    })
    change.mockImplementationOnce(() => order.push('change'))
    await made[0]?.onDone?.()
    expect(order).toEqual(['load', 'change'])
  })
})
