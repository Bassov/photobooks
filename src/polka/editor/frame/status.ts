import { useSyncExternalStore } from 'react'
import {
  getEditorStatus,
  isStatusPillVisible,
  subscribeEditorStatus,
} from '../../../editor/editorStatus'

/** Today's sentences in the new tree's words (Spec rd-prod-w2 §6, Designer decision): the filmstrip is the tray. */
export function trayWords(sentence: string): string {
  return sentence.replace(/\b([Ff])ilmstrip\b/g, (_, f: string) =>
    f === 'F' ? 'Tray' : 'tray',
  )
}

/** What the table's status line says for today's `editorStatus`: the sentences today's pill shows (a gesture or a
 *  tool in hand, a note), in the tray's words; every other status is an announcement only, so no line (null). */
export function tableStatus(status: string): string | null {
  return isStatusPillVisible(status) ? trayWords(status) : null
}

/** A measure in today's sentences (`62.6 mm`): the live value the kit's line sets in `<b>`. */
const LIVE_VALUE = /(-?\d+(?:\.\d+)? mm)/

/** The sentence in parts, the live values marked (`Vertical guide at <b>62.6 mm</b> on the left page`). */
export function statusParts(
  sentence: string,
): { text: string; live: boolean }[] {
  return sentence
    .split(LIVE_VALUE)
    .map((text, i) => ({ text, live: i % 2 === 1 }))
    .filter((part) => part.text !== '')
}

/** The status line's sentence, live. */
export function useTableStatus(): string | null {
  return tableStatus(
    useSyncExternalStore(
      subscribeEditorStatus,
      getEditorStatus,
      getEditorStatus,
    ),
  )
}
