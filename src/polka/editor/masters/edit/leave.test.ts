import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getEditorTool,
  resetEditorToolForTests,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  resetFrameSelection,
  setFrameSelection,
  setFrameSource,
} from '../../../../editor/frameSelection'
import { suspendEditorKeys } from '../../../../editor/editorKeysGate'
import { stopTyping, typeIn } from '../../design/state/typing'
import { closeMaster, getMasterEdit, openMaster } from '../state/edit'
import { keepFrameOff, leaveMaster, onMasterEsc } from './leave'

afterEach(() => {
  closeMaster()
  stopTyping()
  resetFrameSelection()
  resetEditorToolForTests()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** Runs the next animation frame at once. */
function rafNow() {
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
    fn(0)
    return 0
  })
}

function esc(
  target: EventTarget = document.body,
  init: KeyboardEventInit = {},
) {
  const e = new KeyboardEvent('keydown', {
    key: 'Escape',
    cancelable: true,
    ...init,
  })
  Object.defineProperty(e, 'target', { value: target })
  return e
}

describe('leaveMaster', () => {
  it('closes and gives the focus back to the opener', () => {
    rafNow()
    document.body.innerHTML = '<button id="o">A</button>'
    openMaster('parent-1', { opener: '#o' })
    leaveMaster()
    expect(getMasterEdit()).toBeNull()
    expect(document.activeElement?.id).toBe('o')
  })

  it('opened from a spread: closes and moves no focus', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    openMaster('parent-1')
    leaveMaster()
    expect(getMasterEdit()).toBeNull()
    expect(raf).not.toHaveBeenCalled()
  })

  it('an opener gone meanwhile is no error', () => {
    rafNow()
    openMaster('parent-1', { opener: '#gone' })
    expect(() => {
      leaveMaster()
    }).not.toThrow()
    expect(getMasterEdit()).toBeNull()
  })
})

describe('onMasterEsc', () => {
  it('leaves on a bare Esc', () => {
    openMaster('parent-1')
    onMasterEsc(esc())
    expect(getMasterEdit()).toBeNull()
  })

  it('other keys keep the master', () => {
    openMaster('parent-1')
    onMasterEsc(esc(document.body, { key: 'Enter' }))
    expect(getMasterEdit()).not.toBeNull()
  })

  it('an Esc under a screen over the editor keeps it (the screen’s own Esc)', () => {
    openMaster('parent-1')
    const resume = suspendEditorKeys()
    onMasterEsc(esc())
    resume()
    expect(getMasterEdit()).not.toBeNull()
  })

  it('an Esc already taken keeps it', () => {
    openMaster('parent-1')
    const e = esc()
    e.preventDefault()
    onMasterEsc(e)
    expect(getMasterEdit()).not.toBeNull()
  })

  it.each([
    '<input>',
    '<textarea></textarea>',
    '<div contenteditable="true"><span></span></div>',
    '<div role="menu"><span></span></div>',
    '<div role="listbox"><span></span></div>',
    '<div role="dialog"><span></span></div>',
  ])('Esc in %s keeps it', (html) => {
    document.body.innerHTML = html
    const root = document.body.firstElementChild
    const target = root?.firstElementChild ?? root
    openMaster('parent-1')
    onMasterEsc(esc(target ?? document.body))
    expect(getMasterEdit()).not.toBeNull()
  })

  it('a plain element outside those leaves', () => {
    document.body.innerHTML = '<div><span></span></div>'
    openMaster('parent-1')
    onMasterEsc(esc(document.body.querySelector('span') ?? document.body))
    expect(getMasterEdit()).toBeNull()
  })

  it('typing ends first', () => {
    openMaster('parent-1')
    typeIn({ frameId: 'f', at: 0, from: 0, key: 'k' })
    onMasterEsc(esc())
    expect(getMasterEdit()).not.toBeNull()
  })

  it('a selection is let go first', () => {
    openMaster('parent-1')
    setFrameSelection({ spreadId: 'parent-1', frameIds: ['a', 'b'] })
    onMasterEsc(esc())
    expect(getMasterEdit()).not.toBeNull()
  })

  it('a frame source is let go first', () => {
    openMaster('parent-1')
    setFrameSource({ spreadId: 'parent-1', frameId: 'a' })
    onMasterEsc(esc())
    expect(getMasterEdit()).not.toBeNull()
  })
})

describe('keepFrameOff', () => {
  it('turns the Frame tool to Select, leaves the others', () => {
    setEditorTool('frame')
    keepFrameOff()
    expect(getEditorTool()).toBe('select')
    setEditorTool('text')
    keepFrameOff()
    expect(getEditorTool()).toBe('text')
  })
})
