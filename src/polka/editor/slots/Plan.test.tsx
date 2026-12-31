import { cleanup, render } from '@testing-library/react'
import { useEffect, useLayoutEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'

/** What mounted, in order: the plan as it commits, the editor around it once its own commit's effects run. */
const order: string[] = []

vi.mock('../../plan/PlanHost', () => ({
  PlanHost: function PlanHost() {
    useLayoutEffect(() => {
      order.push('plan')
    }, [])
    return <div data-testid="plan" />
  },
}))

const { Plan } = await import('./Plan')

/** The editor the slot stands in: its effects run after its own commit. */
function Editor() {
  useEffect(() => {
    order.push('editor')
  }, [])
  return <Plan />
}

function storeWith(importRunning: boolean) {
  resetBookStore({
    book: makeBook(),
    sessionMeta: new Map(),
    importRunning,
    importExpectedCount: 0,
  })
}

describe('Plan slot', () => {
  afterEach(() => {
    cleanup()
    resetBookStore()
    order.length = 0
  })

  it('outside a read the plan mounts with the editor, in its commit', () => {
    storeWith(false)
    const { getByTestId } = render(<Editor />)
    expect(getByTestId('plan')).toBeTruthy()
    expect(order).toEqual(['plan', 'editor'])
  })

  it('mounted while a folder is read, the plan has its own commit after the editor’s', () => {
    storeWith(true)
    const { getByTestId } = render(<Editor />)
    expect(getByTestId('plan')).toBeTruthy()
    expect(order).toEqual(['editor', 'plan'])
  })
})
