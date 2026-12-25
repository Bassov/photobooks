import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  installEditorLeaveSave,
  installEditorSaveShortcut,
} from './installEditorSaveShortcut'
import * as projectSession from './projectSession'
import * as textEditStore from './textEditStore'
import * as typingDraft from './typingDraft'

describe('installEditorSaveShortcut', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('saves on Ctrl/Cmd+S only while the library is open', () => {
    const save = vi.spyOn(projectSession, 'saveBookNow')
    const disposeClosed = installEditorSaveShortcut(false)
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 's', ctrlKey: true }),
    )
    expect(save).not.toHaveBeenCalled()
    disposeClosed()

    const disposeOpen = installEditorSaveShortcut(true)
    const ctrlS = new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      cancelable: true,
    })
    window.dispatchEvent(ctrlS)
    expect(ctrlS.defaultPrevented).toBe(true)
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 's', metaKey: true }),
    )
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'S', ctrlKey: true }),
    )
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }),
    )
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }))
    expect(save).toHaveBeenCalledTimes(3)
    disposeOpen()
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 's', ctrlKey: true }),
    )
    expect(save).toHaveBeenCalledTimes(3)
  })

  it('Ctrl+S from a box that stops its keys saves the draft first', () => {
    const calls: string[] = []
    vi.spyOn(textEditStore, 'flushTextEdit').mockImplementation(() => {
      calls.push('flush')
    })
    vi.spyOn(typingDraft, 'flushTyping').mockImplementation(() => {
      calls.push('typing')
    })
    vi.spyOn(projectSession, 'saveBookNow').mockImplementation(() => {
      calls.push('save')
    })
    const box = document.createElement('textarea')
    box.addEventListener('keydown', (event) => {
      event.stopPropagation()
    })
    document.body.append(box)
    const dispose = installEditorSaveShortcut(true)
    const ctrlS = new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    box.dispatchEvent(ctrlS)
    expect(ctrlS.defaultPrevented).toBe(true)
    expect(calls).toEqual(['flush', 'typing', 'save'])
    dispose()
    box.remove()
  })
})

describe('installEditorLeaveSave', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function setVisibility(state: DocumentVisibilityState) {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  it('closing saves the draft and asks only while edits could be lost', () => {
    const flush = vi
      .spyOn(textEditStore, 'flushTextEdit')
      .mockImplementation(() => undefined)
    const leave = vi
      .spyOn(projectSession, 'saveBeforePageLeave')
      .mockReturnValue(false)
    const typing = vi
      .spyOn(typingDraft, 'flushTyping')
      .mockImplementation(() => undefined)
    const dispose = installEditorLeaveSave()

    const safe = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(safe)
    expect(safe.defaultPrevented).toBe(false)
    expect(flush).toHaveBeenCalledTimes(1)
    expect(typing).toHaveBeenCalledTimes(1)
    expect(leave).toHaveBeenCalledTimes(1)

    leave.mockReturnValue(true)
    const risky = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(risky)
    expect(risky.defaultPrevented).toBe(true)

    dispose()
    window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(leave).toHaveBeenCalledTimes(2)
  })

  it('hiding the page saves the draft and the book', () => {
    const flush = vi
      .spyOn(textEditStore, 'flushTextEdit')
      .mockImplementation(() => undefined)
    const typing = vi
      .spyOn(typingDraft, 'flushTyping')
      .mockImplementation(() => undefined)
    const leave = vi
      .spyOn(projectSession, 'saveBeforePageLeave')
      .mockReturnValue(true)
    const dispose = installEditorLeaveSave()

    window.dispatchEvent(new Event('pagehide'))
    expect(leave).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    expect(leave).toHaveBeenCalledTimes(1)
    setVisibility('hidden')
    expect(leave).toHaveBeenCalledTimes(2)
    expect(flush).toHaveBeenCalledTimes(2)
    expect(typing).toHaveBeenCalledTimes(2)

    dispose()
    window.dispatchEvent(new Event('pagehide'))
    setVisibility('hidden')
    expect(leave).toHaveBeenCalledTimes(2)
  })
})
