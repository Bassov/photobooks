import { useEnds, walk } from '../../../cover/walk'

/* The Cover and the endpapers in Design (Spec rd-prod-w3 §11 P29, rd-design 4.9): nothing on them is a frame, so
   they stay wave 5's screens in both modes (its bar, the full tray, no inspector, no Design tools) while the top
   bar's switch keeps reading Design (`EditorScreen` shows Design only on a spread). What Design adds is its way
   there and back: the pager under a spread runs the same walk. */

/** Design's pager on a spread (P29 N2): its arrows run the one walk, Cover, Front endpaper, the spreads, Back
 *  endpaper (P36b's `walk`), so Previous on the first spread opens the front endpaper (or the Cover). */
export interface DesignPager {
  onPrevious: () => void
  onNext: () => void
  isFirst: boolean
  isLast: boolean
}

const onPrevious = () => {
  walk(-1)
}
const onNext = () => {
  walk(1)
}

export function useDesignPager(spreadId: string): DesignPager {
  const { isFirst, isLast } = useEnds({ kind: 'spread', spreadId })
  return { onPrevious, onNext, isFirst, isLast }
}
