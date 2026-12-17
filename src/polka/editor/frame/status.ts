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
  return isStatusPillVisible(status) || ANGLE.test(status)
    ? trayWords(status)
    : null
}

/** Design's turn (Spec rd-prod-w3 §7 P23b): `Angle 6°`, the kit's `angleWords` (minus U+2212). */
const ANGLE = /^Angle −?\d+°$/

/** A measure in today's sentences (`62.6 mm`) or an angle (`−15°`): the live value the kit's line sets in `<b>`. */
const LIVE_VALUE = /(-?\d+(?:\.\d+)? mm|−?\d+°)/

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
