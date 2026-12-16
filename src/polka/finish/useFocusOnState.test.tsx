import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFocusOnState } from './useFocusOnState'

/** A card in a state: a button (`data-autofocus`) or, with none, a link. */
function Card({ at, button }: { at: string; button: boolean }) {
  const card = useFocusOnState(at)
  return (
    <section ref={card}>
      <span className="pk-link" tabIndex={-1}>
        Change folder…
      </span>
      {button ? (
        <button type="button" data-autofocus="">
          Go
        </button>
      ) : null}
    </section>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useFocusOnState', () => {
  it('takes no focus on the first state, nor while the state stays', () => {
    const { rerender } = render(<Card at="rest" button />)
    expect(document.activeElement).toBe(document.body)
    rerender(<Card at="rest" button />)
    expect(document.activeElement).toBe(document.body)
  })

  it('a change of state gives the button the focus, without a scroll', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const { rerender, getByText } = render(<Card at="rest" button />)
    rerender(<Card at="run" button />)
    expect(document.activeElement).toBe(getByText('Go'))
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('with no button, the first link; each change again', () => {
    const { rerender, getByText } = render(<Card at="rest" button={false} />)
    rerender(<Card at="done" button={false} />)
    const link = getByText('Change folder…')
    expect(document.activeElement).toBe(link)
    link.blur()
    rerender(<Card at="fail" button={false} />)
    expect(document.activeElement).toBe(link)
  })
})
