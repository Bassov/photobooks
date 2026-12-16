import { useSyncExternalStore } from 'react'
import type { Book, Frame, Spread } from '../../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import {
  getFrameSelection,
  subscribeFrameSelection,
  type FrameSelection,
} from '../../../../editor/frameSelection'
import { useView } from '../../state/view'
import { pickedFrame, pickedFrames } from './frameValues'

/** The book, the open spread's id, the view's pick and the selection, as the panel's slots read them. */
function usePicks(): {
  book: Book
  spreadId: string | null
  picked: string | null
  selection: FrameSelection | null
} {
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
  )
  const selection = useSyncExternalStore(
    subscribeFrameSelection,
    getFrameSelection,
  )
  const view = useView()
  return {
    book,
    spreadId: view.spreadId,
    picked: view.pickedFrame,
    selection,
  }
}

/** The one picked frame on the open spread (as `panelOf`), with its book and spread; null without one. */
export function usePickedFrame(): {
  book: Book
  spread: Spread
  frame: Frame
} | null {
  const { book, spreadId, picked, selection } = usePicks()
  const found =
    spreadId === null ? null : pickedFrame(book, spreadId, picked, selection)
  return found === null ? null : { book, ...found }
}

/** The several frames picked on the open spread, with the book and spread; null under two. */
export function usePickedFrames(): {
  book: Book
  spread: Spread
  frames: Frame[]
} | null {
  const { book, spreadId, selection } = usePicks()
  const found =
    spreadId === null ? null : pickedFrames(book, spreadId, selection)
  return found === null ? null : { book, ...found }
}
