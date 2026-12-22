import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import { resetBookStore } from '../../editor/bookStore'

const setBookStoreBook = (book: ReturnType<typeof makeBook>) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

vi.mock('../editor/EditorScreen', () => ({
  EditorScreen: () => <p>The new editor</p>,
}))

const { EditorScreen } = await import('./editor')

afterEach(() => {
  cleanup()
  resetBookStore()
  document.title = 'Polka'
})

it('surface editor mounts the new editor', () => {
  render(<EditorScreen />)
  expect(screen.getByText('The new editor')).toBeTruthy()
})

it('the tab names the open book, follows a rename and reads Polka once the editor goes', () => {
  act(() => {
    setBookStoreBook({ ...makeBook(), title: 'Thailand' })
  })
  const { unmount } = render(<EditorScreen />)
  expect(document.title).toBe('Thailand, Polka')

  act(() => {
    setBookStoreBook({ ...makeBook(), title: 'Thailand, all of it' })
  })
  expect(document.title).toBe('Thailand, all of it, Polka')

  unmount()
  expect(document.title).toBe('Polka')
})
