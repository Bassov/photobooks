import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import {
  getEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { registerKeymap } from '../../../../editor/editorKeymap'
import { setLeftPanelTab } from '../../../../editor/leftPanelTabStore'
import {
  frameClipboardMirror,
  resetFrameClipboard,
} from '../../../../editor/frameClipboard'
import {
  getFrameSelection,
  resetFrameSelection,
} from '../../../../editor/frameSelection'
import { clearToasts, editorToasts } from '../../state/toasts'
import { getView, open, pickFrame, resetView } from '../../state/view'
import { hold, letGo } from '../state/held'
import {
  copyKey,
  cutKey,
  deleteKey,
  deletedWords,
  duplicateKey,
  frameKeys,
  lockKey,
  orderKey,
  pasteKey,
} from './keys'
import { choose } from './usePress'

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

const photo = (id: string, x = 10) =>
  makeFrame({
    id,
    assetId: `asset-${id}`,
    rect: { x, y: 10, width: 50, height: 50 },
    z: 1,
  })

function reset(
  frames = [
    photo('a'),
    makeFrame({
      id: 'b',
      rect: { x: 100, y: 10, width: 50, height: 50 },
      z: 2,
    }),
  ],
) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const framesOf = () => getBookStoreSnapshot().book.spreads[1]?.frames ?? []
const frameOf = (id: string) => framesOf().find((f) => f.id === id)
const undo = () => getHistorySnapshot().undoLabel
const toastTexts = () => editorToasts.visible.map((t) => t.text)

beforeEach(() => {
  reset()
  open('s1')
})

afterEach(() => {
  letGo()
  clearToasts()
  setEditorStatus('')
  resetFrameClipboard()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

describe('deletedWords', () => {
  it('the kit’s toast: one frame, several, photos counted; frames without a photo say nothing', () => {
    expect(deletedWords([photo('a')])).toBe(
      'Frame deleted. Its photo is back in the tray',
    )
    expect(deletedWords([photo('a'), photo('b'), photo('c')])).toBe(
      '3 frames deleted. Their 3 photos are back in the tray',
    )
    expect(deletedWords([photo('a'), makeFrame({ id: 'b' })])).toBe(
      '2 frames deleted. Their photo is back in the tray',
    )
    expect(deletedWords([makeFrame({ id: 'b' })])).toBeNull()
    expect(deletedWords([])).toBeNull()
  })
})

describe('nothing picked or a gesture held: no key acts', () => {
  it('every key with nothing picked', () => {
    expect(lockKey()).toBe(false)
    expect(deleteKey()).toBe(false)
    expect(copyKey()).toBe(false)
    expect(cutKey()).toBe(false)
    expect(duplicateKey()).toBe(false)
    expect(orderKey('front')).toBe(false)
    expect(pasteKey(false)).toBe(false)
    expect(undo()).toBeNull()
  })

  it('while a gesture is held', () => {
    pickFrame('a')
    expect(copyKey()).toBe(true)
    hold({ kind: 'move', snap: null, carried: [] })
    expect(deleteKey()).toBe(false)
    expect(pasteKey(false)).toBe(false)
    expect(framesOf()).toHaveLength(2)
  })
})

describe('Ctrl L', () => {
  it('locks the picked frames, unlocks them when all are locked; one step each', () => {
    choose('s1', ['a', 'b'])
    expect(lockKey()).toBe(true)
    expect(frameOf('a')?.locked).toBe(true)
    expect(frameOf('b')?.locked).toBe(true)
    expect(undo()).not.toBeNull()
    expect(lockKey()).toBe(true)
    expect(frameOf('a')?.locked).not.toBe(true)
  })

  it('a mixed pick locks them all', () => {
    reset([photo('a'), makeFrame({ id: 'b', locked: true })])
    choose('s1', ['a', 'b'])
    lockKey()
    expect(frameOf('a')?.locked).toBe(true)
    expect(frameOf('b')?.locked).toBe(true)
  })
})

describe('Del', () => {
  it('the picked frames go as one step, nothing stays picked, the kit’s toast with Undo brings them back', () => {
    pickFrame('a')
    expect(deleteKey()).toBe(true)
    expect(frameOf('a')).toBeUndefined()
    expect(getView().pickedFrame).toBeNull()
    expect(getFrameSelection()).toBeNull()
    expect(toastTexts()).toEqual([
      'Frame deleted. Its photo is back in the tray',
    ])
    const toast = editorToasts.visible[0]
    const action = toast?.action
    expect(action?.label).toBe('Undo')
    need(action?.onAction)()
    expect(frameOf('a')).toBeDefined()
  })

  it('an empty frame goes without a toast', () => {
    pickFrame('b')
    deleteKey()
    expect(frameOf('b')).toBeUndefined()
    expect(toastTexts()).toEqual([])
    expect(undo()).not.toBeNull()
  })

  it('a locked frame among the picked: nothing goes, the sentence says why', () => {
    reset([photo('a'), makeFrame({ id: 'b', locked: true })])
    choose('s1', ['a', 'b'])
    expect(deleteKey()).toBe(true)
    expect(framesOf()).toHaveLength(2)
    expect(getEditorStatus()).toBe('The locked frame stays where it is')
    expect(toastTexts()).toEqual([])
    expect(undo()).toBeNull()
  })
})

describe('the clipboard', () => {
  it('Ctrl C then Ctrl V: a copy 5 mm down-right, picked, one step', () => {
    pickFrame('a')
    expect(copyKey()).toBe(true)
    expect(frameClipboardMirror()?.frames).toHaveLength(1)
    expect(undo()).toBeNull()
    expect(pasteKey(false)).toBe(true)
    const made = framesOf()[2]
    expect(made?.rect).toMatchObject({ x: 15, y: 15 })
    expect(getView().pickedFrame).toBe(made?.id)
    expect(undo()).not.toBeNull()
  })

  it("Ctrl C says the kit's words, whole for 2.5 s (M340)", () => {
    vi.useFakeTimers()
    try {
      pickFrame('a')
      expect(copyKey()).toBe(true)
      expect(getEditorStatus()).toBe('1 frame copied')
      vi.advanceTimersByTime(2499)
      expect(getEditorStatus()).toBe('1 frame copied')
      vi.advanceTimersByTime(1)
      expect(getEditorStatus()).toBe('')
      choose('s1', ['a', 'b'])
      expect(copyKey()).toBe(true)
      expect(getEditorStatus()).toBe('2 frames copied')
    } finally {
      vi.useRealTimers()
    }
  })

  it('Ctrl C the clipboard refuses (off the pages) says nothing and is not taken', () => {
    pickFrame('a')
    setLeftPanelTab('masters')
    try {
      expect(copyKey()).toBe(false)
      expect(getEditorStatus()).toBe('')
    } finally {
      setLeftPanelTab('pages')
    }
  })

  it('Ctrl Shift V pastes in place', () => {
    pickFrame('a')
    copyKey()
    pasteKey(true)
    expect(framesOf()[2]?.rect).toMatchObject({ x: 10, y: 10 })
  })

  it('Ctrl V with nothing picked pastes on the open spread', () => {
    pickFrame('a')
    copyKey()
    choose('s1', [])
    expect(pasteKey(false)).toBe(true)
    expect(framesOf()).toHaveLength(3)
  })

  it('Ctrl V on another open spread pastes there, not on the copied frame’s', () => {
    pickFrame('a')
    copyKey()
    open('s2')
    expect(pasteKey(false)).toBe(true)
    expect(framesOf()).toHaveLength(2)
    expect(getBookStoreSnapshot().book.spreads[2]?.frames).toHaveLength(1)
  })

  it('Ctrl X: the frame to the clipboard and off the spread, one step', () => {
    pickFrame('a')
    expect(cutKey()).toBe(true)
    expect(frameOf('a')).toBeUndefined()
    expect(getView().pickedFrame).toBeNull()
    expect(frameClipboardMirror()?.frames).toHaveLength(1)
    pasteKey(false)
    expect(framesOf()).toHaveLength(2)
  })

  it('Ctrl X on locked frames only: the sentence, nothing cut', () => {
    reset([makeFrame({ id: 'a', locked: true })])
    pickFrame('a')
    expect(cutKey()).toBe(true)
    expect(frameOf('a')).toBeDefined()
    expect(getEditorStatus()).toBe('This frame is locked. Ctrl L unlocks it')
    expect(frameClipboardMirror()).toBeNull()
  })

  it('Ctrl D: a copy 5 mm down-right, picked, one step', () => {
    pickFrame('a')
    expect(duplicateKey()).toBe(true)
    const made = framesOf()[2]
    expect(made?.rect).toMatchObject({ x: 15, y: 15 })
    expect(getView().pickedFrame).toBe(made?.id)
    expect(undo()).not.toBeNull()
  })
})

describe('the order', () => {
  it('Ctrl ] forward, Shift Ctrl [ to the back: one step each', () => {
    const z = (id: string) => frameOf(id)?.z ?? 0
    pickFrame('a')
    expect(z('a')).toBeLessThan(z('b'))
    expect(orderKey('forward')).toBe(true)
    expect(z('a')).toBeGreaterThan(z('b'))
    expect(undo()).not.toBeNull()
    orderKey('back')
    expect(z('a')).toBeLessThan(z('b'))
  })
})

describe('frameKeys', () => {
  it('the chords of each key, off while a field takes the keys or a layer is up', () => {
    const keys = frameKeys()
    const chords = Object.fromEntries(keys.map((k) => [k.id, k.chords]))
    expect(chords).toEqual({
      'design-lock': [{ key: 'l', mod: true }],
      'design-delete': [{ key: 'delete' }, { key: 'backspace' }],
      'design-copy': [{ key: 'c', mod: true }],
      'design-cut': [{ key: 'x', mod: true }],
      'design-paste': [{ key: 'v', mod: true }],
      'design-paste-in-place': [{ key: 'v', mod: true, shift: true }],
      'design-duplicate': [{ key: 'd', mod: true }],
      'design-order-forward': [
        { code: 'BracketRight', mod: true, shift: false },
      ],
      'design-order-front': [{ code: 'BracketRight', mod: true, shift: true }],
      'design-order-backward': [
        { code: 'BracketLeft', mod: true, shift: false },
      ],
      'design-order-back': [{ code: 'BracketLeft', mod: true, shift: true }],
    })
    for (const k of keys) {
      expect(k.off).toEqual(['typing-off', 'suspended-off', 'layer-off'])
    }
  })

  it('pressed on the window, each runs its command', () => {
    const remove = registerKeymap(frameKeys())
    try {
      pickFrame('a')
      const key = (init: KeyboardEventInit) =>
        window.dispatchEvent(
          new KeyboardEvent('keydown', { cancelable: true, ...init }),
        )
      key({ key: 'l', ctrlKey: true })
      expect(frameOf('a')?.locked).toBe(true)
      key({ key: 'l', ctrlKey: true })
      key({ key: 'c', ctrlKey: true })
      key({ key: 'v', ctrlKey: true })
      expect(framesOf()).toHaveLength(3)
      expect(framesOf()[2]?.rect).toMatchObject({ x: 15, y: 15 })
      pickFrame('a')
      key({ key: 'V', ctrlKey: true, shiftKey: true })
      expect(framesOf()).toHaveLength(4)
      expect(framesOf()[3]?.rect).toMatchObject({ x: 10, y: 10 })
      key({ key: 'd', ctrlKey: true })
      expect(framesOf()).toHaveLength(5)
      key({ key: 'x', ctrlKey: true })
      expect(framesOf()).toHaveLength(4)
      pickFrame('a')
      const place = () =>
        [...framesOf()].sort((p, q) => p.z - q.z).findIndex((f) => f.id === 'a')
      key({ code: 'BracketLeft', key: '{', ctrlKey: true, shiftKey: true })
      expect(place()).toBe(0)
      key({ code: 'BracketRight', key: ']', ctrlKey: true })
      expect(place()).toBe(1)
      key({ code: 'BracketRight', key: '}', ctrlKey: true, shiftKey: true })
      expect(place()).toBe(3)
      key({ code: 'BracketLeft', key: '[', ctrlKey: true })
      expect(place()).toBe(2)
      key({ key: 'Delete' })
      expect(frameOf('a')).toBeUndefined()
      pickFrame('b')
      key({ key: 'Backspace' })
      expect(frameOf('b')).toBeUndefined()
    } finally {
      remove()
    }
  })
})
