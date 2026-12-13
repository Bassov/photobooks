import { photoOf, sampleOf } from "../sample/photos"

/** The colour a place shows while its picture is on its way (Designer Spec rd-demo-book-1 1): the sample picture's
 *  `tone`, else its `dominant`; none for any other source (the place takes the table, `groundOf`). Read from the
 *  address, so the cover's, an endpaper's, a print's and the making's photo need no field of their own. */
export function toneOf(src: string): string | undefined {
  const at = sampleOf(src)
  if (!at) return undefined
  const p = photoOf(at.id)
  return p.tone ?? p.dominant
}
