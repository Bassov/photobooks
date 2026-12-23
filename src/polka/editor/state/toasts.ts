import {
  newestStep,
  subscribeNewestStep,
  undoStepIfNewest,
} from '../../../editor/bookStore'
import { ToastQueue, UNDO_KEY, type ToastContent } from '../../kit'

type ToastMark = NonNullable<ToastContent['mark']>

/** @public A toast of the editor (Spec rd-prod-w2 §4, w6). */
export interface EditorToast {
  /** One cause, one key: the same key again updates its words. */
  key: string
  text: string
  /** The second line. */
  more?: string
  mark?: ToastMark
  /** An action with its own word (`Show`). A toast with an action stays until the action is used, it is taken
   *  away (`take`) or a new toast replaces it. */
  action?: { label: string; onAction: () => void }
  /** A step outside the book's history to take back (a template's Delete): the toast's action is `Undo` (it
   *  stays as an action does). A book step uses `undoStep`. */
  undo?: () => void
  /** The toast tells of the book step just made: its `Undo` takes back that step only. Once the step was undone
   *  (Ctrl+Z, the bar's Undo) or another step came after it, the toast goes. */
  undoStep?: true
}

/** The bar's toast region reads this queue. */
export const editorToasts = new ToastQueue()

/** Ends the watch of the standing toast's book step. */
let unwatch: (() => void) | null = null

function stopWatch(): void {
  unwatch?.()
  unwatch = null
}

/** `Undo` of the newest book step, bound to that step; the toast leaves when the step stops being the newest. */
function stepUndo(): (() => void) | undefined {
  const step = newestStep()
  if (step === null) return undefined
  const off = subscribeNewestStep(() => {
    if (newestStep() === step) return
    stopWatch()
    editorToasts.close(UNDO_KEY)
  })
  unwatch = off
  return () => {
    stopWatch()
    undoStepIfNewest(step)
  }
}

/** @public P10–P42b: shows `toast`; a standing toast with another key leaves first (a new toast replaces the standing one). */
export function say(toast: EditorToast): void {
  const { undo: own, undoStep, action, ...words } = toast
  stopWatch()
  const undo = undoStep === true ? stepUndo() : own
  // an Undo toast has the kit's fixed key: the next one takes its place without motion
  const key = undo ? UNDO_KEY : toast.key
  for (const standing of editorToasts.visible) {
    if (standing.key !== key) editorToasts.close(standing.key)
  }
  const act = undo ? { label: 'Undo', onAction: undo } : action
  editorToasts.add({ ...words, key, ...(act && { action: act }) })
}

/** @public P42b: a toast that stays is taken away by its caller. */
export function take(key: string): void {
  if (key === UNDO_KEY) stopWatch()
  editorToasts.close(key)
}

/** The editor is left: no toast of this book stays. */
export function clearToasts(): void {
  stopWatch()
  for (const standing of editorToasts.visible) editorToasts.close(standing.key)
}
