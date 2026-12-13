import { atWidth, isSample } from "../../sample/photos"

/** The full-size file of a kit photo (rd-cover Round 65, M205): the cover's front and an endpaper are drawn from the
 *  1600 px rendition, not the tray's 160 px tile, which comes out blurred at 644 × 483 and 1384 × 519. A picture of
 *  the sample book's host is asked at 1600 by `atWidth` (spec rd-demo-book 2); any other source is kept. */
export const fullSizeOf = (src: string): string => (isSample(src) ? atWidth(src, 1600) : src)

/** The file the cover's front and an endpaper draw (Designer Spec rd-demo-book check 6: the cover front's
 *  `91-1600`): the full size above. */
export const coverSrcOf = fullSizeOf
