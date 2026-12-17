import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { SaveStyleHost } from './SaveStyleHost'

// Spec rd-prod-w3 §9 P25c: `Save as a style…` — the kit's SaveStyleDialog over `newFrameStyle`; an empty name turns
// `Save style` off; a name in use turns the field wrong with the kit's line.

const own = [
  { id: 'style-1', name: 'Mine', look: { mat: 2, line: 0, corners: 0 } },
]

function seed() {
  resetBookStore({
    book: makeBook({
      frameStyles: { 'style-1': { matMm: 2, name: 'Mine' } },
      spreads: [
        makeSpread({
          id: 's1',
          frames: [makeFrame({ id: 'f1', frameStyleId: 'style-1' })],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function host(name: string | null, onClose = vi.fn()) {
  render(
    <SaveStyleHost
      spreadId="s1"
      frameId="f1"
      own={own}
      name={name}
      onClose={onClose}
    />,
  )
  return onClose
}

const nameField = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' })
const save = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Save style' })

beforeEach(seed)
afterEach(cleanup)

describe('SaveStyleHost (P25c)', () => {
  it('draws nothing while closed', () => {
    host(null)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('holds the proposed name and saves the frame’s style under the trimmed name', () => {
    const onClose = host('Mine 2')
    expect(nameField().value).toBe('Mine 2')
    fireEvent.change(nameField(), { target: { value: '  Soft and wide ' } })
    fireEvent.click(save())
    const book = getBookStoreSnapshot().book
    const id = book.spreads[0]?.frames[0]?.frameStyleId ?? ''
    expect(id).toBe('style-2')
    expect(book.frameStyles[id]).toEqual({ matMm: 2, name: 'Soft and wide' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('turns Save style off for an empty name', () => {
    host('Mine 2')
    fireEvent.change(nameField(), { target: { value: '   ' } })
    expect(save().disabled).toBe(true)
  })

  it('says a name in use (own, built-in or None, any case) and does not save', () => {
    host('Mine 2')
    for (const taken of [' mine', 'WHITE MAT', 'none']) {
      fireEvent.change(nameField(), { target: { value: taken } })
      expect(screen.getByText('A style with this name exists')).toBeTruthy()
      expect(save().disabled).toBe(true)
    }
    fireEvent.change(nameField(), { target: { value: 'Mine 3' } })
    expect(screen.queryByText('A style with this name exists')).toBeNull()
    expect(Object.keys(getBookStoreSnapshot().book.frameStyles)).toEqual([
      'style-1',
    ])
  })

  it('closes by Cancel without a change', () => {
    const before = getBookStoreSnapshot().book
    const onClose = host('Mine 2')
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    })
    expect(onClose).toHaveBeenCalledOnce()
    expect(getBookStoreSnapshot().book).toBe(before)
  })
})
