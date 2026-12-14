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
  /** The step to take back: the toast's action is `Undo` (it stays as an action does). */
  undo?: () => void
}

/** The bar's toast region reads this queue. */
export const editorToasts = new ToastQueue()

/** @public P10–P42b: shows `toast`; a standing toast with another key leaves first (a new toast replaces the standing one). */
export function say(toast: EditorToast): void {
  const { undo, action, ...words } = toast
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
  editorToasts.close(key)
}

/** The editor is left: no toast of this book stays. */
export function clearToasts(): void {
  for (const standing of editorToasts.visible) editorToasts.close(standing.key)
}
