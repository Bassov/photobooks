import type { SpinePlace } from '../kitCover'
import type { CoverText } from './useCoverText'

/**
 * The spine as a text place (Designer Spec rd-prod-w5 §5 P34b): the kit's `SpinePlace`, which `CoverSetView` draws
 * as its `Spine` with the kit's `SpineField` over the front while it is typed. The field's kept text is one
 * `setCoverText` step; Esc (`null`) brings the old words back.
 */
export function spineHost(text: CoverText): SpinePlace {
  return {
    ...text.stateOf('spine'),
    onDone: (kept) => {
      if (kept === null) text.restore()
      else text.keep(kept)
    },
  }
}
