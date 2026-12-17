import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp } from '../../../core'
import { makeBook } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import { openEndpaper, resetView } from '../state/view'
import { Endpaper } from './Endpaper'

describe('Endpaper slot', () => {
  beforeEach(() => {
    resetBookStore({
      book: applyBookOp(makeBook(), {
        type: 'setTrim',
        widthMm: 280,
        heightMm: 210,
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
  afterEach(() => {
    cleanup()
    resetView()
    resetBookStore()
  })

  it('draws nothing off an Endpaper screen, and the sheet of the view’s side on one', () => {
    const { container } = render(<Endpaper />)
    expect(container.innerHTML).toBe('')
    act(() => {
      openEndpaper('back')
    })
    expect(
      screen.getByRole('button', { name: 'Back endpaper, plain' }),
    ).toBeTruthy()
    act(() => {
      openEndpaper('front')
    })
    expect(
      screen.getByRole('button', { name: 'Front endpaper, plain' }),
    ).toBeTruthy()
  })
})
