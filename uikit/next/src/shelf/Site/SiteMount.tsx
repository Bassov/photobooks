import { useEffect, useRef } from "react"
import { creditOf, OWNER, photosById, sets, seriesBySlug } from "../demo/books"
import type { Book, PhotosById } from "../site/engine"
import { mountReading, type ReaderStart } from "../site/reading"
import { mountShelf, type Shelf, type ShelfOwner, type ShelfStart } from "../site/shelf"

/** A sample set by name (spec rd-shelf 2), or a number: the first n (of the eight up to 8, else of the hundred).
 *  Named, not given, so that the sample library loads with the site and not with the kit's pages. */
export type SiteBooks = "one" | "eight" | "hero" | "designed" | "sample" | number

export interface SiteProps {
  /** The books on the shelf, newest first: a sample set by name, or the books themselves (the demo's session,
   *  rd-demo X11; kept as one array while the site stands, a new array mounts the shelf again). */
  books: SiteBooks | readonly Book[]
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
  /** Photographs (ids) whose files do not load (spec rd-shelf 4.6, RD15): every size is asked at an address that
   *  fails, as a file gone from a real site's folder would. */
  lost?: readonly string[]
  /** `Make your own` pressed (the demo's `toStartFromSite`, rd-demo X11): the link does not lead to its address.
   *  None: the link leads to the kit's Start screen. */
  onMake?: () => void
}

// an image that cannot be decoded: it fails at once and asks no server
const BROKEN = "data:image/webp;base64,AAAA"
/** The sample library with `lost` photographs' files gone (the library itself is left as it is). */
function withLost(lost: readonly string[]): PhotosById {
  const out: PhotosById = { ...photosById }
  for (const id of lost) {
    const p = out[id]
    if (p) out[id] = { ...p, src: Object.fromEntries(Object.keys(p.src).map((k) => [k, BROKEN])) as typeof p.src }
  }
  return out
}

/** Where "Make your own" leads in the kit: the Start screen, where a book is begun. */
const MAKE = "#/screen/start"

/** Mounts the shelf and the reader into their root and tears them down (spec rd-shelf 2, `Site/Site.tsx`). */
export default function SiteMount({ books, owner = OWNER, start, read, hold, box, lost, onMake }: SiteProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  const readKey = JSON.stringify(read ?? null)
  const lostKey = JSON.stringify(lost ?? [])
  // the latest handler, read at the press: a new one does not mount the shelf again
  const make = useRef(onMake)
  useEffect(() => {
    make.current = onMake
  }, [onMake])
  useEffect(() => {
    const host = ref.current
    if (!host) return
    const onPress = (e: MouseEvent) => {
      const to = make.current
      if (!to || !(e.target instanceof Element) || !e.target.closest(".ps-make")) return
      e.preventDefault()
      to()
    }
    host.addEventListener("click", onPress)
    return () => {
      host.removeEventListener("click", onPress)
    }
  }, [])
  useEffect(() => {
    const host = ref.current
    if (!host) return
    const list = typeof books === "number" ? sets.first(books) : typeof books === "string" ? sets[books]() : [...books]
    const begin = JSON.parse(startKey) as ShelfStart | null
    const gone = JSON.parse(lostKey) as string[]
    const photos = gone.length ? withLost(gone) : photosById
    let shelf: Shelf | null = null
    const reading = mountReading(host, {
      books: list,
      photosById: photos,
      author: owner.name,
      creditOf,
      select: (i) => shelf?.select(i, { instant: true }),
      link: begin?.link,
      start: (JSON.parse(readKey) as ReaderStart | null) ?? undefined,
    })
    shelf = mountShelf(host, {
      books: list,
      owner,
      photosById: photos,
      seriesBySlug,
      creditOf,
      start: begin ?? undefined,
      hold,
      makeHref: MAKE,
      onOpen: reading.open,
      say: reading.say,
    })
    return () => {
      shelf.destroy()
      reading.destroy()
    }
  }, [books, owner, startKey, readKey, hold, lostKey])
  return <div ref={ref} className="pk-site" style={box ? { width: box.w, height: box.h } : { width: "100%", height: "100%" }} />
}
