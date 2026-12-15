import { useLayoutsBar } from '../layouts/useLayoutsBar'
import { SpreadHost } from '../spread/SpreadHost'
import { useView } from '../state/view'

/** The open spread on the table (Spec rd-prod-w2 §9 P12); its bar holds the layouts row and Shuffle (P15b). */
export function Spread() {
  const { spreadId } = useView()
  const layouts = useLayoutsBar(spreadId)
  return spreadId === null ? null : (
    <SpreadHost key={spreadId} spreadId={spreadId} layouts={layouts} />
  )
}
