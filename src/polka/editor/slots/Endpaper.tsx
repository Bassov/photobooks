import { EndpaperScreen } from '../../cover/EndpaperScreen'
import { useView } from '../state/view'

/** The Endpaper screen on the table (Designer Spec rd-prod-w5 §7 P36a): the sheet of the view's side. */
export function Endpaper() {
  const { endpaper } = useView()
  return endpaper === null ? null : <EndpaperScreen side={endpaper} />
}
