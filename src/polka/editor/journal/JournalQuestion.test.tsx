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
  const dismiss = vi.fn(() => {
    clearJournalQuestion()
  })
  act(() => {
    askJournalQuestion({ title: 'Lake', keep, discard, dismiss })
  })
  return { keep, discard, dismiss }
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

  it('a damaged record: its own title and text, the first focus on Keep, Keep keeps', () => {
    render(<JournalQuestion />)
    const keep = vi.fn(() => {
      clearJournalQuestion()
      return Promise.resolve()
    })
    const discard = vi.fn(() => Promise.resolve())
    act(() => {
      askJournalQuestion({
        title: 'Lake',
        damaged: true,
        keep,
        discard,
        dismiss: clearJournalQuestion,
      })
    })
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Damaged edits found in this browser')
    expect(dialog.textContent).toContain('Edits of “Lake”')
    expect(document.activeElement?.textContent).toBe('Keep')
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(keep).toHaveBeenCalledTimes(1)
    expect(discard).not.toHaveBeenCalled()
  })

  it('only a press on Discard discards; Esc only closes (the edits stay); the first focus is on Keep as a copy', () => {
    render(<JournalQuestion />)
    const first = ask()
    expect(document.activeElement?.textContent).toBe('Keep as a copy')
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(first.discard).toHaveBeenCalledTimes(1)
    expect(first.keep).not.toHaveBeenCalled()
    expect(first.dismiss).not.toHaveBeenCalled()

    const second = ask()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(second.dismiss).toHaveBeenCalledTimes(1)
    expect(second.discard).not.toHaveBeenCalled()
    expect(second.keep).not.toHaveBeenCalled()
  })

  it('the open state: setOpen(true) answers nothing, setOpen(false) only closes, once; a marked answer is given once', () => {
    const keep = vi.fn(() => Promise.resolve())
    const discard = vi.fn(() => Promise.resolve())
    const dismiss = vi.fn()
    const asked = { title: 'Lake', keep, discard, dismiss }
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
    expect(dismiss).not.toHaveBeenCalled()
    result.current.state.setOpen(false)
    result.current.state.toggle()
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(discard).not.toHaveBeenCalled()
    expect(keep).not.toHaveBeenCalled()

    // A new question, answered by a marked Discard: once.
    const next = { ...asked }
    rerender({ q: next })
    result.current.mark('discard')
    result.current.state.close()
    result.current.state.close()
    expect(discard).toHaveBeenCalledTimes(1)
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  it('a question still shown while its answer runs is answered once', () => {
    render(<JournalQuestion />)
    const keep = vi.fn(() => Promise.resolve())
    const discard = vi.fn(() => Promise.resolve())
    act(() => {
      askJournalQuestion({ title: 'Lake', keep, discard, dismiss: vi.fn() })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Keep as a copy' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(keep).toHaveBeenCalledTimes(1)
    expect(discard).not.toHaveBeenCalled()
  })
})
