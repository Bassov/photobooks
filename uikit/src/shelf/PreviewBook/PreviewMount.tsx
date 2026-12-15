import { useEffect, useRef } from "react"
import { creditOf, OWNER, photosById, sampleFiles, sets } from "../demo/books"
import { knowFiles } from "../site/book3d"
import { mountPreview, type PreviewBookApi, type PreviewStart } from "./preview"

export interface PreviewMountProps {
  start?: PreviewStart
  /** The sample set Preview reads (`hero`: the book at rest; `designed`: its pages 7–8 after Design). */
  book: "hero" | "designed"
  /** The mounted book, or null once it is torn down. */
  onApi: (api: PreviewBookApi | null) => void
}

/** Mounts Preview's book into its site root and tears it down (loaded with the first Preview that shows it). */
export default function PreviewMount({ start, book: set, onApi }: PreviewMountProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    knowFiles(sampleFiles)
    // the book being edited: in the kit the sample hero (spec rd-shelf 2, `hero`)
    const [book] = sets[set]()
    const api = mountPreview(host, {
      book,
      photosById,
      author: OWNER.name,
      credit: creditOf(book),
      creditOf,
      start: (JSON.parse(startKey) as PreviewStart | null) ?? undefined,
    })
    onApi(api)
    return () => {
      onApi(null)
      api.destroy()
    }
  }, [startKey, set, onApi])
  return <div ref={ref} className="pk-site ps-pv" />
}
