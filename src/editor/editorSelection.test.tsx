import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBookWithAsset } from '../core/testing/fixtures'
import { resetBookStore } from './bookStore'
import {
  enterCropMode,
  exitCropMode,
  getCropTarget,
  subscribeCropMode,
} from './cropMode'
import {
  isCoverSelected,
  setCoverSelected,
  subscribeCoverSelection,
} from './coverSelection'
import {
  clearEditorSelection,
  cropOf,
  getEditorSelection,
  setEditorSelection,
  setMastersContext,
  subscribeEditorSlice,
  useEditorSelection,
  type EditorSelection,
  type EditorSelectionKind,
} from './editorSelection'
import {
  getSelectedEndpaper,
  setEndpaperSelected,
  subscribeEndpaperSelection,
} from './endpaperSelection'
import {
  getFrameSelection,
  getFrameSource,
  setFrameSelection,
  setFrameSource,
  subscribeFrameSelection,
  toggleFrameSelection,
} from './frameSelection'
import {
  getLeftPanelTab,
  getPickedParentId,
  resetLeftPanelTabForTests,
  setLeftPanelTab,
  setPickedParentId,
  subscribeLeftPanelTab,
} from './leftPanelTabStore'

/** Book settings as a kind of the union (its old view went with the old inspector). */
const bookOf = (selection: EditorSelection): boolean =>
  selection.kind === 'book'
const isBookSettingsSelected = (): boolean => bookOf(getEditorSelection())
const subscribeBookSettingsSelection = (listener: () => void): (() => void) =>
  subscribeEditorSlice(bookOf, listener)
function setBookSettingsSelected(next: boolean): void {
  if (next) setEditorSelection({ kind: 'book' })
  else clearEditorSelection(['book'])
}

const FRAMES = { spreadId: 's1', frameIds: ['f1', 'f2'] }
/** The filled frame of `makeBookWithAsset`. */
const CROP = { spreadId: 'spread-1', frameId: 'frame-1' }

/**
 * What can be picked: every union kind, crop mode on no selection and the
 * Masters tab (a context `none`, `frames` and `book` carry).
 */
type Pick = EditorSelectionKind | 'crop' | 'masters'

/** Picks that stay in the Masters context when made after it. */
const IN_MASTERS: readonly Pick[] = ['frames', 'book', 'crop']

/** Each pick through its public setter, as the editor does. */
const pick: Record<Pick, () => void> = {
  none: () => {
    setEditorSelection({ kind: 'none' })
  },
  frames: () => {
    setFrameSelection(FRAMES)
  },
  cover: () => {
    setCoverSelected(true)
  },
  endpaper: () => {
    setEndpaperSelected('back')
  },
  book: () => {
    setBookSettingsSelected(true)
  },
  crop: () => {
    enterCropMode(CROP.spreadId, CROP.frameId)
  },
  masters: () => {
    setLeftPanelTab('masters')
  },
}

const KINDS = Object.keys(pick) as Pick[]

/** What each view reports, keyed by pick: exactly one may be set. */
function views(): Record<Pick, boolean> {
  const frames = getFrameSelection() !== null
  const cover = isCoverSelected()
  const endpaper = getSelectedEndpaper() !== null
  const book = isBookSettingsSelected()
  const crop = getCropTarget() !== null
  const masters = getLeftPanelTab() === 'masters'
  // Nothing selected in Masters reads as the Masters pick alone.
  return {
    none: !frames && !cover && !endpaper && !book && !crop && !masters,
    frames,
    cover,
    endpaper,
    book,
    crop,
    masters,
  }
}

