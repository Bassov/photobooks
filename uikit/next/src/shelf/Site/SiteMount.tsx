import { useEffect, useRef } from "react"
import { creditOf, OWNER, photosById, sets, seriesBySlug } from "../demo/books"
import { mountReading, type ReaderStart } from "../site/reading"
import { mountShelf, type Shelf, type ShelfOwner, type ShelfStart } from "../site/shelf"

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
  /** The book of `start.link` is open in the reader (spec rd-shelf 5, `site-lightbox`). */
  read?: ReaderStart
  /** `loading`: before the shelf is whole, the paper only. `noscript`: the markup and the no-script line. */
  hold?: "loading" | "noscript"
  /** The site's box; without one it fills its frame (the kit's 1440 × 900, the window in full view). */
  box?: { w: number; h: number }
}

/** Where "Make your own" leads in the kit: the Start screen, where a book is begun. */
const MAKE = "#/screen/start"

/** Mounts the shelf and the reader into their root and tears them down (spec rd-shelf 2, `Site/Site.tsx`). */
export default function SiteMount({ books, owner = OWNER, start, read, hold, box }: SiteProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  const readKey = JSON.stringify(read ?? null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    const list = typeof books === "number" ? sets.first(books) : sets[books]()
    const begin = JSON.parse(startKey) as ShelfStart | null
    let shelf: Shelf | null = null
    const reading = mountReading(host, {
      books: list,
      photosById,
      author: owner.name,
      creditOf,
      select: (i) => shelf?.select(i, { instant: true }),
      link: begin?.link,
      start: (JSON.parse(readKey) as ReaderStart | null) ?? undefined,
    })
    shelf = mountShelf(host, {
      books: list,
      owner,
      photosById,
      seriesBySlug,
      creditOf,
      start: begin ?? undefined,
      hold,
      makeHref: MAKE,
      onOpen: reading.open,
    })
    return () => {
      shelf.destroy()
      reading.destroy()
    }
  }, [books, owner, startKey, readKey, hold])
  return <div ref={ref} className="pk-site" style={box ? { width: box.w, height: box.h } : { width: "100%", height: "100%" }} />
}
