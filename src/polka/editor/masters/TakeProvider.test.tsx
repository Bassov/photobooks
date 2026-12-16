import { act, cleanup, render } from '@testing-library/react'
import { useContext } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FlatplanTakeContext } from '../../kitBook'
import { getHeldMaster, setHeldMaster, subscribeHeldMaster } from './heldMaster'
import { TakeProvider } from './TakeProvider'

/** What `Plan` reads: the taking spread's index and its drop word. */
function Probe() {
  const take = useContext(FlatplanTakeContext)
  return (
    <output data-at={take === null ? 'none' : String(take.at)}>
      {take?.word}
    </output>
  )
}

const shown = () => {
  const out = document.querySelector('output')
  return { at: out?.getAttribute('data-at'), word: out?.textContent }
}

afterEach(() => {
  act(() => {
    setHeldMaster(null)
  })
  cleanup()
})

describe('heldMaster', () => {
  it('tells its listeners of a new hand only', () => {
    const heard = vi.fn()
    const stop = subscribeHeldMaster(heard)
    setHeldMaster({ letter: 'B', over: 2 })
    setHeldMaster({ letter: 'B', over: 2 })
    expect(heard).toHaveBeenCalledTimes(1)
    setHeldMaster({ letter: 'B', over: null })
    setHeldMaster({ letter: 'C', over: null })
    expect(heard).toHaveBeenCalledTimes(3)
    expect(getHeldMaster()).toEqual({ letter: 'C', over: null })
    stop()
    setHeldMaster(null)
    expect(heard).toHaveBeenCalledTimes(3)
  })
})

describe('TakeProvider', () => {
  it('gives Plan no take while nothing is held', () => {
    render(
      <TakeProvider>
        <Probe />
      </TakeProvider>,
    )
    expect(shown()).toEqual({ at: 'none', word: '' })
  })

  it('gives the spread under the held master and its drop word', () => {
    render(
      <TakeProvider>
        <Probe />
      </TakeProvider>,
    )
    act(() => {
      setHeldMaster({ letter: 'B', over: null })
    })
    expect(shown()).toEqual({ at: 'null', word: 'Use master B' })
    act(() => {
      setHeldMaster({ letter: 'B', over: 3 })
    })
    expect(shown()).toEqual({ at: '3', word: 'Use master B' })
    act(() => {
      setHeldMaster(null)
    })
    expect(shown()).toEqual({ at: 'none', word: '' })
  })
})
