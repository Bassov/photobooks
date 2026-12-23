import { editorKeysOff } from '../../../../editor/editorKeysGate'
import {
  getEditorTool,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  getFrameSelection,
  getFrameSource,
} from '../../../../editor/frameSelection'
import { getTyping } from '../../design/state/typing'
import { closeMaster, getMasterEdit } from '../state/edit'

/** What Esc ends before it leaves the master: a field, a menu or a dialog keep it. */
const KEEPS_ESC =
  'input, textarea, [contenteditable="true"], [role="menu"], [role="listbox"], [role="dialog"]'

/** `Done`, Esc, Arrange: back where the master was opened from; the whole book's opener takes the focus again. */
export function leaveMaster(): void {
  const opener = getMasterEdit()?.opener ?? null
  closeMaster()
  if (opener === null) return
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(opener)?.focus()
  })
}

/** Esc on the master (Spec rd-prod-w4 §7 P32a): typing ends first and a selection is let go (Design's own keys);
 *  with neither it leaves. Read in the capture phase, before Design's keys change what is held. */
export function onMasterEsc(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.defaultPrevented || editorKeysOff()) return
  if (e.target instanceof Element && e.target.closest(KEEPS_ESC) !== null) {
    return
  }
  const picked = (getFrameSelection()?.frameIds.length ?? 0) > 0
  if (getTyping() !== null || picked || getFrameSource() !== null) return
  leaveMaster()
}

/** The Frame tool picks nothing on a master: a master holds what repeats, photo frames come from layouts. */
export function keepFrameOff(): void {
  if (getEditorTool() === 'frame') setEditorTool('select')
}
