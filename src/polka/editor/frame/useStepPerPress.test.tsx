import { cleanup, fireEvent, render } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useStepPerPress } from './useStepPerPress'

afterEach(cleanup)

function Bar({ fresh, on = true }: { fresh: () => void; on?: boolean }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  useStepPerPress(on ? el : null, fresh)
  return (
    <>
      <div ref={setEl} data-testid="bar">
        <input data-testid="in" />
      </div>
      <div data-testid="out" />
    </>
  )
}

describe('useStepPerPress', () => {
  it('a press or a key in the bar runs the latest fresh; outside it, nothing', () => {
    const first = vi.fn()
    const next = vi.fn()
    const view = render(<Bar fresh={first} />)
    fireEvent.pointerDown(view.getByTestId('in'))
    fireEvent.keyDown(view.getByTestId('bar'), { key: 'ArrowRight' })
    fireEvent.pointerDown(view.getByTestId('out'))
    fireEvent.keyDown(view.getByTestId('out'), { key: 'ArrowRight' })
    fireEvent.pointerDown(window)
    expect(first).toHaveBeenCalledTimes(2)
    view.rerender(<Bar fresh={next} />)
    fireEvent.pointerDown(view.getByTestId('bar'))
    expect(next).toHaveBeenCalledTimes(1)
    expect(first).toHaveBeenCalledTimes(2)
  })

  it('runs before the bar’s own handlers (window capture)', () => {
    const order: string[] = []
    const view = render(
      <Bar
        fresh={() => {
          order.push('fresh')
        }}
      />,
    )
    view
      .getByTestId('in')
      .addEventListener('keydown', () => order.push('bar'), true)
    fireEvent.keyDown(view.getByTestId('in'), { key: 'ArrowRight' })
    expect(order).toEqual(['fresh', 'bar'])
  })

  it('no bar, or the bar gone: no listener', () => {
    const fresh = vi.fn()
    const view = render(<Bar fresh={fresh} on={false} />)
    fireEvent.pointerDown(view.getByTestId('bar'))
    view.rerender(<Bar fresh={fresh} />)
    const bar = view.getByTestId('bar')
    view.unmount()
    fireEvent.pointerDown(bar)
    fireEvent.keyDown(bar, { key: 'a' })
    expect(fresh).not.toHaveBeenCalled()
  })
})
