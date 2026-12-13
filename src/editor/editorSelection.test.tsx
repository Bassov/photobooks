import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
} from './frameSelection'

const FRAMES = { spreadId: 's1', frameIds: ['f1', 'f2'] }

/** Each kind picked through its public setter, as the editor does. */
const pick: Record<EditorSelectionKind, () => void> = {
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
}

const KINDS = Object.keys(pick) as EditorSelectionKind[]

/** What each view reports, keyed by kind: exactly one may be set. */
function views(): Record<EditorSelectionKind, boolean> {
  const frames = getFrameSelection() !== null
  const cover = isCoverSelected()
  const endpaper = getSelectedEndpaper() !== null
  const book = isBookSettingsSelected()
  return {
    none: !frames && !cover && !endpaper && !book,
    frames,
    cover,
    endpaper,
    book,
  }
}

describe('editorSelection', () => {
  afterEach(() => {
    setEditorSelection({ kind: 'none' })
  })

  it.each(KINDS.flatMap((first) => KINDS.map((last) => [first, last])))(
    '%s then %s leaves exactly the last kind',
    (first, last) => {
      pick[first]()
      pick[last]()
      expect(getEditorSelection().kind).toBe(last)
      const shown = views()
      expect(KINDS.filter((kind) => shown[kind])).toEqual([last])
    },
  )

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
