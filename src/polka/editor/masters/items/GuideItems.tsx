import { useView } from '../../state/view'
import { ItemMenuAt } from './ItemsLayer'
import {
  actOnGuide,
  closeGuideMenu,
  useGuideItem,
  useGuideMenu,
} from './useGuideItem'

/**
 * A master's guides on the spread in Design (Spec rd-prod-w4 §8 P33c): wave 3's guides layer draws them locked
 * (a plain drag says `Guide locked`); here a right click on one opens the kit's `ItemMenu` `master` (Override, Hide)
 * and Ctrl / ⌘ Shift overrides it and moves the copy in one gesture. Draws only the menu.
 */
export function GuideItems() {
  const spreadId = useView().spreadId ?? ''
  useGuideItem(spreadId)
  const open = useGuideMenu()
  return open?.guide.spreadId === spreadId ? (
    <ItemMenuAt
      at={open}
      kind="master"
      label="Master guide"
      onAction={(command) => {
        actOnGuide(open, command)
      }}
      onClose={closeGuideMenu}
    />
  ) : null
}
