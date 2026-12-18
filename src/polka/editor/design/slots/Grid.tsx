import { useView } from '../../state/view'
import { useViews } from '../designView'
import { GridLayer } from '../grid/GridLayer'

/** The layout grid under the photos (Spec rd-prod-w3 §4, §8 P24a): the table's spread (default the open one; wave
 *  4 gives a master's id), while the bar's Grid is on. */
export function Grid({ spreadId }: { spreadId?: string | undefined }) {
  const views = useViews()
  const view = useView()
  const id = spreadId ?? view.spreadId
  if (!views.has('grid') || id === null) return null
  return <GridLayer spreadId={id} />
}
