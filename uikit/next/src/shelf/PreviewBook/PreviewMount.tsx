import { useEffect, useRef } from "react"
import { creditOf, OWNER, photosById, sets } from "../demo/books"
import { mountPreview, type PreviewBookApi, type PreviewStart } from "./preview"

export interface PreviewMountProps {
  start?: PreviewStart
  /** The mounted book, or null once it is torn down. */
  onApi: (api: PreviewBookApi | null) => void
}

/** Mounts Preview's book into its site root and tears it down (loaded with the first Preview that shows it). */
export default function PreviewMount({ start, onApi }: PreviewMountProps) {
  const ref = useRef<HTMLDivElement>(null)
  const startKey = JSON.stringify(start ?? null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    // the book being edited: in the kit the sample hero (spec rd-shelf 2, `hero`)
    const [book] = sets.hero()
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
  }, [startKey, onApi])
  return <div ref={ref} className="pk-site ps-pv" />
}
