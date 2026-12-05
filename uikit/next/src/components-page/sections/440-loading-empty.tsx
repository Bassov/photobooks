import { EmptyState } from "../../ui/EmptyState/EmptyState"
import { Link } from "../../ui/Link/Link"
import { PhotoTile, PhotoTiles } from "../../ui/PhotoTile/PhotoTile"
import { Skeleton } from "../../ui/Skeleton/Skeleton"
import type { CardMeta } from "../sections"

export const card: CardMeta = {
  id: "loading-empty",
  title: "Loading and empty",
  group: "Feedback",
  row: "Loading and empty",
  span: 4,
  note: "Its own shape, the table's colour",
}

/* Studio screens/21-kit-feedback.js "Loading and empty": a row of tiles, two read and two arriving,
   and the empty state of a search. The book being read (a cover block and two lines) shows Skeleton
   itself, in the shape the library's loading book takes (kit.css .k-book.is-load). */
export default function LoadingEmpty() {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <PhotoTiles aria-label="Photos being read" height={48}>
        <PhotoTile id="t05" src="./tiles/salt-water-05.webp" ratio={1.5} alt="Sea turtle resting on wet sand" />
        <PhotoTile id="t10" src="./tiles/salt-water-10.webp" ratio={1.333} alt="Turquoise wave tube" />
        <PhotoTile id="t03" status="arriving" ratio={1.333} alt="Photo 3, being read" />
        <PhotoTile id="t08" status="arriving" ratio={1.5} alt="Photo 8, being read" />
      </PhotoTiles>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <Skeleton width={44} height={58} />
        <div style={{ display: "grid", gap: 12, flex: "1 1 0", maxWidth: 160 }}>
          <Skeleton line />
          <Skeleton line width="60%" />
        </div>
      </div>
      <EmptyState
        title="No book matches “tyrol 2019”"
        text="Check the spelling, or look through all 9 books."
        action={<Link onPress={() => {}}>Clear search</Link>}
      />
    </div>
  )
}
