import { useEffect, useRef } from "react"
import { leave } from "../site/arrive"
import { creditOf, OWNER, photosById, sampleFiles, sets, seriesBySlug } from "../demo/books"
import { knowFiles } from "../site/book3d"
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
  /** Photographs (ids) on their way for as long as the page is open (Designer Spec rd-demo-book-1 2.3, 5): never
   *  asked, their places hold their colour. */
  late?: readonly string[]
  /** With `start.link`: every photograph of that book first shown after this view (`read`'s numbering) is late too
   *  (the strip's and All pages' pictures past it). */
  lateAfter?: number
  /** `Make your own` pressed (the demo's `toStartFromSite`, rd-demo X11): the link does not lead to its address.
   *  None: the link leads to the kit's Start screen. */
  onMake?: () => void
}

// an image that cannot be decoded: it fails at once and asks no server
const BROKEN = "data:image/webp;base64,AAAA"
/** The sample library with `lost` photographs' files gone (their failures noted on behalf of `failed`) and `late`
 *  ones held (the library itself is left as it is). */
function withHeld(lost: readonly string[], late: readonly string[], failed: Set<string>): PhotosById {
  if (!lost.length && !late.length) return photosById
  const out: PhotosById = { ...photosById }
  for (const id of lost) {
    const p = out[id]
    if (p) out[id] = { ...p, src: Object.fromEntries(Object.keys(p.src).map((k) => [k, BROKEN])) as typeof p.src, failed }
  }
  for (const id of late) {
    const p = out[id]
    if (p) out[id] = { ...p, late: true }
  }
  return out
}
/** The photographs of `book` first shown after view `after` (view v is spread v − 1; the title is view 0). */
function lateAfterView(book: Book, after: number): string[] {
  const seen = new Set(book.spreads.slice(0, after).flatMap((s) => s.photoIds))
  return [...new Set(book.spreads.slice(after).flatMap((s) => s.photoIds))].filter(
    (id): id is string => id !== null && !seen.has(id),
  )
}

/** Where "Make your own" leads in the kit: the Start screen, where a book is begun. */
const MAKE = "#/screen/start"

/** Mounts the shelf and the reader into their root and tears them down (spec rd-shelf 2, `Site/Site.tsx`). */
export default function SiteMount({ books, owner = OWNER, start, read, hold, box, lost, late, lateAfter, onMake }: SiteProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  const readKey = JSON.stringify(read ?? null)
  const lostKey = JSON.stringify(lost ?? [])
  const lateKey = JSON.stringify([late ?? [], lateAfter ?? null])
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
    knowFiles(sampleFiles)
    const list = typeof books === "number" ? sets.first(books) : typeof books === "string" ? sets[books]() : [...books]
    const begin = JSON.parse(startKey) as ShelfStart | null
    const gone = JSON.parse(lostKey) as string[]
    const [held, after] = JSON.parse(lateKey) as [string[], number | null]
    const opened = list.find((b) => b.slug === begin?.link)
    // a failure forced by the scenario is forgotten when the scenario leaves; a real one stays by address (M268)
    const failed = new Set<string>()
    const photos = withHeld(gone, after !== null && opened ? [...held, ...lateAfterView(opened, after)] : held, failed)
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
      leave(failed)
    }
  }, [books, owner, startKey, readKey, hold, lostKey, lateKey])
  return <div ref={ref} className="pk-site" style={box ? { width: box.w, height: box.h } : { width: "100%", height: "100%" }} />
}
