import { atWidth, isSample } from "../../sample/photos"

/** The full-size file of a kit photo (rd-cover Round 65, M205): the cover's front and an endpaper are drawn from the
 *  1600 px rendition, as the Studio's mock-ups (`assets/web/salt-water/<nn>-1600.webp`), not the tray's 160 px tile,
 *  which comes out blurred at 644 × 483 and 1384 × 519. A picture of the sample book's host is asked at 1600 by
 *  `atWidth` (spec rd-demo-book 2). Tiles stay for the tray; any other source is kept. */
export const fullSizeOf = (src: string): string =>
  isSample(src) ? atWidth(src, 1600) : src.replace(/^\.\/tiles\/salt-water-(\d+)\.webp$/, "./shelf/salt-water/$1-1600.webp")
<<<<<<< HEAD

/** The file the cover's front and an endpaper draw (Designer Spec rd-demo-book check 6: the cover front's
 *  `91-1600`): the full size above. */
export const coverSrcOf = fullSizeOf
=======
>>>>>>> origin/main
