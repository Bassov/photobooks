import { BASE, PHOTOS, type SamplePhoto, WIDTHS } from "./thailand.data"

/* The addresses of the sample book's pictures (Designer Spec rd-demo-book 1.2 and 2). Every file lives on one host,
   `BASE + NN-<width>.webp`; no picture of this book is a file in the repository. */

/** A width the host has every picture at; a file's number is its long side. */
export type SampleWidth = (typeof WIDTHS)[number]

const BY_ID: ReadonlyMap<string, SamplePhoto> = new Map(PHOTOS.map((p) => [p.id, p]))

/** The photograph with this id (`"01"`…`"91"`); throws for an id outside the book. */
export const photoOf = (id: string): SamplePhoto => {
  const p = BY_ID.get(id)
  if (!p) throw new Error(`no sample photo ${id}`)
  return p
}

/** The address of picture `id` at `width`. */
export const photoSrc = (id: string, width: SampleWidth): string => `${BASE}${id}-${width}.webp`

const FILE = /^(\d{2})-(\d+)\.webp$/

/** The id and width of an address of this host, or null for any other source. */
const parse = (src: string): { id: string; width: SampleWidth } | null => {
  if (!src.startsWith(BASE)) return null
  const m = FILE.exec(src.slice(BASE.length))
  const id = m?.[1]
  if (!m || id === undefined || !BY_ID.has(id)) return null
  const width = Number(m[2])
  return (WIDTHS as readonly number[]).includes(width) ? { id, width: width as SampleWidth } : null
}

/** Whether `src` is a picture of the sample book on its host. */
export const isSample = (src: string): boolean => parse(src) !== null

/** The same picture at `width` for an address of this host; any other source unchanged. */
export const atWidth = (src: string, width: SampleWidth): string => {
  const at = parse(src)
  return at ? photoSrc(at.id, width) : src
}

/** The file name the kit shows for picture `id`. */
export const fileName = (id: string): string => `${id}.webp`

/** The pixel size of picture `id`'s file at `width`: long side `min(width, max(w, h))` (never enlarged), the other
    by the ratio, rounded. */
export const fileSize = (id: string, width: SampleWidth): { w: number; h: number } => {
  const { w, h } = photoOf(id)
  const long = Math.min(width, Math.max(w, h))
  return w >= h ? { w: long, h: Math.round((long * h) / w) } : { w: Math.round((long * w) / h), h: long }
}
