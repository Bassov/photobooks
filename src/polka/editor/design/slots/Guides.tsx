import { useView } from '../../state/view'
import { GuidesLayer } from '../guides/GuidesLayer'

/** The guides and the rulers (Spec rd-prod-w3 §4, §8 P24b): the open spread's; the bar's Guides and Rulers switch
 *  each part. */
export function Guides() {
  const { spreadId } = useView()
  if (spreadId === null) return null
  return <GuidesLayer spreadId={spreadId} />
}
