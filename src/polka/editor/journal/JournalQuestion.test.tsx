import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  askJournalQuestion,
  clearJournalQuestion,
} from '../../../editor/session/journalQuestion'
import { JournalQuestion } from './JournalQuestion'
import { useQuestionState } from './questionState'

/* The journal's question in the kit's dialog: shown only while asked; Keep as a copy and Discard (also Esc)
   each answer once. */

function ask() {
  const keep = vi.fn(() => {
    clearJournalQuestion()
    return Promise.resolve()
  })
  const discard = vi.fn(() => {
    clearJournalQuestion()
    return Promise.resolve()
  })
  act(() => {
    askJournalQuestion({ title: 'Lake', keep, discard })
  })
  return { keep, discard }
}

describe('JournalQuestion', () => {
  afterEach(() => {
    act(() => {
      clearJournalQuestion()
    })
    cleanup()
  })

  it('shows nothing when nothing is asked', () => {
    render(<JournalQuestion />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Keep as a copy keeps, once', () => {
    render(<JournalQuestion />)
    const { keep, discard } = ask()
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Newer edits found in this browser')
    expect(dialog.textContent).toContain('“Lake”')
    fireEvent.click(screen.getByRole('button', { name: 'Keep as a copy' }))
    expect(keep).toHaveBeenCalledTimes(1)
    expect(discard).not.toHaveBeenCalled()
  })

  it('Discard and Esc discard', () => {
    render(<JournalQuestion />)
    const first = ask()
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(first.discard).toHaveBeenCalledTimes(1)
    expect(first.keep).not.toHaveBeenCalled()

    const second = ask()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(second.discard).toHaveBeenCalledTimes(1)
  })

  it('the open state: setOpen(true) answers nothing, setOpen(false) discards once; nothing asked, nothing answered', () => {
    const keep = vi.fn(() => Promise.resolve())
    const discard = vi.fn(() => Promise.resolve())
    const asked = { title: 'Lake', keep, discard }
    const { result, rerender } = renderHook(
      ({ q }: { q: typeof asked | null }) => useQuestionState(q),
      { initialProps: { q: null as typeof asked | null } },
    )
    expect(result.current.state.isOpen).toBe(false)
    result.current.state.close()
    rerender({ q: asked })
    expect(result.current.state.isOpen).toBe(true)
    result.current.state.setOpen(true)
    expect(discard).not.toHaveBeenCalled()
    result.current.state.setOpen(false)
    result.current.state.toggle()
    expect(discard).toHaveBeenCalledTimes(1)
    expect(keep).not.toHaveBeenCalled()
  })

  it('a question still shown while its answer runs is answered once', () => {
    render(<JournalQuestion />)
    const keep = vi.fn(() => Promise.resolve())
    const discard = vi.fn(() => Promise.resolve())
    act(() => {
      askJournalQuestion({ title: 'Lake', keep, discard })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Keep as a copy' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(keep).toHaveBeenCalledTimes(1)
    expect(discard).not.toHaveBeenCalled()
  })
})
