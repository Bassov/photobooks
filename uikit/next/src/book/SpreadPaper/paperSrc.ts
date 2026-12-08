import { fullSizeOf } from "../../cover/CoverPhoto/fullSize"

/** The file the paper draws a placed photo from (rd-demo Round 69, M229; as the cover's M205): a kit tile's
 *  full-size `./shelf/salt-water/<nn>-1600.webp`, a shelf library photo's `-640.webp` (the size every shelf photo
 *  has) in place of its `-160.webp`. The tray, PhotoTile and thumbnails keep the small files; any other source
 *  (a blob, a file already large) is kept. */
export const paperSrc = (src: string): string =>
  fullSizeOf(src).replace(/^(\.\/shelf\/[a-z0-9-]+\/\d+)-160\.webp$/, "$1-640.webp")
