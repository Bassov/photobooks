import { useView } from '../../state/view'
import { useViews } from '../designView'
import { GridLayer } from '../grid/GridLayer'

/** The layout grid under the photos (Spec rd-prod-w3 §4, §8 P24a): the open spread's, while the bar's Grid is on. */
export function Grid() {
  const views = useViews()
  const { spreadId } = useView()
  if (!views.has('grid') || spreadId === null) return null
  return <GridLayer spreadId={spreadId} />
}
