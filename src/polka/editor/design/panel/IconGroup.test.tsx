import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { orderCommands } from './frameValues'
import { IconGroup, InspRow } from './IconGroup'

// The kit's IconGroup and InspRow as the panels draw them (Spec rd-prod-w3 §9 P25b).
afterEach(cleanup)

describe('IconGroup', () => {
  const commands = orderCommands({ atBack: true, atFront: false })

  it('draws a button per command, named, off at its end, and says which was pressed', () => {
    const onCommand = vi.fn()
    render(
      <IconGroup
        aria-label="Order"
        commands={commands}
        onCommand={onCommand}
      />,
    )
    expect(screen.getByRole('group', { name: 'Order' })).toBeTruthy()
    expect(
      screen
        .getAllByRole('button')
        .map((b) => [b.getAttribute('aria-label'), b.hasAttribute('disabled')]),
    ).toEqual([
      ['Bring to front', false],
      ['Bring forward', false],
      ['Send backward', true],
      ['Send to back', true],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Bring forward' }))
    expect(onCommand).toHaveBeenCalledWith('forward')
  })

  it('draws the same again with the same commands', () => {
    const onCommand = vi.fn()
    const { rerender } = render(
      <IconGroup
        aria-label="Order"
        commands={commands}
        onCommand={onCommand}
      />,
    )
    rerender(
      <IconGroup
        aria-label="Order"
        commands={commands}
        onCommand={onCommand}
      />,
    )
    expect(screen.getAllByRole('button')).toHaveLength(4)
  })
})

describe('InspRow', () => {
  it('names its control by its word, the same when drawn again', () => {
    const row = (
      <InspRow label="Order" labelId="order">
        <div role="group" aria-labelledby="order" />
      </InspRow>
    )
    const { rerender } = render(row)
    rerender(
      <InspRow label="Order" labelId="order">
        <div role="group" aria-labelledby="order" />
      </InspRow>,
    )
    expect(screen.getByRole('group', { name: 'Order' })).toBeTruthy()
  })
})
