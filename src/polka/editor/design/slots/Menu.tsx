import { useView } from '../../state/view'
import { MenuHost } from '../menu/MenuHost'

/** A frame's menu (Spec rd-prod-w3 §4, §9 P26): the kit's `FrameMenu` for the open spread's picked frames. */
export function Menu() {
  const spreadId = useView().spreadId ?? ''
  return <MenuHost key={spreadId} spreadId={spreadId} />
}
