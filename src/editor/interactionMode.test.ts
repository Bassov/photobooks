import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { suspendEditorKeys } from './editorKeysGate'
import {
  resetEditorGestureForTests,
  setEditorGestureActive,
} from './editorGesture'
import {
  installInteractionMode,
  interactionMode,
  isSpaceHeld,
  mayRunEditorShortcut,
  subscribeSpaceHeld,
} from './interactionMode'

const crop = vi.hoisted((): { target: unknown } => ({ target: null }))
vi.mock('./cropMode', () => ({ getCropTarget: () => crop.target }))

function key(
  type: 'keydown' | 'keyup',
  init: KeyboardEventInit,
  target: EventTarget = window,
): KeyboardEvent {
  const e = new KeyboardEvent(type, { bubbles: true, ...init })
  target.dispatchEvent(e)
  return e
}
const SPACE = { code: 'Space', key: ' ' }

describe('interactionMode', () => {
  let off: () => void
  beforeEach(() => {
    off = installInteractionMode()
  })
  afterEach(() => {
    off()
    crop.target = null
    resetEditorGestureForTests()
    document.body.replaceChildren()
  })

  it('holds Space from keydown to keyup, repeats included', () => {
    expect(isSpaceHeld()).toBe(false)
    key('keydown', SPACE)
    expect(isSpaceHeld()).toBe(true)
    key('keydown', { ...SPACE, repeat: true })
    expect(isSpaceHeld()).toBe(true)
    key('keyup', SPACE)
    expect(isSpaceHeld()).toBe(false)
  })

  it('knows Space by code alone or by key alone', () => {
    key('keydown', { code: 'Space' })
    expect(isSpaceHeld()).toBe(true)
    key('keyup', { key: ' ' })
    expect(isSpaceHeld()).toBe(false)
    key('keydown', { code: 'KeyA', key: 'a' })
    expect(isSpaceHeld()).toBe(false)
  })

  it('forgets a held Space on window blur and tells why', () => {
    const changes: string[] = []
    const unsubscribe = subscribeSpaceHeld((change) => changes.push(change))
    key('keydown', SPACE)
    window.dispatchEvent(new Event('blur'))
    expect(isSpaceHeld()).toBe(false)
    key('keydown', SPACE)
    key('keyup', SPACE)
    key('keyup', SPACE)
    unsubscribe()
    expect(changes).toEqual(['keydown', 'blur', 'keydown', 'keyup'])
  })

  it('does not hold Space typed in a text field or under a suspended editor', () => {
    const input = document.createElement('input')
    document.body.append(input)
    key('keydown', SPACE, input)
    expect(isSpaceHeld()).toBe(false)
    const resume = suspendEditorKeys()
    key('keydown', SPACE)
    expect(isSpaceHeld()).toBe(false)
    resume()
    key('keydown', SPACE)
    expect(isSpaceHeld()).toBe(true)
    key('keyup', SPACE)
  })

  it('answers the mode in order dialog > typing > pan > gesture > crop > idle', () => {
    const input = document.createElement('textarea')
    document.body.append(input)
    expect(interactionMode(window)).toBe('idle')
    crop.target = { spreadId: 's', frameId: 'f' }
    expect(interactionMode(window)).toBe('crop')
    setEditorGestureActive(true)
    expect(interactionMode(window)).toBe('gesture')
    key('keydown', SPACE)
    expect(interactionMode(window)).toBe('pan')
    expect(interactionMode(input)).toBe('typing')
    const resume = suspendEditorKeys()
    expect(interactionMode(input)).toBe('dialog')
    resume()
    key('keyup', SPACE)
  })

  it('lets a shortcut run only when idle, in a gesture or in crop', () => {
    const shortcut = (target: EventTarget = window): boolean => {
      let allowed = false
      target.addEventListener(
        'keydown',
        (e) => {
          allowed = mayRunEditorShortcut(e as KeyboardEvent)
        },
        { once: true },
      )
      key('keydown', { key: 'f' }, target)
      return allowed
    }
    expect(shortcut()).toBe(true)
    crop.target = { spreadId: 's', frameId: 'f' }
    setEditorGestureActive(true)
    expect(shortcut()).toBe(true)
    const field = document.createElement('div')
    field.setAttribute('contenteditable', 'true')
    document.body.append(field)
    expect(shortcut(field)).toBe(false)
    key('keydown', SPACE)
    expect(shortcut()).toBe(false)
    key('keyup', SPACE)
    const resume = suspendEditorKeys()
    expect(shortcut()).toBe(false)
    resume()
  })

  it('listens while any install is live and drops Space on the last uninstall', () => {
    const second = installInteractionMode()
    off()
    key('keydown', SPACE)
    expect(isSpaceHeld()).toBe(true)
    second()
    second()
    expect(isSpaceHeld()).toBe(false)
    key('keydown', SPACE)
    expect(isSpaceHeld()).toBe(false)
    off = installInteractionMode()
  })
})
