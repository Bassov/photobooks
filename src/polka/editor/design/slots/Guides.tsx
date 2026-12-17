import { useView } from '../../state/view'
import { GuidesLayer } from '../guides/GuidesLayer'

/** The guides and the rulers (Spec rd-prod-w3 §4, §8 P24b): the table's spread (default the open one; wave 4 gives
 *  a master's id); the bar's Guides and Rulers switch each part. */
export function Guides({ spreadId }: { spreadId?: string | undefined }) {
  const view = useView()
  const id = spreadId ?? view.spreadId
  if (id === null) return null
  return <GuidesLayer spreadId={id} />
}
