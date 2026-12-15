import { useSyncExternalStore } from 'react'
import {
  getSpreadPaintSnapshot,
  subscribeSpread,
} from '../../../editor/bookStore'
import { CaptionField } from '../../kitBook'
import { say } from '../state/toasts'
import { pickBoxes } from './arrange'
import { captionPhoto, photoCaption } from './photoActions'

/** The kit's words when the field does not fit under the photo (`BookDemo.tsx` `NO_ROOM`). */
const NO_ROOM = 'No room for a caption in this layout. Try Shuffle.'
const NO_ROOM_KEY = 'caption-no-room'

/**
 * `Caption` on (Spec rd-prod-w2 §9 P12): the kit's `CaptionField` under the picked photo, in the paper's box. Enter
 * or a click elsewhere keeps the text (`setFrameCaption`, one step `Edit caption`), Esc keeps the old one.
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
  const value = photoCaption(target)
  return (
    <CaptionField
      frame={box}
      value={value}
      onDone={(text) => {
        if (text !== null && text.trim() !== value) captionPhoto(target, text)
        onClose()
      }}
      onNoRoom={() => {
        say({ key: NO_ROOM_KEY, text: NO_ROOM })
        onClose()
      }}
    />
  )
}
