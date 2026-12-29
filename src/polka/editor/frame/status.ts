import { useSyncExternalStore } from 'react'
import {
  getEditorStatusLine,
  isLostPhotosStatus,
  isStatusPillVisible,
  subscribeEditorStatus,
  PHOTO_FOLDER_NOT_REMEMBERED_STATUS,
  PHOTO_LIST_LOST_STATUS,
} from '../../../editor/editorStatus'

/** Today's sentences in the new tree's words (Spec rd-prod-w2 §6, Designer decision): the filmstrip is the tray. */
export function trayWords(sentence: string): string {
  return sentence.replace(/\b([Ff])ilmstrip\b/g, (_, f: string) =>
    f === 'F' ? 'Tray' : 'tray',
  )
}

/** Design's own lines: the turn's `Angle 6°` (Spec rd-prod-w3 §7 P23b, the kit's `angleWords`, minus U+2212); the
 *  Frame tool's `New frame 77 × 68.6 mm` (P23c, the kit's `newFrameLine`, `mmText`'s one decimal). */
function designLine(status: string): boolean {
  return /^(?:Angle −?\d+°|New frame \d+(?:\.\d)? × \d+(?:\.\d)? mm)$/.test(
    status,
  )
}

/** The lock's sentences (P23c, the kit's `lockedWords`; P24b, the kit's guide note `Guide locked`). */
function lockLine(status: string): boolean {
  return /^(?:Guide locked|The locked frame stays where it is|This frame is locked\. Ctrl L unlocks it|These frames are locked\. Ctrl L unlocks them)$/.test(
    status,
  )
}

/** What the table's status line says for today's `editorStatus`: the sentences today's pill shows (a gesture or a
 *  tool in hand, a note), in the tray's words; every other status is an announcement only, so no line (null). */
export function tableStatus(status: string): string | null {
  return isStatusPillVisible(status) ||
    designLine(status) ||
    lockLine(status) ||
    // photos in, the folder not kept: the user adds it again after a reload
    status === PHOTO_FOLDER_NOT_REMEMBERED_STATUS ||
    // a book saved with photos it no longer holds opened with those places empty
    isLostPhotosStatus(status) ||
    // a book whose photo list could not be read opened from book.json; the tray fills again from the folder
    status === PHOTO_LIST_LOST_STATUS
    ? trayWords(status)
    : null
}

/** The sentence in parts, the live values marked (`Vertical guide at <b>62.6 mm</b> on the left page`): a measure
 *  in today's sentences (`62.6 mm`), a frame's size (`77 × 68.6 mm`), an angle (`−15°`) or the lock's key
 *  (`Ctrl L`), the live value the kit's line sets in `<b>`; the copy's count (`<b>2 frames</b> copied`, M340). A signed
 *  value keeps its sign inside `<b>`, whichever minus the sentence carries (U+2212 `−` or ASCII `-`; M343). */
export function statusParts(
  sentence: string,
): { text: string; live: boolean }[] {
  return sentence
    .split(
      /(\d+(?:\.\d)? × \d+(?:\.\d)? mm|Ctrl L|[-−]?\d+(?:\.\d+)? mm|[-−]?\d+°|^\d+ frames?(?= copied$))/,
    )
    .map((text, i) => ({ text, live: i % 2 === 1 }))
    .filter((part) => part.text !== '')
}

/** The status line's sentence, live: `out` while a flashed sentence fades, `id` the line's key. */
export function useTableStatus(): {
  sentence: string
  out: boolean
  id: number
} | null {
  const line = useSyncExternalStore(
    subscribeEditorStatus,
    getEditorStatusLine,
    getEditorStatusLine,
  )
  const sentence = tableStatus(line.text)
  return sentence === null ? null : { sentence, out: line.out, id: line.id }
}
