import { useMemo } from "react"
import { Site } from "../../shelf/Site/Site"
import { siteBooksOf } from "../book"
import { useSession } from "../session"
import { useWalk } from "../walk"

/** The published site (Designer spec rd-demo 4.1, 4.5, X11): rd-shelf's site with the session's books, the open
 *  book first and in the hand, each drawn as the editor has it (`siteBookOf`). `Make your own` is the walk's
 *  `toStartFromSite`. The shelf mounts again only when the books change (a note on the strip does not). */
export function SitePart() {
  const s = useSession()
  const walk = useWalk()
  const { books: tiles, open } = s
  const books = useMemo(() => siteBooksOf(tiles, open), [tiles, open])
  return <Site books={books} onMake={walk?.toStartFromSite} />
}
