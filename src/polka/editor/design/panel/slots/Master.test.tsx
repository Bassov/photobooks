import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { applyBookOp } from '../../../../../core'
import { makeBook, makeSpread } from '../../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../../editor/bookStore'
import { Master } from './Master'

afterEach(() => {
  cleanup()
})

describe('Master slot', () => {
  it("draws the spread's Master section", () => {
    resetBookStore({
      book: applyBookOp(makeBook({ spreads: [makeSpread({ id: 's0' })] }), {
        type: 'addParent',
        id: 'parent-1',
        name: 'Chapter',
        letter: true,
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    render(<Master spreadId="s0" />)
    expect(screen.getByRole('heading', { name: 'Master' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit master' })).toBeTruthy()
  })
})
