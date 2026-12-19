import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
import { resetFrameClipboard } from '../../../../editor/frameClipboard'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { cancelReplace, getReplace } from '../../state/replace'
import { clearToasts, editorToasts } from '../../state/toasts'
import { open, resetView } from '../../state/view'
import { choose } from '../select/usePress'
import { cropIn, getCrop } from '../state/crop'
import { getTyping, stopTyping } from '../state/typing'
import { runCommand } from './commands'

const frames = [
  makeFrame({
    id: 'a',
    assetId: 'asset-a',
    rect: { x: 10, y: 10, width: 50, height: 50 },
    z: 1,
  }),
  makeFrame({ id: 'b', rect: { x: 100, y: 10, width: 50, height: 50 }, z: 2 }),
  makeFrame({
    id: 'c',
    assetId: 'asset-c',
    fit: 'fit',
    locked: true,
    rect: { x: 200, y: 10, width: 50, height: 50 },
    z: 3,
  }),
  makeFrame({
    id: 't',
    kind: 'text',
    rect: { x: 300, y: 10, width: 60, height: 14 },
    z: 4,
  }),
]

const framesOf = () => getBookStoreSnapshot().book.spreads[1]?.frames ?? []
const frameOf = (id: string) => framesOf().find((f) => f.id === id)
const undo = () => getHistorySnapshot().undoLabel

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: {
        'asset-a': { widthPx: 3000, heightPx: 2000 },
        'asset-c': { widthPx: 3000, heightPx: 2000 },
      },
      gallery: ['asset-a', 'asset-c'],
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
})

afterEach(() => {
  cancelReplace()
  cropIn(null)
  stopTyping()
  clearToasts()
  setEditorStatus('')
  resetFrameClipboard()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

describe('the rows of one frame', () => {
  it('Fit photo to frame fits a filling photo, Fill frame fills a fitted one; one step each', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'fit')).toBe(true)
    expect(frameOf('a')?.fit).toBe('fit')
    expect(undo()).not.toBeNull()
    expect(runCommand('s1', 'fit')).toBe(true)
    expect(frameOf('a')?.fit ?? 'fill').toBe('fill')
  })

  it('Remove photo empties the frame', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'remove')).toBe(true)
    expect(frameOf('a')?.assetId).toBeUndefined()
  })

  it('Replace photo… and Place photo… wait for a photo in that frame', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'replace')).toBe(true)
    expect(getReplace().on).toEqual({ spreadId: 's1', frameId: 'a' })
    cancelReplace()
    choose('s1', ['b'])
    expect(runCommand('s1', 'place')).toBe(true)
    expect(getReplace().on).toEqual({ spreadId: 's1', frameId: 'b' })
  })

  it('Crop opens crop on the frame', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'crop')).toBe(true)
    expect(getCrop()).toBe('a')
  })

  it('Edit text puts the caret at the end of the text frame', () => {
    choose('s1', ['t'])
    expect(runCommand('s1', 'edit')).toBe(true)
    expect(getTyping()?.frameId).toBe('t')
  })

  it('a locked frame takes and gives no photo: the sentence, nothing changes', () => {
    choose('s1', ['c'])
    const before = getBookStoreSnapshot().book
    for (const command of ['remove', 'fit', 'replace', 'crop'] as const) {
      expect(runCommand('s1', command)).toBe(true)
    }
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(getReplace().on).toBeNull()
    expect(getCrop()).toBeNull()
    expect(getEditorStatus()).toBe('This frame is locked. Ctrl L unlocks it')
  })

  it('does nothing with no frame or several picked, or on a spread the book lacks', () => {
    expect(runCommand('s1', 'fit')).toBe(false)
    choose('gone', ['a'])
    expect(runCommand('gone', 'fit')).toBe(false)
    choose('s1', ['a', 'b'])
    expect(runCommand('s1', 'remove')).toBe(false)
    expect(frameOf('a')?.assetId).toBe('asset-a')
  })
})

describe('the rows that act as their keys', () => {
  it('Copy, then Paste: a copy 5 mm down-right, picked', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'copy')).toBe(true)
    expect(getEditorStatus()).toBe('1 frame copied')
    expect(runCommand('s1', 'paste')).toBe(true)
    const copy = framesOf().at(-1)
    expect(copy?.rect).toMatchObject({ x: 15, y: 15 })
  })

  it('Cut takes the frame off; Duplicate copies it', () => {
    choose('s1', ['b'])
    expect(runCommand('s1', 'duplicate')).toBe(true)
    expect(framesOf()).toHaveLength(5)
    choose('s1', ['b'])
    expect(runCommand('s1', 'cut')).toBe(true)
    expect(frameOf('b')).toBeUndefined()
  })

  it('the order rows move the frame in the stack', () => {
    const z = () => frameOf('a')?.z ?? 0
    choose('s1', ['a'])
    expect(runCommand('s1', 'front')).toBe(true)
    expect(z()).toBe(4)
    expect(runCommand('s1', 'backward')).toBe(true)
    expect(z()).toBe(3)
    expect(runCommand('s1', 'back')).toBe(true)
    expect(z()).toBe(1)
    expect(runCommand('s1', 'forward')).toBe(true)
    expect(z()).toBe(2)
  })

  it('Lock, then Unlock', () => {
    choose('s1', ['a'])
    expect(runCommand('s1', 'lock')).toBe(true)
    expect(frameOf('a')?.locked).toBe(true)
    expect(runCommand('s1', 'lock')).toBe(true)
    expect(frameOf('a')?.locked ?? false).toBe(false)
  })

  it('Delete takes the frames off with the toast', () => {
    choose('s1', ['a', 'b'])
    expect(runCommand('s1', 'delete')).toBe(true)
    expect(framesOf().map((f) => f.id)).toEqual(['c', 't'])
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      '2 frames deleted. Their photo is back in the tray',
    ])
  })
})
