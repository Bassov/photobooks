import type { Frame } from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
} from '../../../../editor/bookStore'
import type { FrameMenuCommand } from '../../../kitDesign'
import { sayLocked } from '../move/useMove'
import { placePhoto } from '../photo/usePlace'
import {
  copyKey,
  cutKey,
  deleteKey,
  duplicateKey,
  lockKey,
  orderKey,
  pasteKey,
} from '../select/keys'
import { currentPicks } from '../select/usePress'
import { cropIn } from '../state/crop'
import { startTyping } from '../text/useTextTool'

/** A row that acts on the picked frames as its key does (P23c's keys: one behaviour for a row and its key); null for
 *  a row of one frame's own group. */
function asKey(command: FrameMenuCommand): boolean | null {
  switch (command) {
    case 'cut':
      return cutKey()
    case 'copy':
      return copyKey()
    case 'paste':
      return pasteKey(false)
    case 'duplicate':
      return duplicateKey()
    case 'front':
    case 'forward':
    case 'backward':
    case 'back':
      return orderKey(command)
    case 'lock':
      return lockKey()
    case 'delete':
      return deleteKey()
    default:
      return null
  }
}

/** The one picked frame of the spread, else undefined. */
function onePicked(spreadId: string): Frame | undefined {
  const picks = currentPicks(spreadId)
  if (picks.length !== 1) return undefined
  return getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === picks[0])
}

/** A row of the one frame's own group: its photo, its words. A locked frame takes and gives no photo: the kit's
 *  sentence, nothing changes. */
function frameCommand(
  spreadId: string,
  frame: Frame,
  command: FrameMenuCommand,
): boolean {
  const frameId = frame.id
  if (command === 'edit')
    return startTyping(spreadId, frameId, Number.MAX_SAFE_INTEGER)
  if (sayLocked(spreadId, [frameId])) return true
  switch (command) {
    case 'place':
    case 'replace':
      placePhoto(spreadId, frameId)
      return true
    case 'remove':
      dispatchBookOp({ type: 'unplace', spreadId, frameId })
      return true
    case 'fit':
      dispatchBookOp({
        type: 'setFit',
        spreadId,
        frameId,
        fit: frame.fit === 'fit' ? 'fill' : 'fit',
      })
      return true
    default:
      cropIn(frameId)
      return true
  }
}

/**
 * What a row of the frame menu does on the picked frames of `spreadId` (Spec rd-prod-w3 §9 P26); false when it did
 * nothing (no frame picked for a row of one frame).
 */
export function runCommand(
  spreadId: string,
  command: FrameMenuCommand,
): boolean {
  const done = asKey(command)
  if (done !== null) return done
  const frame = onePicked(spreadId)
  return frame === undefined ? false : frameCommand(spreadId, frame, command)
}
