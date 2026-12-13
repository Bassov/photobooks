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
  isBookSettingsSelected,
  setBookSettingsSelected,
  subscribeBookSettingsSelection,
} from './bookSettingsSelection'
import {
  isCoverSelected,
  setCoverSelected,
  subscribeCoverSelection,
} from './coverSelection'
import {
  getEditorSelection,
  setEditorSelection,
  useEditorSelection,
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

const FRAMES = { spreadId: 's1', frameIds: ['f1', 'f2'] }
/** The filled frame of `makeBookWithAsset`. */
const CROP = { spreadId: 'spread-1', frameId: 'frame-1' }

/** What can be picked: every union kind plus crop mode on no selection. */
type Pick = EditorSelectionKind | 'crop'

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
}

const KINDS = Object.keys(pick) as Pick[]

/** What each view reports, keyed by pick: exactly one may be set. */
function views(): Record<Pick, boolean> {
  const frames = getFrameSelection() !== null
  const cover = isCoverSelected()
  const endpaper = getSelectedEndpaper() !== null
  const book = isBookSettingsSelected()
  const crop = getCropTarget() !== null
  return {
    none: !frames && !cover && !endpaper && !book && !crop,
    frames,
    cover,
    endpaper,
    book,
    crop,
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
    setEditorSelection({ kind: 'none' })
    resetBookStore()
  })

  it.each(KINDS.flatMap((first) => KINDS.map((last) => [first, last])))(
    '%s then %s leaves exactly the last pick',
    (first, last) => {
      pick[first]()
      pick[last]()
      expect(getEditorSelection().kind).toBe(last === 'crop' ? 'none' : last)
      const shown = views()
      expect(KINDS.filter((kind) => shown[kind])).toEqual([last])
    },
  )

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
