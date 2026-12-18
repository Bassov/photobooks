import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

// Designer parity rd-prod-w2 M314: Arrange's status line stands only while the picked photo moves in its frame
describe('ArrangeStatus', () => {
  it('says nothing at the start; MOVING while the photo moves; nothing once it ends', async () => {
    vi.resetModules()
    const { ArrangeStatus } = await import('./ArrangeStatus')
    const { MOVING, setPhotoMoving } = await import('../state/photoMoving')
    const { container } = render(<ArrangeStatus />)
    const line = () => container.querySelector<HTMLElement>('p.pk-status')
    expect(line()).toBeNull()
    act(() => {
      setPhotoMoving(true)
    })
    expect(line()?.textContent).toBe(MOVING)
    expect(line()?.className).toBe('pk-status pk-table-status')
    act(() => {
      setPhotoMoving(false)
    })
    expect(line()).toBeNull()
  })
})
