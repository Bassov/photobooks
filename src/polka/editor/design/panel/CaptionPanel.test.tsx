import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { open, pickFrame, resetView } from '../../state/view'
import { CaptionPanel } from './CaptionPanel'
import { Caption } from './slots/Caption'

// Spec rd-prod-w3 §9 P25b: a photo frame's caption by `setFrameCaption`, one undo step per stay in the field; an
// empty frame has no Caption section (kit "Empty frame").

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'photo', assetId: 'a' }),
            makeFrame({ id: 'empty', z: 1 }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
    pickFrame('photo')
  })
})

afterEach(() => {
  cleanup()
  act(() => {
    resetView()
  })
})

const caption = () =>
  getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === 'photo')
    ?.caption
const box = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Caption' })

function type(value: string) {
  fireEvent.change(box(), { target: { value } })
}

describe('Caption slot', () => {
  it('draws the field with its hint on a photo frame', () => {
    render(<Caption />)
    expect(screen.getByRole('heading', { name: 'Caption' })).toBeTruthy()
    expect(box().placeholder).toBe('Add a caption under the photo')
    expect(box().value).toBe('')
  })

  it('draws nothing on an empty frame or with nothing picked', () => {
    act(() => {
      pickFrame('empty')
    })
    expect(render(<Caption />).container.innerHTML).toBe('')
    cleanup()
    act(() => {
      pickFrame(null)
    })
    expect(render(<Caption />).container.innerHTML).toBe('')
  })

  it('writes as typed; one stay is one step, trimmed on leaving', () => {
    render(<Caption />)
    act(() => {
      box().focus()
    })
    type('Sea')
    type('Sea by ')
    expect(caption()).toBe('Sea by ')
    act(() => {
      box().blur()
    })
    expect(caption()).toBe('Sea by')
    expect(getHistorySnapshot().undoLabel).toBe('Edit caption')
    act(() => {
      undoBook()
    })
    expect(caption()).toBeUndefined()
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it('makes a second stay its own step', () => {
    render(<Caption />)
    act(() => {
      box().focus()
    })
    type('One')
    act(() => {
      box().blur()
    })
    act(() => {
      box().focus()
    })
    type('One two')
    act(() => {
      box().blur()
    })
    act(() => {
      undoBook()
    })
    expect(caption()).toBe('One')
  })

  it('takes the op key of its own outside a stay', () => {
    render(<Caption />)
    type('Hi')
    expect(caption()).toBe('Hi')
    expect(getHistorySnapshot().undoLabel).toBe('Edit caption')
  })

  it('keeps the caption when another frame changes or it draws again', () => {
    seedCaption('Sea')
    const { rerender } = render(<Caption />)
    rerender(<Caption />)
    act(() => {
      dispatchBookOp({
        type: 'setFrameLocked',
        spreadId: 's1',
        frameId: 'empty',
        locked: true,
      })
    })
    expect(box().value).toBe('Sea')
  })

  it('draws the same frame again as it was', () => {
    seedCaption('Sea')
    const photo = photoFrame()
    const { rerender } = render(<CaptionPanel spreadId="s1" frame={photo} />)
    rerender(<CaptionPanel spreadId="s1" frame={photo} />)
    expect(box().value).toBe('Sea')
  })
})

function photoFrame() {
  const photo = getBookStoreSnapshot().book.spreads[0]?.frames[0]
  if (photo === undefined) throw new Error('no photo')
  return photo
}

/** A caption set on the book before the field is drawn. */
function seedCaption(caption: string) {
  act(() => {
    dispatchBookOp({
      type: 'setFrameCaption',
      spreadId: 's1',
      frameId: 'photo',
      caption,
    })
  })
}
