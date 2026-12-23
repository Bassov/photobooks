import { SpreadPanel } from '../../grid/SpreadPanel'
import { getView } from '../../../state/view'

/**
 * The Spread panel with nothing picked (Spec rd-prod-w3 §4, §8 P24a): Grid and Background of the open spread.
 * `PanelHost` draws it again with each view, book or pick it reads; nothing with no spread open.
 */
export function Spread() {
  // no hook here (the slots' table calls it bare): the panel below reads the book store itself
  'use no memo'
  const { spreadId } = getView()
  if (spreadId === null) return null
  // not keyed by the spread: a turn draws the same fields with the next spread's values (no mount of them again)
  return <SpreadPanel spreadId={spreadId} />
}
