import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { resetMode, setMode } from '../state/mode'
import { MastersAbove } from './Masters'

afterEach(() => {
  cleanup()
  resetMode()
})

describe('MastersAbove', () => {
  it('draws the Masters row only while the mode is Design', () => {
    const { container } = render(<MastersAbove />)
    expect(container.querySelector('.pk-mrow')).toBeNull()
    act(() => {
      setMode('design')
    })
    expect(container.querySelector('.pk-mrow')).not.toBeNull()
    act(() => {
      setMode('arrange')
    })
    expect(container.querySelector('.pk-mrow')).toBeNull()
  })
})
