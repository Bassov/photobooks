import { useEffect, useRef } from "react"
import { creditOf, OWNER, photosById, sets, seriesBySlug } from "../demo/books"
import { mountShelf, type ShelfOwner, type ShelfStart } from "../site/shelf"

/** A sample set by name (spec rd-shelf 2), or a number: the first n (of the eight up to 8, else of the hundred).
 *  Named, not given, so that the sample library loads with the site and not with the kit's pages. */
export type SiteBooks = "one" | "eight" | "hero" | number

export interface SiteProps {
  /** The books on the shelf, newest first. */
  books: SiteBooks
  owner?: ShelfOwner
  /** `site`: the published shelf. `preview`: the editor's Preview (item H10). */
  form?: "site" | "preview"
  start?: ShelfStart
  /** `loading`: before the shelf is whole, the paper only. `noscript`: the markup and the no-script line. */
  hold?: "loading" | "noscript"
  /** The site's box; without one it fills its frame (the kit's 1440 × 900, the window in full view). */
  box?: { w: number; h: number }
}

/** Where "Make your own" leads in the kit: the Start screen, where a book is begun. */
const MAKE = "#/screen/start"

/** Mounts the shelf into its root and tears it down (spec rd-shelf 2, `Site/Site.tsx`). */
export default function SiteMount({ books, owner = OWNER, start, hold, box }: SiteProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    const shelf = mountShelf(host, {
      books: typeof books === "number" ? sets.first(books) : sets[books](),
      owner,
      photosById,
      seriesBySlug,
      creditOf,
      start: JSON.parse(startKey) as ShelfStart | undefined,
      hold,
      makeHref: MAKE,
    })
    return () => shelf.destroy()
  }, [books, owner, startKey, hold])
  return <div ref={ref} className="pk-site" style={box ? { width: box.w, height: box.h } : { width: "100%", height: "100%" }} />
}