describe('editorSelection', () => {
  beforeEach(() => {
    resetBookStore({
      book: makeBookWithAsset('a'),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })

  afterEach(() => {
    resetLeftPanelTabForTests()
    setEditorSelection({ kind: 'none' })
    resetBookStore()
  })

  it.each(KINDS.flatMap((first) => KINDS.map((last) => [first, last])))(
    '%s then %s leaves exactly the last pick',
    (first, last) => {
      pick[first]()
      pick[last]()
      expect(getEditorSelection().kind).toBe(
        last === 'crop' || last === 'masters' ? 'none' : last,
      )
      const shown = views()
      // A pick made in Masters keeps the tab (clearing leaves Masters
      // alone); cover / endpaper leave it.
      const expected: Pick[] =
        first !== 'masters'
          ? [last]
          : last === 'none'
            ? ['masters']
            : IN_MASTERS.includes(last)
              ? [last, 'masters']
              : [last]
      expect(KINDS.filter((kind) => shown[kind])).toEqual(expected)
    },
  )

  it('a tab switch drops the selection and crop mode', () => {
    setCoverSelected(true)
    setLeftPanelTab('masters')
    expect(getEditorSelection()).toEqual({
      kind: 'none',
      masters: { parentId: null },
    })
    pick.crop()
    setFrameSource(CROP)
    expect(getLeftPanelTab()).toBe('masters')
    setLeftPanelTab('pages')
    expect(getEditorSelection()).toEqual({ kind: 'none' })
    expect(getCropTarget()).toBeNull()
  })

  it('a parent pick drops the selection; re-picking keeps the tab quiet', () => {
    const tab = vi.fn()
    const stop = subscribeLeftPanelTab(tab)
    setLeftPanelTab('masters')
    setPickedParentId('p1')
    expect(tab).toHaveBeenCalledTimes(2)
    setFrameSource({ spreadId: 'p1', frameId: 'f1' })
    setBookSettingsSelected(true)
    expect(getLeftPanelTab()).toBe('masters')
    setPickedParentId('p1')
    expect(getEditorSelection()).toEqual({
      kind: 'none',
      masters: { parentId: 'p1' },
    })
    setPickedParentId('p1')
    expect(tab).toHaveBeenCalledTimes(2)
    pick.crop()
    setPickedParentId('p2')
    expect(getCropTarget()).toBeNull()
    expect(getPickedParentId()).toBe('p2')
    expect(tab).toHaveBeenCalledTimes(3)
    stop()
  })

  it('remembers the parent across a Pages visit', () => {
    setPickedParentId('p1')
    expect(getLeftPanelTab()).toBe('pages')
    setLeftPanelTab('masters')
    expect(getPickedParentId()).toBe('p1')
    setPickedParentId('p2')
    setLeftPanelTab('pages')
    setLeftPanelTab('pages')
    expect(getPickedParentId()).toBe('p2')
    setLeftPanelTab('masters')
    setLeftPanelTab('masters')
    expect(getEditorSelection()).toEqual({
      kind: 'none',
      masters: { parentId: 'p2' },
    })
  })

  it('crop mode keeps the Masters context on and off', () => {
    setLeftPanelTab('masters')
    setFrameSource(CROP)
    pick.crop()
    exitCropMode()
    expect(getEditorSelection()).toEqual({
      kind: 'frames',
      frames: { spreadId: CROP.spreadId, frameIds: [CROP.frameId] },
      masters: { parentId: null },
    })
    setFrameSource({ spreadId: 's2', frameId: 'f9' })
    pick.crop()
    exitCropMode()
    expect(getEditorSelection()).toEqual({
      kind: 'none',
      masters: { parentId: null },
    })
  })

  it('stores a cover or endpaper picked in Masters without the context', () => {
    setLeftPanelTab('masters')
    expect(getEditorSelection()).toStrictEqual({
      kind: 'none',
      masters: { parentId: null },
    })
    setCoverSelected(true)
    expect(getEditorSelection()).toStrictEqual({ kind: 'cover' })
    setLeftPanelTab('masters')
    setEndpaperSelected('back')
    expect(getEditorSelection()).toStrictEqual({
      kind: 'endpaper',
      side: 'back',
    })
    setCoverSelected(false)
    expect(getEditorSelection()).toStrictEqual({ kind: 'none' })
    setBookSettingsSelected(true)
    expect(getEditorSelection()).toStrictEqual({ kind: 'book' })
  })

  it('keeps a Masters context the next selection brings', () => {
    setLeftPanelTab('masters')
    setPickedParentId('p1')
    setEditorSelection({ kind: 'book', masters: { parentId: 'p2' } })
    expect(getPickedParentId()).toBe('p2')
  })

  it('keeps a crop the next frame selection brings', () => {
    setFrameSource(CROP)
    pick.crop()
    const own = { ...CROP, assetId: 'other' }
    setEditorSelection({
      kind: 'frames',
      frames: { spreadId: CROP.spreadId, frameIds: [CROP.frameId] },
      crop: own,
    })
    expect(cropOf(getEditorSelection())).toBe(own)
  })

  it('leaving Masters while on Pages keeps the selection', () => {
    setCoverSelected(true)
    setMastersContext(null)
    expect(isCoverSelected()).toBe(true)
  })

  it('re-picking the shown parent drops a crop but not the selection object', () => {
    setLeftPanelTab('masters')
    const whole = vi.fn()
    const stop = subscribeEditorSlice((selection) => selection, whole)
    setMastersContext({ parentId: null })
    expect(whole).not.toHaveBeenCalled()
    pick.crop()
    setMastersContext({ parentId: null })
    expect(getCropTarget()).toBeNull()
    setFrameSelection(FRAMES)
    setMastersContext({ parentId: null })
    expect(getFrameSelection()).toBeNull()
    stop()
  })

  it('keeps crop mode only on its own frame selected alone', () => {
    setFrameSource(CROP)
    pick.crop()
    expect(getFrameSource()).toEqual(CROP)
    expect(getCropTarget()).toMatchObject(CROP)
    // Selecting the crop frame again keeps the crop; Done keeps the frame.
    setFrameSource(null)
    expect(getCropTarget()).toMatchObject(CROP)
    setFrameSource(CROP)
    expect(getCropTarget()).toMatchObject(CROP)
    exitCropMode()
    expect(getCropTarget()).toBeNull()
    expect(getFrameSource()).toEqual(CROP)
    // A second frame joining the crop frame ends crop mode.
    pick.crop()
    toggleFrameSelection({ spreadId: CROP.spreadId, frameId: 'frame-2' })
    expect(getCropTarget()).toBeNull()
  })

  it('notifies crop listeners only when the crop changes', () => {
    const heard = vi.fn()
    const stop = subscribeCropMode(heard)
    pick.crop()
    pick.crop()
    setFrameSource(CROP)
    expect(heard).toHaveBeenCalledTimes(1)
    exitCropMode()
    exitCropMode()
    expect(heard).toHaveBeenCalledTimes(2)
    stop()
  })

  it('carries the frames and the endpaper side in the union', () => {
    setFrameSelection(FRAMES)
    expect(getEditorSelection()).toEqual({ kind: 'frames', frames: FRAMES })
    expect(getFrameSource()).toBeNull()
    setFrameSource({ spreadId: 's2', frameId: 'f9' })
    expect(getFrameSource()).toEqual({ spreadId: 's2', frameId: 'f9' })
    expect(getFrameSource()).toBe(getFrameSource())
    setEndpaperSelected('front')
    expect(getSelectedEndpaper()).toBe('front')
    expect(getFrameSource()).toBeNull()
  })

  it('clearing one kind leaves another kind alone', () => {
    setBookSettingsSelected(true)
    setFrameSource(null)
    setEndpaperSelected(null)
    expect(isBookSettingsSelected()).toBe(true)
    setFrameSource({ spreadId: 's1', frameId: 'f1' })
    setBookSettingsSelected(false)
    setCoverSelected(false)
    expect(getFrameSource()).toEqual({ spreadId: 's1', frameId: 'f1' })
    setEndpaperSelected('back')
    setCoverSelected(false)
    expect(getEditorSelection().kind).toBe('none')
  })

  it('notifies each view only when its own slice changes', () => {
    const heard = { cover: vi.fn(), endpaper: vi.fn(), book: vi.fn() }
    const frames = vi.fn()
    const stops = [
      subscribeCoverSelection(heard.cover),
      subscribeEndpaperSelection(heard.endpaper),
      subscribeBookSettingsSelection(heard.book),
      subscribeFrameSelection(frames),
    ]
    setEndpaperSelected('front')
    setEndpaperSelected('front')
    setEndpaperSelected('back')
    expect(heard.endpaper).toHaveBeenCalledTimes(2)
    expect(heard.cover).not.toHaveBeenCalled()
    expect(heard.book).not.toHaveBeenCalled()
    expect(frames).not.toHaveBeenCalled()
    setBookSettingsSelected(true)
    expect(heard.endpaper).toHaveBeenCalledTimes(3)
    expect(heard.book).toHaveBeenCalledTimes(1)
    expect(heard.cover).not.toHaveBeenCalled()
    for (const stop of stops) {
      stop()
    }
  })

  it('useEditorSelection re-renders only when its slice changes', () => {
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useEditorSelection((selection) => selection.kind === 'cover')
    })
    expect(result.current).toBe(false)
    act(() => {
      setFrameSelection(FRAMES)
      setBookSettingsSelected(true)
    })
    expect(renders).toBe(1)
    act(() => {
      setCoverSelected(true)
    })
    expect(result.current).toBe(true)
    expect(renders).toBe(2)
  })
})
