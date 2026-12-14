import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { setEditorStatus } from '../../../../editor/editorStatus'
import { say } from '../../state/toasts'
import { open } from '../../state/view'

/** e2e seam of the editor's frame (`e2e/polka-editor-frame.spec.ts`): what later items drive by gesture. */
export interface FrameTestApi {
  /** Opens the book's spread at `index` on the table. */
  open: (index?: number) => void
  /** Today's `editorStatus` sentence. */
  status: (text: string) => void
  /** A toast of the editor. */
  toast: (key: string, text: string) => void
}

export const frameTestApi: FrameTestApi = {
  open(index = 0) {
    const spread = getBookStoreSnapshot().book.spreads[index]
    if (!spread) throw new Error(`no spread ${String(index)}`)
    open(spread.id)
  },
  status: setEditorStatus,
  toast(key, text) {
    say({ key, text })
  },
}

declare global {
  interface Window {
    __polkaFrame?: FrameTestApi
  }
}

// test builds import this module (`EditorScreen.tsx`) and the import sets it
window.__polkaFrame = frameTestApi
