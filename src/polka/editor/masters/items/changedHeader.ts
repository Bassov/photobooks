import type { Book } from '../../../../core'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { getFrameSelection } from '../../../../editor/frameSelection'
import { changedWord } from '../../../kitMasters'
import type { Panel, PanelHeader } from '../../design/panelModel'
import { currentPicks } from '../../design/select/usePress'
import { getView } from '../../state/view'
import { spreadItems } from './itemsModel'

/**
 * A changed item's panel line (Spec rd-prod-w4 §8 P33a): `Page 7, changed from master A`, the page its middle stands
 * on. Null when `frameId` is no copy of a master's item on the spread.
 */
export function changedHeader(
  book: Book,
  spreadId: string,
  frameId: string,
): string | null {
  const items = spreadItems(book, spreadId)
  const item = items?.items.find((i) => i.own && i.id === frameId)
  return items === null || item === undefined
    ? null
    : changedWord(item, items.pages, items.letter)
}

/** Design's `headerOf` (wave 3's `PanelHost`): with one changed item picked its second line names the master, else
 *  the panel's own header. */
export function changedHeaderOf(panel: Panel): PanelHeader {
  const spreadId = getView().spreadId ?? getFrameSelection()?.spreadId ?? ''
  const [one, ...more] = currentPicks(spreadId)
  const sub =
    one === undefined || more.length > 0
      ? null
      : changedHeader(getBookStoreSnapshot().book, spreadId, one)
  return sub === null ? panel.header : { ...panel.header, sub }
}
