import { useState, useSyncExternalStore } from 'react'
import {
  getSpreadPaintSnapshot,
  subscribeSpread,
} from '../../../editor/bookStore'
import { takeBackTyping, useTypingDraft } from '../../../editor/typingDraft'
import { CaptionField } from '../../kitBook'
import { say } from '../state/toasts'
import { pickBoxes } from './arrange'
import { captionPhoto, photoCaption } from './photoActions'

/** The kit's words when the field does not fit under the photo (`BookDemo.tsx` `NO_ROOM`). */
const NO_ROOM = 'No room for a caption in this layout. Try Shuffle.'
const NO_ROOM_KEY = 'caption-no-room'

/**
 * `Caption` on (Spec rd-prod-w2 §9 P12): the kit's `CaptionField` under the picked photo, in the paper's box. Enter
 * or a click elsewhere keeps the text (`setFrameCaption`, one step `Edit caption`), Esc keeps the old one. Typed
 * text reaches the book a moment after the last key too, and when the page or tab is left (`useTypingDraft`).
 */
export function CaptionHost({
  spreadId,
  frameId,
  onClose,
}: {
  spreadId: string
  frameId: string
  onClose: () => void
}) {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const typed = useTypingDraft()
  // one typing, one step: the writes while typing and the kept text share the field's key
  const [key] = useState(() => `caption:${crypto.randomUUID()}`)
  const box =
    snapshot === undefined
      ? undefined
      : pickBoxes(
          snapshot.resolved.items,
          snapshot.resolved.spreadWidthMm,
          snapshot.resolved.spreadHeightMm,
        ).find((b) => b.frameId === frameId)
  if (box === undefined) return null
  const target = { spreadId, frameId }
  const write = (text: string) => {
    if (text.trim() !== photoCaption(target)) captionPhoto(target, text, key)
  }
  return (
    <CaptionField
      frame={box}
      value={photoCaption(target)}
      onDraft={(text) => {
        typed.type(() => {
          write(text)
        })
      }}
      onDone={(text) => {
        if (text === null) takeBackTyping(typed, key)
        else {
          typed.drop()
          write(text)
        }
        onClose()
      }}
      onNoRoom={() => {
        say({ key: NO_ROOM_KEY, text: NO_ROOM })
        onClose()
      }}
    />
  )
}
